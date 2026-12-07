export const HELP_COOLDOWN_MS = 10 * 60 * 1000;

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
 * A signal stays latched until completion, dismissal, disabling, or session reset.
 * Cooldown ignores events; expiry alone never triggers a stale prompt.
 */
export function createStuckTracker(now: () => number = Date.now) {
  let signal: StuckSignal | null = null;
  let cooldownUntil = 0;
  let enabled = true;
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
      cooldownUntil = 0;
      clear();
    },
    /** Call after success, never after a failed request or background polling. */
    completeAction: clear,
    /** Disabling clears pending signals/history, but never cancels an active cooldown. */
    setEnabled(next: boolean) {
      if (enabled === next) return;
      enabled = next;
      clear();
    },
    /** Start cooldown only when consuming a visible signal, not on repeated close events. */
    dismiss() {
      if (signal) {
        cooldownUntil = now() + HELP_COOLDOWN_MS;
        clear();
      }
      return cooldownUntil;
    },
    /** Restore only this account/server's saved deadline; ignore invalid timestamps. */
    restoreCooldown(until: number) {
      cooldownUntil = Number.isFinite(until) && until > now()
        ? Math.min(until, now() + HELP_COOLDOWN_MS) : 0;
      clear();
    },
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
      if (!enabled || time < cooldownUntil) return;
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
      if (!enabled || time < cooldownUntil) return;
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
