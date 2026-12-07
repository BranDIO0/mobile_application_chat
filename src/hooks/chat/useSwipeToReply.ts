import { useMemo, useState } from 'react';
import { Animated, PanResponder, Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

const SWIPE_THRESHOLD = 48;
const MAX_SWIPE_DISTANCE = 64;

/**
 * Lightweight right-swipe gesture hook for mobile touch devices to quickly reply to a message.
 * Automatically disabled on Web, during selection mode, in archived rooms, or with `reducedMotion`.
 */
export function useSwipeToReply<T>(
  enabled: boolean,
  payload: T,
  onTriggerReply?: (item: T) => void,
) {
  const [translateX] = useState(() => new Animated.Value(0));

  const panHandlers = useMemo(() => {
    if (!enabled || !onTriggerReply || Platform.OS === 'web') {
      return {};
    }

    let triggered = false;

    const resetPosition = () => {
      Animated.spring(translateX, {
        toValue: 0,
        useNativeDriver: true,
        bounciness: 6,
      }).start();
    };

    const responder = PanResponder.create({
      onMoveShouldSetPanResponder: (_evt, g) =>
        g.dx > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.6,
      onPanResponderGrant: () => {
        triggered = false;
      },
      onPanResponderMove: (_evt, g) => {
        const clamped = Math.max(0, Math.min(MAX_SWIPE_DISTANCE, g.dx));
        translateX.setValue(clamped);
        if (!triggered && clamped >= SWIPE_THRESHOLD) {
          triggered = true;
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        }
      },
      onPanResponderRelease: (_evt, g) => {
        if (triggered || g.dx >= SWIPE_THRESHOLD) {
          onTriggerReply(payload);
        }
        triggered = false;
        resetPosition();
      },
      onPanResponderTerminate: () => {
        triggered = false;
        resetPosition();
      },
    });

    return responder.panHandlers;
  }, [enabled, onTriggerReply, payload, translateX]);

  return { translateX, panHandlers };
}
