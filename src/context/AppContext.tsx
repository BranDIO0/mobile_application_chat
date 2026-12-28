import { createContext, useCallback, useContext, useEffect, type ReactNode } from 'react';
import { ApiError, formatError } from '../api/client';
import { getAuthErrorMessage } from '../utils/authErrors';
import { chatApi } from '../api/chatApi';
import type { ServerMode } from '../api/mockServer';
import { useAuth } from '../hooks/useAuth';
import { useChat, type InviteState, type Member } from '../hooks/useChat';
import { useStuckNavigationTracking } from '../hooks/useStuckDetection';
import {
  UIContext,
  useUIState,
  useUI,
  type AppSettings,
  type ChatCategoryTab,
  type Dir,
  type FontSizeScale,
  type OpenFile,
} from './UIContext';

export { useUI };
export type { AppSettings, ChatCategoryTab, Dir, FontSizeScale, InviteState, Member, OpenFile };

function useAppState() {
  const auth = useAuth();
  const sessionKey =
    auth.token && auth.isSessionReady ? `${auth.serverMode}:${auth.userId}:${auth.token}` : null;
  const ui = useUIState(sessionKey);
  const chat = useChat({
    token: auth.token,
    isSessionReady: auth.isSessionReady,
    userId: auth.userId,
    userRole: auth.userRole,
    displayName: auth.displayName,
    setDisplayName: auth.setDisplayName,
    serverMode: auth.serverMode,
    screen: ui.screen,
    navigate: ui.navigate,
    replace: ui.replace,
    back: ui.back,
    toast: ui.toast,
    markOb: ui.markOb,
    onActionComplete: ui.stuckTracker.completeAction,
    setCollapsed: ui.setCollapsed,
    setSubgroupModal: ui.setSubgroupModal,
    setModuleModalOpen: ui.setModuleModalOpen,
  });
  useStuckNavigationTracking(
    ui.stuckTracker, sessionKey, ui.screen, ui.activeChatTab, chat.activeChannelId,
  );

  const toggleCollapsed = useCallback(
    (id: string, forceAccordion?: boolean) => {
      ui.stuckTracker.repeatToggle(`module:${id}`);
      ui.setCollapsed((prev) => {
        const isClosed = prev.includes(id);
        const useAccordion = forceAccordion !== undefined ? forceAccordion : ui.accordionMode;
        if (isClosed) {
          if (useAccordion) {
            const allOtherModuleIds = chat.modules.map((m) => m.id).filter((mId) => mId !== id);
            return [...new Set([...allOtherModuleIds, 'custom', 'archive'])];
          }
          return prev.filter((x) => x !== id);
        }
        return [...prev, id];
      });
    },
    [chat.modules, ui],
  );

  const collapseAll = useCallback(() => {
    ui.setCollapsed([...chat.modules.map((m) => m.id), 'custom', 'archive']);
  }, [chat.modules, ui]);

  const expandAll = useCallback(() => {
    ui.setCollapsed([]);
  }, [ui]);

  const setServerMode = useCallback(
    (mode: ServerMode) => {
      auth.setServerMode(mode);
      chat.resetServerStateForMode(mode);
    },
    [auth, chat],
  );

  const setMockMode = useCallback(
    (useMock: boolean) => {
      setServerMode(useMock ? 'mock' : 'live');
    },
    [setServerMode],
  );

  useEffect(() => {
    if (auth.sessionError) {
      ui.toast(auth.sessionError);
      if (ui.screen !== 'login' && ui.screen !== 'register' && ui.screen !== 'splash') {
        ui.reset('login', 'pop');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth.sessionError]);

  const finishSplash = useCallback(() => {
    if (auth.token && auth.isSessionReady && auth.remember) {
      ui.reset(ui.onboarded ? 'chats' : 'onboarding');
    } else {
      ui.reset('login');
    }
  }, [auth.token, auth.isSessionReady, auth.remember, ui]);

  /**
   * #137: Fehler bei Login/Registrierung nur einmal (unter dem Formular) und ohne
   * Fehlercode anzeigen. Der Code landet nur in der Entwickler-Konsole.
   */
  const toAuthErrorMessage = (err: unknown): string => {
    const code = err instanceof ApiError ? err.code : undefined;
    const fallback = formatError(err);
    if (code !== undefined) console.warn(`[auth] Fehler ${code}: ${fallback}`);
    return getAuthErrorMessage(code, fallback);
  };

  const login = async (id: string, password: string, keep: boolean): Promise<string | null> => {
    const cleanId = id.trim().toLowerCase();
    if (!cleanId) {
      return 'Bitte Hochschulkürzel eingeben.';
    }
    const cleanPw = password;
    if (!cleanPw) {
      return 'Bitte Passwort eingeben.';
    }
    try {
      const res = await chatApi.login(cleanId, cleanPw);
      if (!res.token) {
        return 'Server hat kein gültiges Session-Token zurückgegeben.';
      }
      auth.setUserId(cleanId);
      auth.setToken(res.token, keep);

      chatApi
        .getProfiles(res.token)
        .then((profRes) => {
          const list = profRes.profiles ?? [];
          chat.setProfiles(list);
          const me = list.find((p) => p.userid.toLowerCase() === cleanId);
          if (me?.fullname) auth.setDisplayName(me.fullname);
          else if (me?.nickname) auth.setDisplayName(me.nickname);
        })
        .catch(() => {});

      ui.reset(ui.onboarded ? 'chats' : 'onboarding', 'push');
      return null;
    } catch (err) {
      return toAuthErrorMessage(err);
    }
  };

  const register = async (
    id: string,
    nicknameInput: string,
    fullnameInput: string,
    password: string,
  ): Promise<string | null> => {
    const cleanId = id.trim().toLowerCase();
    const nick = (nicknameInput.trim() || cleanId).slice(0, 30);
    const full = (fullnameInput.trim() || nick).slice(0, 30);

    try {
      const res = await chatApi.register(cleanId, password, nick, full);
      if (!res.token) {
        return 'Server hat kein gültiges Session-Token zurückgegeben.';
      }
      auth.setUserId(cleanId);
      auth.setDisplayName(full);
      ui.setOnboarded(false);
      ui.setObDone([]);
      auth.setToken(res.token, true);
      ui.reset('onboarding', 'push');
      return null;
    } catch (err) {
      return toAuthErrorMessage(err);
    }
  };

  const logout = async () => {
    await auth.logout();
    ui.resetUserUiStateOnLogout();
    await chat.wipeLocalCacheOnLogout();
    ui.reset('login', 'pop');
    ui.toast('Abgemeldet · Lokaler Cache gelöscht');
  };

  const deleteAccount = async () => {
    await auth.deleteAccount();
    ui.resetUserUiStateOnLogout();
    await chat.wipeLocalCacheOnLogout();
  };

  const authState = {
    ...auth,
    setServerMode,
    setMockMode,
    finishSplash,
    login,
    register,
    logout,
    deleteAccount,
  };

  const uiState = {
    ...ui,
    toggleCollapsed,
    collapseAll,
    expandAll,
  };

  return {
    authState,
    uiState,
    serverState: chat,
    combined: {
      ...authState,
      ...uiState,
      ...chat,
    },
  };
}

export type AuthContextType = ReturnType<typeof useAppState>['authState'];
export type ServerContextType = ReturnType<typeof useAppState>['serverState'];
export type AppContextType = ReturnType<typeof useAppState>['combined'];

const AuthCtx = createContext<AuthContextType | null>(null);
const ServerCtx = createContext<ServerContextType | null>(null);
const AppCtx = createContext<AppContextType | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const { authState, uiState, serverState, combined } = useAppState();
  return (
    <AuthCtx.Provider value={authState}>
      <UIContext.Provider value={uiState}>
        <ServerCtx.Provider value={serverState}>
          <AppCtx.Provider value={combined}>{children}</AppCtx.Provider>
        </ServerCtx.Provider>
      </UIContext.Provider>
    </AuthCtx.Provider>
  );
}

export function useAuthContext() {
  const v = useContext(AuthCtx);
  if (!v) throw new Error('useAuthContext outside AppProvider');
  return v;
}

export function useServerState() {
  const v = useContext(ServerCtx);
  if (!v) throw new Error('useServerState outside AppProvider');
  return v;
}

export function useApp() {
  const v = useContext(AppCtx);
  if (!v) throw new Error('useApp outside AppProvider');
  return v;
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('') || 'MM';
