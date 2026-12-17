import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import type { ScreenId } from '../data/catalog';
import { createStuckTracker } from '../utils/stuckTracker';

type StuckTracker = ReturnType<typeof createStuckTracker>;

const AUTH_SCREENS: ScreenId[] = ['splash', 'login', 'register', 'onboarding'];
/** Screens that show one specific room; different rooms count as different places. */
const ROOM_SCREENS: ScreenId[] = ['chat', 'archive'];

/**
 * Owns the session-local heuristic. sessionKey changes on account, token, or server
 * changes and starts a fresh session (which also brings back a dismissed prompt);
 * null disables tracking. Nothing is persisted, so an app restart is a new session too.
 */
export function useStuckDetection(sessionKey: string | null, enabled: boolean) {
  const [stuckTracker] = useState(() => createStuckTracker());
  const stuckSignal = useSyncExternalStore(stuckTracker.subscribe, stuckTracker.getSnapshot);

  useEffect(() => { stuckTracker.reset(); }, [sessionKey, stuckTracker]);
  useEffect(() => { stuckTracker.setEnabled(enabled); }, [enabled, stuckTracker]);

  /** Close, swipe, and choosing help/feedback all consume the current prompt. */
  const dismissStuckPrompt = useCallback(() => {
    stuckTracker.dismiss();
  }, [stuckTracker]);

  // Development-only verification for AC1; no production telemetry is sent.
  useEffect(() => {
    if (__DEV__ && stuckSignal) console.info('[stuck]', stuckSignal);
  }, [stuckSignal]);

  return { stuckTracker, stuckSignal, dismissStuckPrompt };
}

/**
 * Feeds committed navigation into the tracker. Called from AppProvider (after
 * `useStuckDetection`, so a session reset runs before the new baseline is recorded)
 * because the active room ID lives in server state.
 */
export function useStuckNavigationTracking(
  stuckTracker: StuckTracker,
  sessionKey: string | null,
  screen: ScreenId,
  chatTabId: string,
  activeRoomId: string,
) {
  useEffect(() => {
    stuckTracker.visit(
      sessionKey && !AUTH_SCREENS.includes(screen) ? screen : null,
      // Chat categories count as navigation only while Chats is actually visible.
      screen === 'chats' ? chatTabId : undefined,
      ROOM_SCREENS.includes(screen) ? activeRoomId : undefined,
    );
  }, [stuckTracker, sessionKey, screen, chatTabId, activeRoomId]);
}
