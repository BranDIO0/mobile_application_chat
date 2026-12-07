import { useCallback, useMemo, useState } from 'react';
import type { Channel, Msg } from '../../data/catalog';

interface SelectionState {
  channelId: string;
  ids: string[];
}

/**
 * Manages multi-select mode for a chat channel.
 * Scopes selection state to `channel.id` so switching rooms automatically exits selection mode
 * without requiring synchronous `setState` calls inside an effect.
 */
export function useMessageSelection(channel: Channel) {
  const [state, setState] = useState<SelectionState | null>(null);

  const activeIds = useMemo(
    () => (state?.channelId === channel.id ? state.ids : []),
    [channel.id, state],
  );

  const selectedIds = useMemo(() => new Set(activeIds), [activeIds]);

  const selectedMessages = useMemo<Msg[]>(() => {
    if (selectedIds.size === 0) return [];
    return channel.messages.filter((m) => !m.deleted && selectedIds.has(m.id));
  }, [channel.messages, selectedIds]);

  const isSelecting = state?.channelId === channel.id && selectedIds.size > 0;

  const enterSelectionMode = useCallback(
    (initialMsgId: string) => {
      setState({ channelId: channel.id, ids: [initialMsgId] });
    },
    [channel.id],
  );

  const toggleSelect = useCallback(
    (msgId: string) => {
      setState((prev) => {
        if (!prev || prev.channelId !== channel.id) {
          return { channelId: channel.id, ids: [msgId] };
        }
        const exists = prev.ids.includes(msgId);
        const nextIds = exists ? prev.ids.filter((id) => id !== msgId) : [...prev.ids, msgId];
        return nextIds.length === 0 ? null : { channelId: channel.id, ids: nextIds };
      });
    },
    [channel.id],
  );

  const clearSelection = useCallback(() => {
    setState(null);
  }, []);

  return {
    isSelecting,
    selectedIds,
    selectedMessages,
    selectedCount: selectedMessages.length,
    enterSelectionMode,
    toggleSelect,
    clearSelection,
  };
}
