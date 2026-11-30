import { createElement, Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform, Text, type AppStateStatus } from 'react-native';
import { formatError, isSimulatedOffline, setSimulatedOfflineStore } from '../api/client';
import { chatApi } from '../api/chatApi';
import { isMockModeEnabled, type ServerMode } from '../api/mockServer';
import {
  CATEGORIES,
  INITIAL_MODULES,
  isDozentUser,
  slugifyName,
  type Channel,
  type ChannelSubtype,
  type FileAtt,
  type Invitation,
  type Module,
  type Msg,
  type MsgDeliveryStatus,
  type Notif,
  type ScreenId,
} from '../data/catalog';
import type { ChatRoom, UserProfile } from '../types';
import type { UserRole } from './useAuth';
import type { SelectedAttachment } from '../utils/fileToBase64';
import { onAppEvent } from '../utils/platformStorage';
import {
  buildStorageScopeKey,
  getCachedMediaBlob,
  getMediaCacheKey,
  getMediaCacheStats,
  listCachedMediaKeys,
  loadCachedChatSnapshot,
  loadLastActiveChannelId,
  loadOutboxQueue,
  loadPinOverrides,
  loadStoredDrafts,
  pruneOldMediaCache,
  putCachedMediaBlob,
  putOutboxItem,
  removeOutboxItem,
  saveCachedChatSnapshot,
  saveLastActiveChannelId,
  savePinOverrides,
  saveStoredDrafts,
  wipeAllLocalChatStorage,
  type MediaCacheStats,
  type QueuedOutboxItem,
} from '../utils/chatStorage';
import {
  buildCustomGroupRoomName,
  buildModuleMainRoomName,
  buildPinToggleCommand,
  buildSubgroupRoomName,
  formatFileSize,
  isRoomJoinedByUser,
  parseChatInvite,
  parseChatMessage,
  parseChatRoom,
  parsePinToggleCommand,
  sanitizeServerToken,
  syncModulesWithServerRooms,
} from '../utils/roomParser';
import {
  formatSemesterLabel,
  getActiveSemesterCode,
  loadSemesterConfig,
  saveSemesterConfig,
  type SemesterConfig,
} from '../utils/semesterConfig';

export type Member = { id: string; role: string; hash?: string };
export type InviteState = { pending: string[]; members: Member[] };
export type PollingMode = 'chat-fast' | 'list-slow' | 'paused' | 'offline' | 'backoff';

/** AC 2 & AC 4: Adaptive polling intervals and exponential backoff limits. */
export const CHAT_POLL_INTERVAL_MS = 2500;
export const LIST_POLL_INTERVAL_MS = 10000;
export const MAX_BACKOFF_INTERVAL_MS = 30000;

export function computeBackoffDelayMs(baseMs: number, consecutiveErrors: number): number {
  if (consecutiveErrors <= 0) return baseMs;
  const factor = Math.pow(2, Math.min(consecutiveErrors, 4));
  return Math.min(MAX_BACKOFF_INTERVAL_MS, baseMs * factor);
}

function formatNowTime(): string {
  const d = new Date();
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function isSameMsgSignature(a: Msg, b: Msg): boolean {
  if (a.from !== 'self' || b.from !== 'self') return false;
  const textMatch = (a.text ?? '') === (b.text ?? '');
  const fileMatch = (a.file?.name ?? '') === (b.file?.name ?? '');
  return textMatch && fileMatch;
}

function isNetworkOrOfflineError(err: unknown): boolean {
  const webOffline =
    Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.onLine === false;
  if (isSimulatedOffline() || webOffline) {
    return true;
  }
  if (err instanceof Error) {
    const msg = err.message.toLowerCase();
    return (
      msg.includes('failed to fetch') ||
      msg.includes('networkerror') ||
      msg.includes('network request failed') ||
      msg.includes('offline')
    );
  }
  return false;
}

/**
 * AC 5 & Important Pin Sync: Merges incoming server messages with existing room messages without duplicates,
 * replacing optimistic local self-messages (`temp-...`) with their confirmed server message
 * and applying room-wide `[PIN_TOGGLE::<id>::1|0]` commands.
 */
export function mergeRoomMessages(
  existing: Msg[],
  incomingServerMsgs: Msg[],
  roomPinOverrides?: Record<string, boolean>,
): Msg[] {
  if (incomingServerMsgs.length === 0 && !roomPinOverrides) return existing;

  const remainingOptimistic = existing.filter((m) => Boolean(m.clientTempId));
  const confirmedById = new Map<string, Msg>();
  const toggleCommands: Array<{ targetMsgId: string; important: boolean }> = [];

  for (const m of existing) {
    if (!m.clientTempId) {
      confirmedById.set(m.id, m);
    }
  }

  let changed = false;
  for (const serverMsg of incomingServerMsgs) {
    const pinCmd = parsePinToggleCommand(serverMsg.text);
    if (pinCmd) {
      toggleCommands.push(pinCmd);
      continue;
    }

    const prevMsg = confirmedById.get(serverMsg.id);
    if (!prevMsg) {
      changed = true;
    }
    const effectiveImportant =
      roomPinOverrides && serverMsg.id in roomPinOverrides
        ? roomPinOverrides[serverMsg.id]!
        : prevMsg
          ? prevMsg.important
          : serverMsg.important;

    confirmedById.set(serverMsg.id, {
      ...serverMsg,
      important: effectiveImportant,
      deliveryStatus: serverMsg.from === 'self' ? 'synced' : undefined,
    });

    // If this incoming message is from 'self', check if it matches a pending optimistic message
    if (serverMsg.from === 'self') {
      const matchIdx = remainingOptimistic.findIndex(
        (opt) =>
          (opt.deliveryStatus === 'sending' ||
            opt.deliveryStatus === 'sent' ||
            opt.deliveryStatus === 'queued') &&
          isSameMsgSignature(opt, serverMsg),
      );
      if (matchIdx !== -1) {
        remainingOptimistic.splice(matchIdx, 1);
        changed = true;
      }
    }
  }

  for (const cmd of toggleCommands) {
    const target = confirmedById.get(cmd.targetMsgId);
    if (target && target.important !== cmd.important) {
      confirmedById.set(cmd.targetMsgId, { ...target, important: cmd.important });
      changed = true;
    }
  }

  if (roomPinOverrides) {
    for (const [msgId, isImp] of Object.entries(roomPinOverrides)) {
      const target = confirmedById.get(msgId);
      if (target && target.important !== isImp) {
        confirmedById.set(msgId, { ...target, important: isImp });
        changed = true;
      }
    }
  }

  if (!changed) return existing;

  const sortedConfirmed = Array.from(confirmedById.values()).sort(
    (a, b) => Number(a.id) - Number(b.id),
  );
  return [...sortedConfirmed, ...remainingOptimistic];
}

/**
 * AC 1: Computes the highest confirmed numeric server message ID in a room
 * (ignoring local optimistic `temp-...` messages) to pass as `fromid` to `getmessages`.
 */
export function getHighestServerMessageId(messages: Msg[]): number {
  let maxId = 0;
  for (const m of messages) {
    if (m.clientTempId) continue;
    const numId = Number(m.id);
    if (Number.isFinite(numId) && numId > maxId) {
      maxId = numId;
    }
  }
  return maxId;
}

export const MOCK_ARCHIVED_INVITATIONS: Invitation[] = [
  {
    id: 'arch-1',
    chatid: 3,
    room: 'Übungsblatt 3 — Mathe 1',
    icon: '💬',
    from: 'abcdit09',
    when: '3 Tage her',
    status: 'accepted',
    channelName: 'Übungsblatt 3',
  },
  {
    id: 'arch-2',
    chatid: 99,
    room: 'Gaming-Gruppe',
    icon: '🎮',
    from: 'abcdit77',
    when: '1 Woche her',
    status: 'rejected',
    channelName: 'Gaming-Gruppe',
  },
];

const boldText = (parts: Array<string | { bold: string }>) =>
  createElement(
    Fragment,
    null,
    ...parts.map((part, idx) =>
      typeof part === 'string'
        ? part
        : createElement(Text, { key: idx, style: { fontWeight: '700' } }, part.bold),
    ),
  );

export const MOCK_INITIAL_NOTIFS: Notif[] = [
  {
    id: 'n1',
    unread: true,
    time: 'vor 2 Stunden',
    target: { type: 'invitations' },
    html: boldText([{ bold: 'abcdit44' }, ' hat dich zur ', { bold: 'Lerngruppe B' }, ' eingeladen.']),
  },
  {
    id: 'n2',
    unread: true,
    time: 'vor 3 Stunden',
    target: { type: 'channel', channelId: '1' },
    html: boldText([
      { bold: '[Dozent]' },
      ' prof.mueller hat eine neue Nachricht in ',
      { bold: 'Mathe 1' },
      ' gepostet.',
    ]),
  },
  {
    id: 'n3',
    unread: true,
    time: 'vor 4 Stunden',
    target: { type: 'channel', channelId: '2' },
    html: boldText([{ bold: 'abcdit09' }, ' hat eine Datei in ', { bold: 'Lerngruppe A' }, ' geteilt.']),
  },
  {
    id: 'n4',
    unread: false,
    time: 'gestern',
    target: { type: 'channel', channelId: '4' },
    html: boldText(['Du bist ', { bold: 'Programmierung 1' }, ' beigetreten.']),
  },
  {
    id: 'n5',
    unread: false,
    time: 'vor 2 Tagen',
    target: { type: 'channel', channelId: '3' },
    html: boldText([
      { bold: 'abcdit09' },
      ' hat deine Einladung zu ',
      { bold: 'Übungsblatt 3' },
      ' angenommen.',
    ]),
  },
  {
    id: 'n6',
    unread: false,
    time: 'vor 1 Monat',
    target: { type: 'archive' },
    html: boldText(['Kurs ', { bold: 'Mathe 1 (SS25)' }, ' wurde archiviert. Nur-Lese-Modus aktiv.']),
  },
];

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
  setCollapsed: React.Dispatch<React.SetStateAction<string[]>>;
  setSubgroupModal: (modId: string | null) => void;
  setModuleModalOpen: (open: boolean) => void;
}

