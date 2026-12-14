import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const PNG = 'data:image/png;base64,iVBORw0KGgo=';
function setup({ cached, fail = false } = {}) {
  const downloads = [], writes = [], keys = [];
  const dependencies = {
    '../api/chatApi': { chatApi: { photoUrl: (id, token) => `photo/${id}/${token}`, fileUrl: (id, token) => `file/${id}/${token}` } },
    './mediaCache': {
      getMediaCacheKey: file => { keys.push(file.photoid ?? file.fileid); return 'stable-id'; },
      getCachedMediaBlob: async () => cached ? { dataUrl: cached } : null,
      putCachedMediaBlob: async (...args) => writes.push(args),
    },
    './mediaDownload': { fetchMediaOnDemand: async args => { downloads.push(args); if (fail) throw new Error('network failed'); return { dataUrl: PNG }; } },
  };
  const exports = {};
  const source = readFileSync(new URL('../src/utils/loadChatImage.ts', import.meta.url), 'utf8');
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText,
    { exports, require: name => { assert.ok(name in dependencies, name); return dependencies[name]; } });
  return { load: exports.loadChatImage, downloads, writes, keys };
}
const file = { name: 'photo.png', size: '10 KB', kind: 'img', photoid: 'p1', url: 'old-token-url' };

test('inline upload is displayed without any download or cache lookup', async () => {
  const s = setup();
  assert.equal(await s.load({ ...file, url: PNG }, 'room', 'token', 'live', false), PNG);
  assert.equal(s.downloads.length + s.keys.length, 0);
});
test('cached photo remains readable offline without a server request', async () => {
  const s = setup({ cached: PNG });
  assert.equal(await s.load(file, 'room', 'token', 'live', true), PNG);
  assert.equal(s.downloads.length, 0);
});
test('cache miss rebuilds photo URL with current token and caches downloaded bytes', async () => {
  const s = setup();
  assert.equal(await s.load(file, 'room', 'new-token', 'live', false), PNG);
  assert.equal(s.downloads[0].serverMediaUrl, 'photo/p1/new-token');
  assert.equal(s.writes[0][0], 'stable-id');
  assert.equal(s.writes[0][3], PNG);
});
test('image carried through file endpoint uses fileid and current token', async () => {
  const s = setup();
  await s.load({ ...file, photoid: undefined, fileid: 'f1' }, 'room', 'new', 'live', false);
  assert.equal(s.downloads[0].serverMediaUrl, 'file/f1/new');
});
test('retry bypasses broken cached data and downloads a fresh image', async () => {
  const s = setup({ cached: 'broken' });
  assert.equal(await s.load(file, 'room', 'token', 'live', false, true), PNG);
  assert.equal(s.downloads.length, 1);
});
test('offline cache miss and failed fetch reject without caching an error response', async () => {
  const offline = setup();
  await assert.rejects(offline.load(file, 'room', 'token', 'live', true), /offline/);
  assert.equal(offline.downloads.length, 0);
  const network = setup({ fail: true });
  await assert.rejects(network.load(file, 'room', 'token', 'live', false), /network/);
  assert.equal(network.writes.length, 0);
});
