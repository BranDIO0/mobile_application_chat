import { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { CameraView, useCameraPermissions, type CameraType } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Camera,
  CameraOff,
  ImagePlus,
  RotateCcw,
  SendHorizontal,
  SwitchCamera,
  Trash2,
  X,
} from 'lucide-react-native';
import { formatFileSize } from '../utils/roomParser';
import { uriToBase64DataUrl, type SelectedAttachment } from '../utils/fileToBase64';
import { useTheme } from '../theme/theme';

export interface CapturedPhoto {
  attachment: SelectedAttachment;
  previewUri: string;
  sizeLabel: string;
}

interface CameraModalProps {
  visible: boolean;
  channelName: string;
  onClose: () => void;
  onSendPhoto: (attachment: SelectedAttachment, captionText?: string) => Promise<void>;
}

/**
 * React Native direct camera capture modal using `expo-camera` + `expo-image-picker`:
 * - Live camera viewfinder with front/rear camera toggle
 * - Permission request flow & clear error fallback to gallery
 * - Photo preview before sending with optional caption text, retake/discard, and send
 */
export function CameraModal({
  visible,
  channelName,
  onClose,
  onSendPhoto,
}: CameraModalProps) {
  const { colors, fs } = useTheme();
  const cameraRef = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<CameraType>('back');
  const [captured, setCaptured] = useState<CapturedPhoto | null>(null);
  const [caption, setCaption] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const resetAndClose = useCallback(() => {
    setCaptured(null);
    setCaption('');
    setErrorMsg(null);
    setBusy(false);
    onClose();
  }, [onClose]);

  const handleCapture = async () => {
    if (!cameraRef.current || busy) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const pic = await cameraRef.current.takePictureAsync({
        quality: 0.75,
        base64: true,
      });
      if (!pic?.uri) {
        throw new Error('Kein Foto aufgenommen.');
      }
      const dataUrl = pic.base64
        ? `data:image/jpeg;base64,${pic.base64}`
        : await uriToBase64DataUrl(pic.uri, 'image/jpeg');
      const approxBytes = Math.round((dataUrl.length * 3) / 4);
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const fileName = `Foto_${stamp}.jpg`;
      setCaptured({
        attachment: {
          name: fileName,
          mimeType: 'image/jpeg',
          sizeBytes: approxBytes,
          base64DataUrl: dataUrl,
        },
        previewUri: pic.uri,
        sizeLabel: formatFileSize(approxBytes),
      });
    } catch {
      setErrorMsg('Foto konnte nicht aufgenommen werden. Du kannst alternativ die Galerie öffnen.');
    } finally {
      setBusy(false);
    }
  };

  const handlePickFromGallery = async () => {
    setErrorMsg(null);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.8,
        base64: true,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      const mime = asset.mimeType || 'image/jpeg';
      const dataUrl = asset.base64
        ? `data:${mime};base64,${asset.base64}`
        : await uriToBase64DataUrl(asset.uri, mime);
      const sizeBytes = asset.fileSize ?? Math.round((dataUrl.length * 3) / 4);
      const fileName = asset.fileName || `Bild_${Date.now()}.jpg`;
      setCaptured({
        attachment: {
          name: fileName,
          mimeType: mime,
          sizeBytes,
          base64DataUrl: dataUrl,
        },
        previewUri: asset.uri,
        sizeLabel: formatFileSize(sizeBytes),
      });
    } catch {
      setErrorMsg('Galerie konnte nicht geöffnet werden.');
    }
  };

  const handleSend = async () => {
    if (!captured || busy) return;
    setBusy(true);
    try {
      await onSendPhoto(captured.attachment, caption.trim() || undefined);
      resetAndClose();
    } finally {
      setBusy(false);
    }
  };

  const hasPermission = Boolean(permission?.granted);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={resetAndClose}>
      <SafeAreaView style={styles.overlay} edges={['top', 'bottom']}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {/* Header */}
          <View style={styles.header}>
            <Pressable
              onPress={resetAndClose}
              style={styles.headerBtn}
              accessibilityLabel="Kamera schließen"
            >
              <X size={22} color="#ffffff" />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Text style={[styles.headerTitle, { fontSize: fs(15) }]} numberOfLines={1}>
                {captured ? 'Foto-Vorschau' : 'Foto aufnehmen'}
              </Text>
              <Text style={[styles.headerSub, { fontSize: fs(11.5) }]} numberOfLines={1}>
                Für {channelName}
              </Text>
            </View>
            {!captured && hasPermission && (
              <Pressable
                onPress={() => setFacing((f) => (f === 'back' ? 'front' : 'back'))}
                style={styles.headerBtn}
                accessibilityLabel="Kamera wechseln"
              >
                <SwitchCamera size={21} color="#ffffff" />
              </Pressable>
            )}
          </View>

          {/* Main Stage */}
          <View style={styles.stage}>
            {captured ? (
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
            ) : !hasPermission ? (
              <View style={styles.errorBox}>
                <CameraOff size={42} color="#f87171" />
                <Text style={[styles.errorTitle, { fontSize: fs(16) }]}>
                  Kamerazugriff benötigt
                </Text>
                <Text style={[styles.errorText, { fontSize: fs(13) }]}>
                  {errorMsg ??
                    'Bitte erlaube den Kamerazugriff, um Fotos direkt im Chat aufzunehmen, oder wähle alternativ ein Bild aus deiner Galerie.'}
                </Text>
                <View style={styles.errorActions}>
                  <Pressable
                    onPress={() => void requestPermission()}
                    style={[styles.primaryActionBtn, { backgroundColor: colors.red }]}
                  >
                    <Camera size={17} color="#ffffff" />
                    <Text style={styles.actionBtnText}>Kamera erlauben</Text>
                  </Pressable>
                  <Pressable onPress={() => void handlePickFromGallery()} style={styles.secondaryActionBtn}>
                    <ImagePlus size={17} color="#ffffff" />
                    <Text style={styles.actionBtnText}>Aus Galerie wählen</Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <View style={{ flex: 1, width: '100%' }}>
                <CameraView ref={cameraRef} style={{ flex: 1 }} facing={facing} />
                {errorMsg ? (
                  <View style={styles.inlineErrorPill}>
                    <Text style={{ color: '#fecaca', fontSize: 12, textAlign: 'center' }}>
                      {errorMsg}
                    </Text>
                  </View>
                ) : null}
              </View>
            )}
          </View>

          {/* Controls */}
          {captured ? (
            <View style={styles.previewControls}>
              <TextInput
                value={caption}
                onChangeText={setCaption}
                placeholder="Bildunterschrift hinzufügen (optional)…"
                placeholderTextColor="#94a3b8"
                editable={!busy}
                style={[styles.captionInput, { fontSize: fs(14) }]}
              />
              <View style={styles.previewActionRow}>
                <Pressable
                  disabled={busy}
                  onPress={() => {
                    setCaptured(null);
                    setCaption('');
                  }}
                  style={styles.retakeBtn}
                >
                  <RotateCcw size={16} color="#e2e8f0" />
                  <Text style={styles.retakeText}>Neu</Text>
                </Pressable>
                <Pressable disabled={busy} onPress={resetAndClose} style={styles.discardBtn}>
                  <Trash2 size={16} color="#fca5a5" />
                  <Text style={styles.discardText}>Verwerfen</Text>
                </Pressable>
                <Pressable
                  disabled={busy}
                  onPress={() => void handleSend()}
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
          ) : (
            <View style={styles.captureControls}>
              <Pressable onPress={() => void handlePickFromGallery()} style={styles.sideCtrlBtn}>
                <ImagePlus size={22} color="#ffffff" />
                <Text style={styles.sideCtrlText}>Galerie</Text>
              </Pressable>

              <Pressable
                disabled={!hasPermission || busy}
                onPress={() => void handleCapture()}
                accessibilityLabel="Auslösen"
                style={({ pressed }) => [
                  styles.shutterOuter,
                  { opacity: !hasPermission || busy ? 0.45 : pressed ? 0.8 : 1 },
                ]}
              >
                <View style={styles.shutterInner} />
              </Pressable>

              <Pressable
                disabled={!hasPermission}
                onPress={() => setFacing((f) => (f === 'back' ? 'front' : 'back'))}
                style={[styles.sideCtrlBtn, { opacity: hasPermission ? 1 : 0.45 }]}
              >
                <SwitchCamera size={22} color="#ffffff" />
                <Text style={styles.sideCtrlText}>Drehen</Text>
              </Pressable>
            </View>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: '#0b1220',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: 'rgba(11, 18, 32, 0.92)',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.12)',
  },
  headerBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  headerTitle: {
    color: '#ffffff',
    fontWeight: '700',
  },
  headerSub: {
    color: '#94a3b8',
  },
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
  errorBox: {
    padding: 24,
    alignItems: 'center',
    gap: 10,
    maxWidth: 340,
  },
  errorTitle: {
    color: '#ffffff',
    fontWeight: '700',
    textAlign: 'center',
  },
  errorText: {
    color: '#cbd5e1',
    textAlign: 'center',
    lineHeight: 19,
  },
  errorActions: {
    width: '100%',
    gap: 10,
    marginTop: 8,
  },
  primaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
  },
  secondaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  actionBtnText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 13.5,
  },
  inlineErrorPill: {
    position: 'absolute',
    bottom: 14,
    left: 16,
    right: 16,
    backgroundColor: 'rgba(127, 29, 29, 0.88)',
    padding: 10,
    borderRadius: 10,
  },
  captureControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingVertical: 18,
    paddingHorizontal: 16,
    backgroundColor: '#0b1220',
  },
  sideCtrlBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minWidth: 68,
    paddingVertical: 8,
  },
  sideCtrlText: {
    color: '#cbd5e1',
    fontSize: 11,
    fontWeight: '600',
  },
  shutterOuter: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 4,
    borderColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#ffffff',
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
