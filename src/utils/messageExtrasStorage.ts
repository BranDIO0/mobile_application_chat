import { getItemSync, removeItemSync, setItemSync } from './platformStorage';

const REACTION_OVERRIDES_STORAGE_KEY = 'hey_chat_reaction_overrides_v1';

/**
 * Maps `channelId -> msgId -> emoji -> normalizedUserId -> active`.
 */
export type ReactionOverridesMap = Record<
  string,
  Record<string, Record<string, Record<string, boolean>>>
>;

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

/**
 * Clears all local message-interaction override caches (called on logout).
 */
export function clearMessageExtrasStorage(): void {
  removeItemSync(REACTION_OVERRIDES_STORAGE_KEY);
}
