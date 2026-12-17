import type { Channel, FileAtt, Invitation, Module, Msg, ReplyReference } from '../data/catalog';
import type { UserProfile } from '../types';

export interface ChatDbSnapshot {
  key: string;
  channels: Channel[];
  modules: Module[];
  invitations?: Invitation[];
  profiles?: UserProfile[];
  updatedAt: number;
}

export interface QueuedOutboxRecord {
  tempId: string;
  scopeKey: string;
  channelId: string;
  chatid: number;
  createdAt: number;
  timeLabel: string;
  text?: string;
  file?: FileAtt;
  replyTo?: ReplyReference;
  payload: {
    text?: string;
    photo?: string;
    file?: string;
    important?: boolean;
  };
}

export interface QueuedCommandRecord {
  id: string;
  scopeKey: string;
  chatid: number;
  text: string;
  createdAt: number;
}

export type MessageOverrideKind = 'pins' | 'reactions' | 'deleted';

export interface MediaBlobRecord {
  mediaKey: string;
  fileName: string;
  kind: 'img' | 'pdf' | 'audio';
  dataUrl: string;
  sizeBytes: number;
  createdAt: number;
  lastAccessedAt: number;
}

/**
 * Platform-neutral local database driver contract:
 * - Native (iOS / Android): implemented with `expo-sqlite` (`chatDbDriver.native.ts`)
 * - Web: implemented with browser `IndexedDB` (`chatDbDriver.web.ts`)
 * - Fallback / Tests: in-memory implementation (`createMemoryChatDbDriver`)
 */
export interface ChatDatabaseDriver {
  readonly backendName: 'sqlite' | 'indexeddb' | 'memory';
  loadSnapshot(scopeKey: string): Promise<ChatDbSnapshot | null>;
  saveSnapshot(scopeKey: string, snapshot: ChatDbSnapshot): Promise<void>;
  loadOutbox(scopeKey: string): Promise<QueuedOutboxRecord[]>;
  putOutboxItem(item: QueuedOutboxRecord): Promise<void>;
  removeOutboxItem(tempId: string): Promise<void>;
  loadCommands(scopeKey: string): Promise<QueuedCommandRecord[]>;
  enqueueCommand(cmd: QueuedCommandRecord): Promise<void>;
  removeCommand(scopeKey: string, id: string): Promise<void>;
  loadOverrides<T>(scopeKey: string, kind: MessageOverrideKind): Promise<T | null>;
  saveOverrides<T>(scopeKey: string, kind: MessageOverrideKind, data: T): Promise<void>;
  getMediaBlob(mediaKey: string): Promise<MediaBlobRecord | null>;
  putMediaBlob(record: MediaBlobRecord): Promise<void>;
  deleteMediaBlob(mediaKey: string): Promise<void>;
  listMediaBlobs(): Promise<MediaBlobRecord[]>;
  clearAll(): Promise<void>;
}

export function sanitizeChannelsForDb(channels: Channel[]): Channel[] {
  return channels.map((ch) => ({
    ...ch,
    messages: ch.messages.slice(-120).map((m: Msg) => ({
      ...m,
      file: m.file
        ? {
            ...m.file,
            url:
              m.file.url && m.file.url.startsWith('data:') && m.file.url.length > 250000
                ? undefined
                : m.file.url,
          }
        : undefined,
    })),
  }));
}

/**
 * In-memory implementation of `ChatDatabaseDriver` used both as graceful fallback
 * (when IndexedDB is unavailable in restricted browser modes) and for automated unit tests.
 */
export function createMemoryChatDbDriver(): ChatDatabaseDriver {
  const snapshots = new Map<string, ChatDbSnapshot>();
  const outbox = new Map<string, QueuedOutboxRecord>();
  const commands = new Map<string, QueuedCommandRecord>();
  const overrides = new Map<string, unknown>();
  const media = new Map<string, MediaBlobRecord>();

  return {
    backendName: 'memory',
    async loadSnapshot(scopeKey) {
      const snap = snapshots.get(scopeKey);
      return snap ? (JSON.parse(JSON.stringify(snap)) as ChatDbSnapshot) : null;
    },
    async saveSnapshot(scopeKey, snapshot) {
      snapshots.set(scopeKey, JSON.parse(JSON.stringify(snapshot)) as ChatDbSnapshot);
    },
    async loadOutbox(scopeKey) {
      return Array.from(outbox.values())
        .filter((i) => i.scopeKey === scopeKey)
        .sort((a, b) => a.createdAt - b.createdAt);
    },
    async putOutboxItem(item) {
      outbox.set(item.tempId, { ...item });
    },
    async removeOutboxItem(tempId) {
      outbox.delete(tempId);
    },
    async loadCommands(scopeKey) {
      return Array.from(commands.values())
        .filter((c) => c.scopeKey === scopeKey)
        .sort((a, b) => a.createdAt - b.createdAt);
    },
    async enqueueCommand(cmd) {
      commands.set(cmd.id, { ...cmd });
    },
    async removeCommand(_scopeKey, id) {
      commands.delete(id);
    },
    async loadOverrides<T>(scopeKey: string, kind: MessageOverrideKind) {
      const val = overrides.get(`${scopeKey}::${kind}`);
      return val !== undefined ? (JSON.parse(JSON.stringify(val)) as T) : null;
    },
    async saveOverrides<T>(scopeKey: string, kind: MessageOverrideKind, data: T) {
      overrides.set(`${scopeKey}::${kind}`, JSON.parse(JSON.stringify(data)));
    },
    async getMediaBlob(mediaKey) {
      return media.get(mediaKey) ?? null;
    },
    async putMediaBlob(record) {
      media.set(record.mediaKey, { ...record });
    },
    async deleteMediaBlob(mediaKey) {
      media.delete(mediaKey);
    },
    async listMediaBlobs() {
      return Array.from(media.values());
    },
    async clearAll() {
      snapshots.clear();
      outbox.clear();
      commands.clear();
      overrides.clear();
      media.clear();
    },
  };
}
