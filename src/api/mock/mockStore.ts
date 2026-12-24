import {
  emitAppEvent,
  getItemSync,
  removeItemSync,
  setItemSync,
  trySetItemSync,
} from '../../utils/platformStorage';
import { mockMediaStore } from './mockMediaStore';
import { createInitialMockDb, type MockDb } from './mockSeed';

const STORAGE_KEY = 'hse_chat_mock_db_v2';
const MODE_KEY = 'hse_chat_use_mock';
const SERVER_MODE_KEY = 'hse_chat_server_mode';

export type ServerMode = 'live' | 'backup' | 'mock';

export function getServerMode(): ServerMode {
  const saved = getItemSync(SERVER_MODE_KEY);
  if (saved === 'live' || saved === 'backup' || saved === 'mock') {
    return saved;
  }
  const legacyMock = getItemSync(MODE_KEY);
  if (legacyMock === 'true') return 'mock';
  return 'live';
}

export function setServerModeStore(mode: ServerMode): void {
  setItemSync(SERVER_MODE_KEY, mode);
  setItemSync(MODE_KEY, mode === 'mock' ? 'true' : 'false');
  emitAppEvent('hse-mock-mode-change');
}

export function isMockModeEnabled(): boolean {
  return getServerMode() === 'mock';
}

export function loadMockDb(): MockDb {
  try {
    const raw = getItemSync(STORAGE_KEY);
    if (!raw) {
      const init = createInitialMockDb();
      setItemSync(STORAGE_KEY, JSON.stringify(init));
      return init;
    }
    return JSON.parse(raw) as MockDb;
  } catch {
    return createInitialMockDb();
  }
}

/** Speichert die Mock-DB. `false`, wenn der Speicher voll ist (dann bleibt der alte Stand). */
export function saveMockDb(db: MockDb): boolean {
  try {
    if (trySetItemSync(STORAGE_KEY, JSON.stringify(db))) return true;
  } catch {
    // z. B. JSON-Fehler – unten melden
  }
  console.warn('[HEy! Mock] Mock-DB konnte nicht gespeichert werden (Speicher voll?).');
  return false;
}

export function resetMockDb(): void {
  removeItemSync(STORAGE_KEY);
  void mockMediaStore.clear().catch(() => {});
}

/**
 * Speichert einen Anhang des Mock-Servers. Im Browser in IndexedDB (siehe mockMediaStore),
 * sonst wie bisher in der Mock-DB. Wirft, wenn er nicht dauerhaft gespeichert werden kann.
 */
export async function putMockMedia(
  db: MockDb,
  kind: 'photos' | 'files',
  id: string,
  dataUrl: string,
): Promise<void> {
  if (mockMediaStore.enabled) {
    await mockMediaStore.put(id, dataUrl);
    return;
  }
  db[kind][id] = dataUrl;
}

/**
 * Lädt die Mock-Anhänge beim App-Start in den Speicher und zieht Anhänge, die noch in der
 * localStorage-Mock-DB liegen (ältere Versionen), nach IndexedDB um. Das gibt Platz frei.
 */
export async function hydrateMockMedia(): Promise<void> {
  if (!mockMediaStore.enabled) return;
  await mockMediaStore.hydrate();

  const raw = getItemSync(STORAGE_KEY);
  if (!raw) return;
  let db: MockDb;
  try {
    db = JSON.parse(raw) as MockDb;
  } catch {
    return;
  }
  let moved = 0;
  for (const kind of ['photos', 'files'] as const) {
    for (const [id, dataUrl] of Object.entries(db[kind] ?? {})) {
      try {
        await mockMediaStore.put(id, dataUrl);
        delete db[kind][id];
        moved += 1;
      } catch {
        // bleibt in der Mock-DB und ist weiter lesbar
      }
    }
  }
  if (moved > 0) saveMockDb(db);
}

export function getMockPhotoUrl(photoid: string): string {
  return mockMediaStore.get(photoid) ?? loadMockDb().photos[photoid] ?? '';
}

export function getMockFileUrl(fileid: string): string {
  return mockMediaStore.get(fileid) ?? loadMockDb().files[fileid] ?? '#';
}
