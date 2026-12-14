import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { INITIAL_MODULES, TAFEL, type FileAtt, type ScreenId } from '../data/catalog';
import { useStuckDetection } from '../hooks/useStuckDetection';
import { KV_DEVICE_KEYS, KV_USER_KEYS } from '../storage/storageKeys';
import { getItemSync, removeItemSync, setItemSync } from '../utils/platformStorage';

export type Dir = 'push' | 'pop' | 'fade';
export type OpenFile = { file: FileAtt; sharedBy: string; channelId: string };
export type PendingChatJump = { channelId: string; msgId: string; query?: string };
export type FontSizeScale = '100' | '115' | '130';
export type ChatCategoryTab = 'ws26' | 'custom' | 'archive';

export interface AppSettings {
  highContrast: boolean;
  fontSizeScale: FontSizeScale;
  showTabLabels: boolean;
  reducedMotion: boolean;
  contextualHelp: boolean;
}

export const DEFAULT_SETTINGS: AppSettings = {
  highContrast: false,
  fontSizeScale: '100',
  showTabLabels: true,
  reducedMotion: false,
  contextualHelp: true,
};

/**
 * Manages cross-screen client & UI state:
 * - Screen navigation stack, transition direction, active chat tab
 * - Global modals (SubgroupModal, ModuleModal) & toast messages
 * - Persistent accessibility settings, onboarding progress, muted subrooms, and tree collapse state
 */
