import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const source = readFileSync(new URL('../src/utils/prepareCameraPhoto.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;

// Test the real orchestration with a fake native module, not a native image encoder.
function setup({ base64 = 'iVBORw0KGgo=', renderFails = false, pngResults } = {}) {
  const calls = [];
  let pngIndex = 0;
  const image = {
    saveAsync: async (options) => { calls.push(['save', options]); return options.format === 'jpeg' ? { uri: 'cache://normalized.jpg' } : { uri: `cache://result${pngIndex || ''}.png`, base64: pngResults ? pngResults[Math.min(pngIndex++, pngResults.length - 1)] : base64 }; },
    release: () => calls.push(['releaseImage']),
  };
  const context = {
    resize: (size) => calls.push(['resize', size]),
    renderAsync: async () => { calls.push(['render']); if (renderFails) throw new Error('render failed'); return image; },
    release: () => calls.push(['releaseContext']),
  };
  const exports = {};
  vm.runInNewContext(compiled, {
    exports,
    require: (name) => {
      assert.equal(name, 'expo-image-manipulator');
      return { ImageManipulator: { manipulate: (uri) => { calls.push(['input', uri]); return context; } }, SaveFormat: { PNG: 'png', JPEG: 'jpeg' } };
    },
  });
  return { prepare: exports.prepareCameraPhoto, calls };
}

test('camera JPEG is resized before Base64 PNG generation, and preview uses converted URI', async () => {
  const { prepare, calls } = setup();
  const result = await prepare('file://camera.jpg', 4032, 3024);
  assert.equal(result.uri, 'cache://result.png');
  assert.equal(result.base64DataUrl, 'data:image/png;base64,iVBORw0KGgo=');
  assert.equal(result.sizeBytes, 8);
  assert.equal(JSON.stringify(calls), JSON.stringify([
    ['input', 'file://camera.jpg'], ['resize', { width: 1280 }], ['render'],
    ['save', { format: 'jpeg', compress: 0.95 }],
    ['input', 'cache://normalized.jpg'], ['render'],
    ['save', { format: 'png', base64: true }], ['releaseImage'], ['releaseContext'],
    ['releaseImage'], ['releaseContext'],
  ]));
});

test('portrait camera photo limits height, and small photo is not enlarged', async () => {
  const portrait = setup();
  await portrait.prepare('photo', 3000, 4000);
  assert.equal(JSON.stringify(portrait.calls[1]), JSON.stringify(['resize', { height: 1280 }]));
  const small = setup();
  await small.prepare('photo', 300, 400);
  assert.equal(small.calls.some(([name]) => name === 'resize'), false);
});

test('failed conversion rejects, releases resources, and never returns original JPEG', async () => {
  for (const options of [{ base64: '' }, { renderFails: true }]) {
    const { prepare, calls } = setup(options);
    await assert.rejects(prepare('camera.jpg', 100, 100));
    assert.equal(calls.at(-1)[0], 'releaseContext');
  }
});

test('invalid dimensions reject before loading the native image', async () => {
  const { prepare, calls } = setup();
  await assert.rejects(prepare('photo', 0, 100));
  assert.equal(calls.length, 0);
});


test('oversized PNG is reduced before returning final preview and upload bytes', async () => {
  const large = 'A'.repeat(2800000);
  const small = 'iVBORw0KGgo=';
  const { prepare, calls } = setup({ pngResults: [large, small] });
  const result = await prepare('camera.jpg', 2656, 4032);
  assert.equal(result.sizeBytes, 8);
  assert.equal(result.base64DataUrl, `data:image/png;base64,${small}`);
  assert.equal(result.uri, 'cache://result1.png');
  const resizes = calls.filter(([name]) => name === 'resize');
  assert.equal(resizes.length, 2);
  assert.ok(resizes[1][1].height < 1280);
  assert.equal(calls.filter(([name]) => name === 'input').length, 3);
});

test('PNG that stays oversized rejects after bounded attempts and releases all contexts', async () => {
  const { prepare, calls } = setup({ base64: 'A'.repeat(2800000) });
  await assert.rejects(prepare('camera.jpg', 2656, 4032), /verkleinert/);
  assert.equal(calls.filter(([name]) => name === 'releaseContext').length, 6);
  assert.equal(calls.filter(([name]) => name === 'releaseImage').length, 6);
});


test('selected PNG stays PNG throughout processing to preserve transparency', async () => {
  const { prepare, calls } = setup();
  const result = await prepare('file://transparent.png', 1000, 1000, true);
  assert.equal(result.base64DataUrl, 'data:image/png;base64,iVBORw0KGgo=');
  const saves = calls.filter(([name]) => name === 'save');
  assert.equal(saves.length, 2);
  assert.equal(saves.every(([, options]) => options.format === 'png'), true);
});
