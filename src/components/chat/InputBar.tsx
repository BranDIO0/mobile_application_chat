import { useEffect, useLayoutEffect, useRef, useState, type ComponentRef } from 'react';
import { BackHandler, Keyboard, Platform, Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View, type TextStyle } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { prepareCameraPhoto } from '../../utils/prepareCameraPhoto';
import { prepareNativeDocument } from '../../utils/prepareNativeDocument';
import { getAttachmentSizeError, shouldPrecheckSize } from '../../utils/attachmentLimits';
import * as DocumentPicker from 'expo-document-picker';
import { requestRecordingPermissionsAsync } from 'expo-audio';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Camera, FileText, ImagePlus, Mic, Paperclip, Pin, SendHorizontal } from 'lucide-react-native';
import type { Channel, ReplyReference } from '../../data/catalog';
import { useServerState, useUI } from '../../context/AppContext';
import { useTheme } from '../../theme/theme';
import {
  pickWebFile,
  webFileToAttachment,
  type SelectedAttachment,
} from '../../utils/fileToBase64';
import { AttachmentPreviewModal } from './AttachmentPreviewModal';
import { CameraModal } from '../CameraModal';
import { ReplyPreviewBar } from './ReplyPreviewBar';
import { VoiceRecorderBar } from './VoiceRecorderBar';

/**
 * Native Chat InputBar with CameraModal (`expo-camera`), DocumentPicker (`expo-document-picker`),
 * Important Pin toggle, optional reply preview banner, persistent per-room drafts, and read-only archive state.
 */