export function useUIState(sessionKey: string | null, cooldownScope: string) {
  const [stack, setStack] = useState<ScreenId[]>(['splash']);
  const [dir, setDir] = useState<Dir>('fade');
  const [navKey, setNavKey] = useState(0);
  const [toastMsg, setToastMsg] = useState<{ id: number; text: string } | null>(null);
  const [activeChatTab, setActiveChatTab] = useState<ChatCategoryTab>('ws26');

  const [onboarded, setOnboarded] = useState(
    () => getItemSync(KV_DEVICE_KEYS.ONBOARDED) === 'true',
  );
  const [obDone, setObDone] = useState<number[]>(() => {
    try {
      const raw = getItemSync(KV_DEVICE_KEYS.ONBOARDING_DONE);
      return raw ? (JSON.parse(raw) as number[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    setItemSync(KV_DEVICE_KEYS.ONBOARDED, String(onboarded));
  }, [onboarded]);

  useEffect(() => {
    setItemSync(KV_DEVICE_KEYS.ONBOARDING_DONE, JSON.stringify(obDone));
  }, [obDone]);

  const markOb = useCallback(
    (n: number) => setObDone((d) => (d.includes(n) ? d : [...d, n])),
    [],
  );

  const [typing, setTyping] = useState<string | null>(null);
  const [openFileState, setOpenFile] = useState<OpenFile>({
    file: TAFEL,
    sharedBy: 'abcdit09',
    channelId: '2',
  });
  const [subgroupModal, setSubgroupModal] = useState<string | null>(null);
  const [moduleModalOpen, setModuleModalOpen] = useState(false);
  const [pendingChatJump, setPendingChatJump] = useState<PendingChatJump | null>(null);

  const [settings, setSettings] = useState<AppSettings>(() => {
    try {
      const saved = getItemSync(KV_DEVICE_KEYS.SETTINGS);
      if (saved) return { ...DEFAULT_SETTINGS, ...JSON.parse(saved) };
    } catch {
      // fallback
    }
    return DEFAULT_SETTINGS;
  });

  useEffect(() => {
    try {
      setItemSync(KV_DEVICE_KEYS.SETTINGS, JSON.stringify(settings));
    } catch {
      // ignore
    }
  }, [settings]);

  // Modules are initially collapsed by default (only active module or none open)
  const [collapsed, setCollapsed] = useState<string[]>(() =>
    INITIAL_MODULES.filter((m) => m.id !== 'mathe1').map((m) => m.id),
  );
  const [accordionMode, setAccordionMode] = useState<boolean>(false);

  // Muted subrooms (persisted in Key-Value storage, cleared on logout)
  const [mutedChannelIds, setMutedChannelIds] = useState<string[]>(() => {
    try {
      const raw = getItemSync(KV_USER_KEYS.MUTED_CHANNELS);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.map(String);
      }
    } catch {
      // ignore
    }
    return [];
  });

  useEffect(() => {
    try {
      if (mutedChannelIds.length > 0) {
        setItemSync(KV_USER_KEYS.MUTED_CHANNELS, JSON.stringify(mutedChannelIds));
      } else {
        removeItemSync(KV_USER_KEYS.MUTED_CHANNELS);
      }
    } catch {
      // ignore
    }
  }, [mutedChannelIds]);

  const resetUserUiStateOnLogout = useCallback(() => {
    setMutedChannelIds([]);
    removeItemSync(KV_USER_KEYS.MUTED_CHANNELS);
    setPendingChatJump(null);
  }, []);

  const isChannelMuted = useCallback(
    (channelId: string): boolean => mutedChannelIds.includes(channelId),
    [mutedChannelIds],
  );

  const toggleMuteChannel = useCallback((channelId: string): boolean => {
    let nextMuted = false;
    setMutedChannelIds((prev) => {
      const already = prev.includes(channelId);
      nextMuted = !already;
      return already ? prev.filter((id) => id !== channelId) : [...prev, channelId];
    });
    return nextMuted;
  }, []);

  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = useCallback((fn: () => void, ms: number) => {
    timers.current.push(setTimeout(fn, ms));
  }, []);

  const screen = stack[stack.length - 1]!;
  const { stuckTracker, stuckSignal, dismissStuckPrompt } = useStuckDetection(
    sessionKey, screen, activeChatTab, settings.contextualHelp, cooldownScope,
  );
  const bump = useCallback((d: Dir) => {
    setDir(d);
    setNavKey((k) => k + 1);
  }, []);

  const navigate = useCallback(
    (id: ScreenId) => {
      setStack((s) => [...s, id]);
      bump('push');
    },
    [bump],
  );

  const replace = useCallback(
    (id: ScreenId) => {
      setStack((s) => [...s.slice(0, -1), id]);
      bump('push');
    },
    [bump],
  );

  const reset = useCallback(
    (ids: ScreenId | ScreenId[], d: Dir = 'fade') => {
      setStack(Array.isArray(ids) ? ids : [ids]);
      setSubgroupModal(null);
      setModuleModalOpen(false);
      bump(d);
    },
    [bump],
  );

  const back = useCallback(() => {
    setSubgroupModal(null);
    setModuleModalOpen(false);
    setStack((s) => (s.length > 1 ? s.slice(0, -1) : ['chats']));
    bump('pop');
  }, [bump]);

  const tab = useCallback(
    (id: ScreenId) => {
      if (id === 'chats') setOnboarded(true);
      reset(id);
    },
    [reset],
  );

  const toast = useCallback(
    (text: string) => {
      const id = Date.now();
      setToastMsg({ id, text });
      later(() => setToastMsg((t) => (t?.id === id ? null : t)), 2400);
    },
    [later],
  );

  const openFile = useCallback(
    (file: FileAtt, sharedBy: string, channelId: string) => {
      setOpenFile({ file, sharedBy, channelId });
      navigate('file');
    },
    [navigate],
  );

  return {
    screen,
    stuckTracker,
    stuckSignal,
    dismissStuckPrompt,
    stack,
    dir,
    navKey,
    navigate,
    replace,
    reset,
    back,
    tab,
    toastMsg,
    toast,
    activeChatTab,
    setActiveChatTab,
    onboarded,
    setOnboarded,
    obDone,
    setObDone,
    markOb,
    typing,
    setTyping,
    openFileState,
    setOpenFile,
    openFile,
    subgroupModal,
    setSubgroupModal,
    moduleModalOpen,
    setModuleModalOpen,
    pendingChatJump,
    setPendingChatJump,
    settings,
    setSettings,
    collapsed,
    setCollapsed,
    accordionMode,
    setAccordionMode,
    mutedChannelIds,
    isChannelMuted,
    toggleMuteChannel,
    resetUserUiStateOnLogout,
  };
}

export type UIContextType = ReturnType<typeof useUIState> & {
  toggleCollapsed: (id: string, forceAccordion?: boolean) => void;
  collapseAll: () => void;
  expandAll: () => void;
};

export const UIContext = createContext<UIContextType | null>(null);

export function useUI() {
  const v = useContext(UIContext);
  if (!v) throw new Error('useUI must be used within AppProvider');
  return v;
}
