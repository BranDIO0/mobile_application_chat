import { ActivityIndicator, Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { RotateCcw, SendHorizontal, Trash2 } from 'lucide-react-native';
import type { SelectedAttachment } from '../../utils/fileToBase64';
import { useTheme } from '../../theme/theme';

export interface CapturedPhoto {
  attachment: SelectedAttachment;
  previewUri: string;
  sizeLabel: string;
}

interface CameraPreviewProps {
  captured: CapturedPhoto;
  caption: string;
  busy: boolean;
  onCaptionChange: (value: string) => void;
  onRetake: () => void;
  onDiscard: () => void;
  onSend: () => void;
}

/**
 * Full-screen preview stage + caption input + send/retake/discard controls
 * displayed after capturing or selecting a photo in CameraModal.
 */
export function CameraPreview({
  captured,
  caption,
  busy,
  onCaptionChange,
  onRetake,
  onDiscard,
  onSend,
}: CameraPreviewProps) {
  const { colors, fs } = useTheme();

  return (
    <>
      <View style={styles.stage}>
        <View style={styles.previewWrap}>
          <Image
            source={{ uri: captured.previewUri }}
            style={styles.previewImg}
            resizeMode="contain"
          />
          <View style={styles.previewMetaBadge}>
            <Text style={styles.previewMetaText} numberOfLines={1}>
              {captured.attachment.name} · {captured.sizeLabel}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.previewControls}>
        <TextInput
          value={caption}
          onChangeText={onCaptionChange}
          placeholder="Bildunterschrift hinzufügen (optional)…"
          placeholderTextColor="#94a3b8"
          editable={!busy}
          style={[styles.captionInput, { fontSize: fs(14) }]}
        />
        <View style={styles.previewActionRow}>
          <Pressable disabled={busy} onPress={onRetake} style={styles.retakeBtn}>
            <RotateCcw size={16} color="#e2e8f0" />
            <Text style={styles.retakeText}>Neu</Text>
          </Pressable>
          <Pressable disabled={busy} onPress={onDiscard} style={styles.discardBtn}>
            <Trash2 size={16} color="#fca5a5" />
            <Text style={styles.discardText}>Verwerfen</Text>
          </Pressable>
          <Pressable
            disabled={busy}
            onPress={onSend}
            style={[styles.sendPhotoBtn, { backgroundColor: colors.red }]}
          >
            {busy ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <>
                <SendHorizontal size={17} color="#ffffff" />
                <Text style={styles.sendPhotoText}>Senden</Text>
              </>
            )}
          </Pressable>
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  stage: {
    flex: 1,
    backgroundColor: '#000000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewWrap: {
    flex: 1,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewImg: {
    width: '100%',
    height: '100%',
  },
  previewMetaBadge: {
    position: 'absolute',
    bottom: 12,
    backgroundColor: 'rgba(0,0,0,0.68)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 9999,
    maxWidth: '90%',
  },
  previewMetaText: {
    color: '#e2e8f0',
    fontSize: 11.5,
    fontWeight: '600',
  },
  previewControls: {
    padding: 14,
    gap: 10,
    backgroundColor: '#0f172a',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.12)',
  },
  captionInput: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    color: '#ffffff',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  previewActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  retakeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  retakeText: {
    color: '#e2e8f0',
    fontSize: 13,
    fontWeight: '600',
  },
  discardBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: 'rgba(227, 0, 57, 0.2)',
  },
  discardText: {
    color: '#fca5a5',
    fontSize: 13,
    fontWeight: '600',
  },
  sendPhotoBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 10,
  },
  sendPhotoText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
});
