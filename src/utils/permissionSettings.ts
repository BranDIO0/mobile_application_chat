import { Linking, Platform } from 'react-native';

/**
 * Helpers for permissions that were permanently denied (#92).
 *
 * Once a user has denied a permission and iOS/Android will not show the system
 * prompt again (`canAskAgain === false`), calling `requestPermission()` does
 * nothing. The only way back is the system settings of the app.
 */

/** Which permission was blocked – used for user-facing texts. */
export type BlockedPermissionKind = 'camera' | 'photos';

/**
 * Thrown when a permission is permanently denied, so the UI can offer
 * an "Einstellungen öffnen" action instead of a plain error toast.
 */
export class PermissionBlockedError extends Error {
  readonly kind: BlockedPermissionKind;

  constructor(kind: BlockedPermissionKind, message: string) {
    super(message);
    this.name = 'PermissionBlockedError';
    this.kind = kind;
  }
}

/**
 * True when the system will not ask again and the user has to enable the
 * permission in the settings. Never true on web (browser handles it).
 */
export function isPermissionBlocked(
  permission: { granted: boolean; canAskAgain: boolean } | null | undefined,
): boolean {
  if (Platform.OS === 'web' || !permission) return false;
  return !permission.granted && permission.canAskAgain === false;
}

/** Whether the app can jump to its own system settings page. */
export const canOpenAppSettings = Platform.OS === 'ios' || Platform.OS === 'android';

/** Opens the app's page in the system settings. Returns false if that failed. */
export async function openAppSettings(): Promise<boolean> {
  if (!canOpenAppSettings) return false;
  try {
    await Linking.openSettings();
    return true;
  } catch {
    return false;
  }
}
