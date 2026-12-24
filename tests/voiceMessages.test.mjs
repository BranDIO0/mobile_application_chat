import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

function load(path, dependencies = {}) {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8');
  const exports = {};
  vm.runInNewContext(
    ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
    }).outputText,
    {
      exports,
      atob,
      btoa,
      console,
      require: (name) => {
        assert.ok(name in dependencies, `Missing mock dependency: ${name}`);
        return dependencies[name];
      },
    },
  );
  return exports;
}

const voiceFormatting = load('../src/utils/voiceFormatting.ts');

const conversion = load('../src/utils/fileToBase64.ts', {
  'expo-file-system/legacy': {},
  'react-native': { Platform: { OS: 'web' } },
  './prepareWebPhoto': {},
});

const messageProtocol = load('../src/utils/room/messageProtocol.ts', {});
const messageFormatting = load('../src/utils/messageFormatting.ts', {});

const apiMock = {
  photoUrl: (id, token) => `photo/${id}?token=${token ?? ''}`,
  fileUrl: (id, token) => `file/${id}?token=${token ?? ''}`,
};

const messageParser = load('../src/utils/room/messageParser.ts', {
  '../../api/chatApi': { chatApi: apiMock },
  '../../data/catalog': {
    INITIAL_MODULES: [],
    isDozentUser: () => false,
    unslugifyName: (s) => s,
  },
  '../voiceFormatting': voiceFormatting,
  './messageProtocol': messageProtocol,
  './roomNameBuilder': {
    CUSTOM_REGEX: /^\[CUSTOM::(?<title>[^\]]+)\]/i,
    MOD_REGEX: /^\[MOD::(?<modId>[^\]]+)\]/i,
  },
});

test('voiceFormatting formats durations, extensions, filenames, and byte estimates', () => {
  assert.equal(voiceFormatting.formatAudioDuration(undefined), '0:00');
  assert.equal(voiceFormatting.formatAudioDuration(-5), '0:00');
  assert.equal(voiceFormatting.formatAudioDuration(4.8), '0:04');
  assert.equal(voiceFormatting.formatAudioDuration(65), '1:05');
  assert.equal(voiceFormatting.audioExtensionForMime('audio/mp4'), '.m4a');
  assert.equal(voiceFormatting.audioExtensionForMime('audio/webm;codecs=opus'), '.webm');
  assert.equal(voiceFormatting.audioExtensionForMime('audio/ogg;codecs=opus'), '.ogg');
  assert.equal(voiceFormatting.audioExtensionForMime('audio/mpeg'), '.mp3');
  assert.equal(voiceFormatting.audioExtensionForMime('audio/wav'), '.wav');
  assert.equal(voiceFormatting.buildVoiceFileName('audio/mp4', 12345), 'Sprachnachricht_12345.m4a');
  assert.equal(
    voiceFormatting.estimateBase64DataUrlBytes('data:audio/mp4;base64,QUJDREVGRw=='),
    7,
  );
  assert.equal(voiceFormatting.normalizeMeteringDb(-60), 0);
  assert.equal(voiceFormatting.normalizeMeteringDb(-4), 9);
  const resampled = voiceFormatting.resampleWaveform([0, 9, 0], 5);
  assert.equal(resampled.length, 5);
  assert.equal(resampled[2], 9);
  const encoded = voiceFormatting.encodeWaveform([0, 3, 9, 12, -2]);
  assert.equal(encoded, '03990');
  assert.deepEqual(Array.from(voiceFormatting.decodeWaveform('0124798530')), [0, 1, 2, 4, 7, 9, 8, 5, 3, 0]);
  assert.equal(voiceFormatting.decodeWaveform('bad!'), undefined);
  assert.equal(voiceFormatting.buildFallbackWaveform('room:1', 30).length, 30);
});

test('parseChatMessage parses audio attachments with and without duration or waveform', () => {
  const withWaveform = messageParser.parseChatMessage(
    {
      id: '10',
      userid: 'user1',
      text: '[ATTACHMENT::Sprachnachricht_1.m4a::42 KB::audio::15::0014897310]',
      fileid: 'f-audio-1',
      time: '14:20',
    },
    'user1',
    'tok',
  );
  assert.equal(withWaveform.file.kind, 'audio');
  assert.equal(withWaveform.file.name, 'Sprachnachricht_1.m4a');
  assert.equal(withWaveform.file.size, '42 KB');
  assert.equal(withWaveform.file.durationSec, 15);
  assert.deepEqual(Array.from(withWaveform.file.waveform), [0, 0, 1, 4, 8, 9, 7, 3, 1, 0]);
  assert.equal(withWaveform.file.url, 'file/f-audio-1?token=tok');
  assert.equal(withWaveform.text, undefined);

  const withoutDuration = messageParser.parseChatMessage(
    {
      id: '11',
      userid: 'user2',
      usernick: 'Anna',
      text: '[ATTACHMENT::voice.webm::18 KB::audio]',
      fileid: 'f-audio-2',
      time: '14:21',
    },
    'user1',
    'tok',
  );
  assert.equal(withoutDuration.file.kind, 'audio');
  assert.equal(withoutDuration.file.durationSec, undefined);
  assert.equal(withoutDuration.file.waveform, undefined);
});

