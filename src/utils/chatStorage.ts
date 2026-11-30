import type { ServerMode } from '../api/mockServer';
import type { Channel, FileAtt, Module } from '../data/catalog';

const DB_NAME = 'hey_chat_db';
const DB_VERSION = 2;
const STORE_CACHE = 'chat_cache';
const STORE_OUTBOX = 'outbox_queue';
const STORE_MEDIA = 'media_blobs';

const DRAFTS_STORAGE_KEY = 'hey_chat_drafts_v1';
const LAST_CHANNEL_KEY_PREFIX = 'hey_last_channel_';
const PIN_OVERRIDES_STORAGE_KEY = 'hey_chat_pin_overrides_v1';

/**
 * WhatsApp / Telegram style media cache limits:
 * - TTL: Evict downloaded media not accessed within the last 14 days
 * - LRU: Keep at most 25 media files or 15 MB total in local IndexedDB storage
 */
export const MEDIA_CACHE_TTL_MS = 14 * 24 * 60 * 60 * 1000;
export const MEDIA_CACHE_MAX_ITEMS = 25;
export const MEDIA_CACHE_MAX_BYTES = 15 * 1024 * 1024;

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
    important?: boolean;
  };
}

export interface CachedMediaBlob {
  mediaKey: string;
  fileName: string;
  kind: 'img' | 'pdf';
  dataUrl: string;
  sizeBytes: number;
  createdAt: number;
  lastAccessedAt: number;
}

export interface MediaCacheStats {
  count: number;
  totalBytes: number;
  maxItems: number;
  maxBytes: number;
}

export function buildStorageScopeKey(serverMode: ServerMode, userId: string): string {
  return `${serverMode}::${(userId || 'anon').trim().toLowerCase()}`;
}

export function getMediaCacheKey(file: FileAtt, channelId?: string): string {
  if (file.photoid) return `photo::${file.photoid}`;
  if (file.fileid) return `file::${file.fileid}`;
  return `att::${channelId ?? '0'}::${file.name}::${file.size}`;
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
        if (!db.objectStoreNames.contains(STORE_MEDIA)) {
          db.createObjectStore(STORE_MEDIA, { keyPath: 'mediaKey' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

/** Reads cached channels (including lightweight message metadata per room) and modules from IndexedDB. */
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

/**
 * Strips heavy inline base64 payloads from message history before saving to `chat_cache`,
 * so `chat_cache` stays tiny (<200 bytes/msg) while actual binary media lives in `media_blobs`.
 */
function stripInlineBase64FromChannels(channels: Channel[]): Channel[] {
  return channels.map((ch) => ({
    ...ch,
    messages: ch.messages.map((m) => {
      if (!m.file) return m;
      const isInlineDataUrl = m.file.url?.startsWith('data:');
      if (!isInlineDataUrl && !m.rawPayload) return m;
      return {
        ...m,
        rawPayload: undefined,
        file: isInlineDataUrl
          ? {
              ...m.file,
              url: undefined,
            }
          : m.file,
      };
    }),
  }));
}

/** Saves current channels (lightweight message metadata) and modules into IndexedDB. */
export async function saveCachedChatSnapshot(
  scopeKey: string,
  channels: Channel[],
  modules: Module[],
): Promise<void> {
  const db = await openChatDb();
  if (!db) return;
  const lightweightChannels = stripInlineBase64FromChannels(channels);
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_CACHE, 'readwrite');
      const store = tx.objectStore(STORE_CACHE);
      const snapshot: CachedChatSnapshot = {
        key: scopeKey,
        channels: lightweightChannels,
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

/**
 * AC 4 & Storage Hygiene: On-demand media cache (`media_blobs`) with automatic LRU & TTL eviction.
 */
export async function getCachedMediaBlob(mediaKey: string): Promise<CachedMediaBlob | null> {
  const db = await openChatDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_MEDIA, 'readwrite');
      const store = tx.objectStore(STORE_MEDIA);
      const req = store.get(mediaKey);
      req.onsuccess = () => {
        const found = req.result as CachedMediaBlob | undefined;
        if (!found) {
          resolve(null);
          return;
        }
        // Check TTL expiration
        if (Date.now() - found.lastAccessedAt > MEDIA_CACHE_TTL_MS) {
          store.delete(mediaKey);
          resolve(null);
          return;
        }
        // Touch LRU timestamp on access
        const updated: CachedMediaBlob = { ...found, lastAccessedAt: Date.now() };
        store.put(updated);
        resolve(updated);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function putCachedMediaBlob(
  mediaKey: string,
  fileName: string,
  kind: 'img' | 'pdf',
  dataUrl: string,
): Promise<void> {
  const db = await openChatDb();
  if (!db) return;
  const now = Date.now();
  const sizeBytes = Math.round((dataUrl.length * 3) / 4);
  const entry: CachedMediaBlob = {
    mediaKey,
    fileName,
    kind,
    dataUrl,
    sizeBytes,
    createdAt: now,
    lastAccessedAt: now,
  };

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_MEDIA, 'readwrite');
      tx.objectStore(STORE_MEDIA).put(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });

  await pruneOldMediaCache();
}

/**
 * Automatically evicts expired (older than 14 days) or excess (beyond 25 items / 15 MB)
 * media blobs in Least-Recently-Used (LRU) order so old images never fill up device storage.
 */
export async function pruneOldMediaCache(forceKeepMaxItems?: number): Promise<number> {
  const db = await openChatDb();
  if (!db) return 0;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_MEDIA, 'readwrite');
      const store = tx.objectStore(STORE_MEDIA);
      const req = store.getAll();
      req.onsuccess = () => {
        const all = ((req.result as CachedMediaBlob[] | undefined) ?? []).sort(
          (a, b) => b.lastAccessedAt - a.lastAccessedAt,
        );
        const now = Date.now();
        const maxItems = forceKeepMaxItems ?? MEDIA_CACHE_MAX_ITEMS;
        let keptCount = 0;
        let keptBytes = 0;
        let evictedCount = 0;

        for (const item of all) {
          const isExpired = now - item.lastAccessedAt > MEDIA_CACHE_TTL_MS;
          const exceedsCount = keptCount >= maxItems;
          const exceedsBytes = keptBytes + item.sizeBytes > MEDIA_CACHE_MAX_BYTES;

          if (isExpired || exceedsCount || exceedsBytes) {
            store.delete(item.mediaKey);
            evictedCount += 1;
          } else {
            keptCount += 1;
            keptBytes += item.sizeBytes;
          }
        }
        tx.oncomplete = () => resolve(evictedCount);
      };
      req.onerror = () => resolve(0);
    } catch {
      resolve(0);
    }
  });
}

