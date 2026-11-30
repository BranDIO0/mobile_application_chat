import { useCallback, useEffect, useState } from 'react';
import { ApiError, getAccessToken, setAccessToken as persistAccessToken } from '../api/client';
import { chatApi } from '../api/chatApi';
import {
  getServerMode,
  isMockModeEnabled,
  setServerModeStore,
  type ServerMode,
} from '../api/mockServer';

export type UserRole = 'admin' | 'dozent' | 'student';

const USER_ROLE_STORAGE_KEY = 'hey_user_role';

function readStoredUserRole(): UserRole {
  const saved = localStorage.getItem(USER_ROLE_STORAGE_KEY);
  if (saved === 'admin' || saved === 'dozent' || saved === 'student') {
    return saved;
  }
  return 'admin';
}

function getTokenStorageKey(mode: ServerMode): string {
  if (mode === 'mock') return 'token_mock';
  if (mode === 'backup') return 'token_backup';
  return 'token_live';
}

function readStoredToken(mode: ServerMode): string | null {
  if (localStorage.getItem('remember') === 'false') return null;
  const key = getTokenStorageKey(mode);
  const stored = localStorage.getItem(key);
  if (stored) {
    if (mode !== 'mock' && stored.startsWith('mock_tok_')) {
      localStorage.removeItem(key);
      return null;
    }
    return stored;
  }
  const legacy = localStorage.getItem('token');
  if (legacy) {
    const isMockTok = legacy.startsWith('mock_tok_');
    if ((mode === 'mock') === isMockTok) {
      localStorage.setItem(key, legacy);
      localStorage.removeItem('token');
      return legacy;
    }
    localStorage.removeItem('token');
  }
  return null;
}

/**
 * Manages authentication & connection client state:
 * - userId, session token, remember flag, displayName
 * - serverMode ('live' | 'backup' | 'mock') and X-Access-Token (for HSE-Live)
 * - automatic token validation on startup via `validatetoken`
 */
export function useAuth() {
  const [serverMode, setServerModeState] = useState<ServerMode>(() => getServerMode());
  const mockMode = serverMode === 'mock';
  const [accessToken, setAccessTokenState] = useState<string>(() => getAccessToken());
  const [userRole, setUserRoleState] = useState<UserRole>(() => readStoredUserRole());

  const setUserRole = useCallback((role: UserRole) => {
    setUserRoleState(role);
    localStorage.setItem(USER_ROLE_STORAGE_KEY, role);
  }, []);

  const [userId, setUserId] = useState(() => localStorage.getItem('userId') ?? 'asesit00');
  const [displayName, setDisplayName] = useState(
    () =>
      localStorage.getItem('displayName') ??
      (isMockModeEnabled() ? 'Max Mustermann' : localStorage.getItem('userId') || 'Studierender'),
  );
  const [remember, setRememberState] = useState(() => localStorage.getItem('remember') !== 'false');
  const [token, setTokenState] = useState<string | null>(() => readStoredToken(getServerMode()));
  const [validatedToken, setValidatedToken] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [sessionError, setSessionError] = useState<string | null>(null);

  useEffect(() => localStorage.setItem('userId', userId), [userId]);

  useEffect(() => {
    localStorage.setItem('displayName', displayName);
  }, [displayName]);

  useEffect(() => {
    const key = getTokenStorageKey(getServerMode());
    localStorage.setItem('remember', String(remember));
    if (!remember || !token) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, token);
    }
  }, [remember, token]);

  const setAccessToken = useCallback((nextAccessToken: string) => {
    setAccessTokenState(nextAccessToken);
    persistAccessToken(nextAccessToken);
  }, []);

  // Validate stored token automatically via validatetoken
  useEffect(() => {
    if (!token || validatedToken === token) return;
    let cancelled = false;

    chatApi
      .validateToken(token)
      .then((res) => {
        if (cancelled) return;
        if (res.message && res.message.toLowerCase().includes('not valid')) {
          const key = getTokenStorageKey(getServerMode());
          localStorage.removeItem(key);
          localStorage.removeItem('token');
          setTokenState(null);
          setValidatedToken(null);
          setSessionError('Gespeicherter Token ist abgelaufen. Bitte neu anmelden.');
          return;
        }
        setValidatedToken(token);
        setSessionError(null);
      })
      .catch((e) => {
        if (cancelled) return;
        if (e instanceof ApiError && (e.code === 456 || e.code === 403 || e.code === 404)) {
          const key = getTokenStorageKey(getServerMode());
          localStorage.removeItem(key);
          localStorage.removeItem('token');
          setTokenState(null);
          setValidatedToken(null);
          if (e.code === 456) {
            setSessionError('Sitzung abgelaufen oder Token ungültig (456). Bitte erneut anmelden.');
          }
        } else {
          setTokenState(null);
          setValidatedToken(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [token, validatedToken]);

  const setToken = useCallback(
    (nextToken: string | null, keepSession?: boolean) => {
      setSessionError(null);
      const keep = keepSession !== undefined ? keepSession : remember;
      if (keepSession !== undefined) {
        setRememberState(keepSession);
      }
      const key = getTokenStorageKey(getServerMode());
      if (nextToken && keep) {
        localStorage.setItem(key, nextToken);
      } else if (!nextToken) {
        localStorage.removeItem(key);
        localStorage.removeItem('token');
      }
      if (nextToken) setValidatedToken(nextToken);
      else setValidatedToken(null);
      setTokenState(nextToken);
    },
    [remember],
  );

  /** Switches the active token when the user toggles between HSE-Live, Backup-Server, and Mockup-Daten. */
  const syncModeToken = useCallback((mode: ServerMode) => {
    setSessionError(null);
    const stored = readStoredToken(mode);
    setValidatedToken(null);
    setTokenState(stored);
  }, []);

  const setServerMode = useCallback(
    (mode: ServerMode) => {
      setServerModeStore(mode);
      setServerModeState(mode);
      syncModeToken(mode);
    },
    [syncModeToken],
  );

  const setMockMode = useCallback(
    (useMock: boolean) => {
      setServerMode(useMock ? 'mock' : 'live');
    },
    [setServerMode],
  );

  const logout = useCallback(async () => {
    setLoggingOut(true);
    const key = getTokenStorageKey(getServerMode());
    try {
      if (token) await chatApi.logout(token).catch(() => {}); // token is dropped locally anyway
    } finally {
      localStorage.removeItem(key);
      localStorage.removeItem('token');
      setTokenState(null);
      setValidatedToken(null);
      setLoggingOut(false);
    }
  }, [token]);

  const deleteAccount = useCallback(async () => {
    if (!token) return;
    const key = getTokenStorageKey(getServerMode());
    await chatApi.deregister(token);
    localStorage.removeItem(key);
    localStorage.removeItem('token');
    setTokenState(null);
    setValidatedToken(null);
  }, [token]);

  const validatingSession = Boolean(token && validatedToken !== token);
  const isSessionReady = Boolean(token && validatedToken === token);

  return {
    serverMode,
    setServerMode,
    mockMode,
    setMockMode,
    accessToken,
    setAccessToken,
    userRole,
    setUserRole,
    userId,
    setUserId,
    displayName,
    setDisplayName,
    remember,
    setRemember: setRememberState,
    token,
    setToken,
    syncModeToken,
    validatingSession,
    isSessionReady,
    loggingOut,
    sessionError,
    clearSessionError: () => setSessionError(null),
    logout,
    deleteAccount,
  };
}