test('reply references and copy text label audio messages cleanly', () => {
  const audioMsg = {
    id: '42',
    from: 'Anna',
    time: '12:00',
    file: { name: 'Sprachnachricht_99.m4a', size: '30 KB', kind: 'audio', durationSec: 12 },
  };
  const replyRef = messageProtocol.buildReplyReference(audioMsg);
  assert.equal(replyRef.sender, 'Anna');
  assert.equal(replyRef.snippet, '🎤 Sprachnachricht');
  assert.equal(messageFormatting.getCopyableMessageText(audioMsg), '🎤 Sprachnachricht');
});

test('fileToBase64 handles audio MIME types, codecs parameters, and magic bytes', () => {
  assert.equal(
    conversion.normalizeBase64DataUrl('data:audio/webm;codecs=opus;base64,GkXfoA=='),
    'data:audio/webm;base64,GkXfoA==',
  );
  assert.equal(conversion.resolveMimeType('audio/webm;codecs=opus', 'voice.webm', false), 'audio/webm');
  assert.equal(conversion.resolveMimeType(null, 'Sprachnachricht_1.m4a', false), 'audio/mp4');
  assert.equal(conversion.ensureSafeFileName('voice', 'audio/mp4', false), 'voice.m4a');
  assert.equal(conversion.ensureSafeFileName('voice', 'audio/webm', false), 'voice.webm');

  assert.equal(conversion.inspectDownloadedBase64('GkXfoAAAA', 'application/octet-stream').mime, 'audio/webm');
  assert.equal(conversion.inspectDownloadedBase64('T2dnUwAAA', 'application/octet-stream').mime, 'audio/ogg');
  assert.equal(conversion.inspectDownloadedBase64('SUQzAwAAA', 'application/octet-stream').mime, 'audio/mpeg');

  const wavBase64 = btoa('RIFF\x24\x00\x00\x00WAVEfmt ');
  assert.equal(conversion.inspectDownloadedBase64(wavBase64, 'application/octet-stream').mime, 'audio/wav');

  const webpBase64 = btoa('RIFF\x24\x00\x00\x00WEBPVP8 ');
  assert.equal(conversion.inspectDownloadedBase64(webpBase64, 'application/octet-stream').mime, 'image/webp');

  const m4aBase64 = btoa('\x00\x00\x00\x20ftypM4A \x00\x00\x00\x00');
  assert.equal(conversion.inspectDownloadedBase64(m4aBase64, 'application/octet-stream').mime, 'audio/mp4');
});

test('prepareForwardMessage preserves audio kind, durationSec, and file upload field', async () => {
  const cachedAudio = 'data:audio/mp4;base64,AAAAIGZ0eXBNNEEgAAAA';
  const preparation = load('../src/utils/prepareForwardMessage.ts', {
    '../api/chatApi': { chatApi: apiMock },
    '../api/mockServer': { getServerMode: () => 'live' },
    './mediaCache': {
      getMediaCacheKey: () => 'audio-key',
      getCachedMediaBlob: async () => ({ dataUrl: cachedAudio }),
    },
    './mediaDownload': { fetchMediaOnDemand: async () => { throw new Error('should use cache'); } },
    './fileToBase64': conversion,
    './roomParser': { formatFileSize: (size) => `${size} B` },
  });

  const prepared = await preparation.prepareForwardMessage(
    {
      id: '99',
      from: 'self',
      time: '15:00',
      file: {
        name: 'Sprachnachricht_1.m4a',
        size: '15 B',
        kind: 'audio',
        durationSec: 9,
        waveform: [0, 2, 7, 9, 4, 1, 0, 3],
        fileid: 'f99',
      },
    },
    'source-room',
    'tok',
    false,
  );

  assert.equal(prepared.photo, undefined);
  assert.equal(prepared.document, cachedAudio);
  assert.equal(prepared.text, '[ATTACHMENT::Sprachnachricht_1.m4a::15 B::audio::9::02794103]');
  assert.equal(prepared.file.kind, 'audio');
  assert.equal(prepared.file.durationSec, 9);
  assert.deepEqual(Array.from(prepared.file.waveform), [0, 2, 7, 9, 4, 1, 0, 3]);
});

