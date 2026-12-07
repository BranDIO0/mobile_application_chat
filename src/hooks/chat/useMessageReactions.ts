import { useCallback, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import { chatApi } from '../../api/chatApi';
import type { Channel } from '../../data/catalog';
import {
  saveReactionOverrides,
  type ReactionOverridesMap,
} from '../../utils/messageExtrasStorage';
import { applyReactionDelta, buildReactionCommand } from '../../utils/room/messageProtocol';

interface UseMessageReactionsParams {
  token: string | null;
  userId: string;
  isOffline: boolean;
  activeChannel: Channel;
  channel: (id: string) => Channel | undefined;
  setChannels: Dispatch<SetStateAction<Channel[]>>;
  reactionOverridesRef: MutableRefObject<ReactionOverridesMap>;
}

/**
 * Handles optimistic emoji reaction toggles with local persistence and
 * server-side `[REACT::<msgId>::<emoji>::0|1]` synchronization.
 */
export function useMessageReactions({
  token,
  userId,
  isOffline,
  activeChannel,
  channel,
  setChannels,
  reactionOverridesRef,
}: UseMessageReactionsParams) {
  const toggleMessageReaction = useCallback(
    async (chId: string, msgId: string, emoji: string) => {
      const target = channel(chId) ?? activeChannel;
      if (target.archived) return;
      const msg = target.messages.find((m) => m.id === msgId);
      if (!msg) return;

      const actorId = (userId || 'self').trim().toLowerCase();
      const currentlyActive = Boolean(msg.reactions?.[emoji]?.includes(actorId));
      const nextActive = !currentlyActive;

      const roomMap = { ...(reactionOverridesRef.current[target.id] ?? {}) };
      const msgMap = { ...(roomMap[msgId] ?? {}) };
      const emojiMap = { ...(msgMap[emoji] ?? {}), [actorId]: nextActive };
      msgMap[emoji] = emojiMap;
      roomMap[msgId] = msgMap;
      reactionOverridesRef.current = { ...reactionOverridesRef.current, [target.id]: roomMap };
      saveReactionOverrides(reactionOverridesRef.current);

      setChannels((prev) =>
        prev.map((c) => {
          if (c.id !== target.id) return c;
          return {
            ...c,
            messages: c.messages.map((m) =>
              m.id === msgId
                ? { ...m, reactions: applyReactionDelta(m.reactions, emoji, actorId, nextActive) }
                : m,
            ),
          };
        }),
      );

      if (token && !msg.clientTempId && !isOffline) {
        await chatApi
          .postMessage(token, {
            chatid: target.chatid,
            text: buildReactionCommand(msgId, emoji, nextActive),
          })
          .catch(() => {});
      }
    },
    [activeChannel, channel, isOffline, reactionOverridesRef, setChannels, token, userId],
  );

  return { toggleMessageReaction };
}
