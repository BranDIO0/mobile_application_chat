import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import { getNativeMediaDir } from '../utils/mediaCache';
import { clearMessageExtrasStorage } from '../utils/messageExtrasStorage';
import { clearModuleFacultyOverrides } from '../utils/moduleFacultyStorage';
import { getAllKeysSync, removeItemAsync } from '../utils/platformStorage';
import { getChatDb, resetMigrationTracking } from './chatDb';
import { executeLogoutWipe, type LogoutWipeResult } from './logoutWipeCore';
import { clearAllSessionTokens } from './secureStorage';
import { bumpStorageGeneration } from './storageGeneration';
import { isUserScopedOrLegacyKvKey } from './storageKeys';

/**
 * Production privacy wipe wired to Secure Storage, SQLite/IndexedDB, Key-Value storage,
 * and native FileSystem media cache.
 */
export async function wipeAllUserDataOnLogout(): Promise<LogoutWipeResult> {
  return executeLogoutWipe({
    bumpGeneration: bumpStorageGeneration,
    clearSessionTokens: clearAllSessionTokens,
    clearDatabase: () => getChatDb().clearAll(),
    clearInMemoryExtras: () => {
      clearMessageExtrasStorage();
      clearModuleFacultyOverrides();
      resetMigrationTracking();
    },
    getAllKvKeys: async () => {
      const keys = new Set<string>(getAllKeysSync());
      try {
        const asyncKeys = await AsyncStorage.getAllKeys();
        for (const k of asyncKeys) keys.add(k);
      } catch {
        // ignore AsyncStorage errors
      }
      return Array.from(keys);
    },
    isUserKey: isUserScopedOrLegacyKvKey,
    removeKvKeys: async (keys) => {
      for (const key of keys) {
        await removeItemAsync(key);
      }
      try {
        await AsyncStorage.multiRemove(keys);
      } catch {
        // ignore
      }
    },
    clearNativeMediaDir: async () => {
      const nativeDir = getNativeMediaDir();
      if (nativeDir) {
        await FileSystem.deleteAsync(nativeDir, { idempotent: true }).catch(() => {});
      }
    },
  });
}
