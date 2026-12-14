import AsyncStorage from '@react-native-async-storage/async-storage';
import { getItemSync, removeItemAsync } from '../utils/platformStorage';
import { createPlatformChatDbDriver } from './chatDbDriver';
import {
  type ChatDatabaseDriver,
  type ChatDbSnapshot,
  type MessageOverrideKind,
  type QueuedCommandRecord,
  type QueuedOutboxRecord,
} from './chatDbTypes';
import { getStorageGeneration } from './storageGeneration';
import { LEGACY_KEYS } from './storageKeys';

let activeDriver: ChatDatabaseDriver | null = null;
const migratedScopes = new Set<string>();

export function getChatDb(): ChatDatabaseDriver {
  if (!activeDriver) {
    activeDriver = createPlatformChatDbDriver();
  }
  return activeDriver;
}

/** Allows tests to inject a deterministic driver without touching IndexedDB/SQLite. */
export function setChatDbDriver(driver: ChatDatabaseDriver | null): void {
  activeDriver = driver;
  migratedScopes.clear();
}

/**
 * Generation-guarded snapshot write: if a logout wipe occurred while this async write
 * was scheduled or in flight, the write is silently skipped.
 */
export async function saveChatDbSnapshotGuarded(
  scopeKey: string,
  snapshot: ChatDbSnapshot,
  expectedGeneration = getStorageGeneration(),
): Promise<boolean> {
  if (expectedGeneration !== getStorageGeneration()) return false;
  await getChatDb().saveSnapshot(scopeKey, snapshot);
  if (expectedGeneration !== getStorageGeneration()) {
    await getChatDb().clearAll();
    return false;
  }
  return true;
}

export async function putOutboxItemGuarded(
  item: QueuedOutboxRecord,
  expectedGeneration = getStorageGeneration(),
): Promise<boolean> {
  if (expectedGeneration !== getStorageGeneration()) return false;
  await getChatDb().putOutboxItem(item);
  return expectedGeneration === getStorageGeneration();
}

export async function enqueueCommandGuarded(
  cmd: QueuedCommandRecord,
  expectedGeneration = getStorageGeneration(),
): Promise<boolean> {
  if (expectedGeneration !== getStorageGeneration()) return false;
  await getChatDb().enqueueCommand(cmd);
  return expectedGeneration === getStorageGeneration();
}

export async function saveOverridesGuarded<T>(
  scopeKey: string,
  kind: MessageOverrideKind,
  data: T,
  expectedGeneration = getStorageGeneration(),
): Promise<boolean> {
  if (expectedGeneration !== getStorageGeneration()) return false;
  await getChatDb().saveOverrides(scopeKey, kind, data);
  return expectedGeneration === getStorageGeneration();
}

/**
 * One-time migration from legacy AsyncStorage / localStorage keys (`hey_chat_cache_v2::*`,
 * `hey_chat_outbox_v2::*`, `hey_chat_cmd_queue_v1::*`, legacy override keys) into the
 * structured local database (SQLite on Native, IndexedDB on Web).
 */
export async function migrateLegacyChatKvToDb(scopeKey: string): Promise<void> {
  if (migratedScopes.has(scopeKey)) return;
  migratedScopes.add(scopeKey);
  const db = getChatDb();
  const gen = getStorageGeneration();

  try {
    // 1. Migrate legacy outbox items so no offline unsent messages are lost on upgrade
    const legacyOutboxKey = `${LEGACY_KEYS.OUTBOX_PREFIX}${scopeKey}`;
    const rawOutbox = (await AsyncStorage.getItem(legacyOutboxKey)) ?? getItemSync(legacyOutboxKey);
    if (rawOutbox) {
      const items = JSON.parse(rawOutbox) as QueuedOutboxRecord[];
      if (Array.isArray(items) && gen === getStorageGeneration()) {
        for (const item of items) {
          if (item?.tempId) await db.putOutboxItem(item);
        }
      }
      await removeItemAsync(legacyOutboxKey);
    }

    // 2. Migrate legacy offline control commands
    const legacyCmdKey = `${LEGACY_KEYS.CMD_QUEUE_PREFIX}${scopeKey}`;
    const rawCmd = (await AsyncStorage.getItem(legacyCmdKey)) ?? getItemSync(legacyCmdKey);
    if (rawCmd) {
      const cmds = JSON.parse(rawCmd) as QueuedCommandRecord[];
      if (Array.isArray(cmds) && gen === getStorageGeneration()) {
        for (const cmd of cmds) {
          if (cmd?.id) await db.enqueueCommand(cmd);
        }
      }
      await removeItemAsync(legacyCmdKey);
    }

    // 3. Migrate legacy chat snapshot if DB has none yet, then delete KV blob
    const legacyCacheKey = `${LEGACY_KEYS.CHAT_CACHE_PREFIX}${scopeKey}`;
    const rawCache = (await AsyncStorage.getItem(legacyCacheKey)) ?? getItemSync(legacyCacheKey);
    if (rawCache) {
      const existing = await db.loadSnapshot(scopeKey);
      if (!existing && gen === getStorageGeneration()) {
        const parsed = JSON.parse(rawCache) as ChatDbSnapshot;
        if (parsed && Array.isArray(parsed.channels)) {
          await saveChatDbSnapshotGuarded(scopeKey, parsed, gen);
        }
      }
      await removeItemAsync(legacyCacheKey);
    }

    // 4. Clean up legacy override keys from KV storage
    for (const [legacyKey, kind] of [
      [LEGACY_KEYS.PIN_OVERRIDES, 'pins'],
      [LEGACY_KEYS.REACTION_OVERRIDES, 'reactions'],
      [LEGACY_KEYS.DELETED_OVERRIDES, 'deleted'],
    ] as const) {
      const rawOv = getItemSync(legacyKey);
      if (rawOv) {
        const existingOv = await db.loadOverrides(scopeKey, kind);
        if (!existingOv && gen === getStorageGeneration()) {
          try {
            const parsed = JSON.parse(rawOv);
            if (parsed && typeof parsed === 'object') {
              await saveOverridesGuarded(scopeKey, kind, parsed, gen);
            }
          } catch {
            // ignore malformed legacy override
          }
        }
        await removeItemAsync(legacyKey);
      }
    }
  } catch {
    // ignore migration errors; fresh sync will repopulate DB
  }
}

export function resetMigrationTracking(): void {
  migratedScopes.clear();
}
