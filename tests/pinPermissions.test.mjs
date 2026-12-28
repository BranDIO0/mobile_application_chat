import { registerHooks } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';

// Quelltext importiert ohne Dateiendung (Metro/TypeScript) → für Node „.ts“ ergänzen.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('.') && !/\.[a-z]+$/i.test(specifier)) {
      return nextResolve(`${specifier}.ts`, context);
    }
    return nextResolve(specifier, context);
  },
});

const { canChangeImportant, isDozentMessage } = await import('../src/utils/pinPermissions.ts');

const dozentMsg = { senderId: 'chkohl', dozent: true };
const studentMsg = { senderId: 'abcdit09', dozent: false };

test('Nachricht mit Dozierenden-Abzeichen oder -Kürzel gilt als Dozenten-Nachricht', () => {
  assert.equal(isDozentMessage(dozentMsg), true);
  assert.equal(isDozentMessage({ senderId: 'chkohl' }), true);
  assert.equal(isDozentMessage(studentMsg), false);
});

test('Studierende können die Markierung einer Dozenten-Nachricht nicht ändern (#134)', () => {
  assert.equal(canChangeImportant(dozentMsg, 'sehiit02', false), false);
});

test('Verfasser:in und andere Dozierende dürfen die Markierung ändern', () => {
  assert.equal(canChangeImportant(dozentMsg, 'chkohl', true), true);
  assert.equal(canChangeImportant(dozentMsg, 'ChKohl', false), true);
  assert.equal(canChangeImportant(dozentMsg, 'mamuel', true), true);
});

test('Admins (ADMIN_USER_IDS) dürfen die Markierung ändern', () => {
  assert.equal(canChangeImportant(dozentMsg, 'jaehit00', false), true);
});

test('Bei Nachrichten von Studierenden bleibt alles wie bisher', () => {
  assert.equal(canChangeImportant(studentMsg, 'sehiit02', false), true);
  assert.equal(canChangeImportant(studentMsg, 'abcdit09', false), true);
});

test('Unbekannte Nachricht (noch nicht geladen) wird nicht blockiert', () => {
  assert.equal(canChangeImportant(undefined, 'sehiit02', false), true);
});

test('Leerer Absender darf keine Dozenten-Markierung ändern', () => {
  assert.equal(canChangeImportant(dozentMsg, '', false), false);
});
