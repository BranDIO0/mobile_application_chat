import type { Channel, Invitation, Module, Msg } from '../data/catalog';
import type { UserProfile } from '../types';
import {
  createMemoryChatDbDriver,
  type ChatDatabaseDriver,
  type ChatDbSnapshot,
  type MediaBlobRecord,
  type MessageOverrideKind,
  type QueuedCommandRecord,
  type QueuedOutboxRecord,
} from './chatDbTypes';

const IDB_NAME = 'hey_chat_cache_db';
const IDB_VERSION = 1;

const STORES = {
  CHATS: 'chats',
  MESSAGES: 'messages',
  META: 'meta_snapshots',
  OUTBOX: 'outbox_queue',
  COMMANDS: 'command_queue',
  OVERRIDES: 'message_overrides',
  MEDIA: 'media_blobs',
} as const;

interface StoredChatRow {
  scopeKey: string;
  channelId: string;
  sortOrder: number;
  updatedAt: number;
  meta: Omit<Channel, 'messages'>;
}

interface StoredMessageRow {
  scopeKey: string;
  channelId: string;
  msgId: string;
  sortOrder: number;
  msg: Msg;
}

interface StoredMetaRow {
  scopeKey: string;
  kind: 'modules' | 'invitations' | 'profiles';
  updatedAt: number;
  payload: unknown;
}

interface StoredOverrideRow {
  scopeKey: string;
  kind: MessageOverrideKind;
  payload: unknown;
}

function hasIndexedDb(): boolean {
  return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openIdb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORES.CHATS)) {
        const s = db.createObjectStore(STORES.CHATS, { keyPath: ['scopeKey', 'channelId'] });
        s.createIndex('by_scope', 'scopeKey', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.MESSAGES)) {
        const s = db.createObjectStore(STORES.MESSAGES, {
          keyPath: ['scopeKey', 'channelId', 'msgId'],
        });
        s.createIndex('by_scope', 'scopeKey', { unique: false });
        s.createIndex('by_scope_channel', ['scopeKey', 'channelId'], { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.META)) {
        const s = db.createObjectStore(STORES.META, { keyPath: ['scopeKey', 'kind'] });
        s.createIndex('by_scope', 'scopeKey', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.OUTBOX)) {
        const s = db.createObjectStore(STORES.OUTBOX, { keyPath: 'tempId' });
        s.createIndex('by_scope', 'scopeKey', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.COMMANDS)) {
        const s = db.createObjectStore(STORES.COMMANDS, { keyPath: 'id' });
        s.createIndex('by_scope', 'scopeKey', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.OVERRIDES)) {
        const s = db.createObjectStore(STORES.OVERRIDES, { keyPath: ['scopeKey', 'kind'] });
        s.createIndex('by_scope', 'scopeKey', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.MEDIA)) {
        db.createObjectStore(STORES.MEDIA, { keyPath: 'mediaKey' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error ?? new Error('Failed to open IndexedDB chat cache'));
    };
  });
  return dbPromise;
}

function reqPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB request failed'));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
  });
}

function deleteByScope(store: IDBObjectStore, scopeKey: string): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const req = store.index('by_scope').openKeyCursor(IDBKeyRange.only(scopeKey));
    req.onsuccess = () => {
      const cursor = req.result;
      if (cursor) {
        store.delete(cursor.primaryKey);
        cursor.continue();
      } else {
        resolve();
      }
    };
    req.onerror = () => reject(req.error ?? new Error('Cursor delete failed'));
  });
}

