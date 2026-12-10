import { useEffect, useMemo, useState } from 'react';
import type { Channel, ScreenId } from '../../data/catalog';
import {
  computeUnreadCounts,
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
 * Ungelesen-Zähler pro Chat (Issue #65).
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

  // Anderer Nutzer / Server-Modus → passenden Stand laden
  if (store.scopeKey !== scopeKey) {
    setStore({ scopeKey, map: loadLastReadMap(scopeKey) });
  }

  // Startwerte für neue Räume setzen und den geöffneten Chat als gelesen markieren.
  // Wird direkt beim Rendern angepasst (kein Effekt nötig); updateLastRead liefert dieselbe
  // Map zurück, sobald nichts mehr zu ändern ist – dadurch endet die Anpassung sofort.
  const openChannelId = screen === 'chat' && isForeground ? activeChannelId : null;
  if (store.scopeKey === scopeKey) {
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

  return { unreadCounts };
}
