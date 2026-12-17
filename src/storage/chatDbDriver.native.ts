import * as SQLite from 'expo-sqlite';
import type { Channel, Invitation, Module, Msg } from '../data/catalog';
import type { UserProfile } from '../types';
import type {
  ChatDatabaseDriver,
  ChatDbSnapshot,
  MediaBlobRecord,
  MessageOverrideKind,
  QueuedCommandRecord,
  QueuedOutboxRecord,
} from './chatDbTypes';

const DB_NAME = 'hey_chat_cache.db';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function openDb(): Promise<SQLite.SQLiteDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = (async () => {
    const db = await SQLite.openDatabaseAsync(DB_NAME);
    await db.execAsync(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS chats (
        scope_key TEXT NOT NULL,
        channel_id TEXT NOT NULL,
        chatid INTEGER NOT NULL,
        sort_order INTEGER NOT NULL DEFAULT 0,
        payload_json TEXT NOT NULL,
        updated_at INTEGER NOT NULL,
        PRIMARY KEY (scope_key, channel_id)
      );
      CREATE TABLE IF NOT EXISTS messages (
        scope_key TEXT NOT NULL,
        channel_id TEXT NOT NULL,
        msg_id TEXT NOT NULL,
        sort_order INTEGER NOT NULL,
        payload_json TEXT NOT NULL,
        PRIMARY KEY (scope_key, channel_id, msg_id)
      );
      CREATE INDEX IF NOT EXISTS idx_messages_scope_channel
        ON messages (scope_key, channel_id, sort_order);
      CREATE TABLE IF NOT EXISTS meta_snapshots (
        scope_key TEXT NOT NULL,
        kind TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        updated_at INTEGER NOT NULL,
        PRIMARY KEY (scope_key, kind)
      );
      CREATE TABLE IF NOT EXISTS outbox_queue (
        temp_id TEXT PRIMARY KEY,
        scope_key TEXT NOT NULL,
        channel_id TEXT NOT NULL,
        chatid INTEGER NOT NULL,
        created_at INTEGER NOT NULL,
        payload_json TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_outbox_scope
        ON outbox_queue (scope_key, created_at);
      CREATE TABLE IF NOT EXISTS command_queue (
        cmd_id TEXT PRIMARY KEY,
        scope_key TEXT NOT NULL,
        chatid INTEGER NOT NULL,
        created_at INTEGER NOT NULL,
        text TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_cmd_scope
        ON command_queue (scope_key, created_at);
      CREATE TABLE IF NOT EXISTS message_overrides (
        scope_key TEXT NOT NULL,
        kind TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        PRIMARY KEY (scope_key, kind)
      );
      CREATE TABLE IF NOT EXISTS media_blobs (
        media_key TEXT PRIMARY KEY,
        payload_json TEXT NOT NULL
      );
    `);
    return db;
  })();
  return dbPromise;
}

export function createPlatformChatDbDriver(): ChatDatabaseDriver {
  return {
    backendName: 'sqlite',

    async loadSnapshot(scopeKey: string): Promise<ChatDbSnapshot | null> {
      try {
        const db = await openDb();
        const chatRows = await db.getAllAsync<{
          channel_id: string;
          payload_json: string;
          updated_at: number;
        }>(
          'SELECT channel_id, payload_json, updated_at FROM chats WHERE scope_key = ? ORDER BY sort_order ASC',
          [scopeKey],
        );
        const metaRows = await db.getAllAsync<{
          kind: string;
          payload_json: string;
          updated_at: number;
        }>(
          'SELECT kind, payload_json, updated_at FROM meta_snapshots WHERE scope_key = ?',
          [scopeKey],
        );

        if (chatRows.length === 0 && metaRows.length === 0) return null;

        const msgRows = await db.getAllAsync<{
          channel_id: string;
          payload_json: string;
        }>(
          'SELECT channel_id, payload_json FROM messages WHERE scope_key = ? ORDER BY sort_order ASC',
          [scopeKey],
        );

        const msgsByChannel = new Map<string, Msg[]>();
        for (const row of msgRows) {
          const list = msgsByChannel.get(row.channel_id) ?? [];
          list.push(JSON.parse(row.payload_json) as Msg);
          msgsByChannel.set(row.channel_id, list);
        }

        const channels: Channel[] = chatRows.map((row) => {
          const meta = JSON.parse(row.payload_json) as Omit<Channel, 'messages'>;
          return {
            ...meta,
            messages: msgsByChannel.get(row.channel_id) ?? [],
          };
        });

        let modules: Module[] = [];
        let invitations: Invitation[] | undefined;
        let profiles: UserProfile[] | undefined;
        let updatedAt = chatRows[0]?.updated_at ?? Date.now();

        for (const row of metaRows) {
          updatedAt = Math.max(updatedAt, row.updated_at);
          if (row.kind === 'modules') modules = JSON.parse(row.payload_json) as Module[];
          else if (row.kind === 'invitations')
            invitations = JSON.parse(row.payload_json) as Invitation[];
          else if (row.kind === 'profiles') profiles = JSON.parse(row.payload_json) as UserProfile[];
        }

        return { key: scopeKey, channels, modules, invitations, profiles, updatedAt };
      } catch {
        return null;
      }
    },

    async saveSnapshot(scopeKey: string, snapshot: ChatDbSnapshot): Promise<void> {
      try {
        const db = await openDb();
        await db.withTransactionAsync(async () => {
          await db.runAsync('DELETE FROM chats WHERE scope_key = ?', [scopeKey]);
          await db.runAsync('DELETE FROM messages WHERE scope_key = ?', [scopeKey]);

          for (let ci = 0; ci < snapshot.channels.length; ci += 1) {
            const ch = snapshot.channels[ci]!;
            const { messages, ...channelMeta } = ch;
            await db.runAsync(
              'INSERT OR REPLACE INTO chats (scope_key, channel_id, chatid, sort_order, payload_json, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
              [scopeKey, ch.id, ch.chatid, ci, JSON.stringify(channelMeta), snapshot.updatedAt],
            );
            for (let mi = 0; mi < messages.length; mi += 1) {
              const msg = messages[mi]!;
              await db.runAsync(
                'INSERT OR REPLACE INTO messages (scope_key, channel_id, msg_id, sort_order, payload_json) VALUES (?, ?, ?, ?, ?)',
                [scopeKey, ch.id, msg.id, mi, JSON.stringify(msg)],
              );
            }
          }

          await db.runAsync(
            'INSERT OR REPLACE INTO meta_snapshots (scope_key, kind, payload_json, updated_at) VALUES (?, ?, ?, ?)',
            [scopeKey, 'modules', JSON.stringify(snapshot.modules), snapshot.updatedAt],
          );
          if (snapshot.invitations) {
            await db.runAsync(
              'INSERT OR REPLACE INTO meta_snapshots (scope_key, kind, payload_json, updated_at) VALUES (?, ?, ?, ?)',
              [scopeKey, 'invitations', JSON.stringify(snapshot.invitations), snapshot.updatedAt],
            );
          }
          if (snapshot.profiles) {
            await db.runAsync(
              'INSERT OR REPLACE INTO meta_snapshots (scope_key, kind, payload_json, updated_at) VALUES (?, ?, ?, ?)',
              [scopeKey, 'profiles', JSON.stringify(snapshot.profiles), snapshot.updatedAt],
            );
          }
        });
      } catch {
        // ignore SQLite quota/disk errors
      }
    },

    async loadOutbox(scopeKey: string): Promise<QueuedOutboxRecord[]> {
      try {
        const db = await openDb();
        const rows = await db.getAllAsync<{ payload_json: string }>(
          'SELECT payload_json FROM outbox_queue WHERE scope_key = ? ORDER BY created_at ASC',
          [scopeKey],
        );
        return rows.map((r) => JSON.parse(r.payload_json) as QueuedOutboxRecord);
      } catch {
        return [];
      }
    },

    async putOutboxItem(item: QueuedOutboxRecord): Promise<void> {
      try {
        const db = await openDb();
        await db.runAsync(
          'INSERT OR REPLACE INTO outbox_queue (temp_id, scope_key, channel_id, chatid, created_at, payload_json) VALUES (?, ?, ?, ?, ?, ?)',
          [item.tempId, item.scopeKey, item.channelId, item.chatid, item.createdAt, JSON.stringify(item)],
        );
      } catch {
        // ignore
      }
    },

    async removeOutboxItem(tempId: string): Promise<void> {
      try {
        const db = await openDb();
        await db.runAsync('DELETE FROM outbox_queue WHERE temp_id = ?', [tempId]);
      } catch {
        // ignore
      }
    },

    async loadCommands(scopeKey: string): Promise<QueuedCommandRecord[]> {
      try {
        const db = await openDb();
        const rows = await db.getAllAsync<{
          cmd_id: string;
          scope_key: string;
          chatid: number;
          created_at: number;
          text: string;
        }>(
          'SELECT cmd_id, scope_key, chatid, created_at, text FROM command_queue WHERE scope_key = ? ORDER BY created_at ASC',
          [scopeKey],
        );
        return rows.map((r) => ({
          id: r.cmd_id,
          scopeKey: r.scope_key,
          chatid: r.chatid,
          createdAt: r.created_at,
          text: r.text,
        }));
      } catch {
        return [];
      }
    },

    async enqueueCommand(cmd: QueuedCommandRecord): Promise<void> {
      try {
        const db = await openDb();
        await db.runAsync(
          'INSERT OR REPLACE INTO command_queue (cmd_id, scope_key, chatid, created_at, text) VALUES (?, ?, ?, ?, ?)',
          [cmd.id, cmd.scopeKey, cmd.chatid, cmd.createdAt, cmd.text],
        );
      } catch {
        // ignore
      }
    },

    async removeCommand(_scopeKey: string, id: string): Promise<void> {
      try {
        const db = await openDb();
        await db.runAsync('DELETE FROM command_queue WHERE cmd_id = ?', [id]);
      } catch {
        // ignore
      }
    },

    async loadOverrides<T>(scopeKey: string, kind: MessageOverrideKind): Promise<T | null> {
      try {
        const db = await openDb();
        const row = await db.getFirstAsync<{ payload_json: string }>(
          'SELECT payload_json FROM message_overrides WHERE scope_key = ? AND kind = ?',
          [scopeKey, kind],
        );
        return row ? (JSON.parse(row.payload_json) as T) : null;
      } catch {
        return null;
      }
    },

    async saveOverrides<T>(scopeKey: string, kind: MessageOverrideKind, data: T): Promise<void> {
      try {
        const db = await openDb();
        await db.runAsync(
          'INSERT OR REPLACE INTO message_overrides (scope_key, kind, payload_json) VALUES (?, ?, ?)',
          [scopeKey, kind, JSON.stringify(data)],
        );
      } catch {
        // ignore
      }
    },

    async getMediaBlob(mediaKey: string): Promise<MediaBlobRecord | null> {
      try {
        const db = await openDb();
        const row = await db.getFirstAsync<{ payload_json: string }>(
          'SELECT payload_json FROM media_blobs WHERE media_key = ?',
          [mediaKey],
        );
        return row ? (JSON.parse(row.payload_json) as MediaBlobRecord) : null;
      } catch {
        return null;
      }
    },

    async putMediaBlob(record: MediaBlobRecord): Promise<void> {
      try {
        const db = await openDb();
        await db.runAsync(
          'INSERT OR REPLACE INTO media_blobs (media_key, payload_json) VALUES (?, ?)',
          [record.mediaKey, JSON.stringify(record)],
        );
      } catch {
        // ignore
      }
    },

    async deleteMediaBlob(mediaKey: string): Promise<void> {
      try {
        const db = await openDb();
        await db.runAsync('DELETE FROM media_blobs WHERE media_key = ?', [mediaKey]);
      } catch {
        // ignore
      }
    },

    async listMediaBlobs(): Promise<MediaBlobRecord[]> {
      try {
        const db = await openDb();
        const rows = await db.getAllAsync<{ payload_json: string }>(
          'SELECT payload_json FROM media_blobs',
        );
        return rows.map((r) => JSON.parse(r.payload_json) as MediaBlobRecord);
      } catch {
        return [];
      }
    },

    async clearAll(): Promise<void> {
      try {
        const db = await openDb();
        await db.withTransactionAsync(async () => {
          await db.runAsync('DELETE FROM chats');
          await db.runAsync('DELETE FROM messages');
          await db.runAsync('DELETE FROM meta_snapshots');
          await db.runAsync('DELETE FROM outbox_queue');
          await db.runAsync('DELETE FROM command_queue');
          await db.runAsync('DELETE FROM message_overrides');
          await db.runAsync('DELETE FROM media_blobs');
        });
      } catch {
        // ignore
      }
    },
  };
}
