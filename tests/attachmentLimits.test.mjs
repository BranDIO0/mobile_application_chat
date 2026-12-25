import { test } from 'node:test';
import assert from 'node:assert/strict';

const {
  MAX_ATTACHMENT_BYTES,
  getAttachmentSizeError,
  getUploadErrorMessage,
  shouldPrecheckSize,
} = await import('../src/utils/attachmentLimits.ts');

const MB = 1024 * 1024;

test('Limit passt zur Messung auf HSE-Live (#110): 1.5 MB ok, 1.6 MB zu groß', () => {
  assert.equal(MAX_ATTACHMENT_BYTES, 1566720);
  assert.equal(getAttachmentSizeError(1535862), null); // upload_test_1500kb.pdf – kam an
  assert.match(getAttachmentSizeError(1638262), /zu groß/); // upload_test_1600kb.pdf – Abbruch
});

test('Dateien bis zum Limit sind erlaubt', () => {
  assert.equal(getAttachmentSizeError(0), null);
  assert.equal(getAttachmentSizeError(1.2 * MB), null);
  assert.equal(getAttachmentSizeError(MAX_ATTACHMENT_BYTES), null);
});

test('Zu große Dateien liefern eine Meldung mit Größe und Limit', () => {
  assert.equal(getAttachmentSizeError(8.4 * MB), 'Datei ist zu groß (8.4 MB, max. 1.5 MB)');
  assert.equal(getAttachmentSizeError(2 * MB), 'Datei ist zu groß (2 MB, max. 1.5 MB)');
  assert.match(getAttachmentSizeError(MAX_ATTACHMENT_BYTES + 1), /zu groß/);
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

test('Abgebrochener Upload bekommt eine verständliche Meldung', () => {
  const msg = getUploadErrorMessage(new TypeError('fetch failed: The network connection was lost.'));
  assert.match(msg, /Upload abgebrochen/);
  assert.match(msg, /max\. 1\.5 MB/);
  assert.equal(getUploadErrorMessage(new Error('Fehler 460: Keine Berechtigung')), null);
  assert.equal(getUploadErrorMessage(undefined), null);
});
