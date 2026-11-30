import type { ServerMode } from '../api/mockServer';
import type { Channel, FileAtt, Module } from '../data/catalog';

const DB_NAME = 'hey_chat_db';
const DB_VERSION = 1;
const STORE_CACHE = 'chat_cache';
const STORE_OUTBOX = 'outbox_queue';

const DRAFTS_STORAGE_KEY = 'hey_chat_drafts_v1';
const LAST_CHANNEL_KEY_PREFIX = 'hey_last_channel_';

export interface CachedChatSnapshot {
  key: string;
  channels: Channel[];
  modules: Module[];
  updatedAt: number;
}

export interface QueuedOutboxItem {
  tempId: string;
  scopeKey: string;
  channelId: string;
  chatid: number;
  createdAt: number;
  timeLabel: string;
  text?: string;
  file?: FileAtt;
  payload: {
    text?: string;
    photo?: string;
    file?: string;
  };
}

export function buildStorageScopeKey(serverMode: ServerMode, userId: string): string {
  return `${serverMode}::${(userId || 'anon').trim().toLowerCase()}`;
}

function openChatDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_CACHE)) {
          db.createObjectStore(STORE_CACHE, { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains(STORE_OUTBOX)) {
          db.createObjectStore(STORE_OUTBOX, { keyPath: 'tempId' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

/** Reads cached channels (including message history per room) and modules from IndexedDB. */
export async function loadCachedChatSnapshot(
  scopeKey: string,
): Promise<CachedChatSnapshot | null> {
  const db = await openChatDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_CACHE, 'readonly');
      const store = tx.objectStore(STORE_CACHE);
      const req = store.get(scopeKey);
      req.onsuccess = () => resolve((req.result as CachedChatSnapshot | undefined) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

/** Saves current channels (message history) and modules into IndexedDB. */
export async function saveCachedChatSnapshot(
  scopeKey: string,
  channels: Channel[],
  modules: Module[],
): Promise<void> {
  const db = await openChatDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_CACHE, 'readwrite');
      const store = tx.objectStore(STORE_CACHE);
      const snapshot: CachedChatSnapshot = {
        key: scopeKey,
        channels,
        modules,
        updatedAt: Date.now(),
      };
      store.put(snapshot);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

/** Outbox helpers in IndexedDB (used by AP 6 for offline queued messages). */
export async function loadOutboxQueue(scopeKey: string): Promise<QueuedOutboxItem[]> {
  const db = await openChatDb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_OUTBOX, 'readonly');
      const store = tx.objectStore(STORE_OUTBOX);
      const req = store.getAll();
      req.onsuccess = () => {
        const all = (req.result as QueuedOutboxItem[] | undefined) ?? [];
        resolve(
          all
            .filter((item) => item.scopeKey === scopeKey)
            .sort((a, b) => a.createdAt - b.createdAt),
        );
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function putOutboxItem(item: QueuedOutboxItem): Promise<void> {
  const db = await openChatDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_OUTBOX, 'readwrite');
      tx.objectStore(STORE_OUTBOX).put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function removeOutboxItem(tempId: string): Promise<void> {
  const db = await openChatDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_OUTBOX, 'readwrite');
      tx.objectStore(STORE_OUTBOX).delete(tempId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

/** Key-Value storage for unsent room message drafts and last active room. */
export function loadStoredDrafts(): Record<string, string> {
  try {
    const raw = localStorage.getItem(DRAFTS_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function saveStoredDrafts(drafts: Record<string, string>): void {
  try {
    localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(drafts));
  } catch {
    // ignore quota errors
  }
}

export function loadLastActiveChannelId(scopeKey: string): string | null {
  try {
    return localStorage.getItem(`${LAST_CHANNEL_KEY_PREFIX}${scopeKey}`);
  } catch {
    return null;
  }
}

export function saveLastActiveChannelId(scopeKey: string, channelId: string): void {
  try {
    localStorage.setItem(`${LAST_CHANNEL_KEY_PREFIX}${scopeKey}`, channelId);
  } catch {
    // ignore
  }
}

/**
 * Privacy requirement on Logout:
 * Wipes IndexedDB message cache, outbox queue, room drafts, and last active channel state
 * so the next user on the device cannot see any previous conversations.
 */
export async function wipeAllLocalChatStorage(): Promise<void> {
  try {
    localStorage.removeItem(DRAFTS_STORAGE_KEY);
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(LAST_CHANNEL_KEY_PREFIX)) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      localStorage.removeItem(k);
    }
  } catch {
    // ignore
  }

  const db = await openChatDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction([STORE_CACHE, STORE_OUTBOX], 'readwrite');
      tx.objectStore(STORE_CACHE).clear();
      tx.objectStore(STORE_OUTBOX).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}