export function createPlatformChatDbDriver(): ChatDatabaseDriver {
  if (!hasIndexedDb()) {
    return createMemoryChatDbDriver();
  }

  return {
    backendName: 'indexeddb',

    async loadSnapshot(scopeKey: string): Promise<ChatDbSnapshot | null> {
      try {
        const db = await openIdb();
        const tx = db.transaction([STORES.CHATS, STORES.MESSAGES, STORES.META], 'readonly');
        const [chatRows, msgRows, metaRows] = await Promise.all([
          reqPromise(tx.objectStore(STORES.CHATS).index('by_scope').getAll(scopeKey)) as Promise<
            StoredChatRow[]
          >,
          reqPromise(tx.objectStore(STORES.MESSAGES).index('by_scope').getAll(scopeKey)) as Promise<
            StoredMessageRow[]
          >,
          reqPromise(tx.objectStore(STORES.META).index('by_scope').getAll(scopeKey)) as Promise<
            StoredMetaRow[]
          >,
        ]);

        if (chatRows.length === 0 && metaRows.length === 0) return null;

        msgRows.sort((a, b) => a.sortOrder - b.sortOrder);
        const msgsByChannel = new Map<string, Msg[]>();
        for (const row of msgRows) {
          const list = msgsByChannel.get(row.channelId) ?? [];
          list.push(row.msg);
          msgsByChannel.set(row.channelId, list);
        }

        chatRows.sort((a, b) => a.sortOrder - b.sortOrder);
        const channels: Channel[] = chatRows.map((row) => ({
          ...row.meta,
          messages: msgsByChannel.get(row.channelId) ?? [],
        }));

        let modules: Module[] = [];
        let invitations: Invitation[] | undefined;
        let profiles: UserProfile[] | undefined;
        let updatedAt = chatRows[0]?.updatedAt ?? Date.now();

        for (const row of metaRows) {
          updatedAt = Math.max(updatedAt, row.updatedAt);
          if (row.kind === 'modules') modules = row.payload as Module[];
          else if (row.kind === 'invitations') invitations = row.payload as Invitation[];
          else if (row.kind === 'profiles') profiles = row.payload as UserProfile[];
        }

        return { key: scopeKey, channels, modules, invitations, profiles, updatedAt };
      } catch {
        return null;
      }
    },

    async saveSnapshot(scopeKey: string, snapshot: ChatDbSnapshot): Promise<void> {
      try {
        const db = await openIdb();
        const tx = db.transaction([STORES.CHATS, STORES.MESSAGES, STORES.META], 'readwrite');
        const chatStore = tx.objectStore(STORES.CHATS);
        const msgStore = tx.objectStore(STORES.MESSAGES);
        const metaStore = tx.objectStore(STORES.META);

        await Promise.all([deleteByScope(chatStore, scopeKey), deleteByScope(msgStore, scopeKey)]);

        for (let ci = 0; ci < snapshot.channels.length; ci += 1) {
          const ch = snapshot.channels[ci]!;
          const { messages, ...meta } = ch;
          const chatRow: StoredChatRow = {
            scopeKey,
            channelId: ch.id,
            sortOrder: ci,
            updatedAt: snapshot.updatedAt,
            meta,
          };
          chatStore.put(chatRow);
          for (let mi = 0; mi < messages.length; mi += 1) {
            const msg = messages[mi]!;
            const msgRow: StoredMessageRow = {
              scopeKey,
              channelId: ch.id,
              msgId: msg.id,
              sortOrder: mi,
              msg,
            };
            msgStore.put(msgRow);
          }
        }

        metaStore.put({
          scopeKey,
          kind: 'modules',
          updatedAt: snapshot.updatedAt,
          payload: snapshot.modules,
        } satisfies StoredMetaRow);
        if (snapshot.invitations) {
          metaStore.put({
            scopeKey,
            kind: 'invitations',
            updatedAt: snapshot.updatedAt,
            payload: snapshot.invitations,
          } satisfies StoredMetaRow);
        }
        if (snapshot.profiles) {
          metaStore.put({
            scopeKey,
            kind: 'profiles',
            updatedAt: snapshot.updatedAt,
            payload: snapshot.profiles,
          } satisfies StoredMetaRow);
        }

        await txDone(tx);
      } catch {
        // ignore quota errors
      }
    },

    async loadOutbox(scopeKey: string): Promise<QueuedOutboxRecord[]> {
      try {
        const db = await openIdb();
        const tx = db.transaction(STORES.OUTBOX, 'readonly');
        const rows = (await reqPromise(
          tx.objectStore(STORES.OUTBOX).index('by_scope').getAll(scopeKey),
        )) as QueuedOutboxRecord[];
        return rows.sort((a, b) => a.createdAt - b.createdAt);
      } catch {
        return [];
      }
    },

    async putOutboxItem(item: QueuedOutboxRecord): Promise<void> {
      try {
        const db = await openIdb();
        const tx = db.transaction(STORES.OUTBOX, 'readwrite');
        tx.objectStore(STORES.OUTBOX).put(item);
        await txDone(tx);
      } catch {
        // ignore
      }
    },

    async removeOutboxItem(tempId: string): Promise<void> {
      try {
        const db = await openIdb();
        const tx = db.transaction(STORES.OUTBOX, 'readwrite');
        tx.objectStore(STORES.OUTBOX).delete(tempId);
        await txDone(tx);
      } catch {
        // ignore
      }
    },

    async loadCommands(scopeKey: string): Promise<QueuedCommandRecord[]> {
      try {
        const db = await openIdb();
        const tx = db.transaction(STORES.COMMANDS, 'readonly');
        const rows = (await reqPromise(
          tx.objectStore(STORES.COMMANDS).index('by_scope').getAll(scopeKey),
        )) as QueuedCommandRecord[];
        return rows.sort((a, b) => a.createdAt - b.createdAt);
      } catch {
        return [];
      }
    },

    async enqueueCommand(cmd: QueuedCommandRecord): Promise<void> {
      try {
        const db = await openIdb();
        const tx = db.transaction(STORES.COMMANDS, 'readwrite');
        tx.objectStore(STORES.COMMANDS).put(cmd);
        await txDone(tx);
      } catch {
        // ignore
      }
    },

    async removeCommand(_scopeKey: string, id: string): Promise<void> {
      try {
        const db = await openIdb();
        const tx = db.transaction(STORES.COMMANDS, 'readwrite');
        tx.objectStore(STORES.COMMANDS).delete(id);
        await txDone(tx);
      } catch {
        // ignore
      }
    },

    async loadOverrides<T>(scopeKey: string, kind: MessageOverrideKind): Promise<T | null> {
      try {
        const db = await openIdb();
        const tx = db.transaction(STORES.OVERRIDES, 'readonly');
        const row = (await reqPromise(
          tx.objectStore(STORES.OVERRIDES).get([scopeKey, kind]),
        )) as StoredOverrideRow | undefined;
        return row ? (row.payload as T) : null;
      } catch {
        return null;
      }
    },

    async saveOverrides<T>(scopeKey: string, kind: MessageOverrideKind, data: T): Promise<void> {
      try {
        const db = await openIdb();
        const tx = db.transaction(STORES.OVERRIDES, 'readwrite');
        tx.objectStore(STORES.OVERRIDES).put({
          scopeKey,
          kind,
          payload: data,
        } satisfies StoredOverrideRow);
        await txDone(tx);
      } catch {
        // ignore
      }
    },

    async getMediaBlob(mediaKey: string): Promise<MediaBlobRecord | null> {
      try {
        const db = await openIdb();
        const tx = db.transaction(STORES.MEDIA, 'readonly');
        const row = (await reqPromise(
          tx.objectStore(STORES.MEDIA).get(mediaKey),
        )) as MediaBlobRecord | undefined;
        return row ?? null;
      } catch {
        return null;
      }
    },

    async putMediaBlob(record: MediaBlobRecord): Promise<void> {
      try {
        const db = await openIdb();
        const tx = db.transaction(STORES.MEDIA, 'readwrite');
        tx.objectStore(STORES.MEDIA).put(record);
        await txDone(tx);
      } catch {
        // ignore
      }
    },

    async deleteMediaBlob(mediaKey: string): Promise<void> {
      try {
        const db = await openIdb();
        const tx = db.transaction(STORES.MEDIA, 'readwrite');
        tx.objectStore(STORES.MEDIA).delete(mediaKey);
        await txDone(tx);
      } catch {
        // ignore
      }
    },

    async listMediaBlobs(): Promise<MediaBlobRecord[]> {
      try {
        const db = await openIdb();
        const tx = db.transaction(STORES.MEDIA, 'readonly');
        return (await reqPromise(tx.objectStore(STORES.MEDIA).getAll())) as MediaBlobRecord[];
      } catch {
        return [];
      }
    },

    async clearAll(): Promise<void> {
      try {
        const db = await openIdb();
        const storeNames = Object.values(STORES);
        const tx = db.transaction(storeNames, 'readwrite');
        for (const name of storeNames) {
          tx.objectStore(name).clear();
        }
        await txDone(tx);
      } catch {
        // ignore
      }
    },
  };
}
