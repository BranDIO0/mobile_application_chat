import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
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
  type SelectedAttachment,
} from '../../utils/fileToBase64';
import { AttachmentPreviewModal } from './AttachmentPreviewModal';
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
  const [pendingFile, setPendingFile] = useState<{ attachment: SelectedAttachment; localUri?: string; channelId: string } | null>(null);
  const pickingRef = useRef(false);
  const currentChannelRef = useRef(channel.id);
  useEffect(() => {
    currentChannelRef.current = channel.id;
    return () => { currentChannelRef.current = ''; };
  }, [channel.id]);
  const previewScope = `${channel.id}:${channel.archived}`;
  const [previousPreviewScope, setPreviousPreviewScope] = useState(previewScope);
  if (previousPreviewScope !== previewScope) {
    setPreviousPreviewScope(previewScope);
    setPendingFile(null);
  }

  const text = getDraft(channel.id);

  useEffect(() => {
    if (replyTarget && !channel.archived) {
      inputRef.current?.focus();
    }
  }, [replyTarget, channel.archived]);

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
        const att = await webFileToAttachment(picked);
        if (currentChannelRef.current === selectedChannelId) setPendingFile({ attachment: att, channelId: selectedChannelId });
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
      if (currentChannelRef.current !== selectedChannelId) return;
      setPendingFile({ channelId: selectedChannelId, localUri: asset.uri, attachment: {
        name: asset.name,
        mimeType: mime,
        sizeBytes,
        base64DataUrl: dataUrl,
      } });
    } catch (err) {
      console.warn('[HEy! Upload] Dateiauswahl fehlgeschlagen:', err);
      toast('Datei konnte nicht ausgewählt werden');
    } finally { pickingRef.current = false; }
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
          maxLength={1000}
          onSubmitEditing={Platform.OS === 'web' ? handleSend : undefined}
          style={[
            styles.textInput,
            {
              backgroundColor: colors.input,
              borderColor: important ? colors.warn : colors.line,
              color: colors.g900,
              fontSize: fs(14),
            },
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
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 6,
    paddingHorizontal: 10,
    paddingTop: 8,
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
    width: 36,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textInput: {
    flex: 1,
    minHeight: 38,
    maxHeight: 110,
    borderRadius: 20,
    borderWidth: 1.2,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === 'ios' ? 9 : 7,
  },
  sendBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
