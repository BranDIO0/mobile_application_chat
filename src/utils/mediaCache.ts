import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';
import type { FileAtt } from '../data/catalog';
import { getChatDb } from '../storage/chatDb';
import type { MediaBlobRecord } from '../storage/chatDbTypes';
import { LEGACY_KEYS } from '../storage/storageKeys';

export const MEDIA_INDEX_KEY = LEGACY_KEYS.MEDIA_INDEX;
export const MEDIA_BLOB_PREFIX = LEGACY_KEYS.MEDIA_BLOB_PREFIX;

/**
 * WhatsApp / Telegram style media cache limits:
 * - TTL: Evict downloaded media not accessed within the last 14 days
 * - LRU: Keep at most 25 media files or 15 MB total in local storage
 *
 * Storage tier (ADR-003):
 * - Web: stored in IndexedDB (`media_blobs` store in `hey_chat_cache_db`), never `localStorage`
 * - Native: binary payloads stored in `FileSystem.cacheDirectory/hey_media_cache/`,
 *   metadata indexed in SQLite (`media_blobs` table)
 */
export const MEDIA_CACHE_TTL_MS = 14 * 24 * 60 * 60 * 1000;
export const MEDIA_CACHE_MAX_ITEMS = 25;
export const MEDIA_CACHE_MAX_BYTES = 15 * 1024 * 1024;

export type CachedMediaBlob = MediaBlobRecord;

export interface MediaCacheStats {
  count: number;
  totalBytes: number;
  maxItems: number;
  maxBytes: number;
}

const NATIVE_FILE_URI_PREFIX = 'file://';

export function getMediaCacheKey(file: FileAtt, channelId?: string): string {
  if (file.photoid) return `photo::${file.photoid}`;
  if (file.fileid) return `file::${file.fileid}`;
  return `att::${channelId ?? '0'}::${file.name}::${file.size}`;
}

export function getNativeMediaDir(): string | null {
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

async function deleteMediaPayload(record: MediaBlobRecord): Promise<void> {
  if (Platform.OS !== 'web' && record.dataUrl.startsWith(NATIVE_FILE_URI_PREFIX)) {
    await FileSystem.deleteAsync(record.dataUrl, { idempotent: true }).catch(() => {});
  }
  await getChatDb().deleteMediaBlob(record.mediaKey);
}

export async function getCachedMediaBlob(mediaKey: string): Promise<CachedMediaBlob | null> {
  try {
    const db = getChatDb();
    const record = await db.getMediaBlob(mediaKey);
    if (!record) return null;

    if (Date.now() - record.lastAccessedAt > MEDIA_CACHE_TTL_MS) {
      await deleteMediaPayload(record);
      return null;
    }

    let dataUrl = record.dataUrl;
    if (Platform.OS !== 'web' && record.dataUrl.startsWith(NATIVE_FILE_URI_PREFIX)) {
      const info = await FileSystem.getInfoAsync(record.dataUrl);
      if (!info.exists) {
        await db.deleteMediaBlob(mediaKey);
        return null;
      }
      dataUrl = await FileSystem.readAsStringAsync(record.dataUrl);
    }

    if (!dataUrl) {
      await db.deleteMediaBlob(mediaKey);
      return null;
    }

    const now = Date.now();
    await db.putMediaBlob({ ...record, lastAccessedAt: now });

    return {
      ...record,
      dataUrl,
      lastAccessedAt: now,
    };
  } catch {
    return null;
  }
}

export async function putCachedMediaBlob(
  mediaKey: string,
  fileName: string,
  kind: 'img' | 'pdf' | 'audio',
  dataUrl: string,
): Promise<void> {
  try {
    const now = Date.now();
    const sizeBytes = Math.round((dataUrl.length * 3) / 4);
    const nativeDir = await ensureNativeMediaDir();
    let storedPayload = dataUrl;

    if (nativeDir) {
      const fileUri = `${nativeDir}${sanitizeFileKey(mediaKey)}.txt`;
      await FileSystem.writeAsStringAsync(fileUri, dataUrl);
      storedPayload = fileUri;
    }

    await getChatDb().putMediaBlob({
      mediaKey,
      fileName,
      kind,
      dataUrl: storedPayload,
      sizeBytes,
      createdAt: now,
      lastAccessedAt: now,
    });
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
    const all = await getChatDb().listMediaBlobs();
    const now = Date.now();
    const toRemove: MediaBlobRecord[] = [];
    const remaining: MediaBlobRecord[] = [];

    for (const entry of all) {
      if (now - entry.lastAccessedAt > ttlMs) {
        toRemove.push(entry);
      } else {
        remaining.push(entry);
      }
    }

    remaining.sort((a, b) => b.lastAccessedAt - a.lastAccessedAt);

    let totalBytes = 0;
    const kept: MediaBlobRecord[] = [];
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
    return toRemove.length;
  } catch {
    return 0;
  }
}

export async function getMediaCacheStats(): Promise<MediaCacheStats> {
  try {
    const all = await getChatDb().listMediaBlobs();
    const totalBytes = all.reduce((sum, e) => sum + (e.sizeBytes || 0), 0);
    return {
      count: all.length,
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
    const all = await getChatDb().listMediaBlobs();
    return new Set(all.map((e) => e.mediaKey));
  } catch {
    return new Set();
  }
}
