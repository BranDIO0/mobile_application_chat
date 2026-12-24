import { useCallback, useEffect, useRef, useState } from 'react';
import { isMockModeEnabled, type ServerMode } from '../api/mockServer';
import {
  INITIAL_MODULES,
  type Channel,
  type Invitation,
  type Module,
  type Msg,
  type Notif,
  type ScreenId,
} from '../data/catalog';
import { resolveModuleFacultyId } from '../data/faculties';
import type { ChatRoom, UserProfile } from '../types';
import type { UserRole } from './useAuth';
import {
  buildStorageScopeKey,
  hydrateMessageOverridesFromDb,
  loadCachedChatSnapshot,
  loadLastActiveChannelId,
  loadOutboxQueue,
  loadPinOverrides,
  saveCachedChatSnapshot,
  saveLastActiveChannelId,
  wipeAllLocalChatStorage,
  type QueuedOutboxItem,
} from '../utils/chatStorage';
import {
  loadDeletedOverrides,
  loadReactionOverrides,
  type DeletedOverridesMap,
  type ReactionOverridesMap,
} from '../utils/messageExtrasStorage';
import {
  formatSemesterLabel,
  getActiveSemesterCode,
  loadSemesterConfig,
  saveSemesterConfig,
  type SemesterConfig,
} from '../utils/semesterConfig';
import { formatMessageDateLabel, formatTodayDateKey } from '../utils/roomParser';
import {
  MOCK_ARCHIVED_INVITATIONS,
  MOCK_INITIAL_NOTIFS,
  type InviteState,
  type Member,
  type PollingMode,
} from './chat/chatHelpers';
import { useUnreadCounts } from './chat/useUnreadCounts';
import { useChatPolling } from './chat/useChatPolling';
import { useConnectionState } from './chat/useConnectionState';
import { useInviteActions } from './chat/useInviteActions';
import { useMediaCache } from './chat/useMediaCache';
import { useMessageActions } from './chat/useMessageActions';
import { useMessageForwardDelete } from './chat/useMessageForwardDelete';
import { useMessageReactions } from './chat/useMessageReactions';
import { useRoomActions } from './chat/useRoomActions';
import { useRoomSync } from './chat/useRoomSync';

export type { InviteState, Member, PollingMode };

export interface UseChatOptions {
  token: string | null;
  isSessionReady: boolean;
  userId: string;
  userRole: UserRole;
  displayName: string;
  setDisplayName: (name: string) => void;
  serverMode: ServerMode;
  screen: ScreenId;
  navigate: (id: ScreenId) => void;
  replace: (id: ScreenId) => void;
  back: () => void;
  toast: (text: string) => void;
  markOb: (step: number) => void;
  onActionComplete: () => void;
  setCollapsed: React.Dispatch<React.SetStateAction<string[]>>;
  setSubgroupModal: (modId: string | null) => void;
  setModuleModalOpen: (open: boolean) => void;
}

/**
 * Thin orchestrator composing all Server-State domain hooks from `src/hooks/chat/`:
 * - `useConnectionState`, `useMediaCache`, `useRoomSync`, `useChatPolling`
 * - `useMessageActions`, `useRoomActions`, `useInviteActions`
 */
