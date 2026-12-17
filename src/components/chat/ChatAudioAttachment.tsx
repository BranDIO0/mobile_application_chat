import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Pause, Play, RotateCcw } from 'lucide-react-native';
import type { FileAtt } from '../../data/catalog';
import { useAuthContext, useServerState } from '../../context/AppContext';
import { useTheme } from '../../theme/theme';
import { loadChatAudio, pauseOtherAudioPlayers, registerAudioStopper } from '../../utils/loadChatAudio';
import { buildFallbackWaveform, formatAudioDuration } from '../../utils/voiceFormatting';
import { VoiceWaveform } from './VoiceWaveform';

interface Props {
  file: FileAtt;
  channelId: string;
  dark: boolean;
  selecting?: boolean;
  onPress?: () => void;
  onLongPress: () => void;
  footer?: ReactNode;
}

/** Inline voice message player with on-demand loading, WhatsApp-style waveform, and play/pause controls. */
export function ChatAudioAttachment({
  file,
  channelId,
  dark,
  selecting = false,
  onPress,
  onLongPress,
  footer,
}: Props) {
  const { token, serverMode } = useAuthContext();
  const { isOffline } = useServerState();
  const { colors, fs } = useTheme();
  const player = useAudioPlayer(null, { updateInterval: 100 });
  const status = useAudioPlayerStatus(player);

  const [loadedUri, setLoadedUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const pendingAutoPlayRef = useRef(false);

  const waveformBars = useMemo(
    () =>
      file.waveform && file.waveform.length >= 8
        ? file.waveform
        : buildFallbackWaveform(`${file.fileid ?? file.name}:${file.size}`),
    [file.fileid, file.name, file.size, file.waveform],
  );

  const stopPlayback = useCallback(() => {
    pendingAutoPlayRef.current = false;
    try {
      player.pause();
    } catch {
      // ignore if player already released
    }
  }, [player]);

  useEffect(() => {
    return registerAudioStopper(stopPlayback);
  }, [stopPlayback]);

  // Reset loaded source if attachment identity changes (e.g. optimistic -> synced fileid).
  const sourceIdentity = `${file.fileid ?? ''}::${file.url ?? ''}::${file.name}`;
  const prevIdentityRef = useRef(sourceIdentity);
  useEffect(() => {
    if (prevIdentityRef.current !== sourceIdentity) {
      prevIdentityRef.current = sourceIdentity;
      setLoadedUri(null);
      setErrorMsg(null);
    }
  }, [sourceIdentity]);

  const startPlayback = useCallback(async () => {
    pauseOtherAudioPlayers(stopPlayback);
    try {
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    } catch {
      // ignore on Web or unsupported platforms
    }
    const total = status.duration > 0 ? status.duration : (file.durationSec ?? 0);
    if (status.didJustFinish || (total > 0 && status.currentTime >= total - 0.08)) {
      await player.seekTo(0).catch(() => {});
    }
    player.play();
  }, [file.durationSec, player, status.currentTime, status.didJustFinish, status.duration, stopPlayback]);

  const handleTogglePlay = async () => {
    if (selecting) {
      onPress?.();
      return;
    }
    if (loading) return;

    if (status.playing) {
      player.pause();
      return;
    }

    if (loadedUri && !errorMsg) {
      await startPlayback();
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    pendingAutoPlayRef.current = true;
    try {
      const uri = await loadChatAudio(file, channelId, token, serverMode, isOffline, Boolean(errorMsg));
      if (!pendingAutoPlayRef.current) return;
      setLoadedUri(uri);
      player.replace(uri);
      await startPlayback();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Wiedergabe fehlgeschlagen');
    } finally {
      pendingAutoPlayRef.current = false;
      setLoading(false);
    }
  };

  const handleSeekRatio = (ratio: number) => {
    if (selecting || !loadedUri) return;
    const total = status.duration > 0 ? status.duration : (file.durationSec ?? 0);
    if (total <= 0) return;
    void player.seekTo(ratio * total).catch(() => {});
  };

  const durationSeconds =
    status.duration > 0
      ? status.duration
      : file.durationSec != null
        ? file.durationSec
        : 0;
  const currentSeconds =
    status.didJustFinish
      ? 0
      : Math.max(0, Math.min(durationSeconds || status.currentTime, status.currentTime));
  const progress =
    durationSeconds > 0 ? Math.max(0, Math.min(1, currentSeconds / durationSeconds)) : 0;

  const isActive = status.playing || (currentSeconds > 0 && !status.didJustFinish);
  const timeLabel = isActive
    ? `${formatAudioDuration(currentSeconds)} / ${formatAudioDuration(durationSeconds)}`
    : formatAudioDuration(durationSeconds);

  const mutedFg = dark ? '#dbeaf5' : colors.chatMuted;
  const btnBg = dark ? 'rgba(255,255,255,0.18)' : colors.navy;
  const btnIconColor = '#ffffff';
  const trackBg = dark ? 'rgba(255,255,255,0.34)' : 'rgba(0, 43, 73, 0.24)';
  const fillBg = dark ? '#ffffff' : colors.navy;

  return (
    <Pressable
      onPress={selecting ? onPress : undefined}
      onLongPress={onLongPress}
      delayLongPress={400}
      style={styles.container}
    >
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            errorMsg
              ? 'Sprachnachricht erneut laden'
              : status.playing
                ? 'Sprachnachricht pausieren'
                : 'Sprachnachricht abspielen'
          }
          onPress={() => void handleTogglePlay()}
          onLongPress={onLongPress}
          delayLongPress={400}
          style={({ pressed }) => [
            styles.playBtn,
            { backgroundColor: errorMsg ? colors.red : btnBg, opacity: pressed ? 0.78 : 1 },
          ]}
        >
          {loading ? (
            <ActivityIndicator size="small" color={btnIconColor} />
          ) : errorMsg ? (
            <RotateCcw size={17} color={btnIconColor} strokeWidth={2.3} />
          ) : status.playing ? (
            <Pause size={17} color={btnIconColor} fill={btnIconColor} />
          ) : (
            <Play size={17} color={btnIconColor} fill={btnIconColor} style={{ marginLeft: 2 }} />
          )}
        </Pressable>

        <View style={styles.body}>
          <VoiceWaveform
            bars={waveformBars}
            progress={progress}
            activeColor={fillBg}
            inactiveColor={trackBg}
            thumbColor={fillBg}
            disabled={!loadedUri || selecting}
            onSeekRatio={handleSeekRatio}
            onLongPress={onLongPress}
          />

        </View>
      </View>
      <View style={styles.metaRow}>
        <Text style={[styles.durationText, { color: errorMsg ? (dark ? '#ffd6de' : colors.red) : mutedFg, fontSize: fs(11.5) }]}>
          {errorMsg ? 'Erneut tippen' : timeLabel}
        </Text>
        {footer}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    minWidth: 215,
    maxWidth: 268,
    paddingTop: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  playBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  body: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 6,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingLeft: 48,
    marginTop: 3,
  },
  durationText: {
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});