/**
 * Manages all Server-State (API data, 3s polling, synchronization, and server mutations):
 * - Modules & Channels (`getchats`, `createchat`, `joinchat`, `leavechat`, `deletechat`)
 * - Active room messages & automatic 3s polling (`getmessages`, `postmessage`)
 * - User profiles (`getprofiles`)
 * - Invitations & Notifications (`getinvites`, `invite`, `rejectinvite`)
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
  const [loadingRooms, setLoadingRooms] = useState(false);

  const [activeChannelId, setActiveChannelIdState] = useState<string>(() => {
    const scope = buildStorageScopeKey(serverMode, userId);
    return loadLastActiveChannelId(scope) ?? '0';
  });
  const activeChannelIdRef = useRef<string>(activeChannelId);
  const scopeKey = buildStorageScopeKey(serverMode, userId);

  const setActiveChannelId = useCallback(
    (id: string) => {
      activeChannelIdRef.current = id;
      setActiveChannelIdState(id);
      saveLastActiveChannelId(scopeKey, id);
    },
    [scopeKey],
  );

  // Key-Value room drafts (unsent message text per channelId)
  const [drafts, setDrafts] = useState<Record<string, string>>(() => loadStoredDrafts());
  // Room-wide pin/important overrides so any user can pin or unpin any message
  const pinOverridesRef = useRef<Record<string, Record<string, boolean>>>(loadPinOverrides());
  // IndexedDB Outbox Queue for offline messages (AP 6)
  const [outboxQueue, setOutboxQueue] = useState<QueuedOutboxItem[]>([]);
  const [flushingOutbox, setFlushingOutbox] = useState<boolean>(false);
  const flushingOutboxRef = useRef<boolean>(false);

  // On-demand media cache stats & keys (AC 4 + LRU/TTL hygiene)
  const [mediaCacheStats, setMediaCacheStats] = useState<MediaCacheStats>({
    count: 0,
    totalBytes: 0,
    maxItems: 25,
    maxBytes: 15 * 1024 * 1024,
  });
  const [cachedMediaKeys, setCachedMediaKeys] = useState<Set<string>>(() => new Set());

  const refreshMediaCacheInfo = useCallback(async () => {
    const [stats, keys] = await Promise.all([getMediaCacheStats(), listCachedMediaKeys()]);
    setMediaCacheStats(stats);
    setCachedMediaKeys(keys);
  }, []);

  // Automatically prune expired (>14d) or excess (>25 items / >15MB) media blobs on startup
  useEffect(() => {
    void pruneOldMediaCache().then(() => refreshMediaCacheInfo());
  }, [refreshMediaCacheInfo]);

  const cacheMediaOnDemand = useCallback(
    async (file: FileAtt, channelId: string, dataUrl: string) => {
      const key = getMediaCacheKey(file, channelId);
      await putCachedMediaBlob(key, file.name, file.kind, dataUrl);
      await refreshMediaCacheInfo();
    },
    [refreshMediaCacheInfo],
  );

  const loadMediaFromCache = useCallback(
    async (file: FileAtt, channelId: string): Promise<string | null> => {
      const key = getMediaCacheKey(file, channelId);
      const entry = await getCachedMediaBlob(key);
      if (entry) {
        await refreshMediaCacheInfo();
        return entry.dataUrl;
      }
      return null;
    },
    [refreshMediaCacheInfo],
  );

  const isMediaCachedLocally = useCallback(
    (file: FileAtt, channelId: string): boolean => {
      const key = getMediaCacheKey(file, channelId);
      return cachedMediaKeys.has(key);
    },
    [cachedMediaKeys],
  );

  const clearOldMediaCache = useCallback(
    async (keepMaxItems = 0) => {
      const evicted = await pruneOldMediaCache(keepMaxItems);
      await refreshMediaCacheInfo();
      toast(
        evicted > 0
          ? `${evicted} ältere Mediendatei(en) aus lokalem Speicher entfernt`
          : 'Lokaler Medien-Speicher ist bereits aufgeräumt',
      );
      return evicted;
    },
    [refreshMediaCacheInfo, toast],
  );

  const setDraft = useCallback((channelId: string, text: string) => {
    setDrafts((prev) => {
      const next = { ...prev };
      if (text) {
        next[channelId] = text;
      } else {
        delete next[channelId];
      }
      saveStoredDrafts(next);
      return next;
    });
  }, []);

  const getDraft = useCallback((channelId: string) => drafts[channelId] ?? '', [drafts]);

  // Hydrate cached channels (message history), modules, and outbox queue from IndexedDB on startup / user switch
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    Promise.all([loadCachedChatSnapshot(scopeKey), loadOutboxQueue(scopeKey)])
      .then(([snapshot, storedQueue]) => {
        if (cancelled) return;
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
                .map((q) => ({
                  id: q.tempId,
                  clientTempId: q.tempId,
                  from: 'self',
                  senderId: userId,
                  time: q.timeLabel,
                  text: q.text,
                  file: q.file,
                  deliveryStatus: 'queued' as const,
                  rawPayload: q.payload,
                }));
              return missingMsgs.length > 0
                ? { ...ch, messages: [...ch.messages, ...missingMsgs] }
                : ch;
            });
          });
          setModules((prev) =>
            snapshot.modules.length > 0 && prev.every((m) => !m.joined) ? snapshot.modules : prev,
          );
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [token, scopeKey, userId]);

  // Persist channels (message history) & modules into IndexedDB whenever they update
  useEffect(() => {
    if (!token || channels.length === 0) return;
    void saveCachedChatSnapshot(scopeKey, channels, modules);
  }, [token, scopeKey, channels, modules]);

  const localChannelsRef = useRef<Map<string, Channel>>(new Map());
  const localModulesRef = useRef<Map<string, Module>>(new Map());
  const highestIdByRoomRef = useRef<Map<number, number>>(new Map());

  const [inviteMap, setInviteMap] = useState<Record<string, InviteState>>({});
  const [invitations, setInvitations] = useState<Invitation[]>(() =>
    isMockModeEnabled() ? MOCK_ARCHIVED_INVITATIONS : [],
  );
  const [notifs, setNotifs] = useState<Notif[]>(() =>
    isMockModeEnabled() ? MOCK_INITIAL_NOTIFS : [],
  );

  // AC 2 & AC 4: Track foreground visibility via React Native AppState, network/simulated offline state, and error backoff
  const [isForeground, setIsForeground] = useState<boolean>(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      return !document.hidden;
    }
    return AppState.currentState === 'active';
  });
  const isForegroundRef = useRef<boolean>(isForeground);
  useEffect(() => {
    isForegroundRef.current = isForeground;
  }, [isForeground]);

  const [browserOnline, setBrowserOnline] = useState<boolean>(() =>
    Platform.OS === 'web' && typeof navigator !== 'undefined' ? navigator.onLine !== false : true,
  );
  const [simulatedOffline, setSimulatedOfflineState] = useState<boolean>(() =>
    isSimulatedOffline(),
  );
  const [consecutivePollErrors, setConsecutivePollErrors] = useState<number>(0);
  const consecutiveErrorsRef = useRef<number>(0);
  const [pollErrorMsg, setPollErrorMsg] = useState<string | null>(null);
  const [nextRetryDelayMs, setNextRetryDelayMs] = useState<number>(CHAT_POLL_INTERVAL_MS);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const isOffline = !browserOnline || simulatedOffline;

  const setSimulatedOffline = useCallback(
    (offline: boolean) => {
      setSimulatedOfflineStore(offline);
      setSimulatedOfflineState(offline);
      if (!offline) {
        consecutiveErrorsRef.current = 0;
        setConsecutivePollErrors(0);
        setPollErrorMsg(null);
      }
      toast(
        offline
          ? 'Offline-Simulation aktiviert (Netzwerk getrennt)'
          : 'Online-Modus wiederhergestellt',
      );
    },
    [toast],
  );

  const toggleSimulatedOffline = useCallback(() => {
    setSimulatedOffline(!simulatedOffline);
  }, [simulatedOffline, setSimulatedOffline]);

  useEffect(() => {
    const appStateSub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      setIsForeground(nextState === 'active');
    });

    const unsubSimOffline = onAppEvent('hse-offline-mode-change', () => {
      setSimulatedOfflineState(isSimulatedOffline());
    });

    if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof document !== 'undefined') {
      const handleVisibilityChange = () => {
        setIsForeground(!document.hidden);
      };
      const handleOnline = () => {
        setBrowserOnline(true);
        consecutiveErrorsRef.current = 0;
        setConsecutivePollErrors(0);
        setPollErrorMsg(null);
      };
      const handleOffline = () => {
        setBrowserOnline(false);
      };

      document.addEventListener('visibilitychange', handleVisibilityChange);
      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);
      return () => {
        appStateSub.remove();
        unsubSimOffline();
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
      };
    }

    return () => {
      appStateSub.remove();
      unsubSimOffline();
    };
  }, []);

  const basePollIntervalMs =
    screen === 'chat' ? CHAT_POLL_INTERVAL_MS : LIST_POLL_INTERVAL_MS;
  const currentPollIntervalMs = computeBackoffDelayMs(basePollIntervalMs, consecutivePollErrors);
  const hasConnectionOutage = isOffline || consecutivePollErrors >= 2;
  const pollingMode: PollingMode = isOffline
    ? 'offline'
    : !isForeground
      ? 'paused'
      : consecutivePollErrors > 0
        ? 'backoff'
        : screen === 'chat'
          ? 'chat-fast'
          : 'list-slow';

  /** Resets cached server state when switching between Live, Backup, and Mock server modes. */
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
      if (prevCode !== nextCode) {
        // When a new semester begins, clear local active module overrides so previous semester modules archive cleanly
        localModulesRef.current.clear();
      }
    },
    [semesterConfig],
  );

  /** Privacy requirement: wipes all cached chats, messages, drafts, and outbox items on logout. */
  const wipeLocalCacheOnLogout = useCallback(async () => {
    setDrafts({});
    setOutboxQueue([]);
    resetServerStateForMode(serverMode);
    await wipeAllLocalChatStorage();
  }, [resetServerStateForMode, serverMode]);

  // ── Load rooms (getchats), invites (getinvites), and profiles (getprofiles) from Backend ──
  const reloadRooms = useCallback(async () => {
    if (!token || !isSessionReady) return;
    setLoadingRooms(true);
    try {
      const [chatsRes, invitesRes, profilesRes] = await Promise.all([
        chatApi.getChats(token),
        chatApi.getInvites(token).catch(() => ({ invites: [] })),
        chatApi.getProfiles(token).catch(() => ({ profiles: [] })),
      ]);

      const rawRooms = (chatsRes.chats ?? []).map((r) => ({
        ...r,
        chatid: Number(r.chatid),
      }));
      setServerRooms(rawRooms);
      const fetchedProfiles = profilesRes.profiles ?? [];
      setProfiles(fetchedProfiles);

      // Update displayName if current user exists in server profiles
      const myProfile = fetchedProfiles.find(
        (p) => p.userid.toLowerCase() === userId.toLowerCase(),
      );
      if (myProfile?.fullname) {
        setDisplayName(myProfile.fullname);
      } else if (myProfile?.nickname) {
        setDisplayName(myProfile.nickname);
      }

      // Sync modules (including dynamically created server modules) for the active semester
      const baseMods = [
        ...INITIAL_MODULES,
        ...Array.from(localModulesRef.current.values()).filter(
          (lm) => !INITIAL_MODULES.some((im) => im.id === lm.id),
        ),
      ];
      const syncedMods = syncModulesWithServerRooms(
        rawRooms,
        baseMods,
        isMockModeEnabled(),
        userId,
        activeSemesterCode,
      ).map((m) => {
        const localMod = localModulesRef.current.get(m.id);
        if (localMod && localMod.joined) {
          return {
            ...m,
            short: localMod.short || m.short,
            full: localMod.full || m.full,
            code: localMod.code || m.code,
            prof: localMod.prof || m.prof,
            category: localMod.category || m.category,
            joined: true,
            participants: Math.max(1, m.participants, localMod.participants),
          };
        }
        return m;
      });
      setModules(syncedMods);

      setChannels((prev) => {
        const msgMap = new Map(prev.map((c) => [c.id, c.messages]));
        const ownerMap = new Map(prev.map((c) => [c.id, c.isOwner]));
        const joinedRooms = rawRooms.filter(
          (r) =>
            isRoomJoinedByUser(r, userId) ||
            localChannelsRef.current.has(String(r.chatid)),
        );
        const parsed: Channel[] = joinedRooms.map((r) => {
          const idStr = String(r.chatid);
          const localCh = localChannelsRef.current.get(idStr);
          const ch = parseChatRoom(
            r,
            msgMap.get(idStr) ?? [],
            syncedMods,
            userId,
            activeSemesterCode,
          );
          return {
            ...ch,
            isOwner: Boolean(ch.isOwner || localCh?.isOwner || ownerMap.get(idStr)),
          };
        });
        // Preserve locally created/joined channels even if the server's getchats response is delayed,
        // re-parsing against activeSemesterCode so semester switches immediately archive old local rooms
        for (const [localId, localCh] of localChannelsRef.current.entries()) {
          if (!parsed.some((c) => c.id === localId)) {
            const reparsed = parseChatRoom(
              {
                chatid: localCh.chatid,
                chatname: localCh.rawName,
                visibility: localCh.visibility ?? 'public',
                role: 'owner',
              },
              msgMap.get(localId) ?? localCh.messages,
              syncedMods,
              userId,
              activeSemesterCode,
            );
            parsed.push({
              ...reparsed,
              isOwner: Boolean(localCh.isOwner || reparsed.isOwner),
            });
          }
        }
        // Ensure Main Chat (#0) is always available as a real room on Live and Backup servers
        if (!isMockModeEnabled() && !parsed.some((c) => c.chatid === 0)) {
          parsed.unshift({
            id: '0',
            chatid: 0,
            rawName: 'Hauptchat (#0)',
            name: 'Hauptchat (#0)',
            icon: '💬',
            subtype: 'custom',
            members: Math.max(1, fetchedProfiles.length),
            visibility: 'public',
            messages: msgMap.get('0') ?? [],
          });
        }
        // Use activeChannelIdRef.current to avoid stale closure overwriting newly selected room
        const currentActiveId = activeChannelIdRef.current;
        if (parsed.length > 0 && !parsed.some((c) => c.id === currentActiveId)) {
          setActiveChannelId(parsed[0]!.id);
        }
        return parsed;
      });

      const serverInvites = (invitesRes.invites ?? []).map((inv) =>
        parseChatInvite(inv, syncedMods.length ? syncedMods : INITIAL_MODULES),
      );
      setInvitations((prevInv) => {
        const archivedInv = prevInv.filter((i) => i.status !== 'open');
        const archivedChatIds = new Set(archivedInv.map((i) => i.chatid));
        const openFiltered = serverInvites.filter((i) => !archivedChatIds.has(i.chatid));
        return [...openFiltered, ...archivedInv];
      });

      // Surface real server invitations as notifications in Live mode
      if (!isMockModeEnabled() && serverInvites.length > 0) {
        setNotifs((prevNotifs) => {
          const existingIds = new Set(prevNotifs.map((n) => n.id));
          const inviteNotifs: Notif[] = serverInvites
            .filter((inv) => !existingIds.has(`inv-notif-${inv.id}`))
            .map((inv) => ({
              id: `inv-notif-${inv.id}`,
              unread: true,
              time: inv.when,
              target: { type: 'invitations' as const },
              html: boldText([
                { bold: inv.from },
                ' hat dich zu ',
                { bold: inv.room },
                ' eingeladen.',
              ]),
            }));
          return [...inviteNotifs, ...prevNotifs];
        });
      }
    } catch (e) {
      toast(formatError(e));
    } finally {
      setLoadingRooms(false);
    }
  }, [
    token,
    isSessionReady,
    userId,
    activeSemesterCode,
    setDisplayName,
    setActiveChannelId,
    toast,
  ]);

  useEffect(() => {
    if (!token || !isSessionReady) return;
    const timer = setTimeout(() => {
      void reloadRooms();
    }, 0);
    return () => clearTimeout(timer);
  }, [token, isSessionReady, serverMode, reloadRooms]);

  const channel = useCallback(
    (id: string) => channels.find((c) => c.id === id),
    [channels],
  );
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

  // Keep highestIdByRoomRef synchronized with any already loaded room messages
  useEffect(() => {
    for (const c of channels) {
      const highest = getHighestServerMessageId(c.messages);
      const prev = highestIdByRoomRef.current.get(c.chatid) ?? 0;
      if (highest > prev) {
        highestIdByRoomRef.current.set(c.chatid, highest);
      }
    }
  }, [channels]);

  // ── Load & Poll Messages (getmessages) sequentially without overlapping (AC 1, AC 2, AC 3, AC 4) ──
  const pollMessagesNow = useRef<() => Promise<void>>(async () => {});
  const activeChatId = activeChannel.chatid;
  const isChatScreenOpen = screen === 'chat';

  useEffect(() => {
    if (!token || !isSessionReady) return;
    // AC 2: Pause polling automatically when the app/tab is in the background or simulated offline
    if (!isForeground || isOffline) return;

    const targetChatId = activeChatId;
    const targetIdStr = String(targetChatId);
    const baseIntervalMs = isChatScreenOpen ? CHAT_POLL_INTERVAL_MS : LIST_POLL_INTERVAL_MS;
    let cancelled = false;
    let inFlight = false;
    let timerId: ReturnType<typeof setTimeout> | null = null;
    let listTickCounter = 0;

    const clearScheduledTimer = () => {
      if (timerId !== null) {
        clearTimeout(timerId);
        timerId = null;
      }
    };

    const scheduleNext = () => {
      if (cancelled || !isForegroundRef.current || isSimulatedOffline()) return;
      clearScheduledTimer();
      // AC 4: Exponential backoff based on consecutive error count
      const delayMs = computeBackoffDelayMs(baseIntervalMs, consecutiveErrorsRef.current);
      setNextRetryDelayMs(delayMs);
      timerId = setTimeout(() => {
        void poll();
      }, delayMs);
    };

    const poll = async () => {
      if (cancelled || !token || !isSessionReady || !isForegroundRef.current || isSimulatedOffline()) return;
      // AC 3: Prevent overlapping requests if a poll or manual refresh is already in flight
      if (inFlight) return;
      inFlight = true;
      setIsSyncing(true);
      clearScheduledTimer();

      try {
        // AC 1: Incremental polling using the highest locally known message ID as `fromid`
        const fromId = highestIdByRoomRef.current.get(targetChatId) ?? 0;
        const res = await chatApi.getMessages(token, targetChatId, fromId);
        if (cancelled) return;
        const rawMsgs = res.messages ?? [];
        if (rawMsgs.length > 0) {
          const newestServerId = Math.max(fromId, ...rawMsgs.map((m) => Number(m.id)));
          highestIdByRoomRef.current.set(targetChatId, newestServerId);
          const parsedMsgs = rawMsgs.map((m) => {
            const parsed = parseChatMessage(m, userId, token ?? undefined);
            if (parsed.from === 'self' && userRole === 'dozent') {
              return { ...parsed, dozent: true };
            }
            return parsed;
          });
          for (const parsed of parsedMsgs) {
            const cmd = parsePinToggleCommand(parsed.text);
            if (cmd) {
              const roomMap = { ...(pinOverridesRef.current[targetIdStr] ?? {}) };
              roomMap[cmd.targetMsgId] = cmd.important;
              pinOverridesRef.current = { ...pinOverridesRef.current, [targetIdStr]: roomMap };
              savePinOverrides(pinOverridesRef.current);
            }
          }
          const roomOverrides = pinOverridesRef.current[targetIdStr];
          setChannels((prev) =>
            prev.map((c) => {
              if (c.id !== targetIdStr) return c;
              const merged = mergeRoomMessages(c.messages, parsedMsgs, roomOverrides);
              if (merged === c.messages) return c;
              return { ...c, messages: merged };
            }),
          );
        }

        // AC 2: When on the general chat list / invitations screen, also keep rooms & invites updated
        if (!isChatScreenOpen) {
          listTickCounter += 1;
          if (listTickCounter % 2 === 1) {
            await reloadRooms();
          }
        }

        // AC 4: Reset backoff state immediately on successful poll
        if (consecutiveErrorsRef.current > 0) {
          consecutiveErrorsRef.current = 0;
          setConsecutivePollErrors(0);
          setPollErrorMsg(null);
        }
        setLastSyncedAt(formatNowTime());
      } catch (err) {
        if (!cancelled) {
          const nextErrCount = consecutiveErrorsRef.current + 1;
          consecutiveErrorsRef.current = nextErrCount;
          setConsecutivePollErrors(nextErrCount);
          setPollErrorMsg(formatError(err));
        }
      } finally {
        inFlight = false;
        if (!cancelled) {
          setIsSyncing(false);
        }
        // AC 3: Schedule the next poll ONLY after the current request has completed
        scheduleNext();
      }
    };

    pollMessagesNow.current = poll;
    void poll();

    return () => {
      cancelled = true;
      clearScheduledTimer();
    };
  }, [token, isSessionReady, userId, userRole, activeChatId, isForeground, isOffline, isChatScreenOpen, reloadRooms]);

  const retryConnectionNow = useCallback(async () => {
    if (simulatedOffline) {
      setSimulatedOffline(false);
      return;
    }
    await pollMessagesNow.current();
  }, [simulatedOffline, setSimulatedOffline]);

  const archivedChatId = channels.find((c) => c.archived)?.chatid;

  useEffect(() => {
    if (screen !== 'archive' || !token || !isSessionReady || archivedChatId === undefined) return;
    const archIdStr = String(archivedChatId);
    const fromId = highestIdByRoomRef.current.get(archivedChatId) ?? 0;
    chatApi
      .getMessages(token, archivedChatId, fromId)
      .then((res) => {
        const rawMsgs = res.messages ?? [];
        if (rawMsgs.length === 0) return;
        const newestId = Math.max(fromId, ...rawMsgs.map((m) => Number(m.id)));
        highestIdByRoomRef.current.set(archivedChatId, newestId);
        const parsed = rawMsgs.map((m) =>
          parseChatMessage(m, userId, token ?? undefined),
        );
        setChannels((prev) =>
          prev.map((c) =>
            c.id === archIdStr ? { ...c, messages: mergeRoomMessages(c.messages, parsed) } : c,
          ),
        );
      })
      .catch(() => {});
  }, [screen, token, isSessionReady, userId, archivedChatId]);

  const updateOptimisticStatus = useCallback(
    (chId: string, tempId: string, status: MsgDeliveryStatus) => {
      setChannels((prev) =>
        prev.map((c) => {
          if (c.id !== chId) return c;
          return {
            ...c,
            messages: c.messages.map((m) =>
              m.clientTempId === tempId ? { ...m, deliveryStatus: status } : m,
            ),
          };
        }),
      );
    },
    [],
  );

  const enqueueOutboxMessage = useCallback(
    async (item: QueuedOutboxItem) => {
      await putOutboxItem(item);
      setOutboxQueue((prev) =>
        [...prev.filter((q) => q.tempId !== item.tempId), item].sort(
          (a, b) => a.createdAt - b.createdAt,
        ),
      );
    },
    [],
  );

  const dequeueOutboxMessage = useCallback(async (tempId: string) => {
    await removeOutboxItem(tempId);
    setOutboxQueue((prev) => prev.filter((q) => q.tempId !== tempId));
  }, []);

  /**
   * AP 6: Automatically flushes all queued offline messages in FIFO order
   * once connection is restored, transitioning status icons:
   * queued (Clock) -> sending (Loader2) -> sent (Check) -> synced (CheckCheck).
   */
  const flushOutboxQueue = useCallback(async () => {
    if (!token || !isSessionReady || isOffline || flushingOutboxRef.current) return;
    const pending = await loadOutboxQueue(scopeKey);
    if (pending.length === 0) return;

    flushingOutboxRef.current = true;
    setFlushingOutbox(true);
    let sentCount = 0;

    try {
      for (const item of pending) {
        const webOffline =
          Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.onLine === false;
        if (isSimulatedOffline() || webOffline) {
          break;
        }
        updateOptimisticStatus(item.channelId, item.tempId, 'sending');
        try {
          await chatApi.postMessage(token, {
            chatid: item.chatid,
            ...item.payload,
          });
          await dequeueOutboxMessage(item.tempId);
          updateOptimisticStatus(item.channelId, item.tempId, 'sent');
          sentCount += 1;
        } catch (err) {
          if (isNetworkOrOfflineError(err)) {
            updateOptimisticStatus(item.channelId, item.tempId, 'queued');
            break;
          } else {
            await dequeueOutboxMessage(item.tempId);
            updateOptimisticStatus(item.channelId, item.tempId, 'failed');
          }
        }
      }
      if (sentCount > 0) {
        await pollMessagesNow.current();
        toast(
          sentCount === 1
            ? '1 wartende Nachricht aus der Schleife gesendet'
            : `${sentCount} wartende Nachrichten aus der Schleife gesendet`,
        );
      }
    } finally {
      flushingOutboxRef.current = false;
      setFlushingOutbox(false);
    }
  }, [
    token,
    isSessionReady,
    isOffline,
    scopeKey,
    updateOptimisticStatus,
    dequeueOutboxMessage,
    toast,
  ]);

  // Trigger automatic outbox flush as soon as the app comes back online
  useEffect(() => {
    if (isOffline || !token || !isSessionReady || outboxQueue.length === 0) return;
    const timer = setTimeout(() => {
      void flushOutboxQueue();
    }, 0);
    return () => clearTimeout(timer);
  }, [isOffline, token, isSessionReady, outboxQueue.length, flushOutboxQueue]);

  // ── Messages & Attachments (postmessage with Optimistic UI, Offline Queue & Status Icons - AC 5 & AP 6) ──
  const sendMessage = async (chId: string, text: string, important = false) => {
    const target = channel(chId) ?? activeChannel;
    const cleanText = text.trim();
    if (!token || !cleanText || target.archived) return;

    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const timeLabel = formatNowTime();
    const initialStatus: MsgDeliveryStatus = isOffline ? 'queued' : 'sending';
    const isDozentMsg = userRole === 'dozent' || isDozentUser(userId);

    const optimisticMsg: Msg = {
      id: tempId,
      clientTempId: tempId,
      from: 'self',
      senderId: userId,
      dozent: isDozentMsg,
      time: timeLabel,
      text: cleanText,
      important,
      deliveryStatus: initialStatus,
      rawPayload: { text: cleanText, important },
    };

    setChannels((prev) =>
      prev.map((c) => (c.id === target.id ? { ...c, messages: [...c.messages, optimisticMsg] } : c)),
    );

    const queueItem: QueuedOutboxItem = {
      tempId,
      scopeKey,
      channelId: target.id,
      chatid: target.chatid,
      createdAt: Date.now(),
      timeLabel,
      text: cleanText,
      payload: { text: cleanText, important },
    };

    if (isOffline) {
      await enqueueOutboxMessage(queueItem);
      return;
    }

    try {
      await chatApi.postMessage(token, {
        chatid: target.chatid,
        text: cleanText,
        important,
      });
      updateOptimisticStatus(target.id, tempId, 'sent');
      await pollMessagesNow.current();
    } catch (e) {
      if (isNetworkOrOfflineError(e)) {
        updateOptimisticStatus(target.id, tempId, 'queued');
        await enqueueOutboxMessage(queueItem);
      } else {
        updateOptimisticStatus(target.id, tempId, 'failed');
        toast(formatError(e));
      }
    }
  };

  /**
   * AC 1 & AC 4: Allows any person in the room to mark a message as "Wichtig" or remove
   * the mark. Updates immediately in local state & IndexedDB and broadcasts a lightweight
   * pin toggle command to keep all room participants synchronized.
   */
  const toggleMessageImportant = async (chId: string, msgId: string, forceState?: boolean) => {
    const target = channel(chId) ?? activeChannel;
    const msg = target.messages.find((m) => m.id === msgId);
    if (!msg) return;

    const nextImportant = forceState !== undefined ? forceState : !msg.important;
    const roomMap = { ...(pinOverridesRef.current[target.id] ?? {}) };
    roomMap[msgId] = nextImportant;
    pinOverridesRef.current = { ...pinOverridesRef.current, [target.id]: roomMap };
    savePinOverrides(pinOverridesRef.current);

    setChannels((prev) =>
      prev.map((c) => {
        if (c.id !== target.id) return c;
        return {
          ...c,
          messages: c.messages.map((m) =>
            m.id === msgId ? { ...m, important: nextImportant } : m,
          ),
        };
      }),
    );

    toast(
      nextImportant
        ? 'Nachricht als „Wichtig“ angepinnt'
        : 'Wichtig-Markierung entfernt',
    );

    // Broadcast room-wide toggle for confirmed server messages on non-archived rooms
    if (token && !target.archived && !msg.clientTempId && !isOffline) {
      const cmdText = buildPinToggleCommand(msgId, nextImportant);
      await chatApi
        .postMessage(token, {
          chatid: target.chatid,
          text: cmdText,
        })
        .catch(() => {});
    }
  };

  const attachFile = async (
    chId: string,
    selectedFile?: SelectedAttachment,
    captionText?: string,
  ) => {
    const target = channel(chId) ?? activeChannel;
    if (!token || target.archived) return;

    const tempId = `temp-file-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const timeLabel = formatNowTime();
    const cleanCaption = captionText?.trim() || undefined;
    let metaText = '';
    let photoBase64: string | undefined;
    let fileBase64: string | undefined;
    let optimisticFile: FileAtt;

    try {
      if (selectedFile) {
        const base64 = selectedFile.base64DataUrl;
        const isImg = selectedFile.mimeType.startsWith('image/');
        const sizeLabel = formatFileSize(selectedFile.sizeBytes);
        const header = `[ATTACHMENT::${selectedFile.name}::${sizeLabel}::${isImg ? 'img' : 'pdf'}]`;
        metaText = cleanCaption ? `${header} ${cleanCaption}` : header;
        photoBase64 = isImg ? base64 : undefined;
        fileBase64 = !isImg ? base64 : undefined;
        optimisticFile = {
          name: selectedFile.name,
          size: sizeLabel,
          kind: isImg ? 'img' : 'pdf',
          url: base64,
        };
        // Cache self-uploaded media directly in the LRU media_blobs store
        await cacheMediaOnDemand(optimisticFile, target.id, base64);
      } else {
        const n = target.messages.filter((m) => m.file && m.from === 'self').length + 1;
        const fname = `Notizen_${n}.pdf`;
        const fsize = `${120 + n * 37} KB`;
        const header = `[ATTACHMENT::${fname}::${fsize}::pdf]`;
        metaText = cleanCaption ? `${header} ${cleanCaption}` : header;
        fileBase64 = 'data:application/pdf;base64,JVBERi0xLjQKJcfs...';
        optimisticFile = { name: fname, size: fsize, kind: 'pdf' };
      }

      const initialStatus: MsgDeliveryStatus = isOffline ? 'queued' : 'sending';
      const payload = { text: metaText, photo: photoBase64, file: fileBase64 };
      const isDozentMsg = userRole === 'dozent' || isDozentUser(userId);
      const optimisticMsg: Msg = {
        id: tempId,
        clientTempId: tempId,
        from: 'self',
        senderId: userId,
        dozent: isDozentMsg,
        time: timeLabel,
        text: cleanCaption,
        file: optimisticFile,
        deliveryStatus: initialStatus,
        rawPayload: payload,
      };

      setChannels((prev) =>
        prev.map((c) =>
          c.id === target.id ? { ...c, messages: [...c.messages, optimisticMsg] } : c,
        ),
      );

      const queueItem: QueuedOutboxItem = {
        tempId,
        scopeKey,
        channelId: target.id,
        chatid: target.chatid,
        createdAt: Date.now(),
        timeLabel,
        text: cleanCaption,
        file: optimisticFile,
        payload,
      };

      if (isOffline) {
        await enqueueOutboxMessage(queueItem);
        toast('Offline: Datei in Warteschleife gelegt');
        return;
      }

      await chatApi.postMessage(token, {
        chatid: target.chatid,
        ...payload,
      });
      updateOptimisticStatus(target.id, tempId, 'sent');
      await pollMessagesNow.current();
      toast('Datei hochgeladen');
    } catch (e) {
      if (isNetworkOrOfflineError(e) && metaText) {
        updateOptimisticStatus(target.id, tempId, 'queued');
        await enqueueOutboxMessage({
          tempId,
          scopeKey,
          channelId: target.id,
          chatid: target.chatid,
          createdAt: Date.now(),
          timeLabel,
          file: optimisticFile!,
          payload: { text: metaText, photo: photoBase64, file: fileBase64 },
        });
      } else {
        updateOptimisticStatus(target.id, tempId, 'failed');
        toast(formatError(e));
      }
    }
  };

  const retryMessage = async (chId: string, msgId: string) => {
    const target = channel(chId) ?? activeChannel;
    const msg = target.messages.find((m) => m.id === msgId || m.clientTempId === msgId);
    if (!token || !msg || !msg.clientTempId || !msg.rawPayload) return;

    if (isOffline) {
      updateOptimisticStatus(target.id, msg.clientTempId, 'queued');
      await enqueueOutboxMessage({
        tempId: msg.clientTempId,
        scopeKey,
        channelId: target.id,
        chatid: target.chatid,
        createdAt: Date.now(),
        timeLabel: msg.time,
        text: msg.text,
        file: msg.file,
        payload: msg.rawPayload,
      });
      return;
    }

    updateOptimisticStatus(target.id, msg.clientTempId, 'sending');
    try {
      await chatApi.postMessage(token, {
        chatid: target.chatid,
        ...msg.rawPayload,
      });
      await dequeueOutboxMessage(msg.clientTempId);
      updateOptimisticStatus(target.id, msg.clientTempId, 'sent');
      await pollMessagesNow.current();
    } catch (e) {
      if (isNetworkOrOfflineError(e)) {
        updateOptimisticStatus(target.id, msg.clientTempId, 'queued');
      } else {
        updateOptimisticStatus(target.id, msg.clientTempId, 'failed');
        toast(formatError(e));
      }
    }
  };

  // ── Room, Module & Subgroup creation / joining / leaving connected to chatApi ──
  const openChannel = useCallback(
    (chId: string, push = true) => {
      setActiveChannelId(chId);
      const c = channels.find((item) => item.id === chId);
      if (c?.moduleId) {
        setCollapsed((prev) => prev.filter((id) => id !== c.moduleId));
      }
      if (push) navigate(c?.archived ? 'archive' : 'chat');
    },
    [channels, navigate, setActiveChannelId, setCollapsed],
  );

  // ── Role Permissions & Cascading Module Deletion (AC 1, AC 3, AC 4, AC 5) ──
  const canCreateModule = userRole === 'admin' || userRole === 'dozent';

  const isChannelOwnedByUser = useCallback(
    (c?: Channel): boolean => {
      if (!c || c.chatid === 0) return false;
      if (c.isOwner || localChannelsRef.current.get(c.id)?.isOwner) return true;
      if (c.moduleId) {
        const mod = modules.find((m) => m.id === c.moduleId) ?? localModulesRef.current.get(c.moduleId);
        if (mod?.isOwner) return true;
      }
      // In Mockup mode, rooms 2 and 6 act as user-created rooms for demo purposes
      if (isMockModeEnabled() && (c.chatid === 2 || c.chatid === 6)) return true;
      if (isMockModeEnabled() && userRole === 'dozent' && c.moduleId === 'mathe1') return true;
      return false;
    },
    [modules, userRole],
  );

  const canDeleteChannel = useCallback(
    (c?: Channel): boolean => {
      if (!c || c.chatid === 0) return false;
      // Admin can delete all rooms and modules
      if (userRole === 'admin') return true;
      const isMainModuleRoom =
        Boolean(c.moduleId) &&
        (c.subtype === 'main' ||
          c.name.toLowerCase() === 'hauptkanal' ||
          /[:_]MAIN$/i.test(c.rawName));

      if (userRole === 'dozent') {
        // Dozent can delete own modules and own rooms
        return isChannelOwnedByUser(c);
      }
      // Student ('student') can never delete module main channels, only their own created rooms
      if (isMainModuleRoom) return false;
      return isChannelOwnedByUser(c);
    },
    [userRole, isChannelOwnedByUser],
  );

  /**
   * AC 5: Finds all subrooms (both joined channels and server rooms) belonging to a module
   * so deleting a module never leaves orphaned subrooms ("dead data") behind.
   */
  const getModuleSubchannels = useCallback(
    (moduleId?: string): Array<{ id: string; chatid: number; name: string }> => {
      if (!moduleId) return [];
      const byId = new Map<number, { id: string; chatid: number; name: string }>();

      for (const c of channels) {
        if (c.moduleId === moduleId && c.subtype !== 'main') {
          byId.set(c.chatid, { id: c.id, chatid: c.chatid, name: c.name });
        }
      }
      for (const r of serverRooms) {
        const parsed = parseChatRoom(r, [], modules, userId, activeSemesterCode);
        if (parsed.moduleId === moduleId && parsed.subtype !== 'main' && !byId.has(parsed.chatid)) {
          byId.set(parsed.chatid, { id: parsed.id, chatid: parsed.chatid, name: parsed.name });
        }
      }
      return Array.from(byId.values());
    },
    [channels, serverRooms, modules, userId, activeSemesterCode],
  );

  const leaveChannel = async (chId: string) => {
    const target = channel(chId);
    if (!target || !token) return;
    try {
      await chatApi.leaveChat(token, target.chatid);
      localChannelsRef.current.delete(chId);
      if (target.moduleId && target.subtype === 'main') {
        localModulesRef.current.delete(target.moduleId);
      }
      setChannels((cs) => cs.filter((c) => c.id !== chId));
      toast(`${target.name} verlassen`);
      back();
      reloadRooms();
    } catch (e) {
      toast(formatError(e));
    }
  };

  /**
   * AC 4 & AC 5: Deletes a room or an entire module.
   * When deleting a module's main channel, all associated subrooms are deleted FIRST
   * to prevent orphaned subrooms ("tote Daten") on the server.
   */
  const deleteChannel = async (chId: string, navigateBack = true) => {
    const target = channel(chId);
    if (!target || !token) return;
    if (!canDeleteChannel(target)) {
      toast('Keine Berechtigung zum Löschen dieses Raums');
      return;
    }

    const isMainModuleRoom =
      Boolean(target.moduleId) &&
      (target.subtype === 'main' ||
        target.name.toLowerCase() === 'hauptkanal' ||
        /[:_]MAIN$/i.test(target.rawName));

    try {
      if (isMainModuleRoom && target.moduleId) {
        const modId = target.moduleId;
        const modObj = modules.find((m) => m.id === modId);
        const subrooms = getModuleSubchannels(modId);

        // AC 5: Delete all subrooms first; abort if any subroom cannot be deleted
        for (const sub of subrooms) {
          if (sub.chatid === target.chatid) continue;
          await chatApi.deleteChat(token, sub.chatid);
          localChannelsRef.current.delete(sub.id);
        }

        // Now delete the module's main room
        await chatApi.deleteChat(token, target.chatid);
        localChannelsRef.current.delete(chId);
        localModulesRef.current.delete(modId);

        const deletedIds = new Set([chId, ...subrooms.map((s) => s.id)]);
        setChannels((cs) => cs.filter((c) => !deletedIds.has(c.id) && c.moduleId !== modId));
        setModules((ms) =>
          ms.map((m) => (m.id === modId ? { ...m, joined: false, participants: 0 } : m)),
        );

        toast(
          subrooms.length > 0
            ? `Modul „${modObj?.short ?? target.name}“ inkl. ${subrooms.length} Unterraum/Unterräumen gelöscht`
            : `Modul „${modObj?.short ?? target.name}“ gelöscht`,
        );
      } else {
        await chatApi.deleteChat(token, target.chatid);
        localChannelsRef.current.delete(chId);
        setChannels((cs) => cs.filter((c) => c.id !== chId));
        toast(`${target.name} gelöscht`);
      }
      if (navigateBack && screen === 'chat') {
        back();
      }
      void reloadRooms();
    } catch (e) {
      toast(formatError(e));
    }
  };

  const createModule = async (
    shortName: string,
    fullName: string,
    codeInput: string,
    profInput: string,
    category: string,
  ): Promise<string | undefined> => {
    if (!token) return undefined;
    const shortClean = shortName.trim().slice(0, 14);
    const fullClean = fullName.trim() || shortClean;
    const slug = sanitizeServerToken(shortClean) || slugifyName(shortClean);
    const words = shortClean.split(/\s+/).filter(Boolean);
    const abbr =
      words.length >= 2
        ? `${words[0]![0]}${words[1]![0]}`.toUpperCase()
        : shortClean.slice(0, 2).toUpperCase();

    const newMod: Module = {
      id: `mod_${slug.toLowerCase()}`,
      slug,
      abbr,
      short: shortClean,
      full: fullClean,
      code: codeInput.trim() || `MOD-${abbr}`,
      prof: profInput.trim() || displayName,
      participants: 1,
      category: category || CATEGORIES[0]!,
      joined: true,
      isOwner: true,
    };

    const rawName = buildModuleMainRoomName(newMod, activeSemesterCode);
    try {
      const res = await chatApi.createChat(token, rawName);
      const newChatId = Number(res.chatid);
      if (!res.chatid && res.chatid !== 0) {
        throw new Error('Server hat keine gültige Chat-ID für das neue Modul zurückgegeben.');
      }
      const newId = String(newChatId);

      localModulesRef.current.set(newMod.id, newMod);
      setModules((prev) => {
        const exists = prev.some((m) => m.id === newMod.id);
        return exists
          ? prev.map((m) =>
              m.id === newMod.id
                ? { ...m, joined: true, participants: Math.max(1, m.participants) }
                : m,
            )
          : [...prev, newMod];
      });
      setCollapsed((prev) => prev.filter((x) => x !== newMod.id));

      const mainChannel: Channel = {
        id: newId,
        chatid: newChatId,
        rawName,
        name: 'Hauptkanal',
        icon: '💬',
        moduleId: newMod.id,
        semesterCode: activeSemesterCode,
        subtype: 'main',
        members: 1,
        visibility: 'public',
        isOwner: true,
        messages: [],
      };
      localChannelsRef.current.set(newId, mainChannel);
      setChannels((cs) => [...cs.filter((c) => c.id !== newId), mainChannel]);
      setActiveChannelId(newId);
      setModuleModalOpen(false);
      markOb(1);
      toast(`Modul „${newMod.short}“ angelegt (#${newChatId})`);
      if (screen !== 'chat') navigate('chat');
      void reloadRooms();
      return newId;
    } catch (e) {
      toast(formatError(e));
      return undefined;
    }
  };

  const createSubgroup = async (
    moduleId: string,
    name: string,
    type: string,
  ): Promise<string | undefined> => {
    const mod = modules.find((m) => m.id === moduleId);
    if (!mod || !token) return undefined;
    const rawName = buildSubgroupRoomName(mod, name, type, activeSemesterCode);
    try {
      const res = await chatApi.createChat(token, rawName);
      const newChatId = Number(res.chatid);
      const newId = String(newChatId);
      const subtype: ChannelSubtype =
        type === 'Übungsblatt' ? 'exercise' : type === 'Projekt' ? 'project' : 'study';
      const optimistic: Channel = {
        id: newId,
        chatid: newChatId,
        rawName,
        name: name.trim(),
        icon: '💬',
        moduleId,
        semesterCode: activeSemesterCode,
        subtype,
        members: 1,
        visibility: 'public',
        isOwner: true,
        messages: [],
      };
      localChannelsRef.current.set(newId, optimistic);
      setChannels((cs) => [...cs.filter((c) => c.id !== newId), optimistic]);
      setActiveChannelId(newId);
      setSubgroupModal(null);
      markOb(2);
      toast(`${type} „${name.trim()}“ erstellt (#${newChatId})`);
      if (screen !== 'chat') navigate('chat');
      void reloadRooms();
      return newId;
    } catch (e) {
      toast(formatError(e));
      return undefined;
    }
  };

  const createCustomGroup = async (name: string, type: string, invitees: string[]) => {
    if (!token) return;
    const rawName = buildCustomGroupRoomName(name);
    const icon = type === 'Studiengruppe' ? '📖' : type.startsWith('AStA') ? '🏛️' : '🔧';
    try {
      const res = await chatApi.createChat(token, rawName);
      const newChatId = Number(res.chatid);
      const newId = String(newChatId);
      const optimistic: Channel = {
        id: newId,
        chatid: newChatId,
        rawName,
        name: name.trim(),
        icon,
        members: 1,
        visibility: 'public',
        isOwner: true,
        messages: [],
      };
      localChannelsRef.current.set(newId, optimistic);
      setChannels((cs) => [...cs.filter((c) => c.id !== newId), optimistic]);
      setInviteMap((m) => ({
        ...m,
        [newId]: { pending: invitees, members: [{ id: 'self', role: 'Ersteller' }] },
      }));

      if (invitees.length > 0) {
        chatApi
          .getProfiles(token)
          .then(async (profRes) => {
            const list = profRes.profiles ?? [];
            setProfiles(list);
            for (const targetUid of invitees) {
              const found = list.find(
                (p) => p.userid.toLowerCase() === targetUid.trim().toLowerCase(),
              );
              if (found && token) {
                await chatApi.invite(token, newChatId, found.hash).catch(() => {});
              }
            }
          })
          .catch(() => {});
      }

      setActiveChannelId(newId);
      replace('chat');
      toast(
        invitees.length
          ? `Gruppe erstellt · ${invitees.length} Einladung(en) gesendet`
          : 'Gruppe erstellt',
      );
      await reloadRooms();
    } catch (e) {
      toast(formatError(e));
    }
  };

  const joinModule = async (id: string) => {
    const m = modules.find((x) => x.id === id);
    if (!m || !token) return;

    const existingMain = channels.find(
      (c) =>
        !c.archived &&
        c.moduleId === id &&
        (c.subtype === 'main' || c.name === 'Hauptkanal' || /[:_]MAIN$/i.test(c.rawName)),
    );

    if (existingMain) {
      localModulesRef.current.set(id, { ...m, joined: true });
      setModules((ms) => ms.map((x) => (x.id === id ? { ...x, joined: true } : x)));
      setCollapsed((prev) => prev.filter((x) => x !== id));
      setActiveChannelId(existingMain.id);
      markOb(1);
      toast(`${m.full} geöffnet`);
      if (screen !== 'chat') {
        navigate('chat');
      }
      return;
    }

    try {
      let latestRooms = serverRooms;
      try {
        const chatsRes = await chatApi.getChats(token);
        latestRooms = (chatsRes.chats ?? []).map((r) => ({ ...r, chatid: Number(r.chatid) }));
        setServerRooms(latestRooms);
      } catch {
        // fall back to cached serverRooms
      }

      const existingServerRoom = latestRooms.find((r) => {
        const parsed = parseChatRoom(r, [], modules, userId, activeSemesterCode);
        return !parsed.archived && parsed.moduleId === id && parsed.subtype === 'main';
      });

      let newChatId: number;
      let rawName: string;

      if (existingServerRoom) {
        newChatId = Number(existingServerRoom.chatid);
        rawName = String(existingServerRoom.chatname);
        if (!isRoomJoinedByUser(existingServerRoom, userId)) {
          await chatApi.joinChat(token, newChatId);
        }
      } else {
        rawName = buildModuleMainRoomName(m, activeSemesterCode);
        const res = await chatApi.createChat(token, rawName);
        newChatId = Number(res.chatid);
      }

      const newId = String(newChatId);
      const joinedMod: Module = {
        ...m,
        joined: true,
        participants: Math.max(1, m.participants + 1),
      };
      localModulesRef.current.set(id, joinedMod);
      setModules((ms) => ms.map((x) => (x.id === id ? joinedMod : x)));
      setCollapsed((prev) => prev.filter((x) => x !== id));

      const joinedChannel: Channel = {
        id: newId,
        chatid: newChatId,
        rawName,
        name: 'Hauptkanal',
        icon: '💬',
        moduleId: id,
        semesterCode: activeSemesterCode,
        subtype: 'main',
        members: Math.max(1, m.participants + 1),
        visibility: 'public',
        messages: [],
      };
      localChannelsRef.current.set(newId, joinedChannel);
      setChannels((cs) => [...cs.filter((c) => c.id !== newId), joinedChannel]);
      setActiveChannelId(newId);
      markOb(1);
      toast(`${m.full} beigetreten (#${newChatId})`);
      if (screen !== 'chat') {
        navigate('chat');
      }
      await reloadRooms();
    } catch (e) {
      toast(formatError(e));
    }
  };

  const openModuleMain = (moduleId: string) => {
    setCollapsed((prev) => prev.filter((id) => id !== moduleId));
    const mainCh = channels.find(
      (c) =>
        !c.archived &&
        c.moduleId === moduleId &&
        (c.subtype === 'main' ||
          c.name.toLowerCase() === 'hauptkanal' ||
          /[:_]MAIN$/i.test(c.rawName)),
    );
    if (mainCh) {
      setActiveChannelId(mainCh.id);
      navigate('chat');
    } else {
      const anyCh = channels.find((c) => !c.archived && c.moduleId === moduleId);
      if (anyCh) {
        setActiveChannelId(anyCh.id);
        navigate('chat');
      } else {
        void joinModule(moduleId);
      }
    }
  };

  const joinRoomById = async (targetChatId: number): Promise<boolean> => {
    if (!token) return false;
    try {
      await chatApi.joinChat(token, targetChatId);
      const idStr = String(targetChatId);
      setActiveChannelId(idStr);
      await reloadRooms();
      toast(`Raum #${targetChatId} beigetreten`);
      return true;
    } catch (e) {
      toast(formatError(e));
      return false;
    }
  };

  // ── Members & Invitations (getprofiles, invite, getinvites, joinchat, rejectinvite) ──
  const inviteState = (chId: string): InviteState => {
    if (inviteMap[chId]) return inviteMap[chId];
    const ch = channel(chId);
    const rawRoom = serverRooms.find((r) => String(r.chatid) === chId);

    if (!isMockModeEnabled() && rawRoom) {
      const ownerObj =
        rawRoom.owner && !Array.isArray(rawRoom.owner) ? rawRoom.owner : undefined;
      const serverParticipants = Array.isArray(rawRoom.participants) ? rawRoom.participants : [];
      const serverInvited = Array.isArray(rawRoom.invited) ? rawRoom.invited : [];

      const members: Member[] = [];
      const seenIds = new Set<string>();

      for (const p of serverParticipants) {
        const isMe = p.userid.toLowerCase() === userId.toLowerCase();
        const isOwner = ownerObj?.userid?.toLowerCase() === p.userid.toLowerCase();
        const memberId = isMe ? 'self' : p.userid;
        if (!seenIds.has(memberId.toLowerCase())) {
          seenIds.add(memberId.toLowerCase());
          members.push({
            id: memberId,
            role: isOwner ? 'Ersteller' : 'Mitglied',
            hash: p.hash,
          });
        }
      }

      if (!seenIds.has('self')) {
        const isOwner =
          ownerObj?.userid?.toLowerCase() === userId.toLowerCase() || rawRoom.role === 'owner';
        members.unshift({ id: 'self', role: isOwner ? 'Ersteller' : 'Mitglied' });
      }

      const pending = serverInvited.map((inv) => inv.userid.toLowerCase());
      return { pending, members };
    }

    const dynamicSenders = Array.from(
      new Set(
        (ch?.messages ?? [])
          .map((m) => m.senderId)
          .filter(
            (uid): uid is string =>
              typeof uid === 'string' && uid.toLowerCase() !== userId.toLowerCase(),
          ),
      ),
    );
    const defaultMembers: Member[] = [
      { id: 'self', role: ch?.chatid === 0 ? 'Mitglied' : 'Ersteller' },
      ...dynamicSenders.map((uid) => ({ id: uid, role: 'Mitglied' })),
    ];
    if (isMockModeEnabled() && defaultMembers.length === 1) {
      defaultMembers.push({ id: 'abcdit09', role: 'Mitglied' });
    }
    return {
      pending: isMockModeEnabled() ? ['abcdit44'] : [],
      members: defaultMembers,
    };
  };

  const updateInvite = (chId: string, fn: (s: InviteState) => InviteState) =>
    setInviteMap((m) => ({ ...m, [chId]: fn(m[chId] ?? inviteState(chId)) }));

  const sendInvite = async (chId: string, targetUser: string): Promise<string | null> => {
    const cleanUser = targetUser.trim().toLowerCase();
    const targetChannel = channel(chId) ?? activeChannel;
    if (!token) return 'Nicht angemeldet';

    try {
      const profRes = await chatApi.getProfiles(token);
      const list = profRes.profiles ?? [];
      setProfiles(list);
      const found = list.find((p) => p.userid.toLowerCase() === cleanUser);

      if (!found && !isMockModeEnabled()) {
        const msg = `Nutzer „${cleanUser}“ ist noch nicht auf dem Server registriert.`;
        toast(msg);
        return msg;
      }

      if (found) {
        await chatApi.invite(token, targetChannel.chatid, found.hash);
      }

      updateInvite(chId, (s) => ({
        ...s,
        pending: s.pending.includes(cleanUser) ? s.pending : [...s.pending, cleanUser],
      }));
      markOb(3);
      toast(`Einladung an ${cleanUser} gesendet`);
      return null;
    } catch (e) {
      const errMsg = formatError(e);
      toast(errMsg);
      return errMsg;
    }
  };

  const withdrawInvite = (chId: string, user: string) => {
    updateInvite(chId, (s) => ({ ...s, pending: s.pending.filter((p) => p !== user) }));
    toast('Einladung zurückgezogen');
  };

  const removeMember = (chId: string, user: string) => {
    updateInvite(chId, (s) => ({ ...s, members: s.members.filter((p) => p.id !== user) }));
    toast(`${user} entfernt`);
  };

  const respondInvitation = async (id: string, accept: boolean) => {
    const inv = invitations.find((i) => i.id === id);
    if (!inv || !token) return;

    setInvitations((is) =>
      is.map((i) =>
        i.id === id
          ? { ...i, status: accept ? 'accepted' : 'rejected', when: 'gerade eben' }
          : i,
      ),
    );

    try {
      if (accept) {
        await chatApi.joinChat(token, inv.chatid);
        await reloadRooms();
        toast(`${inv.channelName} beigetreten`);
      } else {
        await chatApi.rejectInvite(token, inv.chatid);
        toast('Einladung abgelehnt');
      }
    } catch (e) {
      toast(formatError(e));
    }
  };

  // ── Notifications ──
  const markAllRead = () => setNotifs((ns) => ns.map((n) => ({ ...n, unread: false })));
  const openNotif = (n: Notif) => {
    setNotifs((ns) => ns.map((x) => (x.id === n.id ? { ...x, unread: false } : x)));
    const t = n.target;
    if (t.type === 'invitations') navigate('invitations');
    else if (t.type === 'archive') {
      const arch = channels.find((c) => c.archived);
      if (arch) openChannel(arch.id);
      else navigate('archive');
    } else if (t.type === 'catalog') navigate('catalog');
    else if (channel(t.channelId)) openChannel(t.channelId);
  };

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
    drafts,
    getDraft,
    setDraft,
    channel,
    moduleOf,
    activeChannel,
    activeChannelId,
    setActiveChannelId,
    openChannel,
    leaveChannel,
    deleteChannel,
    canCreateModule,
    canDeleteChannel,
    isChannelOwnedByUser,
    getModuleSubchannels,
    createModule,
    createSubgroup,
    createCustomGroup,
    joinModule,
    openModuleMain,
    joinRoomById,
    sendMessage,
    toggleMessageImportant,
    attachFile,
    retryMessage,
    outboxQueue,
    flushingOutbox,
    flushOutboxQueue,
    mediaCacheStats,
    cachedMediaKeys,
    cacheMediaOnDemand,
    loadMediaFromCache,
    isMediaCachedLocally,
    clearOldMediaCache,
    refreshMediaCacheInfo,
    inviteState,
    sendInvite,
    withdrawInvite,
    removeMember,
    invitations,
    respondInvitation,
    notifs,
    setNotifs,
    markAllRead,
    openNotif,
    // Adaptive polling & connection resilience state (AC 2, AC 4)
    isForeground,
    isOffline,
    simulatedOffline,
    setSimulatedOffline,
    toggleSimulatedOffline,
    consecutivePollErrors,
    pollErrorMsg,
    nextRetryDelayMs,
    hasConnectionOutage,
    retryConnectionNow,
    isSyncing,
    lastSyncedAt,
    pollingMode,
    currentPollIntervalMs,
  };
}
