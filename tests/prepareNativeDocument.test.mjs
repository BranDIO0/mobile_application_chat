import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

function setup({ decodeFails = false, encodeFails = false } = {}) {
  const calls = [];
  const dependencies = {
    'react-native': { Image: { getSize: async uri => { calls.push(['decode', uri]); if (decodeFails) throw new Error('decode failed'); return { width: 4032, height: 3024 }; } } },
    './prepareCameraPhoto': { prepareCameraPhoto: async (...args) => { calls.push(['encode', ...args]); if (encodeFails) throw new Error('encode failed'); return { uri: 'cache://prepared.png', sizeBytes: 8, base64DataUrl: 'data:image/png;base64,iVBORw0KGgo=' }; } },
    './fileToBase64': { uriToBase64DataUrl: async (...args) => { calls.push(['read', ...args]); return 'data:application/pdf;base64,JVBERi0xLjQ='; } },
  };
  const exports = {};
  const source = readFileSync(new URL('../src/utils/prepareNativeDocument.ts', import.meta.url), 'utf8');
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText,
    { exports, require: name => { assert.ok(name in dependencies, name); return dependencies[name]; } });
  return { prepare: exports.prepareNativeDocument, calls };
}
for (const [name, mimeType] of [['photo.jpg', 'image/jpeg'], ['photo.HEIC', 'application/octet-stream'], ['photo.heif', undefined]]) {
  test(`${name}: picker image becomes PNG using decoded dimensions and the existing Gallery processor`, async () => {
    const s = setup(); const result = await s.prepare({ uri: 'cache://original', name, mimeType, size: 2000000 });
    assert.equal(result.attachment.name, 'photo.png'); assert.equal(result.attachment.mimeType, 'image/png');
    assert.equal(result.attachment.sizeBytes, 8); assert.equal(result.localUri, 'cache://prepared.png');
    assert.equal(result.attachment.base64DataUrl, 'data:image/png;base64,iVBORw0KGgo=');
    assert.equal(JSON.stringify(s.calls), JSON.stringify([['decode', 'cache://original'], ['encode', 'cache://original', 4032, 3024, false]]));
  });
}
test('PNG from Files uses the transparency-preserving encoding path', async () => {
  const s = setup(); await s.prepare({ uri: 'cache://alpha', name: 'transparent.PNG', mimeType: 'application/octet-stream' });
  assert.equal(s.calls[1][4], true);
});
test('PDF bytes, URI, name and known size remain unchanged without image decoding', async () => {
  const s = setup(); const result = await s.prepare({ uri: 'cache://notes.pdf', name: 'notes.pdf', mimeType: 'application/pdf', size: 12345 });
  assert.equal(result.attachment.base64DataUrl, 'data:application/pdf;base64,JVBERi0xLjQ=');
  assert.equal(result.attachment.sizeBytes, 12345); assert.equal(result.attachment.name, 'notes.pdf');
  assert.equal(result.localUri, 'cache://notes.pdf');
  assert.equal(JSON.stringify(s.calls), JSON.stringify([['read', 'cache://notes.pdf', 'application/pdf']]));
});
test('PDF with missing size uses actual Base64 padding when computing byte count', async () => {
  const s = setup(); const result = await s.prepare({ uri: 'cache://notes.pdf', name: 'notes.pdf' });
  assert.equal(result.attachment.sizeBytes, 8);
});
test('failed image decoding or conversion rejects instead of silently sending the original HEIC', async () => {
  for (const options of [{ decodeFails: true }, { encodeFails: true }]) {
    const s = setup(options); await assert.rejects(s.prepare({ uri: 'cache://original.heic', name: 'original.heic' }));
    assert.equal(s.calls.some(([kind]) => kind === 'read'), false);
  }
});
