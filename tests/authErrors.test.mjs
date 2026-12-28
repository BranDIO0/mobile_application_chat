import { test } from 'node:test';
import assert from 'node:assert/strict';

const { getAuthErrorMessage } = await import('../src/utils/authErrors.ts');

test('Bekannte Login-/Registrierungsfehler haben verständliche Texte ohne Code (#137)', () => {
  const msg = getAuthErrorMessage(452, 'Fehler 452: Nutzer existiert bereits – bitte Login verwenden');
  assert.equal(msg, 'Dieses Kürzel ist bereits registriert. Bitte melde dich an.');
  assert.doesNotMatch(msg, /\d{3}/);
});

test('Unbekanntes Kürzel beim Login weist auf die Registrierung hin', () => {
  assert.match(getAuthErrorMessage(454, 'Fehler 454: Unbekannter Nutzer'), /registriere dich/);
});

test('Serverfehler werden ohne Code beschrieben', () => {
  const msg = getAuthErrorMessage(502, 'Serverfehler (502): Der Chat-Server ist derzeit nicht erreichbar.');
  assert.doesNotMatch(msg, /502/);
});

test('Andere Meldungen verlieren nur das Code-Präfix', () => {
  assert.equal(getAuthErrorMessage(458, 'Fehler 458: Ungültige Chat-ID'), 'Ungültige Chat-ID');
  assert.equal(getAuthErrorMessage(418, 'HTTP 418: I am a teapot'), 'I am a teapot');
});

test('Netzwerkfehler ohne Code bleiben unverändert', () => {
  const net = 'Netzwerkfehler: Keine Verbindung zum Chat-Server möglich.';
  assert.equal(getAuthErrorMessage(undefined, net), net);
});
