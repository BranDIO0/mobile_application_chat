import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { AlertCircle, RotateCcw } from 'lucide-react-native';
import type { FileAtt } from '../../data/catalog';
import { useAuthContext, useServerState } from '../../context/AppContext';
import { useTheme } from '../../theme/theme';
import { fitChatImage } from '../../utils/chatImageSize';
import { loadChatImage } from '../../utils/loadChatImage';

interface Props {
  file: FileAtt;
  channelId: string;
  dark: boolean;
  selecting?: boolean;
  onWidthChange?: (width: number) => void;
  onPress: () => void;
  onLongPress: () => void;
}

/** Inline image with cache-first loading; the whole error surface becomes a retry action. */
export function ChatImageAttachment({ file, channelId, dark, selecting = false, onWidthChange, onPress, onLongPress }: Props) {
  const { token, serverMode } = useAuthContext();
  const { isOffline } = useServerState();
  const { colors, fs } = useTheme();
  const [attempt, setAttempt] = useState(0);
  const { width: viewportWidth } = useWindowDimensions();
  const availableWidth = Math.max(1, Math.min(270, (viewportWidth - 40) * 0.86 - 36));
  const { photoid, fileid, url, name, size } = file;
  const key = useMemo(() => ({ photoid, fileid, url, name, size, channelId, token, serverMode, isOffline, attempt }),
    [photoid, fileid, url, name, size, channelId, token, serverMode, isOffline, attempt]);
  const [result, setResult] = useState<{ key: typeof key; uri?: string; width?: number; height?: number; failed?: boolean } | null>(null);
  const current = result?.key === key ? result : null;
  const foreground = dark ? '#dbeaf5' : colors.chatMuted;

  useEffect(() => {
    let cancelled = false;
    void loadChatImage({ name: key.name, size: key.size, kind: 'img', photoid: key.photoid, fileid: key.fileid, url: key.url }, key.channelId, key.token, key.serverMode, key.isOffline, key.attempt > 0)
      .then(uri => {
        if (cancelled) return;
        Image.getSize(uri, (width, height) => {
          if (cancelled) return;
          if (width > 0 && height > 0) setResult({ key, uri, width, height });
          else setResult({ key, failed: true });
        }, () => { if (!cancelled) setResult({ key, failed: true }); });
      })
      .catch(() => { if (!cancelled) setResult({ key, failed: true }); });
    return () => { cancelled = true; };
  }, [key]);

  const imageSize = current?.width && current?.height
    ? fitChatImage(current.width, current.height, availableWidth) : null;

  const fittedWidth = imageSize?.width;
  useEffect(() => { if (fittedWidth) onWidthChange?.(fittedWidth); }, [fittedWidth, onWidthChange]);

  return (
    <Pressable onPress={!selecting && current?.failed ? () => setAttempt(value => value + 1) : onPress}
      onLongPress={onLongPress} delayLongPress={400} accessibilityRole="button"
      accessibilityLabel={!selecting && current?.failed ? 'Bild konnte nicht geladen werden. Erneut versuchen' : `${file.name} öffnen`}
      style={styles.attachment}>
      <View style={[styles.preview, imageSize ?? styles.placeholder, { alignSelf: dark ? 'flex-end' : 'flex-start' }, !imageSize && { backgroundColor: dark ? 'rgba(255,255,255,0.08)' : colors.chatBg }]}>
        {current?.uri ? <Image source={{ uri: current.uri }} resizeMode="contain" style={styles.image}
          accessibilityLabel={file.name}
          onError={() => setResult({ key, failed: true })} />
          : current?.failed ? <View style={styles.status}>
            <AlertCircle size={24} color={foreground} />
            <Text style={{ color: foreground, fontSize: fs(13), textAlign: 'center' }}>Bild konnte nicht geladen werden</Text>
            <View style={styles.retry}><RotateCcw size={15} color={foreground} /><Text style={{ color: foreground, fontSize: fs(13) }}>Erneut versuchen</Text></View>
          </View> : <View style={styles.status}>
            <ActivityIndicator color={foreground} />
            <Text style={{ color: foreground, fontSize: fs(12) }}>Bild wird geladen…</Text>
          </View>}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  attachment: { alignSelf: 'stretch' },
  preview: { overflow: 'hidden', justifyContent: 'center', alignItems: 'center' },
  placeholder: { minHeight: 140, width: '100%' },
  image: { width: '100%', height: '100%' },
  status: { alignItems: 'center', gap: 10, padding: 16 },
  retry: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
