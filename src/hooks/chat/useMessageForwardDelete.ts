import {
  useCallback,
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
} from 'react';
import { prepareForwardMessage } from '../../utils/prepareForwardMessage';
import { chatApi } from '../../api/chatApi';
import { formatError } from '../../api/client';
import {
  isDozentUser,
  type Channel,
  type Msg,
  type MsgDeliveryStatus,
} from '../../data/catalog';
import type { UserRole } from '../useAuth';
import {
  putOutboxItem,
  removeOutboxItem,
  type QueuedOutboxItem,
} from '../../utils/chatStorage';
import {
  saveDeletedOverrides,
  type DeletedOverridesMap,
} from '../../utils/messageExtrasStorage';
import { enqueueOfflineCommand } from '../../utils/offlineCommandQueue';
import { formatTodayDateKey } from '../../utils/roomParser';
import {
  buildDeleteCommand,
  buildForwardPrefix,
  markMessageDeleted,
} from '../../utils/room/messageProtocol';
import { formatNowTime, isNetworkOrOfflineError } from './chatHelpers';

interface UseMessageForwardDeleteParams {
  token: string | null;
  userId: string;
  userRole: UserRole;
  scopeKey: string;
  isOffline: boolean;
  activeChannel: Channel;
  channel: (id: string) => Channel | undefined;
  setChannels: Dispatch<SetStateAction<Channel[]>>;
  setOutboxQueue: Dispatch<SetStateAction<QueuedOutboxItem[]>>;
  deletedOverridesRef: MutableRefObject<DeletedOverridesMap>;
  pollMessagesNow: MutableRefObject<() => Promise<void>>;
  toast: (text: string) => void;
}

/**
 * Handles forwarding one or more messages to another room and soft-deleting own messages
 * (removing unsent outbox entries immediately and broadcasting `[MSG_DELETE::<id>]` for confirmed ones).
 */
