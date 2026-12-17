import type { SecureStorageKey } from './storageKeys';

export interface SecureStorageBackend {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string, persistent?: boolean): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export interface LegacyKvMigrationBridge {
  getItem(key: string): string | null;
  removeItem(key: string): Promise<void>;
}

export interface SecureStoreKeyConfig {
  allSecureKeys: readonly SecureStorageKey[];
  sessionTokenKeys: readonly SecureStorageKey[];
  legacyTokenKey: string;
}

export interface SecureStoreInstance {
  hydrate(): Promise<void>;
  getItemSync(key: SecureStorageKey): string | null;
  setItem(key: SecureStorageKey, value: string, options?: { persistent?: boolean }): Promise<void>;
  removeItem(key: SecureStorageKey): Promise<void>;
  clearSessionTokens(): Promise<void>;
  resetInMemoryCache(): void;
}

/**
 * Pure, testable Secure Storage manager keeping a synchronous in-memory mirror
 * hydrated at app startup and performing one-time migration of legacy plaintext tokens
 * out of Key-Value storage (`localStorage` / `AsyncStorage`).
 */
export function createSecureStore(
  backend: SecureStorageBackend,
  legacyKv: LegacyKvMigrationBridge,
  keys: SecureStoreKeyConfig,
): SecureStoreInstance {
  const memory = new Map<string, string>();
  let hydrated = false;

  const hydrate = async (): Promise<void> => {
    if (hydrated) return;

    // 1. Load all known secure keys from the secure backend
    for (const key of keys.allSecureKeys) {
      try {
        const val = await backend.getItem(key);
        if (val !== null && val !== '') {
          memory.set(key, val);
        }
      } catch {
        // ignore individual read errors
      }
    }

    // 2. One-time migration: move any legacy plaintext tokens out of KV storage
    for (const key of keys.allSecureKeys) {
      const legacyVal = legacyKv.getItem(key);
      if (legacyVal) {
        if (!memory.has(key)) {
          memory.set(key, legacyVal);
          try {
            await backend.setItem(key, legacyVal, true);
          } catch {
            // keep in memory even if backend write fails
          }
        }
        await legacyKv.removeItem(key).catch(() => {});
      }
    }

    // 3. Migrate ancient single-key `token` if present in KV storage
    const ancientToken = legacyKv.getItem(keys.legacyTokenKey);
    if (ancientToken) {
      const targetKey: SecureStorageKey = ancientToken.startsWith('mock_tok_')
        ? 'token_mock'
        : 'token_live';
      if (!memory.has(targetKey)) {
        memory.set(targetKey, ancientToken);
        try {
          await backend.setItem(targetKey, ancientToken, true);
        } catch {
          // ignore
        }
      }
      await legacyKv.removeItem(keys.legacyTokenKey).catch(() => {});
    }

    hydrated = true;
  };

  const getItemSync = (key: SecureStorageKey): string | null => {
    return memory.get(key) ?? null;
  };

  const setItem = async (
    key: SecureStorageKey,
    value: string,
    options?: { persistent?: boolean },
  ): Promise<void> => {
    const persistent = options?.persistent !== false;
    memory.set(key, value);
    // Defensively ensure no plaintext copy remains in KV storage
    await legacyKv.removeItem(key).catch(() => {});
    try {
      await backend.setItem(key, value, persistent);
    } catch {
      // ignore backend write errors
    }
  };

  const removeItem = async (key: SecureStorageKey): Promise<void> => {
    memory.delete(key);
    await legacyKv.removeItem(key).catch(() => {});
    try {
      await backend.removeItem(key);
    } catch {
      // ignore
    }
  };

  const clearSessionTokens = async (): Promise<void> => {
    for (const key of keys.sessionTokenKeys) {
      memory.delete(key);
      await legacyKv.removeItem(key).catch(() => {});
      try {
        await backend.removeItem(key);
      } catch {
        // ignore
      }
    }
    await legacyKv.removeItem(keys.legacyTokenKey).catch(() => {});
  };

  const resetInMemoryCache = (): void => {
    memory.clear();
    hydrated = false;
  };

  return {
    hydrate,
    getItemSync,
    setItem,
    removeItem,
    clearSessionTokens,
    resetInMemoryCache,
  };
}
