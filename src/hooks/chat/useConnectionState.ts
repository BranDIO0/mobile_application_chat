import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform, type AppStateStatus } from 'react-native';
import { isSimulatedOffline, setSimulatedOfflineStore } from '../../api/client';
import type { ScreenId } from '../../data/catalog';
import { onAppEvent } from '../../utils/platformStorage';
import {
  CHAT_POLL_INTERVAL_MS,
  LIST_POLL_INTERVAL_MS,
  computeBackoffDelayMs,
  type PollingMode,
} from './chatHelpers';

/**
 * Tracks app foreground/background state (React Native AppState + Web visibility),
 * simulated/network offline state, and exponential backoff error counters.
 */
export function useConnectionState(screen: ScreenId, toast: (text: string) => void) {
  const [isForeground, setIsForeground] = useState<boolean>(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      return !document.hidden;
    }
    return AppState.currentState === 'active';
  });
  const isForegroundRef = useRef<boolean>(isForeground);
  useEffect(() => {
    isForegroundRef.current = isForeground;
  }, [isForeground]);

  const [browserOnline, setBrowserOnline] = useState<boolean>(() =>
    Platform.OS === 'web' && typeof navigator !== 'undefined' ? navigator.onLine !== false : true,
  );
  const [simulatedOffline, setSimulatedOfflineState] = useState<boolean>(() =>
    isSimulatedOffline(),
  );
  const [consecutivePollErrors, setConsecutivePollErrors] = useState<number>(0);
  const consecutiveErrorsRef = useRef<number>(0);
  const [pollErrorMsg, setPollErrorMsg] = useState<string | null>(null);
  const [nextRetryDelayMs, setNextRetryDelayMs] = useState<number>(CHAT_POLL_INTERVAL_MS);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const isOffline = !browserOnline || simulatedOffline;

  const setSimulatedOffline = useCallback(
    (offline: boolean) => {
      setSimulatedOfflineStore(offline);
      setSimulatedOfflineState(offline);
      if (!offline) {
        consecutiveErrorsRef.current = 0;
        setConsecutivePollErrors(0);
        setPollErrorMsg(null);
      }
      toast(
        offline
          ? 'Offline-Simulation aktiviert (Netzwerk getrennt)'
          : 'Online-Modus wiederhergestellt',
      );
    },
    [toast],
  );

  const toggleSimulatedOffline = useCallback(() => {
    setSimulatedOffline(!simulatedOffline);
  }, [simulatedOffline, setSimulatedOffline]);

  useEffect(() => {
    const appStateSub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      setIsForeground(nextState === 'active');
    });

    const unsubSimOffline = onAppEvent('hse-offline-mode-change', () => {
      setSimulatedOfflineState(isSimulatedOffline());
    });

    if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof document !== 'undefined') {
      const handleVisibilityChange = () => setIsForeground(!document.hidden);
      const handleOnline = () => {
        setBrowserOnline(true);
        consecutiveErrorsRef.current = 0;
        setConsecutivePollErrors(0);
        setPollErrorMsg(null);
      };
      const handleOffline = () => setBrowserOnline(false);

      document.addEventListener('visibilitychange', handleVisibilityChange);
      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);
      return () => {
        appStateSub.remove();
        unsubSimOffline();
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
      };
    }

    return () => {
      appStateSub.remove();
      unsubSimOffline();
    };
  }, []);

  const basePollIntervalMs = screen === 'chat' ? CHAT_POLL_INTERVAL_MS : LIST_POLL_INTERVAL_MS;
  const currentPollIntervalMs = computeBackoffDelayMs(basePollIntervalMs, consecutivePollErrors);
  const hasConnectionOutage = isOffline || consecutivePollErrors >= 2;
  const pollingMode: PollingMode = isOffline
    ? 'offline'
    : !isForeground
      ? 'paused'
      : consecutivePollErrors > 0
        ? 'backoff'
        : screen === 'chat'
          ? 'chat-fast'
          : 'list-slow';

  return {
    isForeground,
    isForegroundRef,
    isOffline,
    simulatedOffline,
    setSimulatedOffline,
    toggleSimulatedOffline,
    consecutivePollErrors,
    setConsecutivePollErrors,
    consecutiveErrorsRef,
    pollErrorMsg,
    setPollErrorMsg,
    nextRetryDelayMs,
    setNextRetryDelayMs,
    isSyncing,
    setIsSyncing,
    lastSyncedAt,
    setLastSyncedAt,
    hasConnectionOutage,
    pollingMode,
    currentPollIntervalMs,
  };
}
