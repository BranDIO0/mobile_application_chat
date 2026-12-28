import { registerHooks } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';

// platformStorage nutzt AsyncStorage/React Native und wird für reine Logik-Tests gemockt.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === './platformStorage') {
      return { shortCircuit: true, url: 'mock:platformStorage' };
    }
    // Quelltext importiert ohne Dateiendung (Metro/TypeScript) → für Node „.ts“ ergänzen.
    if (specifier.startsWith('.') && !/\.[a-z]+$/i.test(specifier)) {
      return nextResolve(`${specifier}.ts`, context);
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url === 'mock:platformStorage') {
      return {
        shortCircuit: true,
        format: 'module',
        source:
          'export const getItemSync = () => null; export const setItemSync = () => {}; export const emitAppEvent = () => {};',
      };
    }
    return nextLoad(url, context);
  },
});

const {
  MAX_CHATNAME_LENGTH,
  buildSubgroupRoomName,
  getStoredNameLength,
  getStoredSubgroupName,
  getSubgroupNameBudget,
} = await import('../src/utils/room/roomNameBuilder.ts');

const mathe = { slug: 'Mathe_1', short: 'Mathe 1' };
const chemie = { slug: 'Chemie_Werkst', short: 'Chemie & Werkst.' };

test('Budget entspricht den freien Zeichen nach dem Präfix', () => {
  // WS26_MOD_Mathe_1_SUBS_ = 22 Zeichen → 8 frei
  assert.equal(getSubgroupNameBudget(mathe, 'Lerngruppe', 'WS26'), 8);
  // WS26_MOD_Chemie_Wer_SUBS_ (Modulkürzel auf 10 gekürzt) = 25 Zeichen → 5 frei
  assert.equal(getSubgroupNameBudget(chemie, 'Lerngruppe', 'WS26'), 5);
});

test('Raumname bleibt innerhalb von 30 Zeichen', () => {
  const raw = buildSubgroupRoomName(mathe, 'Projektteam Webentwicklung', 'Projekt', 'WS26');
  assert.ok(raw.length <= MAX_CHATNAME_LENGTH);
});

test('Gespeicherter Name entspricht dem, was auf dem Server landet (#133)', () => {
  const stored = getStoredSubgroupName(mathe, 'Projektteam Webentwicklung', 'Lerngruppe', 'WS26');
  assert.equal(stored, 'Projektt');
  const raw = buildSubgroupRoomName(mathe, 'Projektteam Webentwicklung', 'Lerngruppe', 'WS26');
  assert.equal(raw, `WS26_MOD_Mathe_1_SUBS_${stored}`);
});

test('Kurze Namen bleiben unverändert, Leerzeichen bleiben lesbar', () => {
  assert.equal(getStoredSubgroupName(mathe, 'Lernen', 'Lerngruppe', 'WS26'), 'Lernen');
  assert.equal(getStoredSubgroupName(mathe, 'Team A', 'Lerngruppe', 'WS26'), 'Team A');
});

test('Umlaute zählen als zwei Zeichen', () => {
  assert.equal(getStoredNameLength('Übung'), 6);
  assert.equal(getStoredNameLength('Team A'), 6);
});
