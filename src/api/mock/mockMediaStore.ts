import { Platform } from 'react-native';

/**
 * Speicher für Anhänge (Fotos/Dateien als Data-URL) des Mock-Servers.
 *
 * Im Browser liegen sie in IndexedDB statt in der localStorage-Mock-DB: localStorage fasst
 * nur ca. 5 Mio. Zeichen, ein 3-MB-PDF hat als Base64 schon ~4 Mio. – der Speicherfehler
 * wurde bisher still verschluckt und die Datei war nach dem Neuladen weg (#87).
 *
 * Lesen bleibt synchron (chatApi.fileUrl/photoUrl), deshalb wird beim App-Start alles in
 * einen In-Memory-Cache geladen. Auf iOS/Android bleibt es beim bisherigen Verhalten
 * (Anhänge in der Mock-DB), dort gibt es keinen Backend-Speicher.
 */
export interface MockMediaBackend {
  loadAll(): Promise<Array<[string, string]>>;
  put(id: string, dataUrl: string): Promise<void>;
  clear(): Promise<void>;
}

export interface MockMediaStore {
  /** Gibt es einen Speicher außerhalb der Mock-DB (nur Web mit IndexedDB)? */
  readonly enabled: boolean;
  hydrate(): Promise<void>;
  get(id: string): string | undefined;
  /** Speichert dauerhaft; wirft bei Fehler, der Cache bleibt dann unverändert. */
  put(id: string, dataUrl: string): Promise<void>;
  clear(): Promise<void>;
}

export function createMockMediaStore(backend: MockMediaBackend | null): MockMediaStore {
  const cache = new Map<string, string>();
  let hydratePromise: Promise<void> | null = null;

  return {
    enabled: backend !== null,
    hydrate() {
      if (!backend) return Promise.resolve();
      if (!hydratePromise) {
        hydratePromise = backend
          .loadAll()
          .then((entries) => {
            for (const [id, dataUrl] of entries) cache.set(id, dataUrl);
          })
          .catch((err: unknown) => {
            hydratePromise = null;
            console.warn('[HEy! Mock] Anhänge konnten nicht geladen werden:', err);
          });
      }
      return hydratePromise;
    },
    get(id) {
      return cache.get(id);
    },
    async put(id, dataUrl) {
      if (!backend) throw new Error('Kein Speicher für Mock-Anhänge verfügbar');
      await backend.put(id, dataUrl);
      cache.set(id, dataUrl);
    },
    async clear() {
      cache.clear();
      if (backend) await backend.clear();
    },
  };
}

const IDB_NAME = 'hey_mock_server_media';
const IDB_STORE = 'media';

function requestToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB-Fehler'));
  });
}

export function createIndexedDbMockMediaBackend(idb: IDBFactory): MockMediaBackend {
  let dbPromise: Promise<IDBDatabase> | null = null;
  const open = () => {
    if (!dbPromise) {
      const req = idb.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(IDB_STORE)) {
          req.result.createObjectStore(IDB_STORE);
        }
      };
      dbPromise = requestToPromise(req).catch((err: unknown) => {
        dbPromise = null;
        throw err;
      });
    }
    return dbPromise;
  };
  const write = async (fn: (store: IDBObjectStore) => void) => {
    const db = await open();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      fn(tx.objectStore(IDB_STORE));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB-Fehler'));
      tx.onabort = () => reject(tx.error ?? new Error('IndexedDB-Schreibvorgang abgebrochen'));
    });
  };

  return {
    async loadAll() {
      const db = await open();
      const store = db.transaction(IDB_STORE, 'readonly').objectStore(IDB_STORE);
      const [keys, values] = await Promise.all([
        requestToPromise(store.getAllKeys()),
        requestToPromise(store.getAll()),
      ]);
      return keys.map((key, i) => [String(key), String(values[i])] as [string, string]);
    },
    put: (id, dataUrl) => write((store) => store.put(dataUrl, id)),
    clear: () => write((store) => store.clear()),
  };
}

function resolveDefaultBackend(): MockMediaBackend | null {
  if (Platform.OS !== 'web' || typeof indexedDB === 'undefined') return null;
  return createIndexedDbMockMediaBackend(indexedDB);
}

export const mockMediaStore = createMockMediaStore(resolveDefaultBackend());
