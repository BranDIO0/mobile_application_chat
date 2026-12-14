import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';
import type { FileAtt } from '../data/catalog';
import { removeItemAsync, setItemAsync } from './platformStorage';

export const MEDIA_INDEX_KEY = 'hey_chat_media_index_v2';
export const MEDIA_BLOB_PREFIX = 'hey_chat_media_blob_v2::';

/**
 * WhatsApp / Telegram style media cache limits:
 * - TTL: Evict downloaded media not accessed within the last 14 days
 * - LRU: Keep at most 25 media files or 15 MB total in local storage
 */
export const MEDIA_CACHE_TTL_MS = 14 * 24 * 60 * 60 * 1000;
export const MEDIA_CACHE_MAX_ITEMS = 25;
export const MEDIA_CACHE_MAX_BYTES = 15 * 1024 * 1024;

export interface CachedMediaBlob {
  mediaKey: string;
  fileName: string;
  kind: 'img' | 'pdf' | 'audio';
  dataUrl: string;
  sizeBytes: number;
  createdAt: number;
  lastAccessedAt: number;
}

interface MediaIndexEntry {
  mediaKey: string;
  fileName: string;
  kind: 'img' | 'pdf' | 'audio';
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
  kind: 'img' | 'pdf' | 'audio',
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