export async function getMediaCacheStats(): Promise<MediaCacheStats> {
  const db = await openChatDb();
  if (!db) {
    return {
      count: 0,
      totalBytes: 0,
      maxItems: MEDIA_CACHE_MAX_ITEMS,
      maxBytes: MEDIA_CACHE_MAX_BYTES,
    };
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_MEDIA, 'readonly');
      const req = tx.objectStore(STORE_MEDIA).getAll();
      req.onsuccess = () => {
        const all = (req.result as CachedMediaBlob[] | undefined) ?? [];
        const totalBytes = all.reduce((sum, item) => sum + (item.sizeBytes || 0), 0);
        resolve({
          count: all.length,
          totalBytes,
          maxItems: MEDIA_CACHE_MAX_ITEMS,
          maxBytes: MEDIA_CACHE_MAX_BYTES,
        });
      };
      req.onerror = () =>
        resolve({
          count: 0,
          totalBytes: 0,
          maxItems: MEDIA_CACHE_MAX_ITEMS,
          maxBytes: MEDIA_CACHE_MAX_BYTES,
        });
    } catch {
      resolve({
        count: 0,
        totalBytes: 0,
        maxItems: MEDIA_CACHE_MAX_ITEMS,
        maxBytes: MEDIA_CACHE_MAX_BYTES,
      });
    }
  });
}

export async function listCachedMediaKeys(): Promise<Set<string>> {
  const db = await openChatDb();
  if (!db) return new Set();
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_MEDIA, 'readonly');
      const req = tx.objectStore(STORE_MEDIA).getAllKeys();
      req.onsuccess = () => {
        const keys = (req.result as string[] | undefined) ?? [];
        resolve(new Set(keys.map(String)));
      };
      req.onerror = () => resolve(new Set());
    } catch {
      resolve(new Set());
    }
  });
}

/** Outbox helpers in IndexedDB (for offline queued messages). */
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

export function loadPinOverrides(): Record<string, Record<string, boolean>> {
  try {
    const raw = localStorage.getItem(PIN_OVERRIDES_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, Record<string, boolean>>) : {};
  } catch {
    return {};
  }
}

export function savePinOverrides(overrides: Record<string, Record<string, boolean>>): void {
  try {
    localStorage.setItem(PIN_OVERRIDES_STORAGE_KEY, JSON.stringify(overrides));
  } catch {
    // ignore
  }
}

/**
 * Privacy requirement on Logout:
 * Wipes IndexedDB message cache, outbox queue, media blobs, room drafts, and last active channel state
 * so the next user on the device cannot see any previous conversations or photos.
 */
export async function wipeAllLocalChatStorage(): Promise<void> {
  try {
    localStorage.removeItem(DRAFTS_STORAGE_KEY);
    localStorage.removeItem(PIN_OVERRIDES_STORAGE_KEY);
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
      const tx = db.transaction([STORE_CACHE, STORE_OUTBOX, STORE_MEDIA], 'readwrite');
      tx.objectStore(STORE_CACHE).clear();
      tx.objectStore(STORE_OUTBOX).clear();
      tx.objectStore(STORE_MEDIA).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}
