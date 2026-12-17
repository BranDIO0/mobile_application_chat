import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { getItemSync as getKvItemSync, removeItemAsync as removeKvItemAsync } from '../utils/platformStorage';
import { createSecureStore, type SecureStorageBackend } from './secureStoreCore';
import {
  ALL_SECURE_KEYS,
  ALL_SESSION_TOKEN_KEYS,
  LEGACY_KEYS,
  type SecureStorageKey,
} from './storageKeys';
import {
  getWebSecureItem,
  removeWebSecureItem,
  setWebSecureItem,
} from './webSecureStore';

const platformBackend: SecureStorageBackend = {
  async getItem(key: string): Promise<string | null> {
    if (Platform.OS === 'web') {
      return getWebSecureItem(key);
    }
    try {
      return await SecureStore.getItemAsync(key);
    } catch {
      return null;
    }
  },
  async setItem(key: string, value: string, persistent = true): Promise<void> {
    if (Platform.OS === 'web') {
      await setWebSecureItem(key, value, persistent);
      return;
    }
    if (!persistent) {
      // Non-persistent native sessions stay in memory only and remove any persisted Keychain item
      await SecureStore.deleteItemAsync(key).catch(() => {});
      return;
    }
    await SecureStore.setItemAsync(key, value);
  },
  async removeItem(key: string): Promise<void> {
    if (Platform.OS === 'web') {
      await removeWebSecureItem(key);
      return;
    }
    await SecureStore.deleteItemAsync(key).catch(() => {});
  },
};

const defaultSecureStore = createSecureStore(
  platformBackend,
  {
    getItem: getKvItemSync,
    removeItem: removeKvItemAsync,
  },
  {
    allSecureKeys: ALL_SECURE_KEYS,
    sessionTokenKeys: ALL_SESSION_TOKEN_KEYS,
    legacyTokenKey: LEGACY_KEYS.TOKEN,
  },
);

export function hydrateSecureStorage(): Promise<void> {
  return defaultSecureStore.hydrate();
}

export function getSecureItemSync(key: SecureStorageKey): string | null {
  return defaultSecureStore.getItemSync(key);
}

export function setSecureItem(
  key: SecureStorageKey,
  value: string,
  options?: { persistent?: boolean },
): Promise<void> {
  return defaultSecureStore.setItem(key, value, options);
}

export function removeSecureItem(key: SecureStorageKey): Promise<void> {
  return defaultSecureStore.removeItem(key);
}

export function clearAllSessionTokens(): Promise<void> {
  return defaultSecureStore.clearSessionTokens();
}
