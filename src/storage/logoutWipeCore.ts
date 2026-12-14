export interface LogoutWipeDeps {
  bumpGeneration: () => number;
  clearSessionTokens: () => Promise<void>;
  clearDatabase: () => Promise<void>;
  clearInMemoryExtras: () => void;
  getAllKvKeys: () => Promise<string[]>;
  isUserKey: (key: string) => boolean;
  removeKvKeys: (keys: string[]) => Promise<void>;
  clearNativeMediaDir: () => Promise<void>;
}

export interface LogoutWipeResult {
  generation: number;
  removedKvKeys: string[];
}

/**
 * Deterministic privacy wipe executed on logout and account deletion (AC 3 / ADR-003):
 * 1. Bumps the global storage write generation so in-flight DB saves are aborted.
 * 2. Clears all personal session tokens from Secure Storage.
 * 3. Clears all local database tables/stores (chats, messages, outbox, commands, overrides, media).
 * 4. Removes every user-scoped & legacy Key-Value entry (drafts, last channel, muted rooms, displayName)
 *    while preserving non-personal device settings (`hey_settings`, semester config, server mode).
 * 5. Deletes native cached media files.
 */
export async function executeLogoutWipe(deps: LogoutWipeDeps): Promise<LogoutWipeResult> {
  const generation = deps.bumpGeneration();
  deps.clearInMemoryExtras();

  await deps.clearSessionTokens();
  await deps.clearDatabase();

  const allKeys = await deps.getAllKvKeys();
  const removedKvKeys = allKeys.filter((k) => deps.isUserKey(k));
  if (removedKvKeys.length > 0) {
    await deps.removeKvKeys(removedKvKeys);
  }

  await deps.clearNativeMediaDir();

  return { generation, removedKvKeys };
}
