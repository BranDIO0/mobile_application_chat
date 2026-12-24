import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

function load(path, dependencies, globals = {}) {
  const exports = {};
  const source = readFileSync(new URL(path, import.meta.url), 'utf8');
  vm.runInNewContext(
    ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText,
    { exports, console: { warn() {} }, require: (name) => { assert.ok(name in dependencies, name); return dependencies[name]; }, ...globals },
  );
  return exports;
}

const loadMediaStore = () => load('../src/api/mock/mockMediaStore.ts', { 'react-native': { Platform: { OS: 'ios' } } });

function fakeBackend({ initial = [], failPut = false } = {}) {
  const disk = new Map(initial);
  return {
    disk,
    loadAll: async () => [...disk.entries()],
    put: async (id, dataUrl) => { if (failPut) throw new Error('QuotaExceededError'); disk.set(id, dataUrl); },
    clear: async () => disk.clear(),
  };
}

const PDF = 'data:application/pdf;base64,' + 'A'.repeat(4_000_000); // ~3 MB PDF as base64

test('large attachment is stored in the backend and readable synchronously', async () => {
  const { createMockMediaStore } = loadMediaStore();
  const backend = fakeBackend();
  const store = createMockMediaStore(backend);
  assert.equal(store.enabled, true);
  await store.put('file_18', PDF);
  assert.equal(store.get('file_18'), PDF);
  assert.equal(backend.disk.get('file_18'), PDF);
});

test('attachments survive a reload via hydrate', async () => {
  const { createMockMediaStore } = loadMediaStore();
  const backend = fakeBackend({ initial: [['file_18', PDF], ['photo_19', 'data:image/png;base64,AAA']] });
  const reloaded = createMockMediaStore(backend);
  assert.equal(reloaded.get('file_18'), undefined);
  await reloaded.hydrate();
  assert.equal(reloaded.get('file_18'), PDF);
  assert.equal(reloaded.get('photo_19'), 'data:image/png;base64,AAA');
});

test('failed write rejects and does not pretend the file was saved', async () => {
  const { createMockMediaStore } = loadMediaStore();
  const store = createMockMediaStore(fakeBackend({ failPut: true }));
  await assert.rejects(store.put('file_20', PDF), /QuotaExceededError/);
  assert.equal(store.get('file_20'), undefined);
});

test('failed hydrate does not crash and can be retried', async () => {
  const { createMockMediaStore } = loadMediaStore();
  let calls = 0;
  const store = createMockMediaStore({
    loadAll: async () => { calls += 1; if (calls === 1) throw new Error('blocked'); return [['file_1', 'x']]; },
    put: async () => {}, clear: async () => {},
  });
  await store.hydrate();
  assert.equal(store.get('file_1'), undefined);
  await store.hydrate();
  assert.equal(store.get('file_1'), 'x');
});

test('without backend (native) the store is disabled and put rejects', async () => {
  const { createMockMediaStore, mockMediaStore } = loadMediaStore();
  const store = createMockMediaStore(null);
  assert.equal(store.enabled, false);
  assert.equal(mockMediaStore.enabled, false); // Platform.OS = ios in this test
  await assert.rejects(store.put('file_1', 'x'));
});

test('clear removes cached and stored attachments', async () => {
  const { createMockMediaStore } = loadMediaStore();
  const backend = fakeBackend();
  const store = createMockMediaStore(backend);
  await store.put('file_1', 'x');
  await store.clear();
  assert.equal(store.get('file_1'), undefined);
  assert.equal(backend.disk.size, 0);
});

function loadPlatformStorage(quotaChars) {
  const ls = new Map();
  const localStorage = {
    get length() { return ls.size; },
    key: (i) => [...ls.keys()][i] ?? null,
    getItem: (k) => (ls.has(k) ? ls.get(k) : null),
    setItem: (k, v) => {
      const used = [...ls.entries()].reduce((n, [key, val]) => n + (key === k ? 0 : key.length + val.length), 0);
      if (used + k.length + v.length > quotaChars) throw new Error('QuotaExceededError');
      ls.set(k, v);
    },
    removeItem: (k) => ls.delete(k),
  };
  const mod = load('../src/utils/platformStorage.ts', {
    '@react-native-async-storage/async-storage': { __esModule: true, default: { setItem: async () => {}, removeItem: async () => {} } },
    'react-native': { Platform: { OS: 'web' } },
  }, { window: { localStorage } });
  return { ...mod, ls };
}

test('trySetItemSync reports localStorage quota errors and keeps the old value', () => {
  const s = loadPlatformStorage(1000);
  assert.equal(s.trySetItemSync('db', 'small'), true);
  assert.equal(s.trySetItemSync('db', 'x'.repeat(5000)), false);
  assert.equal(s.getItemSync('db'), 'small');
  assert.equal(s.ls.get('db'), 'small');
});
