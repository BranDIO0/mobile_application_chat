import { useEffect, useMemo, useState } from 'react';
import type { Channel, ScreenId } from '../../data/catalog';
import {
  computeUnreadCounts,
  findFirstUnreadMessageId,
  loadLastReadMap,
  saveLastReadMap,
  updateLastRead,
  type LastReadMap,
} from '../../utils/unreadCounts';

interface UseUnreadCountsParams {
  scopeKey: string;
  channels: Channel[];
  activeChannelId: string;
  screen: ScreenId;
  isForeground: boolean;
}

/**
 * Ungelesen-Zähler pro Chat (Issue #65) sowie Einstiegs-Lesemarke für den Trenner
 * „Neue Nachrichten“ beim Öffnen eines Chats (Issue #96).
 * Ein Chat gilt als gelesen, solange er geöffnet ist und die App im Vordergrund läuft –
 * auch Nachrichten, die währenddessen eintreffen.
 */
export function useUnreadCounts({
  scopeKey,
  channels,
  activeChannelId,
  screen,
  isForeground,
}: UseUnreadCountsParams) {
  const [store, setStore] = useState<{ scopeKey: string; map: LastReadMap }>(() => ({
    scopeKey,
    map: loadLastReadMap(scopeKey),
  }));

  // Stand „zuletzt gelesen“ beim Öffnen eines Chats, bevor updateLastRead ihn hochsetzt.
  const [entryReadMark, setEntryReadMark] = useState<{
    scopeKey: string;
    channelId: string | null;
    lastReadId: number | undefined;
  }>({
    scopeKey,
    channelId: null,
    lastReadId: undefined,
  });

  // Anderer Nutzer / Server-Modus → passenden Stand laden und Einstiegsmarke zurücksetzen
  if (store.scopeKey !== scopeKey) {
    setStore({ scopeKey, map: loadLastReadMap(scopeKey) });
  }
  if (entryReadMark.scopeKey !== scopeKey) {
    setEntryReadMark({ scopeKey, channelId: null, lastReadId: undefined });
  }

  // Startwerte für neue Räume setzen und den geöffneten Chat als gelesen markieren.
  // Zuvor wird der alte Stand für den geöffneten Chat gemerkt (Issue #96).
  // Wird direkt beim Rendern angepasst (kein Effekt nötig); updateLastRead liefert dieselbe
  // Map zurück, sobald nichts mehr zu ändern ist – dadurch endet die Anpassung sofort.
  const openChannelId = screen === 'chat' && isForeground ? activeChannelId : null;
  const openChannel = openChannelId
    ? channels.find((c) => c.id === openChannelId && !c.archived)
    : undefined;
  const effectiveOpenId = openChannel ? openChannel.id : null;

  if (store.scopeKey === scopeKey) {
    if (entryReadMark.scopeKey === scopeKey && entryReadMark.channelId !== effectiveOpenId) {
      setEntryReadMark({
        scopeKey,
        channelId: effectiveOpenId,
        lastReadId: openChannel ? store.map[String(openChannel.chatid)] : undefined,
      });
    }
    const next = updateLastRead(store.map, channels, openChannelId);
    if (next !== store.map) setStore({ scopeKey, map: next });
  }

  // Stand dauerhaft speichern (Synchronisation mit dem Gerätespeicher)
  useEffect(() => {
    saveLastReadMap(store.scopeKey, store.map);
  }, [store]);

  const unreadCounts = useMemo(
    () => (store.scopeKey === scopeKey ? computeUnreadCounts(channels, store.map) : {}),
    [channels, store, scopeKey],
  );

  const firstUnreadMsgId = useMemo(() => {
    if (
      entryReadMark.scopeKey !== scopeKey ||
      !entryReadMark.channelId ||
      entryReadMark.channelId !== effectiveOpenId
    ) {
      return null;
    }
    return openChannel ? findFirstUnreadMessageId(openChannel.messages, entryReadMark.lastReadId) : null;
  }, [entryReadMark, effectiveOpenId, openChannel, scopeKey]);

  return { unreadCounts, firstUnreadMsgId };
}
