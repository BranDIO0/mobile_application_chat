import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import * as Network from 'expo-network';

function isNetworkStateOnline(state: Network.NetworkState): boolean {
  if (state.isConnected === false) return false;
  if (state.isInternetReachable === false) return false;
  return true;
}

/**
 * Cross-platform network reachability hook:
 * - Web: listens to `window` `online`/`offline` events and `navigator.onLine`.
 * - Native (iOS/Android / Expo Go): uses `expo-network` initial state + live listener.
 */
export function useNetworkReachability(onBecameOnline?: () => void): boolean {
  const [isNetworkOnline, setIsNetworkOnline] = useState<boolean>(() =>
    Platform.OS === 'web' && typeof navigator !== 'undefined' ? navigator.onLine !== false : true,
  );
  const wasOnlineRef = useRef<boolean>(isNetworkOnline);
  const onBecameOnlineRef = useRef(onBecameOnline);

  useEffect(() => {
    onBecameOnlineRef.current = onBecameOnline;
  }, [onBecameOnline]);

  useEffect(() => {
    const applyState = (online: boolean) => {
      const prev = wasOnlineRef.current;
      wasOnlineRef.current = online;
      setIsNetworkOnline(online);
      if (!prev && online) {
        onBecameOnlineRef.current?.();
      }
    };

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const handleOnline = () => applyState(true);
      const handleOffline = () => applyState(false);
      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);
      return () => {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
      };
    }

    let cancelled = false;
    void Network.getNetworkStateAsync()
      .then((state) => {
        if (!cancelled) applyState(isNetworkStateOnline(state));
      })
      .catch(() => {});

    const subscription = Network.addNetworkStateListener((state) => {
      if (!cancelled) applyState(isNetworkStateOnline(state));
    });

    return () => {
      cancelled = true;
      subscription.remove();
    };
  }, []);

  return isNetworkOnline;
}
