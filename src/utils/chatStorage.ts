import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system';
import { Platform } from 'react-native';
import type { ServerMode } from '../api/mockServer';
import type { Channel, FileAtt, Module } from '../data/catalog';
import {
  getAllKeysSync,
  getItemSync,
  removeItemAsync,
  removeItemSync,
  setItemAsync,
  setItemSync,
} from './platformStorage';

const CACHE_KEY_PREFIX = 'hey_chat_cache_v2::';
const OUTBOX_KEY_PREFIX = 'hey_chat_outbox_v2::';
const MEDIA_INDEX_KEY = 'hey_chat_media_index_v2';
const MEDIA_BLOB_PREFIX = 'hey_chat_media_blob_v2::';

const DRAFTS_STORAGE_KEY = 'hey_chat_drafts_v1';
const LAST_CHANNEL_KEY_PREFIX = 'hey_last_channel_';
const PIN_OVERRIDES_STORAGE_KEY = 'hey_chat_pin_overrides_v1';

/**
 * WhatsApp / Telegram style media cache limits:
 * - TTL: Evict downloaded media not accessed within the last 14 days
 * - LRU: Keep at most 25 media files or 15 MB total in local storage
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

interface MediaIndexEntry {
  mediaKey: string;
  fileName: string;
  kind: 'img' | 'pdf';
  sizeBytes: number;
  createdAt: number;
  lastAccessedAt: number;
  fileUri?: string;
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

function getNativeMediaDir(): string | null {
  if (Platform.OS === 'web' || !FileSystem.cacheDirectory) return null;
  return `${FileSystem.cacheDirectory}hey_media_cache/`;
}

async function ensureNativeMediaDir(): Promise<string | null> {
  const dir = getNativeMediaDir();
  if (!dir) return null;
  try {
    const info = await FileSystem.getInfoAsync(dir);
    if (!info.exists) {
      await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
    }
    return dir;
  } catch {
    return null;
  }
}

function sanitizeFileKey(mediaKey: string): string {
  return mediaKey.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80);
}

/** Reads cached channels (including lightweight message metadata per room) and modules. */
export async function loadCachedChatSnapshot(
  scopeKey: string,
): Promise<CachedChatSnapshot | null> {
  try {
    const raw = await AsyncStorage.getItem(`${CACHE_KEY_PREFIX}${scopeKey}`);
    if (!raw) return null;
    return JSON.parse(raw) as CachedChatSnapshot;
  } catch {
    return null;
  }
}

