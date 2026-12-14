import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FileText, SendHorizontal, X } from 'lucide-react-native';
import { useTheme } from '../../theme/theme';
import { dataUrlToBlob, type SelectedAttachment } from '../../utils/fileToBase64';
import { formatFileSize } from '../../utils/roomParser';
import { shareMediaFile } from '../../utils/mediaDownload';

interface Props {
  attachment: SelectedAttachment;
  localUri?: string;
  channelName: string;
  initialCaption: string;
  onClose: () => void;
  onSend: (caption?: string) => Promise<void>;
}

/** Selection is local only. Upload begins exclusively through the explicit send action. */
export function AttachmentPreviewModal({ attachment, localUri, channelName, initialCaption, onClose, onSend }: Props) {
  const { colors, fs } = useTheme();
  const [caption, setCaption] = useState(initialCaption);
  const [busy, setBusy] = useState(false);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState('');
  const sendingRef = useRef(false);
  const pdfUrlRef = useRef<string | null>(null);
  const isImage = attachment.mimeType.startsWith('image/');

  useEffect(() => {
    if (Platform.OS !== 'web' || isImage) return;
    const url = URL.createObjectURL(dataUrlToBlob(attachment.base64DataUrl));
    pdfUrlRef.current = url;
    return () => { URL.revokeObjectURL(url); pdfUrlRef.current = null; };
  }, [attachment.base64DataUrl, isImage]);

  const openDocument = async () => {
    setError('');
    if (Platform.OS === 'web') {
      if (pdfUrlRef.current) window.open(pdfUrlRef.current, '_blank', 'noopener,noreferrer');
      return;
    }
    setOpening(true);
    try {
      await shareMediaFile({ sourceUrl: attachment.base64DataUrl, localFileUri: localUri ?? null,
        fileName: attachment.name, isImg: false, serverMode: 'live' });
    } catch {
      setError('Datei konnte nicht geöffnet werden. Bitte erneut versuchen.');
    } finally { setOpening(false); }
  };

  const send = async () => {
    if (sendingRef.current) return;
    sendingRef.current = true;
    setBusy(true);
    setError('');
    try { await onSend(caption.trim() || undefined); }
    catch { setError('Datei konnte nicht gesendet werden. Bitte erneut versuchen.'); }
    finally { sendingRef.current = false; setBusy(false); }
  };

  return (
    <Modal visible animationType="slide" onRequestClose={() => { if (!busy) onClose(); }}>
      <SafeAreaView style={[styles.root, { backgroundColor: colors.surface }]}>
        <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={[styles.header, { backgroundColor: colors.navy }]}>
            <Pressable disabled={busy} onPress={onClose} accessibilityRole="button" accessibilityLabel="Vorschau schließen" style={styles.close}>
              <X size={22} color="#ffffff" />
            </Pressable>
            <View style={styles.title}>
              <Text style={{ color: '#ffffff', fontSize: fs(16), fontWeight: '600' }}>Datei-Vorschau</Text>
              <Text numberOfLines={1} style={{ color: '#dbeaf5', fontSize: fs(12) }}>Für {channelName}</Text>
            </View>
          </View>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            {isImage ? <Image source={{ uri: attachment.base64DataUrl }} style={styles.image} resizeMode="contain" accessibilityLabel={attachment.name} />
              : <FileText size={64} color={colors.navy} />}
            <Text selectable style={{ color: colors.g900, fontSize: fs(15), fontWeight: '600', textAlign: 'center' }}>{attachment.name}</Text>
            <Text style={{ color: colors.chatMuted, fontSize: fs(12) }}>{formatFileSize(attachment.sizeBytes)}</Text>
            {!isImage && <Pressable disabled={opening || busy} onPress={() => void openDocument()} accessibilityRole="button" style={[styles.open, { borderColor: colors.line }]}>
              {opening ? <ActivityIndicator color={colors.navy} /> : <Text style={{ color: colors.navy, fontSize: fs(14) }}>{Platform.OS === 'web' ? 'PDF öffnen' : 'PDF öffnen / teilen'}</Text>}
            </Pressable>}
          </ScrollView>
          <View style={[styles.controls, { borderTopColor: colors.line }]}>
            <TextInput value={caption} onChangeText={setCaption} editable={!busy} multiline maxLength={1000}
              placeholder="Nachricht hinzufügen (optional)…" accessibilityLabel="Nachricht zum Anhang"
              placeholderTextColor={colors.g500}
              style={[styles.caption, { backgroundColor: colors.input, borderColor: colors.line, color: colors.g900, fontSize: fs(14) }]} />
            {error ? <Text accessibilityRole="alert" style={{ color: colors.red, fontSize: fs(13) }}>{error}</Text> : null}
            <View style={styles.actions}>
              <Pressable disabled={busy} onPress={onClose} accessibilityRole="button" style={styles.button}>
                <Text style={{ color: colors.navy, fontSize: fs(14) }}>Abbrechen</Text>
              </Pressable>
              <Pressable disabled={busy || opening} onPress={() => void send()} accessibilityRole="button" style={[styles.button, { backgroundColor: colors.red, opacity: busy || opening ? 0.6 : 1 }]}>
                {busy ? <ActivityIndicator color="#ffffff" /> : <><SendHorizontal size={18} color="#ffffff" /><Text style={{ color: '#ffffff', fontSize: fs(14), fontWeight: '600' }}>Senden</Text></>}
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', padding: 12, gap: 8 },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, minWidth: 0, gap: 3 },
  content: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  image: { width: '100%', height: 260 },
  open: { minHeight: 44, paddingHorizontal: 20, justifyContent: 'center', borderWidth: 1, borderRadius: 12 },
  controls: { padding: 14, gap: 12, borderTopWidth: 1 },
  caption: { minHeight: 48, maxHeight: 120, padding: 12, borderWidth: 1, borderRadius: 12 },
  actions: { flexDirection: 'row', gap: 12 },
  button: { flex: 1, minHeight: 46, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
});
