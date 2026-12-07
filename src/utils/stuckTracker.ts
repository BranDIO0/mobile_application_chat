export type StuckSignal = {
  reason: 'navigation' | 'repeated-toggle';
  screenId: string;
  tabId?: string;
  targetId?: string;
};

/**
 * Detects three navigation changes in eight seconds or four toggles of one target
 * in three seconds. The clock is injectable so tests can check exact boundaries.
 * State stays in memory; no text, credentials, persistence, or network requests.
 * A signal stays latched until a completed action or session reset clears it.
 */
export function createStuckTracker(now: () => number = Date.now) {
  let signal: StuckSignal | null = null;
  let context: { screenId: string; tabId?: string } | null = null;
  let navigation: number[] = [];
  const repeats = new Map<string, number[]>();
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((listener) => listener());
  // Keep the current screen as a baseline when an action completes there.
  const clear = () => {
    navigation = [];
    repeats.clear();
    if (signal) {
      signal = null;
      emit();
    }
  };
  return {
    /** Subscribe to signal changes using React's external-store contract. */
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    // Keep the same object identity between events to avoid render loops.
    getSnapshot: () => signal,
    /** Discard the previous session's context as well as its event history. */
    reset() {
      context = null;
      clear();
    },
    /** Call after success, never after a failed request or background polling. */
    completeAction: clear,
    /** Count actual screen/category changes; the initial visit is only a baseline. */
    visit(screenId: string | null, tabId?: string) {
      if (!screenId) {
        context = null;
        clear();
        return;
      }
      const previous = context;
      context = { screenId, tabId };
      if (!previous || (previous.screenId === screenId && previous.tabId === tabId)) return;
      // Repetitions belong to the screen/tab where they happened.
      repeats.clear();
      const time = now();
      navigation = navigation.filter((t) => time - t <= 8000);
      navigation.push(time);
      if (navigation.length >= 3 && !signal) {
        signal = { reason: 'navigation', ...context };
        emit();
      }
      navigation = navigation.slice(-3);
    },
    /** Count repeated presses/toggles independently; callers namespace group and tab IDs. */
    repeatToggle(targetId: string) {
      if (!context || signal) return;
      const time = now();
      // Remove expired targets too, so inactive groups do not accumulate in memory.
      for (const [key, times] of repeats) {
        const recent = times.filter((t) => time - t <= 3000);
        if (recent.length) repeats.set(key, recent);
        else repeats.delete(key);
      }
      const times = [...(repeats.get(targetId) ?? []), time];
      repeats.set(targetId, times);
      if (times.length >= 4) {
        signal = { reason: 'repeated-toggle', ...context, targetId };
        emit();
      }
    },
  };
}
