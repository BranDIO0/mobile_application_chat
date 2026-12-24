import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
} from 'react';
import { chatApi } from '../../api/chatApi';
import { formatError, isSimulatedOffline } from '../../api/client';
import type { Channel, ScreenId } from '../../data/catalog';
import type { UserRole } from '../useAuth';
import { savePinOverrides } from '../../utils/chatStorage';
import {
  saveReactionOverrides,
  type DeletedOverridesMap,
  type ReactionOverridesMap,
} from '../../utils/messageExtrasStorage';
import { parseReactionCommand } from '../../utils/room/messageProtocol';
import { parseChatMessage, parsePinToggleCommand } from '../../utils/roomParser';
import {
  CHAT_POLL_INTERVAL_MS,
  LIST_POLL_INTERVAL_MS,
  computeBackoffDelayMs,
  formatNowTime,
  getHighestServerMessageId,
  mergeRoomMessages,
} from './chatHelpers';

/** Rooms loaded in parallel when a global search starts (keeps the chat server load small). */
const HISTORY_LOAD_CONCURRENCY = 3;

interface UseChatPollingParams {
  token: string | null;
  isSessionReady: boolean;
  userId: string;
  userRole: UserRole;
  screen: ScreenId;
  channels: Channel[];
  setChannels: Dispatch<SetStateAction<Channel[]>>;
  activeChatId: number;
  isForeground: boolean;
  isForegroundRef: MutableRefObject<boolean>;
  isOffline: boolean;
  simulatedOffline: boolean;
  setSimulatedOffline: (offline: boolean) => void;
  consecutiveErrorsRef: MutableRefObject<number>;
  setConsecutivePollErrors: Dispatch<SetStateAction<number>>;
  setPollErrorMsg: Dispatch<SetStateAction<string | null>>;
  setNextRetryDelayMs: Dispatch<SetStateAction<number>>;
  setIsSyncing: Dispatch<SetStateAction<boolean>>;
  setLastSyncedAt: Dispatch<SetStateAction<string | null>>;
  highestIdByRoomRef: MutableRefObject<Map<number, number>>;
  pinOverridesRef: MutableRefObject<Record<string, Record<string, boolean>>>;
  reactionOverridesRef: MutableRefObject<ReactionOverridesMap>;
  deletedOverridesRef: MutableRefObject<DeletedOverridesMap>;
  reloadRooms: () => Promise<void>;
}

/**
 * Sequential, non-overlapping incremental message polling (`fromid`) with adaptive intervals,
 * exponential backoff on failures, and automatic archived-room message loading.
 */
