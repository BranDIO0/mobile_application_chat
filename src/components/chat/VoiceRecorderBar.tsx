import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { Pause, Play, SendHorizontal, Square, Trash2 } from 'lucide-react-native';
import { useUI } from '../../context/AppContext';
import { useTheme } from '../../theme/theme';
import type { SelectedAttachment } from '../../utils/fileToBase64';
import {
  getVoiceRecordingOptions,
  pauseOtherAudioPlayers,
  prepareRecordedVoiceAttachment,
  registerAudioStopper,
} from '../../utils/loadChatAudio';
import {
  buildFallbackWaveform,
  formatAudioDuration,
  normalizeMeteringDb,
} from '../../utils/voiceFormatting';
import { VoiceWaveform } from './VoiceWaveform';

interface VoiceRecorderBarProps {
  onCancel: () => void;
  onSendVoice: (attachment: SelectedAttachment) => Promise<void>;
  bottomPadding: number;
}

/**
 * Inline voice recorder & pre-send audio preview bar matching InputBar's layout.
 * Tap stop to finish recording, preview/listen, and choose Send or Delete.
 */
export function VoiceRecorderBar({ onCancel, onSendVoice, bottomPadding }: VoiceRecorderBarProps) {
  const { toast } = useUI();
  const { colors, fs } = useTheme();
  const recordingOptions = useMemo(() => getVoiceRecordingOptions(), []);
  const recorder = useAudioRecorder(recordingOptions);
  const recorderState = useAudioRecorderState(recorder, 120);

  const [stage, setStage] = useState<'starting' | 'recording' | 'preparing' | 'preview'>('starting');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [liveBars, setLiveBars] = useState<number[]>([]);
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [recordedAttachment, setRecordedAttachment] = useState<SelectedAttachment | null>(null);
  const [sending, setSending] = useState(false);

  const player = useAudioPlayer(previewUri, { updateInterval: 100 });
  const playerStatus = useAudioPlayerStatus(player);

  const mountedRef = useRef(true);
  const startTimeRef = useRef<number>(0);
  const isRecordingActiveRef = useRef(false);
  const meteringSamplesRef = useRef<number[]>([]);
  const onCancelRef = useRef(onCancel);
  useEffect(() => {
    onCancelRef.current = onCancel;
  }, [onCancel]);

  const stopPreviewPlayback = useCallback(() => {
    try {
      player.pause();
    } catch {
      // ignore if player already released
    }
  }, [player]);

  useEffect(() => {
    return registerAudioStopper(stopPreviewPlayback);
  }, [stopPreviewPlayback]);

  useEffect(() => {
    mountedRef.current = true;
    let cancelled = false;

    const begin = async () => {
      pauseOtherAudioPlayers();
      try {
        await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      } catch {
        // ignore on Web
      }
      await recorder.prepareToRecordAsync();
      if (cancelled || !mountedRef.current) return;
      startTimeRef.current = Date.now();
      recorder.record();
      isRecordingActiveRef.current = true;
      setStage('recording');
    };

    void begin().catch((err) => {
      console.warn('[HEy! Audio] Aufnahme konnte nicht gestartet werden:', err);
      if (mountedRef.current && !cancelled) {
        toast('Mikrofon-Aufnahme konnte nicht gestartet werden');
        onCancelRef.current();
      }
    });

    return () => {
      cancelled = true;
      mountedRef.current = false;
      if (isRecordingActiveRef.current) {
        isRecordingActiveRef.current = false;
        void recorder.stop().catch(() => {});
      }
      if (Platform.OS !== 'web') {
        void setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
      }
    };
  }, [recorder, toast]);

  const handleDiscard = () => {
    if (sending) return;
    stopPreviewPlayback();
    if (isRecordingActiveRef.current) {
      isRecordingActiveRef.current = false;
      void recorder.stop().catch(() => {});
    }
    onCancel();
  };

  const handleStopRecording = async () => {
    if (stage !== 'recording') return;
    setStage('preparing');
    const fallbackDurationMs = Date.now() - startTimeRef.current;
    const measuredDurationMs = Math.max(recorderState.durationMillis, fallbackDurationMs, 1000);
    try {
      isRecordingActiveRef.current = false;
      await recorder.stop();
      if (Platform.OS !== 'web') {
        await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
      }
      const uri = recorder.uri;
      if (!uri) {
        throw new Error('Keine Audiodatei erstellt');
      }
      const att = await prepareRecordedVoiceAttachment(
        uri,
        measuredDurationMs,
        meteringSamplesRef.current,
      );
      if (!mountedRef.current) return;
      setRecordedAttachment(att);
      setPreviewUri(uri);
      setStage('preview');
    } catch (err) {
      console.warn('[HEy! Audio] Aufnahme stoppen fehlgeschlagen:', err);
      if (mountedRef.current) {
        toast('Sprachaufnahme konnte nicht gespeichert werden');
        onCancel();
      }
    }
  };

  const handleTogglePreviewPlay = async () => {
    if (!previewUri) return;
    if (playerStatus.playing) {
      player.pause();
      return;
    }
    pauseOtherAudioPlayers(stopPreviewPlayback);
    if (Platform.OS !== 'web') {
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
    }
    const total = playerStatus.duration > 0 ? playerStatus.duration : (recordedAttachment?.durationSec ?? 0);
    if (playerStatus.didJustFinish || (total > 0 && playerStatus.currentTime >= total - 0.08)) {
      await player.seekTo(0).catch(() => {});
    }
    player.play();
  };

  const handleSend = async () => {
    if (!recordedAttachment || sending) return;
    stopPreviewPlayback();
    setSending(true);
    try {
      await onSendVoice(recordedAttachment);
      if (mountedRef.current) onCancel();
    } catch {
      if (mountedRef.current) {
        setSending(false);
        toast('Sprachnachricht konnte nicht gesendet werden');
      }
    }
  };

  useEffect(() => {
    if (stage !== 'recording') return;
    const timer = setInterval(() => {
      if (startTimeRef.current > 0) {
        setElapsedSec(Math.max(0, Math.floor((Date.now() - startTimeRef.current) / 1000)));
      }
    }, 250);
    return () => clearInterval(timer);
  }, [stage]);

  useEffect(() => {
    if (stage !== 'recording' || typeof recorderState.metering !== 'number') return;
    const level = normalizeMeteringDb(recorderState.metering);
    meteringSamplesRef.current.push(level);
    setLiveBars(meteringSamplesRef.current.slice(-24));
  }, [recorderState.durationMillis, recorderState.metering, stage]);

  const elapsedSeconds =
    recorderState.durationMillis > 0 ? Math.floor(recorderState.durationMillis / 1000) : elapsedSec;
  const previewTotalSec =
    playerStatus.duration > 0 ? playerStatus.duration : (recordedAttachment?.durationSec ?? 0);
  const previewCurrentSec = playerStatus.didJustFinish
    ? 0
    : Math.max(0, Math.min(previewTotalSec || playerStatus.currentTime, playerStatus.currentTime));
  const previewProgress =
    previewTotalSec > 0 ? Math.max(0, Math.min(1, previewCurrentSec / previewTotalSec)) : 0;
  const previewBars = useMemo(() => {
    if (!recordedAttachment) return [];
    return recordedAttachment.waveform && recordedAttachment.waveform.length >= 8
      ? recordedAttachment.waveform
      : buildFallbackWaveform(recordedAttachment.name);
  }, [recordedAttachment]);

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: colors.surface,
          borderTopColor: colors.line,
          paddingBottom: bottomPadding,
        },
      ]}
    >
      <Pressable
        disabled={sending}
        onPress={handleDiscard}
        accessibilityRole="button"
        accessibilityLabel={stage === 'preview' ? 'Sprachnachricht verwerfen' : 'Aufnahme abbrechen'}
        style={({ pressed }) => [styles.iconBtn, { opacity: pressed ? 0.65 : 1 }]}
      >
        <Trash2 size={20} color={colors.red} />
      </Pressable>

      {stage === 'preview' && recordedAttachment ? (
        <View
          style={[
            styles.centerPill,
            { backgroundColor: colors.input, borderColor: colors.line },
          ]}
        >
          <Pressable
            disabled={sending}
            onPress={() => void handleTogglePreviewPlay()}
            accessibilityRole="button"
            accessibilityLabel={playerStatus.playing ? 'Vorschau pausieren' : 'Vorschau abspielen'}
            style={({ pressed }) => [
              styles.previewPlayBtn,
              { backgroundColor: colors.navy, opacity: pressed ? 0.8 : 1 },
            ]}
          >
            {playerStatus.playing ? (
              <Pause size={14} color="#ffffff" fill="#ffffff" />
            ) : (
              <Play size={14} color="#ffffff" fill="#ffffff" style={{ marginLeft: 1 }} />
            )}
          </Pressable>

          <View style={styles.previewWaveWrap}>
            <VoiceWaveform
              bars={previewBars}
              progress={previewProgress}
              activeColor={colors.navy}
              inactiveColor="rgba(0, 43, 73, 0.24)"
              thumbColor={colors.navy}
              disabled={sending || previewTotalSec <= 0}
              onSeekRatio={(ratio) => {
                if (previewTotalSec <= 0) return;
                void player.seekTo(ratio * previewTotalSec).catch(() => {});
              }}
            />
          </View>

          <Text style={[styles.timerText, { color: colors.g700, fontSize: fs(12.5) }]}>
            {playerStatus.playing || previewCurrentSec > 0
              ? `${formatAudioDuration(previewCurrentSec)} / ${formatAudioDuration(previewTotalSec)}`
              : formatAudioDuration(previewTotalSec)}
          </Text>
        </View>
      ) : (
        <View
          style={[
            styles.centerPill,
            { backgroundColor: colors.input, borderColor: colors.red },
          ]}
        >
          <View style={[styles.recDot, { backgroundColor: colors.red }]} />
          {stage === 'recording' && liveBars.length > 0 ? (
            <View style={styles.liveWaveRow}>
              {liveBars.map((lvl, idx) => (
                <View
                  key={idx}
                  style={[
                    styles.liveBar,
                    {
                      height: lvl <= 0 ? 3 : 3 + Math.round((lvl / 9) * 16),
                      backgroundColor: colors.red,
                    },
                  ]}
                />
              ))}
            </View>
          ) : (
            <Text style={{ flex: 1, color: colors.g900, fontSize: fs(13.5), fontWeight: '600' }}>
              {stage === 'starting'
                ? 'Mikrofon startet…'
                : stage === 'preparing'
                  ? 'Wird vorbereitet…'
                  : 'Aufnahme läuft…'}
            </Text>
          )}
          <Text style={[styles.timerText, { color: colors.red, fontSize: fs(13.5) }]}>
            {formatAudioDuration(elapsedSeconds)}
          </Text>
        </View>
      )}

      {stage === 'preview' ? (
        <Pressable
          disabled={sending || !recordedAttachment}
          onPress={() => void handleSend()}
          accessibilityRole="button"
          accessibilityLabel="Sprachnachricht senden"
          style={({ pressed }) => [
            styles.actionBtn,
            { backgroundColor: colors.red, opacity: pressed || sending ? 0.8 : 1 },
          ]}
        >
          {sending ? (
            <ActivityIndicator size="small" color="#ffffff" />
          ) : (
            <SendHorizontal size={18} color="#ffffff" />
          )}
        </Pressable>
      ) : (
        <Pressable
          disabled={stage !== 'recording'}
          onPress={() => void handleStopRecording()}
          accessibilityRole="button"
          accessibilityLabel="Aufnahme stoppen"
          style={({ pressed }) => [
            styles.actionBtn,
            {
              backgroundColor: stage === 'recording' ? colors.red : colors.g300,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          {stage === 'preparing' ? (
            <ActivityIndicator size="small" color="#ffffff" />
          ) : (
            <Square size={15} color="#ffffff" fill="#ffffff" />
          )}
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingTop: 8,
    borderTopWidth: 1,
  },
  iconBtn: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerPill: {
    flex: 1,
    minHeight: 38,
    borderRadius: 20,
    borderWidth: 1.2,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  recDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  previewPlayBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewWaveWrap: {
    flex: 1,
    justifyContent: 'center',
  },
  liveWaveRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 2.5,
    height: 22,
    overflow: 'hidden',
  },
  liveBar: {
    width: 2.5,
    borderRadius: 1.5,
  },
  timerText: {
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  actionBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
