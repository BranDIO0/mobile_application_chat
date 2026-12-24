import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const PDF = 'data:application/pdf;base64,JVBERi0xLjQ=';
function setup({ inline = false, cached = null, offline = false, fail = false, image = false } = {}) {
  const states = [], effects = [], downloads = [], saves = [], shares = [];
  let si = 0, ei = 0, failure = fail;
  const Viewer = 'PdfViewer';
  const file = { name: image ? 'photo.png' : 'notes.pdf', kind: image ? 'img' : 'pdf', size: '234 KB', fileid: 'server-file', ...(inline ? { url: PDF } : {}) };
  const ui = { openFileState: { file, sharedBy: 'Soso', channelId: 'room' }, toast() {} };
  const server = {
    channel: () => ({ name: 'Room' }), moduleOf: () => null,
    loadMediaFromCache: async () => cached, cacheMediaOnDemand: async () => {},
    isMediaCachedLocally: () => Boolean(cached), isOffline: offline,
  };
  const jsx = (type, props) => ({ type, props });
  const dependencies = {
    'react/jsx-runtime': { jsx, jsxs: jsx },
    react: {
      useState: initial => { const i = si++; if (!(i in states)) states[i] = typeof initial === 'function' ? initial() : initial; return [states[i], value => { states[i] = typeof value === 'function' ? value(states[i]) : value; }]; },
      useEffect: (fn, deps) => { const i = ei++; if (!effects[i] || deps.some((d, j) => !Object.is(d, effects[i].deps[j]))) { effects[i]?.cleanup?.(); effects[i] = { deps, cleanup: fn() }; } },
    },
    'react-native': { View: 'View', Image: 'Image', Text: 'Text', ScrollView: 'ScrollView', Platform: { OS: 'ios' }, StyleSheet: { create: x => x } },
    'lucide-react-native': {},
    '../../api/chatApi': { chatApi: { fileUrl: (id, token) => `https://test.invalid/${id}?token=${token}` } },
    '../../components/chat/PdfDocumentPreview': { __esModule: true, default: Viewer },
    '../../components/Layout': {},
    '../../context/AppContext': { useUI: () => ui, useAuthContext: () => ({ token: 'current-session', serverMode: 'live' }), useServerState: () => server },
    '../../theme/theme': { useTheme: () => ({ colors: {}, fs: x => x, radii: {} }) },
    '../../utils/fileToBase64': { inspectDownloadedBase64: () => ({ ok: true, dataUrl: PDF }), resolveMimeType: () => 'application/pdf' },
    '../../utils/mediaDownload': {
      fetchMediaOnDemand: async args => { downloads.push(args); if (failure) throw new Error('test download failed'); return { dataUrl: PDF, localFileUri: 'cache://notes.pdf' }; },
      saveMediaToDevice: async args => { saves.push(args); return {}; },
      shareMediaFile: async args => { shares.push(args); },
    },
    '../../utils/permissions': { PermissionDeniedError: class extends Error {}, openAppSettings: async () => true },
  };
  const exports = {};
  const source = readFileSync(new URL('../src/screens/groups/FileViewScreen.tsx', import.meta.url), 'utf8');
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText,
    { exports, console: { warn() {} }, require: name => { assert.ok(name in dependencies, name); return dependencies[name]; } });
  const render = () => { si = ei = 0; return exports.FileView(); };
  const find = (tree, predicate) => {
    if (!tree || typeof tree !== 'object') return undefined;
    if (predicate(tree)) return tree;
    for (const child of [tree.props?.children].flat(Infinity)) { const match = find(child, predicate); if (match) return match; }
  };
  const settle = async () => { render(); await new Promise(resolve => setImmediate(resolve)); return render(); };
  return { render, settle, downloads, saves, shares, ui, recover: () => { failure = false; },
    viewer: tree => find(tree, node => node.type === Viewer),
    label: (tree, label) => find(tree, node => node.props?.accessibilityLabel === label),
    image: tree => find(tree, node => node.type === 'Image'),
  };
}

test('sent inline PDF opens in the shared viewer without a server fetch', async () => {
  const s = setup({ inline: true }); const tree = await s.settle();
  assert.equal(s.viewer(tree).props.dataUrl, PDF);
  assert.equal(s.downloads.length, 0);
});
test('cached PDF remains viewable offline without fetching', async () => {
  const s = setup({ cached: PDF, offline: true }); const tree = await s.settle();
  assert.equal(s.viewer(tree).props.dataUrl, PDF); assert.equal(s.downloads.length, 0);
});
test('server PDF uses the current token, then save/share receive the same resolved bytes', async () => {
  const s = setup(); const tree = await s.settle();
  assert.equal(s.viewer(tree).props.dataUrl, PDF);
  assert.match(s.downloads[0].serverMediaUrl, /token=current-session/);
  await s.label(tree, 'PDF auf Gerät speichern').props.onPress();
  await s.label(tree, 'PDF teilen').props.onPress();
  assert.equal(s.saves[0].sourceUrl, PDF); assert.equal(s.shares[0].sourceUrl, PDF);
});
test('unavailable PDF has an explicit error and retry loads the viewer', async () => {
  const s = setup({ fail: true }); let tree = await s.settle();
  assert.equal(s.viewer(tree), undefined);
  const retry = s.label(tree, 'PDF erneut laden'); assert.ok(retry);
  s.recover(); retry.props.onPress(); tree = await s.settle();
  assert.equal(s.viewer(tree).props.dataUrl, PDF);
});
test('opening a different PDF does not flash the previous document', async () => {
  const s = setup({ inline: true }); await s.settle();
  s.ui.openFileState = { ...s.ui.openFileState, file: { name: 'next.pdf', kind: 'pdf', fileid: 'next' } };
  assert.equal(s.viewer(s.render()), undefined);
  assert.equal(s.viewer(await s.settle()).props.dataUrl, PDF);
});
test('image attachments keep their existing image preview', async () => {
  const s = setup({ inline: true, image: true }); const tree = await s.settle();
  assert.equal(s.viewer(tree), undefined); assert.ok(s.image(tree));
});