/** Saves room list & message history locally (keeping at most 120 lightweight messages per room). */
export async function saveCachedChatSnapshot(
  scopeKey: string,
  channels: Channel[],
  modules: Module[],
): Promise<void> {
  try {
    const sanitizedChannels: Channel[] = channels.map((ch) => ({
      ...ch,
      messages: ch.messages.slice(-120).map((m) => ({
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
    const payload: CachedChatSnapshot = {
      key: scopeKey,
      channels: sanitizedChannels,
      modules,
      updatedAt: Date.now(),
    };
    await AsyncStorage.setItem(`${CACHE_KEY_PREFIX}${scopeKey}`, JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }
}

/** Loads all pending offline outbox items for the current user & server mode, sorted FIFO. */
export async function loadOutboxQueue(scopeKey: string): Promise<QueuedOutboxItem[]> {
  try {
    const raw = await AsyncStorage.getItem(`${OUTBOX_KEY_PREFIX}${scopeKey}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as QueuedOutboxItem[];
    return Array.isArray(parsed) ? parsed.sort((a, b) => a.createdAt - b.createdAt) : [];
  } catch {
    return [];
  }
}

export async function putOutboxItem(item: QueuedOutboxItem): Promise<void> {
  try {
    const existing = await loadOutboxQueue(item.scopeKey);
    const next = [...existing.filter((x) => x.tempId !== item.tempId), item];
    await AsyncStorage.setItem(`${OUTBOX_KEY_PREFIX}${item.scopeKey}`, JSON.stringify(next));
  } catch {
    // ignore
  }
}

export async function removeOutboxItem(tempId: string): Promise<void> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const outboxKeys = keys.filter((k) => k.startsWith(OUTBOX_KEY_PREFIX));
    for (const k of outboxKeys) {
      const raw = await AsyncStorage.getItem(k);
      if (!raw) continue;
      const items = JSON.parse(raw) as QueuedOutboxItem[];
      const filtered = items.filter((x) => x.tempId !== tempId);
      if (filtered.length !== items.length) {
        await AsyncStorage.setItem(k, JSON.stringify(filtered));
      }
    }
  } catch {
    // ignore
  }
}

// ── Media Cache (On-demand blobs with 14-day TTL & 25-item / 15-MB LRU hygiene) ──

async function readMediaIndex(): Promise<MediaIndexEntry[]> {
  try {
    const raw = await AsyncStorage.getItem(MEDIA_INDEX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as MediaIndexEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeMediaIndex(entries: MediaIndexEntry[]): Promise<void> {
  try {
    await AsyncStorage.setItem(MEDIA_INDEX_KEY, JSON.stringify(entries));
  } catch {
    // ignore
  }
}

async function deleteMediaPayload(entry: MediaIndexEntry): Promise<void> {
  if (entry.fileUri && Platform.OS !== 'web') {
    await FileSystem.deleteAsync(entry.fileUri, { idempotent: true }).catch(() => {});
  }
  await removeItemAsync(`${MEDIA_BLOB_PREFIX}${entry.mediaKey}`);
}

export async function getCachedMediaBlob(mediaKey: string): Promise<CachedMediaBlob | null> {
  try {
    const index = await readMediaIndex();
    const idx = index.findIndex((e) => e.mediaKey === mediaKey);
    if (idx === -1) return null;
    const entry = index[idx]!;

    if (Date.now() - entry.lastAccessedAt > MEDIA_CACHE_TTL_MS) {
      await deleteMediaPayload(entry);
      index.splice(idx, 1);
      await writeMediaIndex(index);
      return null;
    }

    let dataUrl: string | null = null;
    if (entry.fileUri && Platform.OS !== 'web') {
      const info = await FileSystem.getInfoAsync(entry.fileUri);
      if (info.exists) {
        dataUrl = await FileSystem.readAsStringAsync(entry.fileUri);
      }
    } else {
      dataUrl = await AsyncStorage.getItem(`${MEDIA_BLOB_PREFIX}${mediaKey}`);
    }

    if (!dataUrl) {
      index.splice(idx, 1);
      await writeMediaIndex(index);
      return null;
    }

    const now = Date.now();
    index[idx] = { ...entry, lastAccessedAt: now };
    await writeMediaIndex(index);

    return {
      mediaKey: entry.mediaKey,
      fileName: entry.fileName,
      kind: entry.kind,
      dataUrl,
      sizeBytes: entry.sizeBytes,
      createdAt: entry.createdAt,
      lastAccessedAt: now,
    };
  } catch {
    return null;
  }
}

export async function putCachedMediaBlob(
  mediaKey: string,
  fileName: string,
  kind: 'img' | 'pdf',
  dataUrl: string,
): Promise<void> {
  try {
    const now = Date.now();
    const sizeBytes = Math.round((dataUrl.length * 3) / 4);
    const nativeDir = await ensureNativeMediaDir();
    let fileUri: string | undefined;

    if (nativeDir) {
      fileUri = `${nativeDir}${sanitizeFileKey(mediaKey)}.txt`;
      await FileSystem.writeAsStringAsync(fileUri, dataUrl);
    } else {
      await setItemAsync(`${MEDIA_BLOB_PREFIX}${mediaKey}`, dataUrl);
    }

    const index = await readMediaIndex();
    const filtered = index.filter((e) => e.mediaKey !== mediaKey);
    filtered.push({
      mediaKey,
      fileName,
      kind,
      sizeBytes,
      createdAt: now,
      lastAccessedAt: now,
      fileUri,
    });
    await writeMediaIndex(filtered);
    await pruneOldMediaCache();
  } catch {
    // ignore storage errors
  }
}

export async function pruneOldMediaCache(
  maxItems = MEDIA_CACHE_MAX_ITEMS,
  maxBytes = MEDIA_CACHE_MAX_BYTES,
  ttlMs = MEDIA_CACHE_TTL_MS,
): Promise<number> {
  try {
    const index = await readMediaIndex();
    const now = Date.now();
    const toRemove: MediaIndexEntry[] = [];
    const remaining: MediaIndexEntry[] = [];

    for (const entry of index) {
      if (now - entry.lastAccessedAt > ttlMs) {
        toRemove.push(entry);
      } else {
        remaining.push(entry);
      }
    }

    // Sort newest accessed first
    remaining.sort((a, b) => b.lastAccessedAt - a.lastAccessedAt);

    let totalBytes = 0;
    const kept: MediaIndexEntry[] = [];
    for (const entry of remaining) {
      if (kept.length >= maxItems || totalBytes + entry.sizeBytes > maxBytes) {
        toRemove.push(entry);
      } else {
        kept.push(entry);
        totalBytes += entry.sizeBytes;
      }
    }

    for (const rm of toRemove) {
      await deleteMediaPayload(rm);
    }
    await writeMediaIndex(kept);
    return toRemove.length;
  } catch {
    return 0;
  }
}

export async function getMediaCacheStats(): Promise<MediaCacheStats> {
  try {
    const index = await readMediaIndex();
    const totalBytes = index.reduce((sum, e) => sum + (e.sizeBytes || 0), 0);
    return {
      count: index.length,
      totalBytes,
      maxItems: MEDIA_CACHE_MAX_ITEMS,
      maxBytes: MEDIA_CACHE_MAX_BYTES,
    };
  } catch {
    return {
      count: 0,
      totalBytes: 0,
      maxItems: MEDIA_CACHE_MAX_ITEMS,
      maxBytes: MEDIA_CACHE_MAX_BYTES,
    };
  }
}

export async function listCachedMediaKeys(): Promise<Set<string>> {
  try {
    const index = await readMediaIndex();
    return new Set(index.map((e) => e.mediaKey));
  } catch {
    return new Set();
  }
}

// ── Synchronous Key-Value helpers (backed by platformStorage) ──

export function loadStoredDrafts(): Record<string, string> {
  try {
    const raw = getItemSync(DRAFTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function saveStoredDrafts(drafts: Record<string, string>): void {
  try {
    setItemSync(DRAFTS_STORAGE_KEY, JSON.stringify(drafts));
  } catch {
    // ignore
  }
}

export function loadLastActiveChannelId(scopeKey: string): string | null {
  return getItemSync(`${LAST_CHANNEL_KEY_PREFIX}${scopeKey}`);
}

export function saveLastActiveChannelId(scopeKey: string, channelId: string): void {
  setItemSync(`${LAST_CHANNEL_KEY_PREFIX}${scopeKey}`, channelId);
}

export function loadPinOverrides(): Record<string, Record<string, boolean>> {
  try {
    const raw = getItemSync(PIN_OVERRIDES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object'
      ? (parsed as Record<string, Record<string, boolean>>)
      : {};
  } catch {
    return {};
  }
}

export function savePinOverrides(overrides: Record<string, Record<string, boolean>>): void {
  try {
    setItemSync(PIN_OVERRIDES_STORAGE_KEY, JSON.stringify(overrides));
  } catch {
    // ignore
  }
}

/**
 * Privacy / Security: Wipes all cached chat histories, offline outbox queues,
 * cached media blobs, drafts, and pin overrides on logout.
 */
export async function wipeAllLocalChatStorage(): Promise<void> {
  removeItemSync(DRAFTS_STORAGE_KEY);
  removeItemSync(PIN_OVERRIDES_STORAGE_KEY);

  const syncKeys = getAllKeysSync();
  for (const key of syncKeys) {
    if (
      key.startsWith(LAST_CHANNEL_KEY_PREFIX) ||
      key.startsWith(CACHE_KEY_PREFIX) ||
      key.startsWith(OUTBOX_KEY_PREFIX) ||
      key.startsWith(MEDIA_BLOB_PREFIX) ||
      key === MEDIA_INDEX_KEY
    ) {
      removeItemSync(key);
    }
  }

  try {
    const allAsyncKeys = await AsyncStorage.getAllKeys();
    const toDelete = allAsyncKeys.filter(
      (k) =>
        k.startsWith(LAST_CHANNEL_KEY_PREFIX) ||
        k.startsWith(CACHE_KEY_PREFIX) ||
        k.startsWith(OUTBOX_KEY_PREFIX) ||
        k.startsWith(MEDIA_BLOB_PREFIX) ||
        k === MEDIA_INDEX_KEY ||
        k === DRAFTS_STORAGE_KEY ||
        k === PIN_OVERRIDES_STORAGE_KEY,
    );
    if (toDelete.length > 0) {
      await AsyncStorage.multiRemove(toDelete);
    }
  } catch {
    // ignore
  }

  const nativeDir = getNativeMediaDir();
  if (nativeDir) {
    await FileSystem.deleteAsync(nativeDir, { idempotent: true }).catch(() => {});
  }
}