export function useChat({
  token,
  isSessionReady,
  userId,
  userRole,
  displayName,
  setDisplayName,
  serverMode,
  screen,
  navigate,
  replace,
  back,
  toast,
  markOb,
  onActionComplete,
  setCollapsed,
  setSubgroupModal,
  setModuleModalOpen,
}: UseChatOptions) {
  const [semesterConfig, setSemesterConfigState] = useState<SemesterConfig>(() =>
    loadSemesterConfig(),
  );
  const activeSemesterCode = getActiveSemesterCode(semesterConfig);
  const activeSemesterLabel = formatSemesterLabel(activeSemesterCode);

  const [modules, setModules] = useState<Module[]>(() => {
    const initialSem = getActiveSemesterCode(loadSemesterConfig());
    return INITIAL_MODULES.map((m) => ({
      ...m,
      participants: isMockModeEnabled() && initialSem === 'WS26' ? m.participants : 0,
      joined: isMockModeEnabled() && initialSem === 'WS26' ? m.joined : false,
    }));
  });
  const [channels, setChannels] = useState<Channel[]>([]);
  const [serverRooms, setServerRooms] = useState<ChatRoom[]>([]);
  const [profiles, setProfiles] = useState<UserProfile[]>([]);

  const scopeKey = buildStorageScopeKey(serverMode, userId);
  const [activeChannelId, setActiveChannelIdState] = useState<string>(
    () => loadLastActiveChannelId(scopeKey) ?? '0',
  );
  const activeChannelIdRef = useRef<string>(activeChannelId);

  const setActiveChannelId = useCallback(
    (id: string) => {
      activeChannelIdRef.current = id;
      setActiveChannelIdState(id);
      saveLastActiveChannelId(scopeKey, id);
    },
    [scopeKey],
  );

  const pinOverridesRef = useRef<Record<string, Record<string, boolean>>>(loadPinOverrides());
  const reactionOverridesRef = useRef<ReactionOverridesMap>(loadReactionOverrides());
  const deletedOverridesRef = useRef<DeletedOverridesMap>(loadDeletedOverrides());
  const localChannelsRef = useRef<Map<string, Channel>>(new Map());
  const localModulesRef = useRef<Map<string, Module>>(new Map());
  const highestIdByRoomRef = useRef<Map<number, number>>(new Map());

  const [outboxQueue, setOutboxQueue] = useState<QueuedOutboxItem[]>([]);
  const [inviteMap, setInviteMap] = useState<Record<string, InviteState>>({});
  const [invitations, setInvitations] = useState<Invitation[]>(() =>
    isMockModeEnabled() ? MOCK_ARCHIVED_INVITATIONS : [],
  );
  const [notifs, setNotifs] = useState<Notif[]>(() =>
    isMockModeEnabled() ? MOCK_INITIAL_NOTIFS : [],
  );

  const connection = useConnectionState(screen, toast);
  const mediaCache = useMediaCache(toast);

  // Hydrate cached channels, modules, overrides, and outbox queue from local DB on startup / user switch
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    Promise.all([
      loadCachedChatSnapshot(scopeKey),
      loadOutboxQueue(scopeKey),
      hydrateMessageOverridesFromDb(scopeKey),
    ])
      .then(([snapshot, storedQueue, storedOverrides]) => {
        if (cancelled) return;
        pinOverridesRef.current = storedOverrides.pins;
        reactionOverridesRef.current = storedOverrides.reactions;
        deletedOverridesRef.current = storedOverrides.deleted;
        setOutboxQueue(storedQueue);
        if (snapshot) {
          setChannels((prev) => {
            const base = prev.length === 0 ? snapshot.channels : prev;
            if (storedQueue.length === 0) return base;
            return base.map((ch) => {
              const roomQueued = storedQueue.filter((q) => q.channelId === ch.id);
              if (roomQueued.length === 0) return ch;
              const existingTempIds = new Set(ch.messages.map((m) => m.clientTempId ?? m.id));
              const missingMsgs: Msg[] = roomQueued
                .filter((q) => !existingTempIds.has(q.tempId))
                .map((q) => {
                  const dateKey = formatTodayDateKey(new Date(q.createdAt));
                  return {
                    id: q.tempId,
                    clientTempId: q.tempId,
                    from: 'self',
                    senderId: userId,
                    time: q.timeLabel,
                    dateKey,
                    dateLabel: formatMessageDateLabel(dateKey),
                    text: q.text,
                    file: q.file,
                    replyTo: q.replyTo,
                    deliveryStatus: 'queued' as const,
                    rawPayload: q.payload,
                  };
                });
              return missingMsgs.length > 0
                ? { ...ch, messages: [...ch.messages, ...missingMsgs] }
                : ch;
            });
          });
          setModules((prev) =>
            snapshot.modules.length > 0 && prev.every((m) => !m.joined)
              ? snapshot.modules.map((m) => ({
                  ...m,
                  facultyId: resolveModuleFacultyId(m),
                }))
              : prev,
          );
          if (snapshot.invitations && snapshot.invitations.length > 0) {
            setInvitations((prev) => (prev.length === 0 ? snapshot.invitations! : prev));
          }
          if (snapshot.profiles && snapshot.profiles.length > 0) {
            setProfiles((prev) => (prev.length === 0 ? snapshot.profiles! : prev));
          }
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [token, scopeKey, userId]);

  useEffect(() => {
    if (!token || channels.length === 0) return;
    const timer = setTimeout(() => {
      void saveCachedChatSnapshot(scopeKey, channels, modules, invitations, profiles);
    }, 250);
    return () => clearTimeout(timer);
  }, [token, scopeKey, channels, modules, invitations, profiles]);

  const resetServerStateForMode = useCallback(
    (mode: ServerMode) => {
      const useMock = mode === 'mock';
      localChannelsRef.current.clear();
      localModulesRef.current.clear();
      highestIdByRoomRef.current.clear();
      setChannels([]);
      setServerRooms([]);
      setInviteMap({});
      setInvitations(useMock ? MOCK_ARCHIVED_INVITATIONS : []);
      setNotifs(useMock ? MOCK_INITIAL_NOTIFS : []);
      setModules(
        INITIAL_MODULES.map((m) => ({
          ...m,
          participants: useMock && activeSemesterCode === 'WS26' ? m.participants : 0,
          joined: useMock && activeSemesterCode === 'WS26' ? m.joined : false,
        })),
      );
    },
    [activeSemesterCode],
  );

  const updateSemesterConfig = useCallback(
    (next: SemesterConfig) => {
      const prevCode = getActiveSemesterCode(semesterConfig);
      const nextCode = getActiveSemesterCode(next);
      saveSemesterConfig(next);
      setSemesterConfigState(next);
      if (prevCode !== nextCode) localModulesRef.current.clear();
    },
    [semesterConfig],
  );

  const { loadingRooms, reloadRooms } = useRoomSync({
    token,
    isSessionReady,
    isOffline: connection.isOffline,
    userId,
    serverMode,
    activeSemesterCode,
    setDisplayName,
    setModules,
    setChannels,
    setServerRooms,
    setProfiles,
    setInvitations,
    setNotifs,
    localChannelsRef,
    localModulesRef,
    activeChannelIdRef,
    setActiveChannelId,
    toast,
  });

  const channel = useCallback((id: string) => channels.find((c) => c.id === id), [channels]);
  const moduleOf = useCallback(
    (c?: Channel) => modules.find((m) => m.id === c?.moduleId),
    [modules],
  );

  const activeChannel: Channel = channel(activeChannelId) ??
    channels[0] ?? {
      id: '0',
      chatid: 0,
      rawName: 'Main Chat',
      name: 'Main Chat',
      icon: '💬',
      members: Math.max(1, profiles.length),
      messages: [],
    };

  // Issue #65 & #96: Ungelesen-Zähler pro Chat und Einstiegsmarke „Neue Nachrichten“
  const { unreadCounts, firstUnreadMsgId } = useUnreadCounts({
    scopeKey,
    channels,
    activeChannelId: activeChannel.id,
    screen,
    isForeground: connection.isForeground,
  });

  const polling = useChatPolling({
    token,
    isSessionReady,
    userId,
    userRole,
    screen,
    channels,
    setChannels,
    activeChatId: activeChannel.chatid,
    isForeground: connection.isForeground,
    isForegroundRef: connection.isForegroundRef,
    isOffline: connection.isOffline,
    simulatedOffline: connection.simulatedOffline,
    setSimulatedOffline: connection.setSimulatedOffline,
    consecutiveErrorsRef: connection.consecutiveErrorsRef,
    setConsecutivePollErrors: connection.setConsecutivePollErrors,
    setPollErrorMsg: connection.setPollErrorMsg,
    setNextRetryDelayMs: connection.setNextRetryDelayMs,
    setIsSyncing: connection.setIsSyncing,
    setLastSyncedAt: connection.setLastSyncedAt,
    highestIdByRoomRef,
    pinOverridesRef,
    reactionOverridesRef,
    deletedOverridesRef,
    reloadRooms,
  });

  const { toggleMessageReaction } = useMessageReactions({
    token,
    userId,
    scopeKey,
    isOffline: connection.isOffline,
    activeChannel,
    channel,
    setChannels,
    reactionOverridesRef,
  });

  const { forwardMessages, deleteOwnMessages } = useMessageForwardDelete({
    token,
    userId,
    userRole,
    scopeKey,
    isOffline: connection.isOffline,
    activeChannel,
    channel,
    setChannels,
    setOutboxQueue,
    deletedOverridesRef,
    pollMessagesNow: polling.pollMessagesNow,
    toast,
  });

  const messageActions = useMessageActions({
    token,
    isSessionReady,
    userId,
    userRole,
    scopeKey,
    isOffline: connection.isOffline,
    activeChannel,
    channel,
    setChannels,
    outboxQueue,
    setOutboxQueue,
    pinOverridesRef,
    pollMessagesNow: polling.pollMessagesNow,
    cacheMediaOnDemand: mediaCache.cacheMediaOnDemand,
    toast,
    onActionComplete,
  });

  const roomActions = useRoomActions({
    token,
    userId,
    userRole,
    displayName,
    screen,
    activeSemesterCode,
    modules,
    setModules,
    channels,
    setChannels,
    serverRooms,
    setServerRooms,
    setProfiles,
    setInviteMap,
    localChannelsRef,
    localModulesRef,
    channel,
    setActiveChannelId,
    setCollapsed,
    setSubgroupModal,
    setModuleModalOpen,
    navigate,
    replace,
    back,
    markOb,
    toast,
    reloadRooms,
    onActionComplete,
  });

  const inviteActions = useInviteActions({
    token,
    userId,
    isOffline: connection.isOffline,
    activeChannel,
    channels,
    serverRooms,
    channel,
    inviteMap,
    setInviteMap,
    invitations,
    setInvitations,
    setProfiles,
    setNotifs,
    openChannel: roomActions.openChannel,
    navigate,
    markOb,
    toast,
    reloadRooms,
    onActionComplete,
  });

  const wipeLocalCacheOnLogout = useCallback(async () => {
    activeChannelIdRef.current = '0';
    setActiveChannelIdState('0');
    messageActions.setDrafts({});
    setOutboxQueue([]);
    pinOverridesRef.current = {};
    reactionOverridesRef.current = {};
    deletedOverridesRef.current = {};
    resetServerStateForMode(serverMode);
    await wipeAllLocalChatStorage();
  }, [messageActions, resetServerStateForMode, serverMode]);

  return {
    semesterConfig,
    updateSemesterConfig,
    activeSemesterCode,
    activeSemesterLabel,
    modules,
    setModules,
    channels,
    setChannels,
    serverRooms,
    profiles,
    setProfiles,
    loadingRooms,
    reloadRooms,
    resetServerStateForMode,
    wipeLocalCacheOnLogout,
    drafts: messageActions.drafts,
    getDraft: messageActions.getDraft,
    setDraft: messageActions.setDraft,
    channel,
    moduleOf,
    activeChannel,
    activeChannelId,
    setActiveChannelId,
    ...roomActions,
    sendMessage: messageActions.sendMessage,
    toggleMessageImportant: messageActions.toggleMessageImportant,
    toggleMessageReaction,
    forwardMessages,
    deleteOwnMessages,
    attachFile: messageActions.attachFile,
    retryMessage: messageActions.retryMessage,
    outboxQueue,
    unreadCounts,
    firstUnreadMsgId,
    flushingOutbox: messageActions.flushingOutbox,
    flushOutboxQueue: messageActions.flushOutboxQueue,
    ...mediaCache,
    ...inviteActions,
    invitations,
    notifs,
    setNotifs,
    isForeground: connection.isForeground,
    isOffline: connection.isOffline,
    simulatedOffline: connection.simulatedOffline,
    setSimulatedOffline: connection.setSimulatedOffline,
    toggleSimulatedOffline: connection.toggleSimulatedOffline,
    consecutivePollErrors: connection.consecutivePollErrors,
    pollErrorMsg: connection.pollErrorMsg,
    nextRetryDelayMs: connection.nextRetryDelayMs,
    hasConnectionOutage: connection.hasConnectionOutage,
    retryConnectionNow: polling.retryConnectionNow,
    loadRoomHistories: polling.loadRoomHistories,
    loadingRoomHistories: polling.loadingRoomHistories,
    isSyncing: connection.isSyncing,
    lastSyncedAt: connection.lastSyncedAt,
    pollingMode: connection.pollingMode,
    currentPollIntervalMs: connection.currentPollIntervalMs,
  };
}
