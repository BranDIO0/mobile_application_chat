import { useEffect, useLayoutEffect, useRef, useState, type ComponentRef } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextStyle,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Camera, Paperclip, Pin, SendHorizontal } from 'lucide-react-native';
import type { Channel, ReplyReference } from '../../data/catalog';
import { useServerState, useUI } from '../../context/AppContext';
import { useTheme } from '../../theme/theme';
import {
  pickWebFile,
  uriToBase64DataUrl,
  webFileToAttachment,
} from '../../utils/fileToBase64';
import { CameraModal } from '../CameraModal';
import { ReplyPreviewBar } from './ReplyPreviewBar';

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
  const [important, setImportant] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [focused, setFocused] = useState(false);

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
    try {
      if (Platform.OS === 'web') {
        const picked = await pickWebFile('image/*,application/pdf,.pdf');
        if (!picked) return;
        const att = await webFileToAttachment(picked);
        await attachFile(channel.id, att);
        return;
      }

      const res = await DocumentPicker.getDocumentAsync({
        type: ['image/*', 'application/pdf'],
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      const mime =
        asset.mimeType ||
        (asset.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');
      const dataUrl = await uriToBase64DataUrl(asset.uri, mime);
      const sizeBytes =
        asset.size ?? Math.round(((dataUrl.split(',')[1]?.length ?? 0) * 3) / 4);
      await attachFile(channel.id, {
        name: asset.name,
        mimeType: mime,
        sizeBytes,
        base64DataUrl: dataUrl,
      });
    } catch (err) {
      console.warn('[HEy! Upload] Dateiauswahl fehlgeschlagen:', err);
      toast('Datei konnte nicht ausgewählt werden');
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={0}
    >
      {replyTarget && onCancelReply ? (
        <ReplyPreviewBar replyTo={replyTarget} onCancel={onCancelReply} />
      ) : null}

      <View
        style={[
          styles.inputBar,
          {
            backgroundColor: colors.surface,
            borderTopColor: colors.line,
            paddingBottom: Math.max(insets.bottom, 10),
          },
        ]}
      >
        <Pressable
          onPress={() => setCameraOpen(true)}
          accessibilityLabel="Foto mit Kamera aufnehmen"
          style={styles.inputIconBtn}
        >
          <Camera size={21} color={colors.g600} />
        </Pressable>

        <Pressable
          onPress={() => void handlePickDocument()}
          accessibilityLabel="Datei anhängen"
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
          onFocus={() => setFocused(true)}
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

        <Pressable
          disabled={!text.trim()}
          onPress={handleSend}
          accessibilityLabel="Nachricht senden"
          style={({ pressed }) => [
            styles.sendBtn,
            {
              backgroundColor: text.trim() ? colors.red : colors.g300,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <SendHorizontal size={18} color="#ffffff" />
        </Pressable>
      </View>

      <CameraModal
        visible={cameraOpen}
        channelName={channel.name}
        onClose={() => setCameraOpen(false)}
        onSendPhoto={async (att, caption) => {
          await attachFile(channel.id, att, caption);
        }}
      />
    </KeyboardAvoidingView>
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
