import { Platform } from 'react-native';
import { ERROR_CODES, type ApiResponse } from '../types';
import {
  getSecureItemSync,
  removeSecureItem,
  setSecureItem,
} from '../storage/secureStorage';
import { KV_DEVICE_KEYS, SECURE_KEYS } from '../storage/storageKeys';
import { getServerMode, handleMockRequest, isMockModeEnabled } from './mockServer';
import { emitAppEvent, getItemSync, removeItemSync, setItemSync } from '../utils/platformStorage';

/** Direct HSE & Backup server URLs (used natively on iOS/Android without CORS restrictions). */
export const DIRECT_LIVE_URL = 'https://www2.hs-esslingen.de/~chkohl/chat';
export const DIRECT_BACKUP_URL = 'https://api.chat.throin.de';

/** Same-origin Metro dev proxy paths (see metro.config.js) avoiding Web CORS issues. */
const WEB_LIVE_PROXY_URL = '/api-proxy';
const WEB_BACKUP_PROXY_URL = '/api-backup-proxy';

export function isSimulatedOffline(): boolean {
  return getItemSync(KV_DEVICE_KEYS.SIMULATE_OFFLINE) === 'true';
}

export function setSimulatedOfflineStore(offline: boolean): void {
  if (offline) {
    setItemSync(KV_DEVICE_KEYS.SIMULATE_OFFLINE, 'true');
  } else {
    removeItemSync(KV_DEVICE_KEYS.SIMULATE_OFFLINE);
  }
  emitAppEvent('hse-offline-mode-change');
}

/** Reads the X-Access-Token from Secure Storage (or optional EXPO_PUBLIC_ACCESS_TOKEN). */
export function getAccessToken(): string {
  const envToken =
    typeof process !== 'undefined' && process.env
      ? (process.env.EXPO_PUBLIC_ACCESS_TOKEN as string | undefined)
      : undefined;
  return getSecureItemSync(SECURE_KEYS.ACCESS_TOKEN)?.trim() || envToken?.trim() || '';
}

/** Persists or clears the X-Access-Token in Secure Storage (never committed to Git or localStorage). */
export function setAccessToken(token: string): void {
  const cleaned = token.trim();
  if (cleaned) {
    void setSecureItem(SECURE_KEYS.ACCESS_TOKEN, cleaned, { persistent: true });
  } else {
    void removeSecureItem(SECURE_KEYS.ACCESS_TOKEN);
  }
}

function shouldUseWebDevProxy(): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host.startsWith('192.168.') ||
    host.startsWith('10.')
  );
}

export function getActiveBaseUrl(): string {
  const isBackup = getServerMode() === 'backup';
  if (shouldUseWebDevProxy()) {
    return isBackup ? WEB_BACKUP_PROXY_URL : WEB_LIVE_PROXY_URL;
  }
  return isBackup ? DIRECT_BACKUP_URL : DIRECT_LIVE_URL;
}

/** Error thrown for every non-2xx response. `code` is the HTTP status (e.g. 451–469). */
export class ApiError extends Error {
  code: number;
  response: ApiResponse;

  constructor(code: number, response: ApiResponse) {
    super(response.message || `HTTP ${code}`);
    this.code = code;
    this.response = response;
  }
}

/** Converts API and network errors into human-readable messages with status codes. */
export function formatError(error: unknown): string {
  if (error instanceof ApiError) {
    if (
      error.message.startsWith('403 Forbidden:') ||
      error.message.startsWith('Apache 403 Forbidden:') ||
      error.message.startsWith('HTTP 404')
    ) {
      return error.message;
    }
    if (error.code === 403 || error.code === 404) {
      if (error.response?.message && !error.response.message.startsWith('HTTP ')) {
        return `Fehlender Parameter (${error.code}): ${error.response.message}`;
      }
    }
    const mapped = ERROR_CODES[error.code];
    if (mapped) {
      return `Fehler ${error.code}: ${mapped}`;
    }
    if (error.code >= 500) {
      return `Serverfehler (${error.code}): Der Chat-Server ist derzeit nicht erreichbar.`;
    }
    return `HTTP ${error.code}: ${error.message}`;
  }
  if (error instanceof Error) {
    if (
      error.message.includes('Failed to fetch') ||
      error.message.includes('NetworkError') ||
      error.message.includes('Network request failed')
    ) {
      return 'Netzwerkfehler: Keine Verbindung zum Chat-Server möglich.';
    }
    return error.message;
  }
  return String(error);
}

