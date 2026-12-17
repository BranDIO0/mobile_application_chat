import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

interface VoiceWaveformProps {
  bars: number[];
  progress: number;
  activeColor: string;
  inactiveColor: string;
  thumbColor?: string;
  showThumb?: boolean;
  disabled?: boolean;
  onSeekRatio?: (ratio: number) => void;
  onLongPress?: () => void;
}

/**
 * WhatsApp-style speech waveform bar track with optional seekable scrubber dot.
 * Levels (0..9) map from small 3px dots (silence) up to 22px vertical pills (speech).
 */
export function VoiceWaveform({
  bars,
  progress,
  activeColor,
  inactiveColor,
  thumbColor = activeColor,
  showThumb = true,
  disabled = false,
  onSeekRatio,
  onLongPress,
}: VoiceWaveformProps) {
  const [trackWidth, setTrackWidth] = useState(0);
  const clampedProgress = Math.max(0, Math.min(1, progress));
  const denom = Math.max(1, bars.length - 1);

  return (
    <Pressable
      hitSlop={8}
      disabled={disabled && !onLongPress}
      onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}
      onPress={(e) => {
        if (disabled || !onSeekRatio || trackWidth <= 0) return;
        onSeekRatio(Math.max(0, Math.min(1, e.nativeEvent.locationX / trackWidth)));
      }}
      onLongPress={onLongPress}
      delayLongPress={400}
      style={styles.touchArea}
    >
      <View style={styles.barsRow}>
        {bars.map((level, idx) => {
          const norm = Math.max(0, Math.min(9, level));
          const height = norm <= 0 ? 3 : 3 + Math.round((norm / 9) * 19);
          const ratio = idx / denom;
          const isPlayed = clampedProgress > 0 && ratio <= clampedProgress;
          return (
            <View
              key={idx}
              style={[
                styles.bar,
                {
                  height,
                  backgroundColor: isPlayed ? activeColor : inactiveColor,
                },
              ]}
            />
          );
        })}
      </View>
      {showThumb ? (
        <View
          pointerEvents="none"
          style={[
            styles.thumb,
            {
              backgroundColor: thumbColor,
              left: `${Math.round(clampedProgress * 100)}%`,
            },
          ]}
        />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  touchArea: {
    height: 24,
    justifyContent: 'center',
    position: 'relative',
    width: '100%',
  },
  barsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 24,
    width: '100%',
    gap: 2,
  },
  bar: {
    width: 2.6,
    borderRadius: 1.5,
  },
  thumb: {
    position: 'absolute',
    width: 11,
    height: 11,
    borderRadius: 5.5,
    marginLeft: -5.5,
  },
});
