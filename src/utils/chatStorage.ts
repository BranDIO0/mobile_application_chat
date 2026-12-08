import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import type { ServerMode } from '../api/mockServer';
import type { Channel, FileAtt, Invitation, Module, ReplyReference } from '../data/catalog';
import type { UserProfile } from '../types';
import {
  MEDIA_BLOB_PREFIX,
  MEDIA_CACHE_MAX_BYTES,
  MEDIA_CACHE_MAX_ITEMS,
  MEDIA_CACHE_TTL_MS,
  MEDIA_INDEX_KEY,
  getCachedMediaBlob,
  getMediaCacheKey,
  getMediaCacheStats,
  getNativeMediaDir,
  listCachedMediaKeys,
  pruneOldMediaCache,
  putCachedMediaBlob,
  type CachedMediaBlob,
  type MediaCacheStats,
} from './mediaCache';
import { clearMessageExtrasStorage } from './messageExtrasStorage';
import { clearModuleFacultyOverrides } from './moduleFacultyStorage';
import { clearAllOfflineCommandQueues } from './offlineCommandQueue';
import { getAllKeysSync, getItemSync, removeItemSync, setItemSync } from './platformStorage';

export {
  MEDIA_CACHE_MAX_BYTES,
  MEDIA_CACHE_MAX_ITEMS,
  MEDIA_CACHE_TTL_MS,
  getCachedMediaBlob,
  getMediaCacheKey,
  getMediaCacheStats,
  listCachedMediaKeys,
  pruneOldMediaCache,
  putCachedMediaBlob,
  type CachedMediaBlob,
  type MediaCacheStats,
};

const CACHE_KEY_PREFIX = 'hey_chat_cache_v2::';
const OUTBOX_KEY_PREFIX = 'hey_chat_outbox_v2::';
const DRAFTS_STORAGE_KEY = 'hey_chat_drafts_v1';
const LAST_CHANNEL_KEY_PREFIX = 'hey_last_channel_';
const PIN_OVERRIDES_STORAGE_KEY = 'hey_chat_pin_overrides_v1';

export interface CachedChatSnapshot {
  key: string;
  channels: Channel[];
  modules: Module[];
  invitations?: Invitation[];
  profiles?: UserProfile[];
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
  replyTo?: ReplyReference;
  payload: {
    text?: string;
    photo?: string;
    file?: string;
    important?: boolean;
  };
}

export function buildStorageScopeKey(serverMode: ServerMode, userId: string): string {
  return `${serverMode}::${(userId || 'anon').trim().toLowerCase()}`;
}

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

export async function saveCachedChatSnapshot(
  scopeKey: string,
  channels: Channel[],
  modules: Module[],
  invitations?: Invitation[],
  profiles?: UserProfile[],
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
      invitations,
      profiles,
      updatedAt: Date.now(),
    };
    await AsyncStorage.setItem(`${CACHE_KEY_PREFIX}${scopeKey}`, JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }
}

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
  clearMessageExtrasStorage();
  clearModuleFacultyOverrides();

  const isChatStorageKey = (k: string) =>
    k.startsWith(LAST_CHANNEL_KEY_PREFIX) ||
    k.startsWith(CACHE_KEY_PREFIX) ||
    k.startsWith(OUTBOX_KEY_PREFIX) ||
    k.startsWith(MEDIA_BLOB_PREFIX) ||
    k === MEDIA_INDEX_KEY ||
    k === DRAFTS_STORAGE_KEY ||
    k === PIN_OVERRIDES_STORAGE_KEY;

  for (const key of getAllKeysSync()) {
    if (isChatStorageKey(key)) removeItemSync(key);
  }

  try {
    const allAsyncKeys = await AsyncStorage.getAllKeys();
    const toDelete = allAsyncKeys.filter(isChatStorageKey);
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
  await clearAllOfflineCommandQueues();
}
