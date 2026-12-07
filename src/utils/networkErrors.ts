import { Platform } from 'react-native';
import { ApiError, isSimulatedOffline } from '../api/client';

/**
 * Returns true if the runtime explicitly reports being offline
 * (either via the app's offline simulation or Web's `navigator.onLine === false`).
 */
export function isExplicitlyOffline(): boolean {
  const webOffline =
    Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.onLine === false;
  return isSimulatedOffline() || webOffline;
}

/**
 * Detects whether an error represents a connectivity / offline / transient server outage
 * rather than an authentication or client validation failure.
 */
export function isNetworkOrOfflineError(err: unknown): boolean {
  if (isExplicitlyOffline()) return true;
  if (err instanceof ApiError) {
    return err.code >= 500 || err.code === 0;
  }
  if (err instanceof Error) {
    const msg = err.message.toLowerCase();
    return (
      msg.includes('failed to fetch') ||
      msg.includes('load failed') ||
      msg.includes('networkerror') ||
      msg.includes('network request failed') ||
      msg.includes('offline') ||
      msg.includes('timeout')
    );
  }
  return false;
}
