import { Linking, Platform } from 'react-native';

/** Gemeinsame Form der Expo-Berechtigungsantworten (expo-camera, expo-media-library, …). */
export interface PermissionLike {
  granted: boolean;
  canAskAgain: boolean;
  status?: string;
}

/**
 * - `granted`: Zugriff erlaubt
 * - `askable`: Das System kann (noch) per Dialog nachfragen
 * - `blocked`: Dauerhaft abgelehnt – nur noch über die Einstellungen änderbar
 */
export type PermissionState = 'granted' | 'askable' | 'blocked';

export function getPermissionState(
  permission: PermissionLike | null | undefined,
  platform: string = Platform.OS,
): PermissionState {
  if (!permission) return 'askable';
  if (permission.granted) return 'granted';
  if (!permission.canAskAgain) return 'blocked';
  // Browser fragen nach einer Ablehnung nicht erneut; expo-camera meldet dort trotzdem canAskAgain: true.
  if (platform === 'web' && permission.status === 'denied') return 'blocked';
  return 'askable';
}

/** Nur iOS/Android können die App-Einstellungsseite direkt öffnen (Web nicht). */
export function canOpenAppSettings(platform: string = Platform.OS): boolean {
  return platform === 'ios' || platform === 'android';
}

/** Öffnet die Einstellungen dieser App. Liefert `false`, wenn das nicht möglich war. */
export async function openAppSettings(): Promise<boolean> {
  if (!canOpenAppSettings()) return false;
  try {
    await Linking.openSettings();
    return true;
  } catch {
    return false;
  }
}

/** Fehler für verweigerte Berechtigungen; `canAskAgain === false` heißt: Einstellungen anbieten. */
export class PermissionDeniedError extends Error {
  readonly canAskAgain: boolean;

  constructor(message: string, canAskAgain: boolean) {
    super(message);
    this.name = 'PermissionDeniedError';
    this.canAskAgain = canAskAgain;
  }
}