export function InputBar({
  channel,
  replyTarget,
  onCancelReply,
}: {
  channel: Channel;
  replyTarget?: ReplyReference | null;
  onCancelReply?: () => void;
}) {
  const { sendMessage, attachFile, getDraft, setDraft, isOffline } = useServerState();
  const { toast } = useUI();
  const { colors, fs } = useTheme();
  const insets = useSafeAreaInsets();
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const { height: windowHeight } = useWindowDimensions();
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [important, setImportant] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const [voiceActive, setVoiceActive] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [pendingFile, setPendingFile] = useState<{ attachment: SelectedAttachment; localUri?: string; channelId: string } | null>(null);
  const pickingRef = useRef(false);
  const currentChannelRef = useRef(channel.id);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, () => setKeyboardVisible(true));
    const hideSub = Keyboard.addListener(hideEvent, () => setKeyboardVisible(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);
  useEffect(() => {
    currentChannelRef.current = channel.id;
    return () => { currentChannelRef.current = ''; };
  }, [channel.id]);
  const previewScope = `${channel.id}:${channel.archived}`;
  const [previousPreviewScope, setPreviousPreviewScope] = useState(previewScope);
  if (previousPreviewScope !== previewScope) {
    setPreviousPreviewScope(previewScope);
    setPendingFile(null);
    setSourcesOpen(false);
    setVoiceActive(false);
  }

  const text = getDraft(channel.id);

  useEffect(() => {
    if (replyTarget && !channel.archived) {
      inputRef.current?.focus();
    }
  }, [replyTarget, channel.archived]);

  // Web only: react-native-web renders a <textarea> that neither starts at one row nor
  // auto-grows like native TextInputs do. Re-measure on every text change so the pill
  // grows with the content (up to INPUT_MAX_HEIGHT) and shrinks again when lines are removed.
  useLayoutEffect(() => {
    if (Platform.OS !== 'web') return;
    const node = inputRef.current as unknown as HTMLTextAreaElement | null;
    if (!node?.style) return;
    node.style.height = 'auto';
    const contentHeight = node.scrollHeight + INPUT_BORDER_WIDTH * 2;
    node.style.height = `${Math.min(INPUT_MAX_HEIGHT, Math.max(INPUT_MIN_HEIGHT, contentHeight))}px`;
    node.style.overflowY = contentHeight > INPUT_MAX_HEIGHT ? 'auto' : 'hidden';
  }, [text, channel.archived, fs]);

  useEffect(() => {
    if (!sourcesOpen) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      setSourcesOpen(false);
      return true;
    });
    return () => back.remove();
  }, [sourcesOpen]);

  if (channel.archived) {
    return (
      <View
        style={[
          styles.inputBarDisabled,
          {
            backgroundColor: colors.surface,
            borderTopColor: colors.line,
            paddingBottom: Math.max(insets.bottom, 12),
          },
        ]}
      >
        <Text style={{ color: colors.g500, fontSize: fs(13), fontWeight: '500' }}>
          Dieser Kurs ist archiviert (Nur-Lese-Modus).
        </Text>
      </View>
    );
  }

  const handleSend = () => {
    if (!text.trim()) return;
    const toSend = text;
    const isImp = important;
    const activeReply = replyTarget ?? undefined;
    setDraft(channel.id, '');
    setImportant(false);
    onCancelReply?.();
    void sendMessage(channel.id, toSend, isImp, activeReply);
  };

  const handlePickDocument = async () => {
    if (pickingRef.current) return;
    pickingRef.current = true;
    const selectedChannelId = channel.id;
    try {
      if (Platform.OS === 'web') {
        const picked = await pickWebFile('image/*,application/pdf,.pdf');
        if (!picked) return;
        // #93: Dokumente schon vor dem Einlesen prüfen, Bilder erst nach dem Verkleinern.
        const preError = shouldPrecheckSize(picked.type, picked.name) ? getAttachmentSizeError(picked.size) : null;
        if (preError) {
          toast(preError);
          return;
        }
        const att = await webFileToAttachment(picked);
        const sizeError = getAttachmentSizeError(att.sizeBytes);
        if (sizeError) {
          toast(sizeError);
          return;
        }
        if (currentChannelRef.current === selectedChannelId) setPendingFile({ attachment: att, channelId: selectedChannelId });
        return;
      }

      const res = await DocumentPicker.getDocumentAsync({
        type: ['image/*', 'application/pdf'],
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      // #93: große PDFs gar nicht erst in Base64 umwandeln.
      const preError = shouldPrecheckSize(asset.mimeType, asset.name) ? getAttachmentSizeError(asset.size) : null;
      if (preError) {
        toast(preError);
        return;
      }
      const prepared = await prepareNativeDocument(asset);
      const sizeError = getAttachmentSizeError(prepared.attachment.sizeBytes);
      if (sizeError) {
        toast(sizeError);
        return;
      }
      if (currentChannelRef.current !== selectedChannelId) return;
      setPendingFile({ channelId: selectedChannelId, ...prepared });
    } catch (err) {
      console.warn('[HEy! Upload] Dateiauswahl fehlgeschlagen:', err);
      toast('Datei konnte nicht ausgewählt werden');
    } finally { pickingRef.current = false; }
  };

  // Reuse the already accepted Gallery PNG preparation from #80 unchanged.
  const handlePickPhoto = async () => {
    if (pickingRef.current) return;
    pickingRef.current = true;
    const selectedChannelId = channel.id;
    try {
      if (Platform.OS === 'web') {
        const picked = await pickWebFile('image/*');
        if (!picked) return;
        const attachment = await webFileToAttachment(picked);
        const sizeError = getAttachmentSizeError(attachment.sizeBytes);
        if (sizeError) {
          toast(sizeError);
          return;
        }
        if (currentChannelRef.current === selectedChannelId) {
          setPendingFile({ attachment, channelId: selectedChannelId });
        }
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      const preserveTransparency = asset.mimeType === 'image/png' || /\.png$/i.test(asset.fileName ?? '');
      const png = await prepareCameraPhoto(asset.uri, asset.width, asset.height, preserveTransparency);
      if (currentChannelRef.current !== selectedChannelId) return;
      const originalName = asset.fileName || `Bild_${Date.now()}`;
      setPendingFile({ channelId: selectedChannelId, localUri: png.uri, attachment: {
        name: `${originalName.replace(/\.[^.]+$/, '')}.png`,
        mimeType: 'image/png',
        sizeBytes: png.sizeBytes,
        base64DataUrl: png.base64DataUrl,
      } });
    } catch {
      toast('Foto konnte nicht ausgewählt werden');
    } finally { pickingRef.current = false; }
  };

  const handleStartVoice = async () => {
    if (pickingRef.current || voiceActive) return;
    const selectedChannelId = channel.id;
    inputRef.current?.blur();
    Keyboard.dismiss();
    setSourcesOpen(false);
    setCameraOpen(false);
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) {
        toast('Bitte erlaube den Mikrofonzugriff für Sprachnachrichten');
        return;
      }
      if (currentChannelRef.current === selectedChannelId) {
        setVoiceActive(true);
      }
    } catch {
      toast('Mikrofonberechtigung konnte nicht geprüft werden');
    }
  };

  const selectSource = (pick: () => Promise<void>) => {
    setSourcesOpen(false);
    void pick();
  };

  return (
    <View>
      {replyTarget && onCancelReply ? (
        <ReplyPreviewBar replyTo={replyTarget} onCancel={onCancelReply} />
      ) : null}

      {voiceActive ? (
        <VoiceRecorderBar
          onCancel={() => setVoiceActive(false)}
          onSendVoice={async (att) => {
            await attachFile(channel.id, att);
          }}
          bottomPadding={keyboardVisible ? 8 : Math.max(insets.bottom, 10)}
        />
      ) : (
        <View
          style={[
            styles.inputBar,
            {
              backgroundColor: colors.surface,
              borderTopColor: colors.line,
              paddingBottom: sourcesOpen || keyboardVisible ? 8 : Math.max(insets.bottom, 10),
            },
          ]}
        >
          <Pressable
            onPress={() => { setSourcesOpen(false); setCameraOpen(true); }}
            accessibilityLabel="Foto mit Kamera aufnehmen"
            style={styles.inputIconBtn}
          >
            <Camera size={21} color={colors.g600} />
          </Pressable>

          <Pressable
            onPress={() => {
              inputRef.current?.blur();
              Keyboard.dismiss();
              setSourcesOpen((open) => !open);
            }}
            accessibilityLabel="Anhang auswählen"
            accessibilityRole="button"
            accessibilityState={{ expanded: sourcesOpen }}
            style={styles.inputIconBtn}
          >
            <Paperclip size={20} color={colors.g600} />
          </Pressable>

          <Pressable
            onPress={() => setImportant((v) => !v)}
            accessibilityLabel={important ? 'Wichtig deaktivieren' : 'Nachricht als wichtig markieren'}
            style={[
              styles.inputIconBtn,
              important && { backgroundColor: colors.warnBg, borderRadius: 10 },
            ]}
          >
            <Pin size={19} color={important ? colors.warn : colors.g600} strokeWidth={important ? 2.6 : 2} />
          </Pressable>

          <TextInput
            ref={inputRef}
            value={text}
            onChangeText={(val) => setDraft(channel.id, val)}
            placeholder={
              isOffline
                ? 'Offline – wird gesendet, sobald wieder online…'
                : important
                  ? 'Wichtige Nachricht schreiben…'
                  : 'Nachricht schreiben…'
            }
            placeholderTextColor={colors.g500}
            multiline
            numberOfLines={Platform.OS === 'web' ? 1 : undefined}
            maxLength={1000}
            onSubmitEditing={Platform.OS === 'web' ? handleSend : undefined}
            onFocus={() => {
              setFocused(true);
              setSourcesOpen(false);
            }}
            onBlur={() => setFocused(false)}
            style={[
              styles.textInput,
              {
                backgroundColor: colors.input,
                borderColor: important ? colors.warn : focused ? colors.navy : colors.line,
                color: colors.g900,
                fontSize: fs(15),
              },
              Platform.OS === 'web' && { lineHeight: fs(20) },
              Platform.OS === 'web' && WEB_NO_FOCUS_RING,
            ]}
          />

          {text.trim() ? (
            <Pressable
              onPress={handleSend}
              accessibilityLabel="Nachricht senden"
              style={({ pressed }) => [
                styles.sendBtn,
                {
                  backgroundColor: colors.red,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <SendHorizontal size={18} color="#ffffff" />
            </Pressable>
          ) : (
            <Pressable
              onPress={() => void handleStartVoice()}
              accessibilityRole="button"
              accessibilityLabel="Sprachnachricht aufnehmen"
              style={({ pressed }) => [
                styles.sendBtn,
                {
                  backgroundColor: colors.navy,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <Mic size={18} color="#ffffff" />
            </Pressable>
          )}
        </View>
      )}

      {sourcesOpen ? (
        <View
          accessibilityLabel="Anhangauswahl"
          onAccessibilityEscape={() => setSourcesOpen(false)}
          style={[styles.sourcePanel, {
            backgroundColor: colors.surface,
            borderTopColor: colors.line,
            minHeight: Math.min(300, windowHeight * 0.36),
            paddingBottom: Math.max(insets.bottom, 16),
          }]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Fotos aus der Galerie auswählen"
            onPress={() => selectSource(handlePickPhoto)}
            style={({ pressed }) => [styles.sourceOption, { opacity: pressed ? 0.65 : 1 }]}
          >
            <View style={[styles.sourceIcon, { backgroundColor: colors.navy }]}>
              <ImagePlus size={27} color={colors.white} />
            </View>
            <Text style={{ color: colors.g900, fontSize: fs(14), fontWeight: '500' }}>Fotos</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dateien auswählen"
            onPress={() => selectSource(handlePickDocument)}
            style={({ pressed }) => [styles.sourceOption, { opacity: pressed ? 0.65 : 1 }]}
          >
            <View style={[styles.sourceIcon, { backgroundColor: colors.navy }]}>
              <FileText size={27} color={colors.white} />
            </View>
            <Text style={{ color: colors.g900, fontSize: fs(14), fontWeight: '500' }}>Dateien</Text>
          </Pressable>
        </View>
      ) : null}

      {pendingFile && pendingFile.channelId === channel.id ? (
        <AttachmentPreviewModal
          attachment={pendingFile.attachment}
          localUri={pendingFile.localUri}
          channelName={channel.name}
          initialCaption={text}
          onClose={() => setPendingFile(null)}
          onSend={async (caption) => {
            await attachFile(pendingFile.channelId, pendingFile.attachment, caption);
            setDraft(pendingFile.channelId, '');
            setPendingFile(null);
          }}
        />
      ) : null}

      <CameraModal
        visible={cameraOpen}
        channelName={channel.name}
        onClose={() => setCameraOpen(false)}
        onSendPhoto={async (att, caption) => {
          await attachFile(channel.id, att, caption);
        }}
      />
    </View>
  );
}

/** Compact, pill-shaped composer sizing (one line ≈ 36 px, grows to ~5 lines). */
const INPUT_MIN_HEIGHT = 36;
const INPUT_MAX_HEIGHT = 120;
const INPUT_BORDER_WIDTH = 1;

/**
 * Web only: hides the browser's thick default focus ring (Chrome ignores `outlineWidth`
 * for `outline-style: auto`). Focus stays visible via the navy border colour instead.
 * `'none'` is valid CSS for react-native-web but missing from React Native's typings.
 */
const WEB_NO_FOCUS_RING = { outlineStyle: 'none' } as unknown as TextStyle;

const styles = StyleSheet.create({
  sourcePanel: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-evenly',
    paddingTop: 28,
    paddingHorizontal: 24,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  sourceOption: {
    alignItems: 'center',
    gap: 10,
    minWidth: 88,
    padding: 8,
  },
  sourceIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
    paddingHorizontal: 8,
    paddingTop: 6,
    borderTopWidth: 1,
  },
  inputBarDisabled: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderTopWidth: 1,
  },
  inputIconBtn: {
    width: 34,
    height: INPUT_MIN_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textInput: {
    flex: 1,
    minHeight: INPUT_MIN_HEIGHT,
    maxHeight: INPUT_MAX_HEIGHT,
    borderRadius: INPUT_MIN_HEIGHT / 2,
    borderWidth: INPUT_BORDER_WIDTH,
    paddingHorizontal: 14,
    paddingTop: Platform.OS === 'ios' ? 8 : 7,
    paddingBottom: Platform.OS === 'ios' ? 8 : 7,
    textAlignVertical: 'center',
  },
  sendBtn: {
    width: INPUT_MIN_HEIGHT,
    height: INPUT_MIN_HEIGHT,
    borderRadius: INPUT_MIN_HEIGHT / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