export function useChatPolling({
  token,
  isSessionReady,
  userId,
  userRole,
  screen,
  channels,
  setChannels,
  activeChatId,
  isForeground,
  isForegroundRef,
  isOffline,
  simulatedOffline,
  setSimulatedOffline,
  consecutiveErrorsRef,
  setConsecutivePollErrors,
  setPollErrorMsg,
  setNextRetryDelayMs,
  setIsSyncing,
  setLastSyncedAt,
  highestIdByRoomRef,
  pinOverridesRef,
  reactionOverridesRef,
  deletedOverridesRef,
  reloadRooms,
}: UseChatPollingParams) {
  const pollMessagesNow = useRef<() => Promise<void>>(async () => {});
  const backfilledDateKeyRoomsRef = useRef<Set<number>>(new Set());
  const isChatScreenOpen = screen === 'chat';
  // Aktuelle Raumliste für den Hintergrund-Abgleich (Issue #65), ohne den Poll-Loop neu zu starten
  const channelsRef = useRef<Channel[]>(channels);
  useEffect(() => {
    channelsRef.current = channels;
  }, [channels]);
  // Laufende Raum-Abfragen: Poll-Loop und Suche teilen sich dieselbe Anfrage pro Raum.
  const roomSyncsRef = useRef<Map<number, Promise<void>>>(new Map());
  // Antworten einer alten Sitzung (Logout/Kontowechsel) dürfen nicht mehr übernommen werden.
  const tokenRef = useRef(token);
  useEffect(() => {
    tokenRef.current = token;
  }, [token]);

  // Keep highestIdByRoomRef synchronized with any already loaded room messages
  useEffect(() => {
    for (const c of channels) {
      // Ältere Cache-Einträge ohne dateKey einmalig ab ID 0 nachladen.
      const hasMissingDateKey = c.messages.some((m) => !m.clientTempId && !m.dateKey);
      if (hasMissingDateKey && !backfilledDateKeyRoomsRef.current.has(c.chatid)) {
        continue;
      }
      const highest = getHighestServerMessageId(c.messages);
      const prev = highestIdByRoomRef.current.get(c.chatid) ?? 0;
      if (highest > prev) {
        highestIdByRoomRef.current.set(c.chatid, highest);
      }
    }
  }, [channels, highestIdByRoomRef]);

  /** Lädt neue Nachrichten eines Raums (inkrementell per fromid) und übernimmt sie. */
  const fetchRoomMessages = useCallback(
    async (chatId: number) => {
      if (!token) return;
      const chatIdStr = String(chatId);
      const fromId = highestIdByRoomRef.current.get(chatId) ?? 0;
      const res = await chatApi.getMessages(token, chatId, fromId);
      if (tokenRef.current !== token) return;
      if (fromId === 0) {
        backfilledDateKeyRoomsRef.current.add(chatId);
      }
      const rawMsgs = res.messages ?? [];
      if (rawMsgs.length === 0) return;
      const newestServerId = Math.max(fromId, ...rawMsgs.map((m) => Number(m.id)));
      highestIdByRoomRef.current.set(chatId, newestServerId);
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
          const roomMap = { ...(pinOverridesRef.current[chatIdStr] ?? {}) };
          roomMap[cmd.targetMsgId] = cmd.important;
          pinOverridesRef.current = { ...pinOverridesRef.current, [chatIdStr]: roomMap };
          savePinOverrides(pinOverridesRef.current);
          continue;
        }
        const reactCmd = parseReactionCommand(parsed.text);
        if (reactCmd) {
          const actorId = (parsed.senderId || parsed.from || 'user').trim().toLowerCase();
          const roomMap = { ...(reactionOverridesRef.current[chatIdStr] ?? {}) };
          const msgMap = { ...(roomMap[reactCmd.targetMsgId] ?? {}) };
          msgMap[reactCmd.emoji] = { ...(msgMap[reactCmd.emoji] ?? {}), [actorId]: reactCmd.active };
          roomMap[reactCmd.targetMsgId] = msgMap;
          reactionOverridesRef.current = {
            ...reactionOverridesRef.current,
            [chatIdStr]: roomMap,
          };
          saveReactionOverrides(reactionOverridesRef.current);
        }
      }
      const roomOverrides = pinOverridesRef.current[chatIdStr];
      const roomReactions = reactionOverridesRef.current[chatIdStr];
      const roomDeleted = deletedOverridesRef.current[chatIdStr];
      setChannels((prev) =>
        prev.map((c) => {
          if (c.id !== chatIdStr) return c;
          const merged = mergeRoomMessages(
            c.messages,
            parsedMsgs,
            roomOverrides,
            roomReactions,
            roomDeleted,
          );
          return merged === c.messages ? c : { ...c, messages: merged };
        }),
      );
    },
    [
      token,
      userId,
      userRole,
      highestIdByRoomRef,
      pinOverridesRef,
      reactionOverridesRef,
      deletedOverridesRef,
      setChannels,
    ],
  );

  /** Wie fetchRoomMessages, aber eine bereits laufende Abfrage desselben Raums wird mitgenutzt. */
  const syncRoomMessages = useCallback(
    (chatId: number): Promise<void> => {
      const running = roomSyncsRef.current.get(chatId);
      if (running) return running;
      const job = fetchRoomMessages(chatId).finally(() => {
        roomSyncsRef.current.delete(chatId);
      });
      roomSyncsRef.current.set(chatId, job);
      return job;
    },
    [fetchRoomMessages],
  );

  useEffect(() => {
    if (!token || !isSessionReady) return;
    if (!isForeground || isOffline) return;

    const targetChatId = activeChatId;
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
      const delayMs = computeBackoffDelayMs(baseIntervalMs, consecutiveErrorsRef.current);
      setNextRetryDelayMs(delayMs);
      timerId = setTimeout(() => {
        void poll();
      }, delayMs);
    };

    /**
     * Issue #65: In der Übersicht auch die übrigen Räume abgleichen, damit die
     * Ungelesen-Zähler stimmen. Fehler einzelner Räume werden ignoriert –
     * der aktive Raum steuert Fehleranzeige und Backoff.
     */
    const syncBackgroundRooms = async () => {
      const others = channelsRef.current.filter(
        (c) => !c.archived && c.chatid !== targetChatId,
      );
      for (const c of others) {
        if (cancelled || !isForegroundRef.current || isSimulatedOffline()) return;
        try {
          await syncRoomMessages(c.chatid);
        } catch {
          // ignorieren, nächster Durchlauf versucht es erneut
        }
      }
    };

    const poll = async () => {
      if (cancelled || !token || !isSessionReady || !isForegroundRef.current || isSimulatedOffline()) {
        return;
      }
      if (inFlight) return;
      inFlight = true;
      setIsSyncing(true);
      clearScheduledTimer();

      try {
        await syncRoomMessages(targetChatId);

        if (!isChatScreenOpen) {
          listTickCounter += 1;
          if (listTickCounter % 2 === 1) {
            await reloadRooms();
          }
          await syncBackgroundRooms();
        }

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
        scheduleNext();
      }
    };

    pollMessagesNow.current = poll;
    void poll();

    return () => {
      cancelled = true;
      clearScheduledTimer();
    };
  }, [
    token,
    isSessionReady,
    activeChatId,
    isForeground,
    isForegroundRef,
    isOffline,
    isChatScreenOpen,
    reloadRooms,
    syncRoomMessages,
    consecutiveErrorsRef,
    setConsecutivePollErrors,
    setIsSyncing,
    setLastSyncedAt,
    setNextRetryDelayMs,
    setPollErrorMsg,
  ]);

  const retryConnectionNow = useCallback(async () => {
    if (simulatedOffline) {
      setSimulatedOffline(false);
      return;
    }
    await pollMessagesNow.current();
  }, [simulatedOffline, setSimulatedOffline]);

  /**
   * Issue #84: Die globale Suche durchsucht nur geladene Verläufe. Während einer Suche
   * werden daher die übergebenen Räume – inkl. Archiv – inkrementell (fromid) nachgeladen.
   * Räume, die während eines laufenden Durchlaufs hinzukommen, werden mit abgearbeitet.
   * Fehler einzelner Räume werden ignoriert; ihre bereits geladenen Nachrichten bleiben durchsuchbar.
   */
  const [loadingRoomHistories, setLoadingRoomHistories] = useState(false);
  const historyQueueRef = useRef<Set<number>>(new Set());
  const historyRunRef = useRef<Promise<void> | null>(null);
  const loadRoomHistories = useCallback(
    (chatIds: readonly number[]): Promise<void> => {
      if (!token || !isSessionReady || isOffline || isSimulatedOffline()) return Promise.resolve();
      const queue = historyQueueRef.current;
      for (const id of chatIds) queue.add(id);
      if (historyRunRef.current || queue.size === 0) return historyRunRef.current ?? Promise.resolve();

      const takeNext = (): number | undefined => {
        const next = queue.values().next();
        if (next.done) return undefined;
        queue.delete(next.value);
        return next.value;
      };
      const worker = async () => {
        for (let chatId = takeNext(); chatId !== undefined; chatId = takeNext()) {
          if (tokenRef.current !== token || isSimulatedOffline()) {
            queue.clear();
            return;
          }
          await syncRoomMessages(chatId).catch(() => {});
        }
      };
      setLoadingRoomHistories(true);
      const run = Promise.all(Array.from({ length: HISTORY_LOAD_CONCURRENCY }, worker))
        .then(() => undefined)
        .finally(() => {
          historyRunRef.current = null;
          setLoadingRoomHistories(false);
        });
      historyRunRef.current = run;
      return run;
    },
    [token, isSessionReady, isOffline, syncRoomMessages],
  );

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
        const parsed = rawMsgs.map((m) => parseChatMessage(m, userId, token ?? undefined));
        setChannels((prev) =>
          prev.map((c) =>
            c.id === archIdStr ? { ...c, messages: mergeRoomMessages(c.messages, parsed) } : c,
          ),
        );
      })
      .catch(() => {});
  }, [screen, token, isSessionReady, userId, archivedChatId, highestIdByRoomRef, setChannels]);

  return {
    pollMessagesNow,
    retryConnectionNow,
    loadRoomHistories,
    loadingRoomHistories,
  };
}
