import { getItemSync, removeItemSync, setItemSync } from './platformStorage';

const REACTION_OVERRIDES_STORAGE_KEY = 'hey_chat_reaction_overrides_v1';
const DELETED_OVERRIDES_STORAGE_KEY = 'hey_chat_deleted_overrides_v1';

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

export function loadReactionOverrides(): ReactionOverridesMap {
  try {
    const raw = getItemSync(REACTION_OVERRIDES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as ReactionOverridesMap) : {};
  } catch {
    return {};
  }
}

export function saveReactionOverrides(overrides: ReactionOverridesMap): void {
  try {
    setItemSync(REACTION_OVERRIDES_STORAGE_KEY, JSON.stringify(overrides));
  } catch {
    // ignore storage quota errors
  }
}

export function loadDeletedOverrides(): DeletedOverridesMap {
  try {
    const raw = getItemSync(DELETED_OVERRIDES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as DeletedOverridesMap) : {};
  } catch {
    return {};
  }
}

export function saveDeletedOverrides(overrides: DeletedOverridesMap): void {
  try {
    setItemSync(DELETED_OVERRIDES_STORAGE_KEY, JSON.stringify(overrides));
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Clears all local message-interaction override caches (called on logout).
 */
export function clearMessageExtrasStorage(): void {
  removeItemSync(REACTION_OVERRIDES_STORAGE_KEY);
  removeItemSync(DELETED_OVERRIDES_STORAGE_KEY);
}
