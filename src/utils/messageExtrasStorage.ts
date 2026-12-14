import { getChatDb, saveOverridesGuarded } from '../storage/chatDb';
import { LEGACY_KEYS } from '../storage/storageKeys';
import { removeItemSync } from './platformStorage';

/**
 * Maps `channelId -> msgId -> emoji -> normalizedUserId -> active`.
 */
export type ReactionOverridesMap = Record<
  string,
  Record<string, Record<string, Record<string, boolean>>>
>;

/**
 * Maps `channelId -> msgId -> true` for locally confirmed/optimistic soft-deletes.
 */
export type DeletedOverridesMap = Record<string, Record<string, boolean>>;

/**
 * Maps `channelId -> msgId -> pinned`.
 */
export type PinOverridesMap = Record<string, Record<string, boolean>>;

let activeOverridesScopeKey = 'default';
let cachedPins: PinOverridesMap = {};
let cachedReactions: ReactionOverridesMap = {};
let cachedDeleted: DeletedOverridesMap = {};

export function setActiveOverridesScope(scopeKey: string): void {
  activeOverridesScopeKey = scopeKey;
}

/**
 * Hydrates pin, reaction, and soft-delete overrides from the local database
 * (SQLite on Native, IndexedDB on Web) into the fast synchronous mirror.
 */
export async function hydrateMessageOverridesFromDb(scopeKey: string): Promise<{
  pins: PinOverridesMap;
  reactions: ReactionOverridesMap;
  deleted: DeletedOverridesMap;
}> {
  activeOverridesScopeKey = scopeKey;
  const db = getChatDb();
  const [pins, reactions, deleted] = await Promise.all([
    db.loadOverrides<PinOverridesMap>(scopeKey, 'pins'),
    db.loadOverrides<ReactionOverridesMap>(scopeKey, 'reactions'),
    db.loadOverrides<DeletedOverridesMap>(scopeKey, 'deleted'),
  ]);
  cachedPins = pins ?? {};
  cachedReactions = reactions ?? {};
  cachedDeleted = deleted ?? {};
  return {
    pins: cachedPins,
    reactions: cachedReactions,
    deleted: cachedDeleted,
  };
}

export function loadPinOverrides(): PinOverridesMap {
  return cachedPins;
}

export function savePinOverrides(overrides: PinOverridesMap, scopeKey = activeOverridesScopeKey): void {
  cachedPins = overrides;
  void saveOverridesGuarded(scopeKey, 'pins', overrides);
}

export function loadReactionOverrides(): ReactionOverridesMap {
  return cachedReactions;
}

export function saveReactionOverrides(
  overrides: ReactionOverridesMap,
  scopeKey = activeOverridesScopeKey,
): void {
  cachedReactions = overrides;
  void saveOverridesGuarded(scopeKey, 'reactions', overrides);
}

export function loadDeletedOverrides(): DeletedOverridesMap {
  return cachedDeleted;
}

export function saveDeletedOverrides(
  overrides: DeletedOverridesMap,
  scopeKey = activeOverridesScopeKey,
): void {
  cachedDeleted = overrides;
  void saveOverridesGuarded(scopeKey, 'deleted', overrides);
}

/**
 * Clears in-memory override mirrors and any legacy KV keys (DB rows are cleared via `chatDb.clearAll()`).
 */
export function clearMessageExtrasStorage(): void {
  cachedPins = {};
  cachedReactions = {};
  cachedDeleted = {};
  removeItemSync(LEGACY_KEYS.PIN_OVERRIDES);
  removeItemSync(LEGACY_KEYS.REACTION_OVERRIDES);
  removeItemSync(LEGACY_KEYS.DELETED_OVERRIDES);
}