test('InputBar shows mic button when draft is empty, checks permission, and opens VoiceRecorderBar', async () => {
  function setupInput({ draft = '', permissionGranted = true } = {}) {
    const states = [];
    const refs = [];
    const effects = new Set();
    const sends = [];
    const notices = [];
    let si = 0;
    let ri = 0;
    let ei = 0;
    const VoiceBar = () => null;
    const jsx = (type, props) => ({ type, props });

    const deps = {
      'react/jsx-runtime': { jsx, jsxs: jsx },
      react: {
        useState: (initial) => {
          const i = si++;
          if (!(i in states)) states[i] = initial;
          return [
            states[i],
            (val) => {
              states[i] = typeof val === 'function' ? val(states[i]) : val;
            },
          ];
        },
        useRef: (initial) => {
          const i = ri++;
          return (refs[i] ??= { current: initial });
        },
        useEffect: (fn) => {
          const i = ei++;
          if (!effects.has(i)) {
            effects.add(i);
            fn();
          }
        },
        useLayoutEffect: (fn) => {
          const i = ei++;
          if (!effects.has(i)) {
            effects.add(i);
            fn();
          }
        },
      },
      'react-native': {
        Keyboard: { dismiss() {}, addListener: () => ({ remove() {} }) },
        BackHandler: { addEventListener: () => ({ remove() {} }) },
        useWindowDimensions: () => ({ width: 390, height: 844 }),
        Platform: { OS: 'ios' },
        StyleSheet: { create: (x) => x },
      },
      'expo-image-picker': {},
      '../../utils/prepareNativeDocument': {},
      '../../utils/prepareCameraPhoto': {},
      'expo-document-picker': {},
      'expo-audio': {
        requestRecordingPermissionsAsync: async () => ({ granted: permissionGranted }),
      },
      'react-native-safe-area-context': { useSafeAreaInsets: () => ({ bottom: 0 }) },
      'lucide-react-native': {},
      '../../theme/theme': { useTheme: () => ({ colors: {}, fs: (x) => x }) },
      '../../context/AppContext': {
        useServerState: () => ({
          getDraft: () => draft,
          setDraft: () => {},
          attachFile: async (...args) => sends.push(args),
        }),
        useUI: () => ({ toast: (msg) => notices.push(msg) }),
      },
      '../../utils/fileToBase64': {
        pickWebFile: async () => null,
        webFileToAttachment: async () => ({}),
      },
      '../CameraModal': {},
      './ReplyPreviewBar': {},
      './AttachmentPreviewModal': {},
      './VoiceRecorderBar': { VoiceRecorderBar: VoiceBar },
    };

    const mod = load('../src/components/chat/InputBar.tsx', deps);
    const render = () => {
      si = ri = ei = 0;
      return mod.InputBar({ channel: { id: 'room', name: 'Room' } });
    };
    const find = (tree, predicate) => {
      if (!tree || typeof tree !== 'object') return undefined;
      if (predicate(tree)) return tree;
      const children = tree.props?.children;
      for (const child of Array.isArray(children) ? children : [children]) {
        const match = find(child, predicate);
        if (match) return match;
      }
      return undefined;
    };
    return { render, find, VoiceBar, sends, notices };
  }

  const denied = setupInput({ draft: '', permissionGranted: false });
  const micDenied = denied.find(
    denied.render(),
    (n) => n.props?.accessibilityLabel === 'Sprachnachricht aufnehmen',
  );
  assert.ok(micDenied);
  micDenied.props.onPress();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(denied.find(denied.render(), (n) => n.type === denied.VoiceBar), undefined);
  assert.equal(denied.notices.length, 1);

  const granted = setupInput({ draft: '', permissionGranted: true });
  const micBtn = granted.find(
    granted.render(),
    (n) => n.props?.accessibilityLabel === 'Sprachnachricht aufnehmen',
  );
  micBtn.props.onPress();
  await new Promise((resolve) => setImmediate(resolve));
  const bar = granted.find(granted.render(), (n) => n.type === granted.VoiceBar);
  assert.ok(bar);

  const voiceAtt = {
    name: 'Sprachnachricht_1.m4a',
    mimeType: 'audio/mp4',
    sizeBytes: 1200,
    base64DataUrl: 'data:audio/mp4;base64,AAAA',
    durationSec: 4,
  };
  await bar.props.onSendVoice(voiceAtt);
  assert.equal(granted.sends.length, 1);
  assert.equal(granted.sends[0][0], 'room');
  assert.equal(granted.sends[0][1], voiceAtt);

  bar.props.onCancel();
  assert.equal(granted.find(granted.render(), (n) => n.type === granted.VoiceBar), undefined);
});
