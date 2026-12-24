import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

/**
 * Cross-platform key-value storage + lightweight event bus.
 * Keeps a synchronous in-memory cache hydrated from AsyncStorage on app startup
 * so existing synchronous readers (`getItemSync`) work seamlessly on iOS, Android, and Web.
 */
const memoryStore = new Map<string, string>();
let hydrated = false;

const listeners = new Map<string, Set<() => void>>();

export function emitAppEvent(name: string): void {
  const set = listeners.get(name);
  if (!set) return;
  for (const fn of set) {
    try {
      fn();
    } catch {
      // ignore listener errors
    }
  }
}

export function onAppEvent(name: string, fn: () => void): () => void {
  let set = listeners.get(name);
  if (!set) {
    set = new Set();
    listeners.set(name, set);
  }
  set.add(fn);
  return () => {
    set?.delete(fn);
  };
}

function hasWebLocalStorage(): boolean {
  return Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

export async function hydratePlatformStorage(): Promise<void> {
  if (hydrated) return;
  try {
    if (hasWebLocalStorage()) {
      for (let i = 0; i < window.localStorage.length; i++) {
        const key = window.localStorage.key(i);
        if (key !== null) {
          const val = window.localStorage.getItem(key);
          if (val !== null) memoryStore.set(key, val);
        }
      }
      hydrated = true;
      return;
    }
    const keys = await AsyncStorage.getAllKeys();
    if (keys.length > 0) {
      const entries = await AsyncStorage.multiGet(keys);
      for (const [k, v] of entries) {
        if (v !== null) memoryStore.set(k, v);
      }
    }
  } catch {
    // fallback to empty memory store
  }
  hydrated = true;
}

export function getItemSync(key: string): string | null {
  if (memoryStore.has(key)) {
    return memoryStore.get(key) ?? null;
  }
  if (hasWebLocalStorage()) {
    try {
      const val = window.localStorage.getItem(key);
      if (val !== null) memoryStore.set(key, val);
      return val;
    } catch {
      return null;
    }
  }
  return null;
}

export function setItemSync(key: string, value: string): void {
  memoryStore.set(key, value);
  if (hasWebLocalStorage()) {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // ignore quota errors
    }
  }
  void AsyncStorage.setItem(key, value).catch(() => {});
}

/**
 * Wie `setItemSync`, meldet aber, ob der Wert dauerhaft gespeichert werden konnte
 * (Web: localStorage-Quota von ca. 5 Mio. Zeichen). Bei Fehler bleibt alles unverändert,
 * damit Speicher und In-Memory-Stand nicht auseinanderlaufen.
 */
export function trySetItemSync(key: string, value: string): boolean {
  if (hasWebLocalStorage()) {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      return false;
    }
  }
  memoryStore.set(key, value);
  void AsyncStorage.setItem(key, value).catch(() => {});
  return true;
}

export function removeItemSync(key: string): void {
  memoryStore.delete(key);
  if (hasWebLocalStorage()) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // ignore
    }
  }
  void AsyncStorage.removeItem(key).catch(() => {});
}

export function getAllKeysSync(): string[] {
  const keys = new Set<string>(memoryStore.keys());
  if (hasWebLocalStorage()) {
    try {
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k) keys.add(k);
      }
    } catch {
      // ignore
    }
  }
  return Array.from(keys);
}

export async function setItemAsync(key: string, value: string): Promise<void> {
  memoryStore.set(key, value);
  if (hasWebLocalStorage()) {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // ignore
    }
  }
  try {
    await AsyncStorage.setItem(key, value);
  } catch {
    // ignore
  }
}

export async function removeItemAsync(key: string): Promise<void> {
  memoryStore.delete(key);
  if (hasWebLocalStorage()) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // ignore
    }
  }
  try {
    await AsyncStorage.removeItem(key);
  } catch {
    // ignore
  }
}
