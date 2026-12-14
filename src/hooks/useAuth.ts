import { useCallback, useEffect, useState } from 'react';
import { ApiError, getAccessToken, setAccessToken as persistAccessToken } from '../api/client';
import { chatApi } from '../api/chatApi';
import {
  getServerMode,
  isMockModeEnabled,
  setServerModeStore,
  type ServerMode,
} from '../api/mockServer';
import { parseProgramFromUserId } from '../data/programs';
import {
  resolveBaseRoleFromUserId,
  type UserRole,
} from '../data/roles';
import {
  clearAllSessionTokens,
  getSecureItemSync,
  removeSecureItem,
  setSecureItem,
} from '../storage/secureStorage';
import {
  getSessionTokenKey,
  KV_DEVICE_KEYS,
  KV_USER_KEYS,
  LEGACY_KEYS,
} from '../storage/storageKeys';
import { isNetworkOrOfflineError } from '../utils/networkErrors';
import { getItemSync, removeItemSync, setItemSync } from '../utils/platformStorage';

export type { UserRole };

function readStoredSimulatedRole(initialUserId: string): { userId: string; role: UserRole } | null {
  if (resolveBaseRoleFromUserId(initialUserId) !== 'admin') {
    removeItemSync(LEGACY_KEYS.USER_ROLE);
    removeItemSync(KV_USER_KEYS.ROLE_SIMULATION);
    return null;
  }
  const saved = getItemSync(KV_USER_KEYS.ROLE_SIMULATION);
  if (saved === 'admin' || saved === 'dozent' || saved === 'student') {
    return { userId: initialUserId, role: saved };
  }
  return null;
}

function readStoredToken(mode: ServerMode): string | null {
  if (getItemSync(KV_DEVICE_KEYS.REMEMBER_SESSION) === 'false') return null;
  const key = getSessionTokenKey(mode);
  const stored = getSecureItemSync(key);
  if (stored) {
    if (mode !== 'mock' && stored.startsWith('mock_tok_')) {
      void removeSecureItem(key);
      return null;
    }
    return stored;
  }
  return null;
}

/**
 * Manages authentication & connection client state:
 * - userId, session token, remember flag, displayName, userRole
 * - serverMode ('live' | 'backup' | 'mock') and X-Access-Token (for HSE-Live)
 * - automatic token validation on startup via `validatetoken`
 */
