/** Back-and-forth A → B → A → B must happen within this window (measured over its three changes). */
export const PING_PONG_WINDOW_MS = 10_000;
/** Presses on one target needed to count as repeated toggling. */
export const REPEAT_PRESS_COUNT = 4;
/** Window in which the repeated presses must happen. */
export const REPEAT_WINDOW_MS = 3_000;

export type StuckSignal = {
  reason: 'navigation' | 'repeated-toggle';
  screenId: string;
  tabId?: string;
  targetId?: string;
};

type Place = { screenId: string; tabId?: string; detailId?: string };

const placeKey = (p: Place) => `${p.screenId}|${p.tabId ?? ''}|${p.detailId ?? ''}`;

/**
 * Detects real back-and-forth navigation (A → B → A → B within ten seconds) or four
 * presses on one target within three seconds. Moving through different places, e.g.
 * quickly tapping through the tab bar, is normal use and never counts.
 * The clock is injectable so tests can check exact boundaries.
 * State stays in memory; no text, credentials, persistence, or network requests.
 * A signal stays latched until completion, dismissal, disabling, or session reset.
 * Once dismissed, the prompt stays hidden for the rest of the session (until reset).
 */
export function createStuckTracker(now: () => number = Date.now) {
  let signal: StuckSignal | null = null;
  let dismissed = false;
  let enabled = true;
  let context: Place | null = null;
  /** Visited places, oldest first; the first entry may be the untimed baseline. */
  let trail: Array<{ key: string; time: number }> = [];
  const repeats = new Map<string, number[]>();
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((listener) => listener());
  // Keep the current place as a baseline when an action completes there.
  const clear = () => {
    trail = context ? [{ key: placeKey(context), time: now() }] : [];
    repeats.clear();
    if (signal) {
      signal = null;
      emit();
    }
  };
  const isMuted = () => !enabled || dismissed;
  return {
    /** Subscribe to signal changes using React's external-store contract. */
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    // Keep the same object identity between events to avoid render loops.
    getSnapshot: () => signal,
    /** Start a new session: forget the previous context, history, and dismissal. */
    reset() {
      context = null;
      dismissed = false;
      clear();
    },
    /** Call after success, never after a failed request or background polling. */
    completeAction: clear,
    /** Disabling clears pending signals/history, but never undoes a dismissal. */
    setEnabled(next: boolean) {
      if (enabled === next) return;
      enabled = next;
      clear();
    },
    /** Consuming a visible prompt hides help for the rest of this session. */
    dismiss() {
      if (signal) {
        dismissed = true;
        clear();
      }
    },
    /**
     * Record the visible place. `tabId` distinguishes chat categories and `detailId`
     * distinguishes rooms, so opening different chats one after another is not "back-and-forth".
     */
    visit(screenId: string | null, tabId?: string, detailId?: string) {
      if (!screenId) {
        context = null;
        clear();
        return;
      }
      const next: Place = { screenId, tabId, detailId };
      const previous = context;
      context = next;
      if (!previous) {
        clear();
        return;
      }
      if (placeKey(previous) === placeKey(next)) return;
      // Repetitions belong to the place where they happened.
      repeats.clear();
      if (isMuted()) return;
      const time = now();
      trail = [...trail, { key: placeKey(next), time }].slice(-4);
      if (signal) return;
      // Consecutive entries always differ, so equal keys two steps apart mean A → B → A → B.
      const [a, b, c, d] = trail;
      if (a && b && c && d && a.key === c.key && b.key === d.key
        && d.time - b.time <= PING_PONG_WINDOW_MS) {
        signal = { reason: 'navigation', screenId, tabId };
        emit();
      }
    },
    /** Count repeated presses/toggles independently; callers namespace group and tab IDs. */
    repeatToggle(targetId: string) {
      if (!context || signal || isMuted()) return;
      const time = now();
      // Remove expired targets too, so inactive groups do not accumulate in memory.
      for (const [key, times] of repeats) {
        const recent = times.filter((t) => time - t <= REPEAT_WINDOW_MS);
        if (recent.length) repeats.set(key, recent);
        else repeats.delete(key);
      }
      const times = [...(repeats.get(targetId) ?? []), time];
      repeats.set(targetId, times);
      if (times.length >= REPEAT_PRESS_COUNT) {
        signal = {
          reason: 'repeated-toggle', screenId: context.screenId, tabId: context.tabId, targetId,
        };
        emit();
      }
    },
  };
}
