import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

function setup({ os = 'ios', openSettingsFails = false } = {}) {
  const calls = [];
  const reactNative = {
    Platform: { OS: os },
    Linking: {
      openSettings: async () => {
        calls.push('openSettings');
        if (openSettingsFails) throw new Error('not supported');
      },
    },
  };
  const exports = {};
  const source = readFileSync(new URL('../src/utils/permissions.ts', import.meta.url), 'utf8');
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText,
    { exports, require: name => { assert.equal(name, 'react-native'); return reactNative; } });
  return { ...exports, calls };
}

test('granted permission is reported as granted', () => {
  const { getPermissionState } = setup();
  assert.equal(getPermissionState({ granted: true, canAskAgain: true, status: 'granted' }), 'granted');
});

test('first request or soft denial can still show the system dialog', () => {
  const { getPermissionState } = setup();
  assert.equal(getPermissionState(null), 'askable');
  assert.equal(getPermissionState({ granted: false, canAskAgain: true, status: 'undetermined' }), 'askable');
  assert.equal(getPermissionState({ granted: false, canAskAgain: true, status: 'denied' }, 'android'), 'askable');
});

test('permanently denied permission (canAskAgain false) is blocked on iOS and Android', () => {
  const { getPermissionState } = setup();
  assert.equal(getPermissionState({ granted: false, canAskAgain: false, status: 'denied' }, 'ios'), 'blocked');
  assert.equal(getPermissionState({ granted: false, canAskAgain: false, status: 'denied' }, 'android'), 'blocked');
});

test('browser denial is blocked although expo-camera reports canAskAgain on web', () => {
  const { getPermissionState } = setup({ os: 'web' });
  assert.equal(getPermissionState({ granted: false, canAskAgain: true, status: 'denied' }), 'blocked');
  assert.equal(getPermissionState({ granted: false, canAskAgain: true, status: 'undetermined' }), 'askable');
});

test('settings can be opened on native platforms only', () => {
  const { canOpenAppSettings } = setup();
  assert.equal(canOpenAppSettings('ios'), true);
  assert.equal(canOpenAppSettings('android'), true);
  assert.equal(canOpenAppSettings('web'), false);
});

test('openAppSettings calls Linking.openSettings on native', async () => {
  const s = setup({ os: 'ios' });
  assert.equal(await s.openAppSettings(), true);
  assert.deepEqual(s.calls, ['openSettings']);
});

test('openAppSettings reports failure instead of throwing', async () => {
  const s = setup({ os: 'android', openSettingsFails: true });
  assert.equal(await s.openAppSettings(), false);
});

test('openAppSettings does nothing on web', async () => {
  const s = setup({ os: 'web' });
  assert.equal(await s.openAppSettings(), false);
  assert.deepEqual(s.calls, []);
});

test('PermissionDeniedError carries canAskAgain for callers', () => {
  const { PermissionDeniedError } = setup();
  const err = new PermissionDeniedError('nope', false);
  assert.equal(Object.prototype.toString.call(err), '[object Error]');
  assert.equal(err.name, 'PermissionDeniedError');
  assert.equal(err.message, 'nope');
  assert.equal(err.canAskAgain, false);
});
