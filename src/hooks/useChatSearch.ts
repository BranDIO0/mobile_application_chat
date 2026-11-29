import { useEffect, useMemo, useState } from 'react';
import type { Channel } from '../data/catalog';
import { useApp } from '../context/AppContext';
import { collectInChatHits, hitKey } from '../utils/search';
import { useDebouncedValue } from './useDebouncedValue';

/**
 * Zustand der Suche innerhalb eines geöffneten Chats (Issue #33, AC 2/3/5).
 * Wird der Chat über einen Treffer der globalen Suche geöffnet (AC 4),
 * startet die Suche direkt mit diesem Begriff und springt zur angeklickten Nachricht.
 */
export function useChatSearch(channel: Channel) {
  const { searchTarget, setSearchTarget } = useApp();
  const fromGlobal = searchTarget?.channelId === channel.id ? searchTarget : null;

  const [open, setOpen] = useState(Boolean(fromGlobal));
  const [query, setQuery] = useState(fromGlobal?.query ?? '');
  // Merkt sich den aktiven Treffer als "msgId:n" – bleibt stabil, wenn neue Nachrichten reinkommen.
  const [activeKey, setActiveKey] = useState<string | null>(
    fromGlobal ? `${fromGlobal.msgId}:0` : null,
  );
  // Zähler, damit auch ein erneuter Klick auf denselben Treffer wieder hinscrollt.
  const [nonce, setNonce] = useState(0);
  const debounced = useDebouncedValue(query, 250);

  // Sprungziel aus der globalen Suche nur einmal verwenden.
  useEffect(() => {
    if (searchTarget && searchTarget.channelId === channel.id) setSearchTarget(null);
  }, [searchTarget, channel.id, setSearchTarget]);

  const hits = useMemo(
    () => (open ? collectInChatHits(channel.messages, debounced) : []),
    [open, channel.messages, debounced],
  );

  let activeIndex = activeKey ? hits.findIndex((h) => hitKey(h) === activeKey) : -1;
  if (activeIndex === -1 && hits.length > 0) activeIndex = hits.length - 1; // neuester Treffer
  const active = hits[activeIndex] ?? null;

  const step = (delta: number) => {
    if (hits.length === 0) return;
    const next = (activeIndex + delta + hits.length) % hits.length;
    setActiveKey(hitKey(hits[next]!));
    setNonce((n) => n + 1);
  };

  const close = () => {
    setOpen(false);
    setQuery('');
    setActiveKey(null);
  };

  return {
    open,
    toggle: () => (open ? close() : setOpen(true)),
    close,
    query,
    setQuery,
    /** Begriff, nach dem tatsächlich gesucht/hervorgehoben wird (entprellt). */
    activeQuery: open ? debounced : '',
    pending: query !== debounced,
    hits,
    activeIndex,
    active,
    nonce,
    next: () => step(1),
    prev: () => step(-1),
  };
}

export type ChatSearch = ReturnType<typeof useChatSearch>;
