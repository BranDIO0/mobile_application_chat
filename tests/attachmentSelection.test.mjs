import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

// Exercise the real picker handlers and preview callbacks, without a device or server.
function setup({ platform = 'ios', canceled = false, pickedImage = false, documentPreparationFails = false } = {}) {
  const states = [], refs = [], effects = new Set(), sends = [], drafts = [], notices = [];
  let si = 0, ri = 0, ei = 0;
  const attachment = { name: 'Test.pdf', mimeType: 'application/pdf', sizeBytes: 8, base64DataUrl: 'data:application/pdf;base64,JVBERi0xLjQ=' };
  const preparedDocument = pickedImage ? { name: 'photo.png', mimeType: 'image/png', sizeBytes: 8, base64DataUrl: 'data:image/png;base64,PNG' } : attachment;
  const Preview = () => null;
  const jsx = (type, props) => ({ type, props });
  const dependencies = {
    'react/jsx-runtime': { jsx, jsxs: jsx },
    react: {
      useState: initial => { const i = si++; if (!(i in states)) states[i] = initial; return [states[i], value => { states[i] = typeof value === 'function' ? value(states[i]) : value; }]; },
      useRef: initial => { const i = ri++; return refs[i] ??= { current: initial }; },
      useEffect: fn => { const i = ei++; if (!effects.has(i)) { effects.add(i); fn(); } },
      useLayoutEffect: fn => { const i = ei++; if (!effects.has(i)) { effects.add(i); fn(); } },
    },
    'react-native': { Keyboard: { dismiss() {}, addListener: () => ({ remove() {} }) }, BackHandler: { addEventListener: () => ({ remove() {} }) }, useWindowDimensions: () => ({ width: 390, height: 844 }), Platform: { OS: platform }, StyleSheet: { create: x => x } },
    'expo-image-picker': { launchImageLibraryAsync: async () => ({ canceled, assets: [{ uri: 'cache://photo.jpg', width: 400, height: 600, fileName: 'photo.jpg', mimeType: 'image/jpeg' }] }) },
    '../../utils/prepareNativeDocument': { prepareNativeDocument: async () => { if (documentPreparationFails) throw new Error('test conversion failure'); return { attachment: preparedDocument, localUri: pickedImage ? 'cache://prepared.png' : 'cache://Test.pdf' }; } },
    '../../utils/prepareCameraPhoto': { prepareCameraPhoto: async () => ({ uri: 'cache://photo.png', sizeBytes: 8, base64DataUrl: 'data:image/png;base64,PNG' }) },
    'expo-document-picker': { getDocumentAsync: async () => ({ canceled, assets: [{ name: 'Test.pdf', mimeType: 'application/pdf', size: 8, uri: 'cache://Test.pdf' }] }) },
    'expo-audio': { requestRecordingPermissionsAsync: async () => ({ granted: true }) },
    'react-native-safe-area-context': { useSafeAreaInsets: () => ({ bottom: 0 }) },
    'lucide-react-native': {}, '../../theme/theme': { useTheme: () => ({ colors: {}, fs: x => x }) },
    '../../context/AppContext': {
      useServerState: () => ({ getDraft: () => 'draft', setDraft: (...args) => drafts.push(args), attachFile: async (...args) => sends.push(args) }),
      useUI: () => ({ toast: msg => notices.push(msg) }),
    },
    '../../utils/fileToBase64': { pickWebFile: async () => canceled ? null : {}, webFileToAttachment: async () => attachment, uriToBase64DataUrl: async () => attachment.base64DataUrl },
    '../CameraModal': {}, './ReplyPreviewBar': {}, './AttachmentPreviewModal': { AttachmentPreviewModal: Preview },
    './VoiceRecorderBar': { VoiceRecorderBar: () => null },
  };
  const exports = {};
  const source = readFileSync(new URL('../src/components/chat/InputBar.tsx', import.meta.url), 'utf8');
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText,
    { exports, console, require: name => { assert.ok(name in dependencies, name); return dependencies[name]; } });
  const render = () => { si = ri = ei = 0; return exports.InputBar({ channel: { id: 'room', name: 'Room' } }); };
  const find = (tree, predicate) => {
    if (!tree || typeof tree !== 'object') return undefined;
    if (predicate(tree)) return tree;
    const children = tree.props?.children;
    for (const child of Array.isArray(children) ? children : [children]) { const match = find(child, predicate); if (match) return match; }
  };
  return { sends, drafts, notices, attachment, render,
    choose: async (source = 'Dateien auswählen') => {
      const button = find(render(), node => node.props?.accessibilityLabel === 'Anhang auswählen');
      button.props.onPress();
      const menu = find(render(), node => node.props?.accessibilityLabel === 'Anhangauswahl');
      assert.ok(menu);
      assert.equal(find(render(), node => node.props?.accessibilityLabel === 'Anhang auswählen').props.accessibilityState.expanded, true);
      find(menu, node => node.props?.accessibilityLabel === source).props.onPress();
      await new Promise(resolve => setImmediate(resolve));
      assert.equal(find(render(), node => node.props?.accessibilityLabel === 'Anhangauswahl'), undefined);
    },
    preview: () => find(render(), node => node.type === Preview),
  };
}
for (const platform of ['ios', 'web']) {
  test(`${platform}: selection waits for confirmation, then sends caption with the same PDF`, async () => {
    const s = setup({ platform });
    await s.choose();
    assert.equal(s.sends.length, 0);
    const preview = s.preview();
    assert.equal(preview.props.initialCaption, 'draft');
    await preview.props.onSend('caption');
    assert.equal(s.sends.length, 1);
    assert.equal(s.sends[0][0], 'room');
    assert.equal(s.sends[0][1].base64DataUrl, s.attachment.base64DataUrl);
    assert.equal(s.sends[0][2], 'caption');
    assert.equal(s.preview(), undefined);
  });
}
test('canceling preview never uploads or clears the draft', async () => {
  const s = setup(); await s.choose();
  s.preview().props.onClose();
  assert.equal(s.preview(), undefined);
  assert.equal(s.sends.length + s.drafts.length, 0);
});
test('canceling the system picker does not open preview or upload', async () => {
  const s = setup({ canceled: true }); await s.choose();
  assert.equal(s.preview(), undefined);
  assert.equal(s.sends.length + s.notices.length, 0);
});

test('Fotos opens the gallery and previews its prepared PNG before sending', async () => {
  const s = setup();
  await s.choose('Fotos aus der Galerie auswählen');
  assert.equal(s.sends.length, 0);
  const preview = s.preview();
  assert.equal(preview.props.attachment.name, 'photo.png');
  assert.equal(preview.props.attachment.mimeType, 'image/png');
  assert.equal(preview.props.localUri, 'cache://photo.png');
  preview.props.onClose();
  assert.equal(s.sends.length + s.drafts.length, 0);
});

test('Dateien preview and send use the prepared image bytes and URI', async () => {
  const s = setup({ pickedImage: true }); await s.choose();
  const preview = s.preview();
  assert.equal(preview.props.localUri, 'cache://prepared.png');
  assert.equal(preview.props.attachment.name, 'photo.png');
  assert.equal(s.sends.length, 0);
  await preview.props.onSend('image caption');
  assert.equal(s.sends[0][1].base64DataUrl, 'data:image/png;base64,PNG');
  assert.equal(s.sends[0][2], 'image caption');
});
test('Dateien conversion failure does not preview or send the original file', async () => {
  const s = setup({ documentPreparationFails: true }); await s.choose();
  assert.equal(s.preview(), undefined); assert.equal(s.sends.length, 0);
  assert.equal(s.notices.length, 1);
});
