import { test } from 'node:test';
import assert from 'node:assert/strict';

const {
  MAX_ATTACHMENT_BYTES,
  getAttachmentSizeError,
  shouldPrecheckSize,
} = await import('../src/utils/attachmentLimits.ts');

const MB = 1024 * 1024;

test('Limit liegt bei 5 MB', () => {
  assert.equal(MAX_ATTACHMENT_BYTES, 5 * MB);
});

test('Dateien bis zum Limit sind erlaubt', () => {
  assert.equal(getAttachmentSizeError(0), null);
  assert.equal(getAttachmentSizeError(2.9 * MB), null);
  assert.equal(getAttachmentSizeError(5 * MB), null);
});

test('Zu große Dateien liefern eine Meldung mit Größe und Limit', () => {
  assert.equal(getAttachmentSizeError(8.4 * MB), 'Datei ist zu groß (8.4 MB, max. 5 MB)');
  assert.equal(getAttachmentSizeError(6 * MB), 'Datei ist zu groß (6 MB, max. 5 MB)');
  assert.match(getAttachmentSizeError(5 * MB + 1), /zu groß/);
});

test('Unbekannte Größe wird nicht vorab abgelehnt', () => {
  assert.equal(getAttachmentSizeError(undefined), null);
  assert.equal(getAttachmentSizeError(null), null);
  assert.equal(getAttachmentSizeError(Number.NaN), null);
});

test('Bilder werden nicht vorab geprüft (werden verkleinert), Dokumente schon', () => {
  assert.equal(shouldPrecheckSize('image/jpeg', 'foto.jpg'), false);
  assert.equal(shouldPrecheckSize('', 'IMG_8526.heic'), false);
  assert.equal(shouldPrecheckSize('application/octet-stream', 'scan.PNG'), false);
  assert.equal(shouldPrecheckSize('application/pdf', 'skript.pdf'), true);
  assert.equal(shouldPrecheckSize('', 'skript.pdf'), true);
});