export function useAuth() {
  const [serverMode, setServerModeState] = useState<ServerMode>(() => getServerMode());
  const mockMode = serverMode === 'mock';
  const [accessToken, setAccessTokenState] = useState<string>(() => getAccessToken());
  const [userId, setUserIdState] = useState(() => getItemSync('userId') ?? 'jaehit00');
  const [simulatedRoleState, setSimulatedRoleState] = useState<{
    userId: string;
    role: UserRole;
  } | null>(() => readStoredSimulatedRole(getItemSync('userId') ?? 'jaehit00'));

  const baseRole: UserRole = resolveBaseRoleFromUserId(userId);
  const detectedProgram = parseProgramFromUserId(userId);
  const isAdminUser = baseRole === 'admin';
  const activeSimulatedRole =
    isAdminUser && simulatedRoleState?.userId === userId ? simulatedRoleState.role : null;
  const userRole: UserRole = activeSimulatedRole ?? baseRole;
  const isSimulatingRole = isAdminUser && userRole !== baseRole;

  const setUserId = useCallback((nextId: string) => {
    setUserIdState(nextId);
    setSimulatedRoleState(null);
    removeItemSync(KV_USER_KEYS.ROLE_SIMULATION);
    removeItemSync(LEGACY_KEYS.USER_ROLE);
  }, []);

  const setUserRole = useCallback(
    (role: UserRole) => {
      if (!isAdminUser) return;
      if (role === baseRole) {
        setSimulatedRoleState(null);
        removeItemSync(KV_USER_KEYS.ROLE_SIMULATION);
      } else {
        setSimulatedRoleState({ userId, role });
        setItemSync(KV_USER_KEYS.ROLE_SIMULATION, role);
      }
    },
    [baseRole, isAdminUser, userId],
  );

  const [displayName, setDisplayName] = useState(
    () =>
      getItemSync(KV_USER_KEYS.DISPLAY_NAME) ??
      (isMockModeEnabled() ? 'Max Mustermann' : getItemSync(KV_USER_KEYS.USER_ID) || 'Studierender'),
  );
  const [remember, setRememberState] = useState(
    () => getItemSync(KV_DEVICE_KEYS.REMEMBER_SESSION) !== 'false',
  );
  const [token, setTokenState] = useState<string | null>(() => readStoredToken(getServerMode()));
  const [validatedToken, setValidatedToken] = useState<string | null>(null);
  const [offlineSessionToken, setOfflineSessionToken] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [sessionError, setSessionError] = useState<string | null>(null);

  useEffect(() => {
    setItemSync(KV_USER_KEYS.USER_ID, userId);
  }, [userId]);

  useEffect(() => {
    if (displayName) {
      setItemSync(KV_USER_KEYS.DISPLAY_NAME, displayName);
    } else {
      removeItemSync(KV_USER_KEYS.DISPLAY_NAME);
    }
  }, [displayName]);

  useEffect(() => {
    const key = getSessionTokenKey(getServerMode());
    setItemSync(KV_DEVICE_KEYS.REMEMBER_SESSION, String(remember));
    if (!remember || !token) {
      void removeSecureItem(key);
    } else {
      void setSecureItem(key, token, { persistent: true });
    }
  }, [remember, token]);

  const setAccessToken = useCallback((nextAccessToken: string) => {
    setAccessTokenState(nextAccessToken);
    persistAccessToken(nextAccessToken);
  }, []);

  const invalidateStoredSession = useCallback((errorText?: string) => {
    const key = getSessionTokenKey(getServerMode());
    void removeSecureItem(key);
    setTokenState(null);
    setValidatedToken(null);
    setOfflineSessionToken(null);
    if (errorText) setSessionError(errorText);
  }, []);

  // Validate stored token automatically via validatetoken.
  // Preserves the token in offline-fallback mode on network/5xx errors so cached chats remain accessible.
  useEffect(() => {
    if (!token || validatedToken === token || offlineSessionToken === token) return;
    let cancelled = false;

    chatApi
      .validateToken(token)
      .then((res) => {
        if (cancelled) return;
        if (res.message && res.message.toLowerCase().includes('not valid')) {
          invalidateStoredSession('Gespeicherter Token ist abgelaufen. Bitte neu anmelden.');
          return;
        }
        setValidatedToken(token);
        setOfflineSessionToken(null);
        setSessionError(null);
      })
      .catch((e) => {
        if (cancelled) return;
        if (e instanceof ApiError && (e.code === 456 || e.code === 403 || e.code === 404)) {
          invalidateStoredSession(
            e.code === 456
              ? 'Sitzung abgelaufen oder Token ungültig (456). Bitte erneut anmelden.'
              : undefined,
          );
          return;
        }
        if (isNetworkOrOfflineError(e)) {
          setOfflineSessionToken(token);
          return;
        }
        setOfflineSessionToken(token);
      });

    return () => {
      cancelled = true;
    };
  }, [token, validatedToken, offlineSessionToken, invalidateStoredSession]);

  const revalidateSessionIfNeeded = useCallback(async (): Promise<boolean> => {
    if (!token) return false;
    if (validatedToken === token) return true;
    try {
      const res = await chatApi.validateToken(token);
      if (res.message && res.message.toLowerCase().includes('not valid')) {
        invalidateStoredSession('Gespeicherter Token ist abgelaufen. Bitte neu anmelden.');
        return false;
      }
      setValidatedToken(token);
      setOfflineSessionToken(null);
      setSessionError(null);
      return true;
    } catch (e) {
      if (e instanceof ApiError && (e.code === 456 || e.code === 403 || e.code === 404)) {
        invalidateStoredSession(
          e.code === 456
            ? 'Sitzung abgelaufen oder Token ungültig (456). Bitte erneut anmelden.'
            : undefined,
        );
        return false;
      }
      return false;
    }
  }, [token, validatedToken, invalidateStoredSession]);

  const setToken = useCallback(
    (nextToken: string | null, keepSession?: boolean) => {
      setSessionError(null);
      const keep = keepSession !== undefined ? keepSession : remember;
      if (keepSession !== undefined) {
        setRememberState(keepSession);
      }
      const key = getSessionTokenKey(getServerMode());
      if (nextToken && keep) {
        void setSecureItem(key, nextToken, { persistent: true });
      } else {
        void removeSecureItem(key);
      }
      if (nextToken) {
        setValidatedToken(nextToken);
        setOfflineSessionToken(null);
      } else {
        setValidatedToken(null);
        setOfflineSessionToken(null);
      }
      setTokenState(nextToken);
    },
    [remember],
  );

  /** Switches the active token when the user toggles between HSE-Live, Backup-Server, and Mockup-Daten. */
  const syncModeToken = useCallback((mode: ServerMode) => {
    setSessionError(null);
    const stored = readStoredToken(mode);
    setValidatedToken(null);
    setOfflineSessionToken(null);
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
    try {
      if (token) await chatApi.logout(token).catch(() => {});
    } finally {
      await clearAllSessionTokens();
      removeItemSync(KV_USER_KEYS.ROLE_SIMULATION);
      removeItemSync(LEGACY_KEYS.USER_ROLE);
      removeItemSync(KV_USER_KEYS.DISPLAY_NAME);
      setDisplayName('');
      setSimulatedRoleState(null);
      setTokenState(null);
      setValidatedToken(null);
      setOfflineSessionToken(null);
      setLoggingOut(false);
    }
  }, [token]);

  const deleteAccount = useCallback(async () => {
    if (!token) return;
    await chatApi.deregister(token);
    await clearAllSessionTokens();
    removeItemSync(KV_USER_KEYS.ROLE_SIMULATION);
    removeItemSync(LEGACY_KEYS.USER_ROLE);
    removeItemSync(KV_USER_KEYS.DISPLAY_NAME);
    setDisplayName('');
    setSimulatedRoleState(null);
    setTokenState(null);
    setValidatedToken(null);
    setOfflineSessionToken(null);
  }, [token]);

  const needsOnlineValidation = Boolean(
    token && offlineSessionToken === token && validatedToken !== token,
  );
  const validatingSession = Boolean(
    token && validatedToken !== token && offlineSessionToken !== token,
  );
  const isSessionReady = Boolean(
    token && (validatedToken === token || offlineSessionToken === token),
  );

  return {
    serverMode,
    setServerMode,
    mockMode,
    setMockMode,
    accessToken,
    setAccessToken,
    baseRole,
    detectedProgram,
    isAdminUser,
    isSimulatingRole,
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
    needsOnlineValidation,
    revalidateSessionIfNeeded,
    loggingOut,
    sessionError,
    clearSessionError: () => setSessionError(null),
    logout,
    deleteAccount,
  };
}
