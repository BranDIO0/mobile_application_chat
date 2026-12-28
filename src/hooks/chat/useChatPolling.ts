import { useCallback, useEffect, useRef, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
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
import { canChangeImportant } from '../../utils/pinPermissions';
import {
  CHAT_POLL_INTERVAL_MS,
  LIST_POLL_INTERVAL_MS,
  computeBackoffDelayMs,
  formatNowTime,
  getHighestServerMessageId,
  mergeRoomMessages,
} from './chatHelpers';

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

    /** Lädt neue Nachrichten eines Raums (inkrementell per fromid) und übernimmt sie. */
    const syncRoom = async (chatId: number) => {
      const chatIdStr = String(chatId);
      const fromId = highestIdByRoomRef.current.get(chatId) ?? 0;
      const res = await chatApi.getMessages(token, chatId, fromId);
      if (cancelled) return;
      if (fromId === 0) {
        backfilledDateKeyRoomsRef.current.add(chatId);
      }
      const rawMsgs = res.messages ?? [];
      if (rawMsgs.length > 0) {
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
            // #134: Befehle von Personen ohne Berechtigung (z. B. Studierende bei
            // Dozenten-Nachrichten) werden ignoriert.
            const target =
              parsedMsgs.find((m) => m.id === cmd.targetMsgId) ??
              channelsRef.current
                .find((c) => c.id === chatIdStr)
                ?.messages.find((m) => m.id === cmd.targetMsgId);
            if (!canChangeImportant(target, parsed.senderId, Boolean(parsed.dozent))) continue;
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
      }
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
          await syncRoom(c.chatid);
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
        await syncRoom(targetChatId);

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
    userId,
    userRole,
    activeChatId,
    isForeground,
    isForegroundRef,
    isOffline,
    isChatScreenOpen,
    reloadRooms,
    consecutiveErrorsRef,
    highestIdByRoomRef,
    pinOverridesRef,
    reactionOverridesRef,
    deletedOverridesRef,
    setChannels,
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
  };
}
