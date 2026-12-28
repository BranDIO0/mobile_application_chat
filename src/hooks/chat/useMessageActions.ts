import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
} from 'react';
import { Platform } from 'react-native';
import { chatApi } from '../../api/chatApi';
import { formatError, isSimulatedOffline } from '../../api/client';
import {
  isDozentUser,
  type Channel,
  type FileAtt,
  type Msg,
  type MsgDeliveryStatus,
  type ReplyReference,
} from '../../data/catalog';
import type { UserRole } from '../useAuth';
import type { SelectedAttachment } from '../../utils/fileToBase64';
import { encodeWaveform } from '../../utils/voiceFormatting';
import { formatTodayDateKey } from '../../utils/roomParser';
import {
  loadOutboxQueue,
  loadStoredDrafts,
  putOutboxItem,
  removeOutboxItem,
  savePinOverrides,
  saveStoredDrafts,
  type QueuedOutboxItem,
} from '../../utils/chatStorage';
import {
  enqueueOfflineCommand,
  loadOfflineCommands,
  removeOfflineCommand,
} from '../../utils/offlineCommandQueue';
import { buildReplyPrefix } from '../../utils/room/messageProtocol';
import { buildPinToggleCommand, formatFileSize } from '../../utils/roomParser';
import { formatNowTime, isNetworkOrOfflineError } from './chatHelpers';
import { canChangeImportant } from '../../utils/pinPermissions';

interface UseMessageActionsParams {
  token: string | null;
  isSessionReady: boolean;
  userId: string;
  userRole: UserRole;
  scopeKey: string;
  isOffline: boolean;
  activeChannel: Channel;
  channel: (id: string) => Channel | undefined;
  setChannels: Dispatch<SetStateAction<Channel[]>>;
  outboxQueue: QueuedOutboxItem[];
  setOutboxQueue: Dispatch<SetStateAction<QueuedOutboxItem[]>>;
  pinOverridesRef: MutableRefObject<Record<string, Record<string, boolean>>>;
  pollMessagesNow: MutableRefObject<() => Promise<void>>;
  cacheMediaOnDemand: (file: FileAtt, channelId: string, dataUrl: string) => Promise<void>;
  toast: (text: string) => void;
  onActionComplete: () => void;
}

/**
 * Handles message drafts, offline outbox queue flushing, optimistic sending,
 * important/pin toggling, attachment uploads, and failed message retries.
 */
