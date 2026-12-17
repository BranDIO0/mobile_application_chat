import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prepareWebPhotoDataUrl } from '../src/utils/prepareWebPhoto.ts';

const png = 'data:image/png;base64,iVBORw0KGgo=';

// Model browser decoding/canvas boundaries; the test does not claim to render pixels.
function browser(t, { width = 3200, height = 2400, contextMissing = false, decodeFails = false, output = png } = {}) {
  const calls = {};
  class Image {
    naturalWidth = width;
    naturalHeight = height;
    set src(value) {
      calls.source = value;
      queueMicrotask(() => decodeFails ? this.onerror() : this.onload());
    }
  }
  const canvas = {
    getContext: () => contextMissing ? null : { drawImage: (...args) => { calls.draw = args; } },
    toDataURL: (mime) => { calls.mime = mime; return output; },
  };
  for (const [name, value] of Object.entries({ window: { Image }, document: { createElement: () => canvas } })) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true });
    t.after(() => previous
      ? Object.defineProperty(globalThis, name, previous)
      : delete globalThis[name]);
  }
  return { calls, canvas };
}

test('large Web photo exports PNG even when its encoding is larger than the original', async (t) => {
  const { calls, canvas } = browser(t);
  assert.equal(await prepareWebPhotoDataUrl('data:image/jpeg;base64,AA=='), png);
  assert.equal(calls.mime, 'image/png');
  assert.deepEqual([canvas.width, canvas.height], [1280, 960]);
});

test('portrait photo preserves aspect ratio', async (t) => {
  const { canvas } = browser(t, { width: 2400, height: 3200 });
  await prepareWebPhotoDataUrl('photo');
  assert.deepEqual([canvas.width, canvas.height], [960, 1280]);
});

test('small photos are not enlarged and are still exported as PNG', async (t) => {
  const { canvas } = browser(t, { width: 100, height: 80 });
  await prepareWebPhotoDataUrl('photo');
  assert.deepEqual([canvas.width, canvas.height], [100, 80]);
});

test('already-valid PNG within 1280px passes through without canvas re-encoding', async (t) => {
  const { calls } = browser(t, { width: 1000, height: 1000, output: 'data:image/png;base64,ALTERED' });
  assert.equal(await prepareWebPhotoDataUrl(png), png);
  assert.equal(calls.draw, undefined);
  assert.equal(calls.mime, undefined);
});

test('oversized PNG still resizes via canvas', async (t) => {
  const { calls, canvas } = browser(t, { width: 2560, height: 1280 });
  await prepareWebPhotoDataUrl(png);
  assert.equal(calls.mime, 'image/png');
  assert.deepEqual([canvas.width, canvas.height], [1280, 640]);
});

for (const options of [{ decodeFails: true }, { contextMissing: true }, { width: 0 }, { output: 'data:,' }]) {
  test(`invalid photo/export rejects instead of uploading the original: ${JSON.stringify(options)}`, async (t) => {
    browser(t, options);
    await assert.rejects(prepareWebPhotoDataUrl('original-jpeg'));
  });
}
