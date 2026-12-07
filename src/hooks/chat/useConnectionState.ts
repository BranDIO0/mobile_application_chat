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
import { useNetworkReachability } from './useNetworkReachability';

/**
 * Tracks app foreground/background state (React Native AppState + Web visibility),
 * cross-platform network reachability (Web + Native `expo-network`),
 * simulated offline state, and exponential backoff error counters.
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

  const [simulatedOffline, setSimulatedOfflineState] = useState<boolean>(() =>
    isSimulatedOffline(),
  );
  const [consecutivePollErrors, setConsecutivePollErrors] = useState<number>(0);
  const consecutiveErrorsRef = useRef<number>(0);
  const [pollErrorMsg, setPollErrorMsg] = useState<string | null>(null);
  const [nextRetryDelayMs, setNextRetryDelayMs] = useState<number>(CHAT_POLL_INTERVAL_MS);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const resetPollErrors = useCallback(() => {
    consecutiveErrorsRef.current = 0;
    setConsecutivePollErrors(0);
    setPollErrorMsg(null);
  }, []);

  const isNetworkOnline = useNetworkReachability(resetPollErrors);
  const isOffline = !isNetworkOnline || simulatedOffline;

  const setSimulatedOffline = useCallback(
    (offline: boolean) => {
      setSimulatedOfflineStore(offline);
      setSimulatedOfflineState(offline);
      if (!offline) {
        resetPollErrors();
      }
      toast(
        offline
          ? 'Offline-Simulation aktiviert (Netzwerk getrennt)'
          : 'Online-Modus wiederhergestellt',
      );
    },
    [resetPollErrors, toast],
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

    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const handleVisibilityChange = () => setIsForeground(!document.hidden);
      document.addEventListener('visibilitychange', handleVisibilityChange);
      return () => {
        appStateSub.remove();
        unsubSimOffline();
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      };
    }

    return () => {
      appStateSub.remove();
      unsubSimOffline();
    };
  }, []);

  const basePollIntervalMs = screen === 'chat' ? CHAT_POLL_INTERVAL_MS : LIST_POLL_INTERVAL_MS;
  const currentPollIntervalMs = computeBackoffDelayMs(basePollIntervalMs, consecutivePollErrors);
  const hasConnectionOutage = isOffline || consecutivePollErrors >= 1;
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