export function useMessageActions({
  token,
  isSessionReady,
  userId,
  userRole,
  scopeKey,
  isOffline,
  activeChannel,
  channel,
  setChannels,
  outboxQueue,
  setOutboxQueue,
  pinOverridesRef,
  pollMessagesNow,
  cacheMediaOnDemand,
  toast,
  onActionComplete,
}: UseMessageActionsParams) {
  const [draftState, setDraftState] = useState<{
    scopeKey: string;
    map: Record<string, string>;
  }>(() => ({ scopeKey, map: loadStoredDrafts(scopeKey) }));

  const drafts =
    draftState.scopeKey === scopeKey ? draftState.map : loadStoredDrafts(scopeKey);

  const setDrafts = useCallback(
    (next: Record<string, string>) => {
      setDraftState({ scopeKey, map: next });
    },
    [scopeKey],
  );

  const [flushingOutbox, setFlushingOutbox] = useState<boolean>(false);
  const flushingOutboxRef = useRef<boolean>(false);

  const setDraft = useCallback(
    (channelId: string, text: string) => {
      setDraftState((prev) => {
        const base = prev.scopeKey === scopeKey ? prev.map : loadStoredDrafts(scopeKey);
        const next = { ...base };
        if (text) next[channelId] = text;
        else delete next[channelId];
        saveStoredDrafts(next, scopeKey);
        return { scopeKey, map: next };
      });
    },
    [scopeKey],
  );

  const getDraft = useCallback((channelId: string) => drafts[channelId] ?? '', [drafts]);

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
    [setChannels],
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
    [setOutboxQueue],
  );

  const dequeueOutboxMessage = useCallback(
    async (tempId: string) => {
      await removeOutboxItem(tempId);
      setOutboxQueue((prev) => prev.filter((q) => q.tempId !== tempId));
    },
    [setOutboxQueue],
  );

  const flushOutboxQueue = useCallback(async () => {
    if (!token || !isSessionReady || isOffline || flushingOutboxRef.current) return;
    const [pending, pendingCmds] = await Promise.all([
      loadOutboxQueue(scopeKey),
      loadOfflineCommands(scopeKey),
    ]);
    if (pending.length === 0 && pendingCmds.length === 0) return;

    flushingOutboxRef.current = true;
    setFlushingOutbox(true);
    let sentCount = 0;
    let syncedCmds = 0;

    try {
      for (const cmd of pendingCmds) {
        if (isNetworkOrOfflineError(null)) break;
        try {
          await chatApi.postMessage(token, { chatid: cmd.chatid, text: cmd.text });
          await removeOfflineCommand(scopeKey, cmd.id);
          syncedCmds += 1;
        } catch (err) {
          if (isNetworkOrOfflineError(err)) break;
          await removeOfflineCommand(scopeKey, cmd.id);
        }
      }

      for (const item of pending) {
        const webOffline =
          Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.onLine === false;
        if (isSimulatedOffline() || webOffline) break;
        updateOptimisticStatus(item.channelId, item.tempId, 'sending');
        try {
          await chatApi.postMessage(token, { chatid: item.chatid, ...item.payload });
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
      if (sentCount > 0 || syncedCmds > 0) {
        await pollMessagesNow.current();
      }
      if (sentCount > 0) {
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
    pollMessagesNow,
    toast,
  ]);

  useEffect(() => {
    if (isOffline || !token || !isSessionReady || outboxQueue.length === 0) return;
    const timer = setTimeout(() => {
      void flushOutboxQueue();
    }, 0);
    return () => clearTimeout(timer);
  }, [isOffline, token, isSessionReady, outboxQueue.length, flushOutboxQueue]);

  const sendMessage = async (
    chId: string,
    text: string,
    important = false,
    replyTo?: ReplyReference,
  ) => {
    const target = channel(chId) ?? activeChannel;
    const cleanText = text.trim();
    if (!token || !cleanText || target.archived) return;

    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const timeLabel = formatNowTime();
    const initialStatus: MsgDeliveryStatus = isOffline ? 'queued' : 'sending';
    const isDozentMsg = userRole === 'dozent' || isDozentUser(userId);
    const bodyWithReply = replyTo ? `${buildReplyPrefix(replyTo)} ${cleanText}` : cleanText;
    const serverText =
      userRole === 'dozent' && !/^\[Dozent\]/i.test(bodyWithReply)
        ? `[Dozent] ${bodyWithReply}`
        : bodyWithReply;

    const optimisticMsg: Msg = {
      id: tempId,
      clientTempId: tempId,
      from: 'self',
      senderId: userId,
      dozent: isDozentMsg,
      time: timeLabel,
      dateKey: formatTodayDateKey(),
      dateLabel: 'Heute',
      text: cleanText,
      replyTo,
      important,
      deliveryStatus: initialStatus,
      rawPayload: { text: serverText, important },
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
      replyTo,
      payload: { text: serverText, important },
    };

    if (isOffline) {
      await enqueueOutboxMessage(queueItem);
      toast('Offline: Nachricht wird gesendet, sobald wieder online');
      return;
    }

    try {
      await chatApi.postMessage(token, { chatid: target.chatid, text: serverText, important });
      onActionComplete();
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

  /** #134: Darf die angemeldete Person die Wichtig-Markierung dieser Nachricht ändern? */
  const canToggleImportant = (msg: Msg): boolean => {
    if (msg.from === 'self') return true;
    return canChangeImportant(
      msg,
      userId,
      userRole === 'dozent' || userRole === 'admin' || isDozentUser(userId),
    );
  };

  const toggleMessageImportant = async (chId: string, msgId: string, forceState?: boolean) => {
    const target = channel(chId) ?? activeChannel;
    const msg = target.messages.find((m) => m.id === msgId);
    if (!msg) return;
    if (!canToggleImportant(msg)) {
      toast('Die Markierung von Dozierenden-Nachrichten können nur Dozierende ändern');
      return;
    }

    const nextImportant = forceState !== undefined ? forceState : !msg.important;
    const roomMap = { ...(pinOverridesRef.current[target.id] ?? {}) };
    roomMap[msgId] = nextImportant;
    pinOverridesRef.current = { ...pinOverridesRef.current, [target.id]: roomMap };
    savePinOverrides(pinOverridesRef.current);

    setChannels((prev) =>
      prev.map((c) =>
        c.id !== target.id
          ? c
          : {
              ...c,
              messages: c.messages.map((m) =>
                m.id === msgId ? { ...m, important: nextImportant } : m,
              ),
            },
      ),
    );

    toast(nextImportant ? 'Nachricht als „Wichtig“ angepinnt' : 'Wichtig-Markierung entfernt');

    if (token && !target.archived && !msg.clientTempId) {
      const cmdText = buildPinToggleCommand(msgId, nextImportant);
      if (isOffline) {
        await enqueueOfflineCommand(scopeKey, target.chatid, cmdText);
      } else {
        await chatApi.postMessage(token, { chatid: target.chatid, text: cmdText }).catch((err) => {
          if (isNetworkOrOfflineError(err)) {
            void enqueueOfflineCommand(scopeKey, target.chatid, cmdText);
          }
        });
      }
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

    let sentKind: FileAtt['kind'] = 'pdf';
    try {
      if (selectedFile) {
        const base64 = selectedFile.base64DataUrl;
        const isImg = selectedFile.mimeType.startsWith('image/');
        const isAudio = selectedFile.mimeType.startsWith('audio/');
        sentKind = isImg ? 'img' : isAudio ? 'audio' : 'pdf';
        const sizeLabel = formatFileSize(selectedFile.sizeBytes);
        const durationSec =
          sentKind === 'audio' && selectedFile.durationSec != null && Number.isFinite(selectedFile.durationSec)
            ? Math.max(0, Math.round(selectedFile.durationSec))
            : undefined;
        const waveform =
          sentKind === 'audio' && selectedFile.waveform && selectedFile.waveform.length >= 8
            ? selectedFile.waveform
            : undefined;
        const waveformTag = waveform ? encodeWaveform(waveform) : undefined;
        const header =
          sentKind === 'audio' && durationSec != null
            ? waveformTag
              ? `[ATTACHMENT::${selectedFile.name}::${sizeLabel}::audio::${durationSec}::${waveformTag}]`
              : `[ATTACHMENT::${selectedFile.name}::${sizeLabel}::audio::${durationSec}]`
            : `[ATTACHMENT::${selectedFile.name}::${sizeLabel}::${sentKind}]`;
        metaText = cleanCaption ? `${header} ${cleanCaption}` : header;
        photoBase64 = isImg ? base64 : undefined;
        fileBase64 = !isImg ? base64 : undefined;
        optimisticFile = {
          name: selectedFile.name,
          size: sizeLabel,
          kind: sentKind,
          ...(durationSec != null ? { durationSec } : {}),
          ...(waveform ? { waveform } : {}),
          url: base64,
        };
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
        dateKey: formatTodayDateKey(),
        dateLabel: 'Heute',
        text: cleanCaption,
        file: optimisticFile,
        deliveryStatus: initialStatus,
        rawPayload: payload,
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
        text: cleanCaption,
        file: optimisticFile,
        payload,
      };

      if (isOffline) {
        await enqueueOutboxMessage(queueItem);
        toast('Offline: Datei in Warteschleife gelegt');
        return;
      }

      await chatApi.postMessage(token, { chatid: target.chatid, ...payload });
      onActionComplete();
      updateOptimisticStatus(target.id, tempId, 'sent');
      await pollMessagesNow.current();
      toast(sentKind === 'audio' ? 'Sprachnachricht gesendet' : 'Datei hochgeladen');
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
      await chatApi.postMessage(token, { chatid: target.chatid, ...msg.rawPayload });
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

  return {
    drafts,
    setDrafts,
    getDraft,
    setDraft,
    flushingOutbox,
    flushOutboxQueue,
    sendMessage,
    toggleMessageImportant,
    canToggleImportant,
    attachFile,
    retryMessage,
  };
}