type Params = Record<string, string | number | boolean | undefined>;

function buildRequestUrlAndInit(
  baseUrl: string,
  method: 'GET' | 'POST',
  name: string,
  params: Params,
  accessToken?: string,
): { url: string; init: RequestInit } {
  let url = `${baseUrl}/`;
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  // The HSE Live Apache server only allows "X-Access-Token, Content-Type" in
  // Access-Control-Allow-Headers. Sending Cache-Control / Pragma on Web breaks
  // CORS preflight ("Failed to fetch"). On Web, fetch's `cache: 'no-store'`
  // already bypasses the HTTP cache without extra request headers.
  if (Platform.OS !== 'web') {
    headers['Cache-Control'] = 'no-cache, no-store, must-revalidate';
    headers.Pragma = 'no-cache';
  }
  if (accessToken) {
    headers['X-Access-Token'] = accessToken;
  }
  const init: RequestInit = { method, headers };
  if (Platform.OS === 'web') {
    init.cache = 'no-store';
  }

  if (method === 'GET') {
    const parts: string[] = [`request=${encodeURIComponent(name)}`];
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined) {
        parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
      }
    }
    url += `?${parts.join('&')}`;
  } else {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify({ request: name, ...params });
  }

  return { url, init };
}

/**
 * The chat server has a single endpoint. The command is selected via `request`:
 * - GET:  everything as query parameters
 * - POST: everything (including `request`) as JSON body
 */
export async function request<T = ApiResponse>(
  method: 'GET' | 'POST',
  name: string,
  params: Params = {},
): Promise<T> {
  if (isSimulatedOffline()) {
    throw new Error('Offline-Modus-Simulation ist aktiv (siehe Einstellungen).');
  }
  const webOffline =
    Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.onLine === false;
  if (webOffline) {
    throw new Error('Failed to fetch: Offline mode active');
  }

  if (isMockModeEnabled()) {
    return handleMockRequest<T>(name, params);
  }

  const mode = getServerMode();
  const baseUrl = getActiveBaseUrl();
  const accessToken = mode === 'live' ? getAccessToken() : '';
  const { url, init } = buildRequestUrlAndInit(baseUrl, method, name, params, accessToken);

  let res: Response;
  try {
    res = await fetch(url, init);
  } catch (err) {
    console.warn('[HEy! API] Netzwerkfehler:', method, name, url, err);
    throw err;
  }
  const text = await res.text();

  let data: ApiResponse;
  try {
    data = JSON.parse(text);
  } catch {
    const isHtml = /^\s*<!doctype|^\s*<html/i.test(text);
    const serverLabel = mode === 'backup' ? 'api.chat.throin.de' : 'www2.hs-esslingen.de';
    let cleanMessage: string;
    if (res.status === 403 && mode === 'live') {
      cleanMessage = accessToken
        ? '403 Forbidden: Der X-Access-Token wurde vom HSE-Server abgelehnt. Bitte Token prüfen.'
        : '403 Forbidden: Für den HSE-Live-Server ist ein gültiger X-Access-Token erforderlich.';
    } else if (isHtml && res.status === 404) {
      cleanMessage = `HTTP 404 (Not Found): Chat-Endpunkt auf ${serverLabel} nicht gefunden.`;
    } else if (isHtml) {
      cleanMessage = `HTTP ${res.status} (${res.statusText || 'Server Error'}) auf ${serverLabel}`;
    } else {
      cleanMessage = text || res.statusText;
    }
    data = { status: res.ok ? 'ok' : 'error', code: res.status, message: cleanMessage };
  }

  if (!res.ok || data.status === 'error') {
    throw new ApiError(data.code || res.status, data);
  }
  return data as T;
}
