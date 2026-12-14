import type { ServerMode } from '../api/mockServer';
import type { Channel, Invitation, Module } from '../data/catalog';
import type { UserProfile } from '../types';
import {
  getChatDb,
  migrateLegacyChatKvToDb,
  putOutboxItemGuarded,
  saveChatDbSnapshotGuarded,
} from '../storage/chatDb';
import {
  sanitizeChannelsForDb,
  type ChatDbSnapshot,
  type QueuedOutboxRecord,
} from '../storage/chatDbTypes';
import { wipeAllUserDataOnLogout } from '../storage/logoutWipe';
import { KV_USER_KEYS, LEGACY_KEYS } from '../storage/storageKeys';
import {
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
} from './mediaCache';
import {
  hydrateMessageOverridesFromDb,
  loadPinOverrides,
  savePinOverrides,
} from './messageExtrasStorage';
import { getItemSync, removeItemSync, setItemSync } from './platformStorage';

export {
  MEDIA_CACHE_MAX_BYTES,
  MEDIA_CACHE_MAX_ITEMS,
  MEDIA_CACHE_TTL_MS,
  getCachedMediaBlob,
  getMediaCacheKey,
  getMediaCacheStats,
  hydrateMessageOverridesFromDb,
  listCachedMediaKeys,
  loadPinOverrides,
  pruneOldMediaCache,
  putCachedMediaBlob,
  savePinOverrides,
  type CachedMediaBlob,
  type MediaCacheStats,
};

export type CachedChatSnapshot = ChatDbSnapshot;
export type QueuedOutboxItem = QueuedOutboxRecord;

export function buildStorageScopeKey(serverMode: ServerMode, userId: string): string {
  return `${serverMode}::${(userId || 'anon').trim().toLowerCase()}`;
}

/**
 * Tier 3 (Local DB — SQLite nativ / IndexedDB Web):
 * Loads cached chat list, per-chat message histories, modules, invitations, and profiles.
 */
export async function loadCachedChatSnapshot(
  scopeKey: string,
): Promise<CachedChatSnapshot | null> {
  try {
    await migrateLegacyChatKvToDb(scopeKey);
    return await getChatDb().loadSnapshot(scopeKey);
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
    const payload: CachedChatSnapshot = {
      key: scopeKey,
      channels: sanitizeChannelsForDb(channels),
      modules,
      invitations,
      profiles,
      updatedAt: Date.now(),
    };
    await saveChatDbSnapshotGuarded(scopeKey, payload);
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Tier 3 (Local DB — SQLite nativ / IndexedDB Web):
 * Offline outbox queue for messages written without network connectivity.
 */
export async function loadOutboxQueue(scopeKey: string): Promise<QueuedOutboxItem[]> {
  try {
    await migrateLegacyChatKvToDb(scopeKey);
    return await getChatDb().loadOutbox(scopeKey);
  } catch {
    return [];
  }
}

export async function putOutboxItem(item: QueuedOutboxItem): Promise<void> {
  try {
    await putOutboxItemGuarded(item);
  } catch {
    // ignore
  }
}

export async function removeOutboxItem(tempId: string): Promise<void> {
  try {
    await getChatDb().removeOutboxItem(tempId);
  } catch {
    // ignore
  }
}

/**
 * Tier 2b (Key-Value Storage, user-scoped & wiped on logout):
 * Unsent per-room message drafts.
 */
function getDraftsKey(scopeKey: string): string {
  return `${KV_USER_KEYS.DRAFTS_PREFIX}${scopeKey}`;
}

export function loadStoredDrafts(scopeKey = 'default'): Record<string, string> {
  try {
    const scopedRaw = getItemSync(getDraftsKey(scopeKey));
    if (scopedRaw) {
      const parsed = JSON.parse(scopedRaw);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {};
    }
    // One-time migration from legacy unscoped `hey_chat_drafts_v1`
    const legacyRaw = getItemSync(LEGACY_KEYS.DRAFTS_V1);
    if (legacyRaw) {
      const parsed = JSON.parse(legacyRaw);
      removeItemSync(LEGACY_KEYS.DRAFTS_V1);
      if (parsed && typeof parsed === 'object') {
        const drafts = parsed as Record<string, string>;
        setItemSync(getDraftsKey(scopeKey), JSON.stringify(drafts));
        return drafts;
      }
    }
    return {};
  } catch {
    return {};
  }
}

export function saveStoredDrafts(drafts: Record<string, string>, scopeKey = 'default'): void {
  try {
    if (Object.keys(drafts).length === 0) {
      removeItemSync(getDraftsKey(scopeKey));
    } else {
      setItemSync(getDraftsKey(scopeKey), JSON.stringify(drafts));
    }
  } catch {
    // ignore
  }
}

/**
 * Tier 2b (Key-Value Storage, user-scoped & wiped on logout):
 * Last opened channel ID per user/server scope.
 */
export function loadLastActiveChannelId(scopeKey: string): string | null {
  return getItemSync(`${KV_USER_KEYS.LAST_CHANNEL_PREFIX}${scopeKey}`);
}

export function saveLastActiveChannelId(scopeKey: string, channelId: string): void {
  setItemSync(`${KV_USER_KEYS.LAST_CHANNEL_PREFIX}${scopeKey}`, channelId);
}

/**
 * Privacy / Security (AC 3): Wipes all session tokens, local chat database tables/stores,
 * cached media blobs, user-scoped drafts, last-channel pointers, and overrides on logout.
 */
export async function wipeAllLocalChatStorage(): Promise<void> {
  await wipeAllUserDataOnLogout();
}
