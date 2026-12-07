import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import type { ScreenId } from '../data/catalog';
import { createStuckTracker } from '../utils/stuckTracker';
import { getItemSync, setItemSync } from '../utils/platformStorage';

const AUTH_SCREENS: ScreenId[] = ['splash', 'login', 'register', 'onboarding'];

/**
 * Connects the session-local heuristic to committed navigation state.
 * sessionKey changes on account, token, or server changes; null disables tracking.
 * Persist only the cooldown deadline per account/server, never the session token.
 */
export function useStuckDetection(
  sessionKey: string | null, screen: ScreenId, tabId: string,
  enabled: boolean, cooldownScope: string,
) {
  const [stuckTracker] = useState(() => createStuckTracker());
  const stuckSignal = useSyncExternalStore(stuckTracker.subscribe, stuckTracker.getSnapshot);

  const cooldownKey = `hey_help_cooldown_v1:${cooldownScope}`;
  // Reset before recording a new session's baseline; reloads keep its saved cooldown.
  useEffect(() => {
    stuckTracker.reset();
    if (sessionKey) stuckTracker.restoreCooldown(Number(getItemSync(cooldownKey)));
  }, [sessionKey, cooldownKey, stuckTracker]);
  useEffect(() => { stuckTracker.setEnabled(enabled); }, [enabled, stuckTracker]);

  /** Close, swipe, and choosing help/feedback all consume the current prompt once. */
  const dismissStuckPrompt = useCallback(() => {
    if (!sessionKey) return;
    const until = stuckTracker.dismiss();
    setItemSync(cooldownKey, String(until));
  }, [sessionKey, cooldownKey, stuckTracker]);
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

  return { stuckTracker, stuckSignal, dismissStuckPrompt };
}
