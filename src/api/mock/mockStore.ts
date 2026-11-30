import { emitAppEvent, getItemSync, removeItemSync, setItemSync } from '../../utils/platformStorage';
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

export function saveMockDb(db: MockDb): void {
  try {
    setItemSync(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // ignore storage quota errors
  }
}

export function resetMockDb(): void {
  removeItemSync(STORAGE_KEY);
}

export function getMockPhotoUrl(photoid: string): string {
  const db = loadMockDb();
  return db.photos[photoid] ?? '';
}

export function getMockFileUrl(fileid: string): string {
  const db = loadMockDb();
  return db.files[fileid] ?? '#';
}
