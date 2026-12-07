import { useCallback, useEffect, useMemo, useState } from 'react';
import type { PendingChatJump } from '../../context/UIContext';
import type { Channel } from '../../data/catalog';
import { useDebouncedValue } from '../useDebouncedValue';
import { findInChatMatchIds } from '../../utils/chatSearch';

interface InChatSearchState {
  channelId: string;
  isOpen: boolean;
  query: string;
  activeIndex: number;
}

interface UseInChatSearchParams {
  channel: Channel;
  pendingChatJump: PendingChatJump | null;
  setPendingChatJump: (jump: PendingChatJump | null) => void;
  onScrollToMessage: (msgId: string) => void;
}

/**
 * Manages in-chat keyword search, match navigation (`1 / N`), and direct-jump handoff
 * from global search (`pendingChatJump`). Scoped to `channel.id` so switching chats resets cleanly.
 */
export function useInChatSearch({
  channel,
  pendingChatJump,
  setPendingChatJump,
  onScrollToMessage,
}: UseInChatSearchParams) {
  const [state, setState] = useState<InChatSearchState | null>(null);
  const [jumpNonce, setJumpNonce] = useState(0);

  const isOpen = state?.channelId === channel.id && state.isOpen;
  const query = state?.channelId === channel.id ? state.query : '';
  const debouncedQuery = useDebouncedValue(query, 180);

  const matchIds = useMemo(
    () => (isOpen ? findInChatMatchIds(channel.messages, debouncedQuery) : []),
    [channel.messages, debouncedQuery, isOpen],
  );

  const rawIndex = state?.channelId === channel.id ? state.activeIndex : 0;
  const activeIndex =
    matchIds.length > 0 ? Math.min(Math.max(0, rawIndex), matchIds.length - 1) : 0;
  const activeMatchMsgId = matchIds.length > 0 ? (matchIds[activeIndex] ?? null) : null;

  // Consume cross-screen direct jump from global search
  useEffect(() => {
    if (!pendingChatJump || pendingChatJump.channelId !== channel.id) return;
    const jump = pendingChatJump;
    const timer = setTimeout(() => {
      setPendingChatJump(null);
      const q = jump.query?.trim() ?? '';
      if (q) {
        const matches = findInChatMatchIds(channel.messages, q);
        const foundIdx = matches.indexOf(jump.msgId);
        setState({
          channelId: channel.id,
          isOpen: true,
          query: q,
          activeIndex: foundIdx >= 0 ? foundIdx : 0,
        });
      }
      setJumpNonce((n) => n + 1);
      onScrollToMessage(jump.msgId);
    }, 0);
    return () => clearTimeout(timer);
  }, [channel.id, channel.messages, onScrollToMessage, pendingChatJump, setPendingChatJump]);

  const open = useCallback(() => {
    setState({ channelId: channel.id, isOpen: true, query: '', activeIndex: 0 });
  }, [channel.id]);

  const close = useCallback(() => {
    setState(null);
  }, []);

  const setQuery = useCallback(
    (nextQuery: string) => {
      setState({ channelId: channel.id, isOpen: true, query: nextQuery, activeIndex: 0 });
      setJumpNonce((n) => n + 1);
    },
    [channel.id],
  );

  const goNext = useCallback(() => {
    if (matchIds.length === 0) return;
    const nextIdx = (activeIndex + 1) % matchIds.length;
    setState((prev) =>
      prev && prev.channelId === channel.id ? { ...prev, activeIndex: nextIdx } : prev,
    );
    setJumpNonce((n) => n + 1);
  }, [activeIndex, channel.id, matchIds.length]);

  const goPrev = useCallback(() => {
    if (matchIds.length === 0) return;
    const prevIdx = (activeIndex - 1 + matchIds.length) % matchIds.length;
    setState((prev) =>
      prev && prev.channelId === channel.id ? { ...prev, activeIndex: prevIdx } : prev,
    );
    setJumpNonce((n) => n + 1);
  }, [activeIndex, channel.id, matchIds.length]);

  return {
    isOpen,
    query,
    debouncedQuery,
    matchCount: matchIds.length,
    activeIndex,
    activeMatchMsgId,
    activeHighlightQuery: isOpen ? debouncedQuery : '',
    searchJumpNonce: jumpNonce,
    open,
    close,
    setQuery,
    goNext,
    goPrev,
  };
}
