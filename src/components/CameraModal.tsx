import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { CameraView, useCameraPermissions, type CameraType } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Camera, CameraOff, ImagePlus, RotateCcw, Settings, SwitchCamera, X } from 'lucide-react-native';
import { formatFileSize } from '../utils/roomParser';
import {
  pickWebFile,
  webFileToAttachment,
  type SelectedAttachment,
} from '../utils/fileToBase64';
import { useTheme } from '../theme/theme';
import { prepareCameraPhoto } from '../utils/prepareCameraPhoto';
import { canOpenAppSettings, getPermissionState, openAppSettings } from '../utils/permissions';
import { CameraPreview, type CapturedPhoto } from './camera/CameraPreview';

export type { CapturedPhoto } from './camera/CameraPreview';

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
 * - Delegates photo preview, caption input, and send/retake/discard controls to `CameraPreview`
 */
export function CameraModal({
  visible,
  channelName,
  onClose,
  onSendPhoto,
}: CameraModalProps) {
  const { colors, fs } = useTheme();
  const cameraRef = useRef<CameraView>(null);
  const [permission, requestPermission, getPermission] = useCameraPermissions();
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

  // Nach der Rückkehr aus den Einstellungen den aktuellen Berechtigungsstatus neu laden.
  useEffect(() => {
    if (!visible) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void getPermission();
    });
    return () => sub.remove();
  }, [visible, getPermission]);

  const handleOpenSettings = async () => {
    setErrorMsg(null);
    const opened = await openAppSettings();
    if (!opened) {
      setErrorMsg(
        'Die Einstellungen konnten nicht geöffnet werden. Bitte erlaube den Kamerazugriff manuell in den Einstellungen.',
      );
    }
  };

  const handleCapture = async () => {
    if (!cameraRef.current || busy) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const pic = await cameraRef.current.takePictureAsync({
        quality: 0.55,
      });
      if (!pic?.uri) {
        throw new Error('Kein Foto aufgenommen.');
      }
      const png = await prepareCameraPhoto(pic.uri, pic.width, pic.height);
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const fileName = `Foto_${stamp}.png`;
      setCaptured({
        attachment: {
          name: fileName,
          mimeType: 'image/png',
          sizeBytes: png.sizeBytes,
          base64DataUrl: png.base64DataUrl,
        },
        previewUri: png.uri,
        sizeLabel: formatFileSize(png.sizeBytes),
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
      if (Platform.OS === 'web') {
        const picked = await pickWebFile('image/*');
        if (!picked) return;
        const att = await webFileToAttachment(picked);
        setCaptured({
          attachment: att,
          previewUri: att.base64DataUrl,
          sizeLabel: formatFileSize(att.sizeBytes),
        });
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 1,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      const preserveTransparency = asset.mimeType === 'image/png' || /\.png$/i.test(asset.fileName ?? '');
      const png = await prepareCameraPhoto(asset.uri, asset.width, asset.height, preserveTransparency);
      const originalName = asset.fileName || `Bild_${Date.now()}`;
      const fileName = `${originalName.replace(/\.[^.]+$/, '')}.png`;
      setCaptured({
        attachment: {
          name: fileName,
          mimeType: 'image/png',
          sizeBytes: png.sizeBytes,
          base64DataUrl: png.base64DataUrl,
        },
        previewUri: png.uri,
        sizeLabel: formatFileSize(png.sizeBytes),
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

  const permissionState = getPermissionState(permission);
  const hasPermission = permissionState === 'granted';
  // iOS/Android fragen nach dauerhafter Ablehnung nicht erneut → Weg in die Einstellungen anbieten.
  const showSettingsButton = permissionState === 'blocked' && canOpenAppSettings();
  const blockedInBrowser = permissionState === 'blocked' && !canOpenAppSettings();
  const permissionHint =
    permissionState !== 'blocked'
      ? 'Bitte erlaube den Kamerazugriff, um Fotos direkt im Chat aufzunehmen, oder wähle alternativ ein Bild aus deiner Galerie.'
      : showSettingsButton
        ? 'Der Kamerazugriff wurde abgelehnt. Bitte erlaube ihn in den Einstellungen und kehre dann zur App zurück – oder wähle ein Bild aus deiner Galerie.'
        : 'Kein Kamerazugriff möglich. Bitte erlaube die Kamera in den Website-Einstellungen (Symbol links neben der Adresse) bzw. prüfe, ob eine Kamera angeschlossen ist, und tippe dann auf „Erneut versuchen“ – oder wähle ein Bild aus deiner Galerie.';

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
          </View>

          {captured ? (
            <CameraPreview
              captured={captured}
              caption={caption}
              busy={busy}
              onCaptionChange={setCaption}
              onRetake={() => {
                setCaptured(null);
                setCaption('');
              }}
              onDiscard={resetAndClose}
              onSend={() => void handleSend()}
            />
          ) : (
            <>
              <View style={styles.stage}>
                {!hasPermission ? (
                  <View style={styles.errorBox}>
                    <CameraOff size={42} color="#f87171" />
                    <Text style={[styles.errorTitle, { fontSize: fs(16) }]}>
                      Kamerazugriff benötigt
                    </Text>
                    <Text style={[styles.errorText, { fontSize: fs(13) }]}>
                      {errorMsg ?? permissionHint}
                    </Text>
                    <View style={styles.errorActions}>
                      {showSettingsButton ? (
                        <Pressable
                          onPress={() => void handleOpenSettings()}
                          accessibilityRole="button"
                          style={[styles.primaryActionBtn, { backgroundColor: colors.red }]}
                        >
                          <Settings size={17} color="#ffffff" />
                          <Text style={styles.actionBtnText}>Einstellungen öffnen</Text>
                        </Pressable>
                      ) : (
                        <Pressable
                          onPress={() => {
                            setErrorMsg(null);
                            void requestPermission();
                          }}
                          accessibilityRole="button"
                          style={[styles.primaryActionBtn, { backgroundColor: colors.red }]}
                        >
                          {blockedInBrowser ? (
                            <RotateCcw size={17} color="#ffffff" />
                          ) : (
                            <Camera size={17} color="#ffffff" />
                          )}
                          <Text style={styles.actionBtnText}>
                            {blockedInBrowser ? 'Erneut versuchen' : 'Kamera erlauben'}
                          </Text>
                        </Pressable>
                      )}
                      <Pressable
                        onPress={() => void handlePickFromGallery()}
                        accessibilityRole="button"
                        style={styles.secondaryActionBtn}
                      >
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

              <View style={styles.captureControls}>
                <Pressable
                  onPress={() => void handlePickFromGallery()}
                  style={styles.sideCtrlBtn}
                  accessibilityLabel="Foto aus Galerie wählen"
                  accessibilityRole="button"
                >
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
                  accessibilityLabel="Kamera wechseln"
                  accessibilityRole="button"
                  onPress={() => setFacing((f) => (f === 'back' ? 'front' : 'back'))}
                  style={[styles.sideCtrlBtn, { opacity: hasPermission ? 1 : 0.45 }]}
                >
                  <SwitchCamera size={22} color="#ffffff" />
                  <Text style={styles.sideCtrlText}>Drehen</Text>
                </Pressable>
              </View>
            </>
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
});
