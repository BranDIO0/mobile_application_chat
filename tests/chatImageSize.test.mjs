import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fitChatImage } from '../src/utils/chatImageSize.ts';

test('portrait and landscape previews keep their actual proportions within the chat bounds', () => {
  for (const [width, height] of [[2656, 4032], [4032, 2656], [500, 5000], [5000, 500]]) {
    const result = fitChatImage(width, height, 240);
    assert.ok(result.width <= 240 && result.height <= 420);
    assert.ok(Math.abs(result.width / result.height - width / height) < 1e-10);
  }
  assert.ok(fitChatImage(2656, 4032, 240).height > 220);
  assert.ok(fitChatImage(4032, 2656, 240).height < 220);
});
test('narrow layouts fit, small images are not enlarged and invalid dimensions reject', () => {
  assert.deepEqual(fitChatImage(50, 80, 240), { width: 50, height: 80 });
  assert.equal(fitChatImage(1000, 1000, 160).width, 160);
  for (const value of [0, -1, NaN, Infinity]) assert.throws(() => fitChatImage(value, 100, 240));
});