export function useMessageForwardDelete({
  token,
  userId,
  userRole,
  scopeKey,
  isOffline,
  activeChannel,
  channel,
  setChannels,
  setOutboxQueue,
  deletedOverridesRef,
  pollMessagesNow,
  toast,
}: UseMessageForwardDeleteParams) {
  const forwardMessages = useCallback(
    async (targetChannelId: string, messages: Msg[]): Promise<boolean> => {
      const target = channel(targetChannelId);
      if (!token || !target || target.archived) return false;

      const forwardable = messages.filter((m) => !m.deleted && (m.text?.trim() || m.file));
      if (forwardable.length === 0) return false;

      const isDozentMsg = userRole === 'dozent' || isDozentUser(userId);
      let forwardedCount = 0;

      for (const src of forwardable) {
        let prepared;
        try {
          prepared = await prepareForwardMessage(src, activeChannel.id, token, isOffline);
        } catch (err) {
          toast(formatError(err));
          continue;
        }
        const displayText = prepared.caption;
        const bodyWithFwd = `${buildForwardPrefix()} ${prepared.text}`;
        const serverText =
          userRole === 'dozent' && !/^\[Dozent\]/i.test(bodyWithFwd)
            ? `[Dozent] ${bodyWithFwd}`
            : bodyWithFwd;

        const payload = { text: serverText, photo: prepared.photo, file: prepared.document };
        const tempId = `temp-fwd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const timeLabel = formatNowTime();
        const initialStatus: MsgDeliveryStatus = isOffline ? 'queued' : 'sending';

        const optimisticMsg: Msg = {
          id: tempId,
          clientTempId: tempId,
          from: 'self',
          senderId: userId,
          dozent: isDozentMsg,
          time: timeLabel,
          dateKey: formatTodayDateKey(),
          dateLabel: 'Heute',
          text: displayText,
          file: prepared.file,
          forwarded: true,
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
          text: displayText,
          file: prepared.file,
          payload,
        };

        if (isOffline) {
          await putOutboxItem(queueItem);
          setOutboxQueue((prev) => [...prev, queueItem]);
          forwardedCount += 1;
          continue;
        }

        try {
          await chatApi.postMessage(token, { chatid: target.chatid, ...payload });
          setChannels((prev) =>
            prev.map((c) =>
              c.id === target.id
                ? {
                    ...c,
                    messages: c.messages.map((m) =>
                      m.clientTempId === tempId ? { ...m, deliveryStatus: 'sent' } : m,
                    ),
                  }
                : c,
            ),
          );
          forwardedCount += 1;
        } catch (err) {
          if (isNetworkOrOfflineError(err)) {
            await putOutboxItem(queueItem);
            setOutboxQueue((prev) => [...prev, queueItem]);
            forwardedCount += 1;
          } else {
            setChannels((prev) =>
              prev.map((c) =>
                c.id === target.id
                  ? {
                      ...c,
                      messages: c.messages.map((m) =>
                        m.clientTempId === tempId ? { ...m, deliveryStatus: 'failed' } : m,
                      ),
                    }
                  : c,
              ),
            );
            toast(formatError(err));
          }
        }
      }

      if (forwardedCount > 0) {
        if (target.id === activeChannel.id && !isOffline) {
          await pollMessagesNow.current();
        }
        toast(
          forwardedCount === 1
            ? `Nachricht an „${target.name}“ weitergeleitet`
            : `${forwardedCount} Nachrichten an „${target.name}“ weitergeleitet`,
        );
        return true;
      }
      return false;
    },
    [
      activeChannel.id,
      channel,
      isOffline,
      pollMessagesNow,
      scopeKey,
      setChannels,
      setOutboxQueue,
      toast,
      token,
      userId,
      userRole,
    ],
  );

  const deleteOwnMessages = useCallback(
    async (chId: string, msgIds: string[]): Promise<void> => {
      const target = channel(chId) ?? activeChannel;
      if (target.archived || msgIds.length === 0) return;

      const idSet = new Set(msgIds);
      const deletable = target.messages.filter(
        (m) => idSet.has(m.id) && m.from === 'self' && !m.deleted,
      );
      if (deletable.length === 0) return;

      const localTempIds = new Set(
        deletable.filter((m) => Boolean(m.clientTempId)).map((m) => m.clientTempId!),
      );
      const serverIds = deletable.filter((m) => !m.clientTempId).map((m) => m.id);

      if (serverIds.length > 0) {
        const roomMap = { ...(deletedOverridesRef.current[target.id] ?? {}) };
        for (const id of serverIds) roomMap[id] = true;
        deletedOverridesRef.current = { ...deletedOverridesRef.current, [target.id]: roomMap };
        saveDeletedOverrides(deletedOverridesRef.current);
      }

      const serverIdSet = new Set(serverIds);
      setChannels((prev) =>
        prev.map((c) => {
          if (c.id !== target.id) return c;
          return {
            ...c,
            messages: c.messages
              .filter((m) => !m.clientTempId || !localTempIds.has(m.clientTempId))
              .map((m) => (serverIdSet.has(m.id) ? markMessageDeleted(m) : m)),
          };
        }),
      );

      for (const tempId of localTempIds) {
        await removeOutboxItem(tempId);
      }
      if (localTempIds.size > 0) {
        setOutboxQueue((prev) => prev.filter((q) => !localTempIds.has(q.tempId)));
      }

      toast(deletable.length === 1 ? 'Nachricht gelöscht' : `${deletable.length} Nachrichten gelöscht`);

      if (token && serverIds.length > 0) {
        for (const id of serverIds) {
          const cmdText = buildDeleteCommand(id);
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
      }
    },
    [activeChannel, channel, deletedOverridesRef, isOffline, scopeKey, setChannels, setOutboxQueue, toast, token],
  );

  return {
    forwardMessages,
    deleteOwnMessages,
  };
}
