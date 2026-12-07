import { useEffect, useState, useSyncExternalStore } from 'react';
import type { ScreenId } from '../data/catalog';
import { createStuckTracker } from '../utils/stuckTracker';

const AUTH_SCREENS: ScreenId[] = ['splash', 'login', 'register', 'onboarding'];

/**
 * Connects the session-local heuristic to committed navigation state.
 * sessionKey changes on account, token, or server changes; null disables tracking.
 * Exposes a signal for the later help UI, without showing a prompt in AC1.
 */
export function useStuckDetection(sessionKey: string | null, screen: ScreenId, tabId: string) {
  const [stuckTracker] = useState(() => createStuckTracker());
  const stuckSignal = useSyncExternalStore(stuckTracker.subscribe, stuckTracker.getSnapshot);

  // Reset before recording the new session's first screen as its baseline.
  useEffect(() => { stuckTracker.reset(); }, [sessionKey, stuckTracker]);
  useEffect(() => {
    stuckTracker.visit(
      sessionKey && !AUTH_SCREENS.includes(screen) ? screen : null,
      // Chat categories count as navigation only while Chats is actually visible.
      screen === 'chats' ? tabId : undefined,
    );
  }, [sessionKey, screen, tabId, stuckTracker]);

  // Development-only verification for AC1; no production telemetry is sent.
  useEffect(() => {
    if (__DEV__ && stuckSignal) console.info('[stuck]', stuckSignal);
  }, [stuckSignal]);

  return { stuckTracker, stuckSignal };
}
