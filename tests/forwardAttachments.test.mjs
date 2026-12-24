import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

function load(path, dependencies) {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8');
  const exports = {};
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText,
    { exports, atob, require: name => { assert.ok(name in dependencies, name); return dependencies[name]; } });
  return exports;
}
const conversion = load('../src/utils/fileToBase64.ts', {
  'expo-file-system/legacy': {}, 'react-native': { Platform: { OS: 'web' } }, './prepareWebPhoto': {},
});
const PNG = 'data:image/png;base64,iVBORw0KGgo=';
const PDF = 'data:application/pdf;base64,JVBERi0xLjQ=';
function setup({ cached, downloaded = PNG, downloadFails = false, sendFails = false, offline = false } = {}) {
  const downloads = [], sends = [], queued = [], notices = [];
  const source = { id: 'source', chatid: 1, messages: [] };
  const target = { id: 'target', chatid: 2, name: 'Target', messages: [] };
  let channels = [source, target];
  const api = {
    photoUrl: (id, token) => `photo/${id}?token=${token}`,
    fileUrl: (id, token) => `file/${id}?token=${token}`,
    postMessage: async (token, payload) => { sends.push(payload); if (sendFails) throw new Error('network'); },
  };
  const preparation = load('../src/utils/prepareForwardMessage.ts', {
    '../api/chatApi': { chatApi: api }, '../api/mockServer': { getServerMode: () => 'live' },
    './mediaCache': { getMediaCacheKey: () => 'key', getCachedMediaBlob: async () => cached ? { dataUrl: cached } : null },
    './mediaDownload': { fetchMediaOnDemand: async args => { downloads.push(args); if (downloadFails) throw new Error('download failed'); return { dataUrl: downloaded }; } },
    './fileToBase64': conversion, './roomParser': { formatFileSize: size => `${size} B` },
  });
  const { useMessageForwardDelete: createActions } = load('../src/hooks/chat/useMessageForwardDelete.ts', {
    react: { useCallback: fn => fn }, '../../utils/prepareForwardMessage': preparation,
    '../../api/chatApi': { chatApi: api }, '../../api/client': { formatError: err => err.message },
    '../../data/catalog': { isDozentUser: () => false },
    '../../utils/chatStorage': { putOutboxItem: async item => queued.push(item) },
    '../../utils/messageExtrasStorage': {}, '../../utils/offlineCommandQueue': {},
    '../../utils/roomParser': { formatTodayDateKey: () => '2026-12-14' },
    '../../utils/room/messageProtocol': { buildForwardPrefix: () => '[FWD]' },
    './chatHelpers': { formatNowTime: () => '12:00', isNetworkOrOfflineError: err => err.message === 'network' },
  });
  const actions = createActions({ token: 'current', userId: 'user', userRole: 'student', scopeKey: 'scope',
    isOffline: offline, activeChannel: source, channel: id => channels.find(c => c.id === id),
    setChannels: update => { channels = update(channels); }, setOutboxQueue: () => {},
    deletedOverridesRef: { current: {} }, pollMessagesNow: { current: async () => {} }, toast: text => notices.push(text),
  });
  return { forward: messages => actions.forwardMessages('target', messages), downloads, sends, queued, notices,
    messages: () => channels[1].messages };
}
const photo = { id: '1', text: 'caption', file: { name: 'Foto.png', kind: 'img', size: 'old', photoid: 'p1', url: 'old-token-url' } };

test('server photo is downloaded with current token and forwarded with bytes, caption and new attachment metadata', async () => {
  const s = setup();
  assert.equal(await s.forward([photo]), true);
  assert.equal(s.downloads[0].serverMediaUrl, 'photo/p1?token=current');
  assert.equal(s.sends[0].photo, PNG);
  assert.match(s.sends[0].text, /^\[FWD\] \[ATTACHMENT::Foto.png::8 B::img\] caption$/);
  assert.equal(s.messages()[0].file.url, PNG);
  assert.equal(s.messages()[0].file.photoid, undefined);
  assert.equal(s.messages()[0].rawPayload.photo, PNG);
});
test('cached PDF is forwarded as a document, not a filename', async () => {
  const s = setup({ cached: PDF });
  await s.forward([{ id: '2', file: { name: 'Doc.pdf', kind: 'pdf', size: 'old', fileid: 'f1' } }]);
  assert.equal(s.downloads.length, 0);
  assert.equal(s.sends[0].file, PDF);
  assert.equal(s.sends[0].photo, undefined);
  assert.match(s.sends[0].text, /ATTACHMENT::Doc.pdf/);
});
test('offline inline image queues complete bytes without fetching or posting', async () => {
  const s = setup({ offline: true });
  await s.forward([{ ...photo, rawPayload: { photo: PNG } }]);
  assert.equal(s.queued[0].payload.photo, PNG);
  assert.equal(s.queued[0].file.url, PNG);
  assert.equal(s.downloads.length + s.sends.length, 0);
});
test('network failure retains complete attachment for outbox retry', async () => {
  const s = setup({ cached: PNG, sendFails: true });
  await s.forward([photo]);
  assert.equal(s.queued[0].payload.photo, PNG);
});
test('unavailable file never sends filename alone or inserts a ghost attachment', async () => {
  for (const options of [{ downloadFails: true }, { offline: true }]) {
    const s = setup(options);
    assert.equal(await s.forward([photo]), false);
    assert.equal(s.sends.length + s.queued.length + s.messages().length, 0);
    assert.equal(s.notices.length, 1);
  }
});
test('text-only, deleted and multi-selection retain expected forwarding behavior', async () => {
  const s = setup({ cached: PNG });
  await s.forward([{ id: '3', text: 'hello' }, { ...photo, deleted: true }, photo]);
  assert.equal(s.sends.length, 2);
  assert.equal(s.sends[0].text, '[FWD] hello');
  assert.equal(s.sends[0].photo, undefined);
  assert.equal(s.sends[1].photo, PNG);
});
test('legacy JPEG uses file field, never the PNG-only photo field', async () => {
  const jpeg = 'data:image/jpeg;base64,/9j/AAAA';
  const s = setup({ cached: jpeg });
  await s.forward([photo]);
  assert.equal(s.sends[0].file, jpeg);
  assert.equal(s.sends[0].photo, undefined);
});
