import type { Channel, Msg } from '../data/catalog';
import { getItemSync, setItemSync } from './platformStorage';

/**
 * Ungelesen-Zähler pro Chat (Issue #65), wie bei WhatsApp.
 *
 * Pro Raum (chatid) wird die höchste Server-Nachrichten-ID gespeichert, die man beim letzten
 * Öffnen gesehen hat. Alles danach, was nicht von einem selbst kommt, zählt als „neu“.
 *
 * Gespeichert wird pro Nutzer und Server-Modus (scopeKey). Der Stand bleibt beim Logout
 * bewusst erhalten – er enthält nur IDs, keine Inhalte – damit die Zähler nach dem erneuten
 * Anmelden weiterhin stimmen.
 */
export type LastReadMap = Record<string, number>;

const LAST_READ_KEY_PREFIX = 'hey_chat_last_read_v1::';

export function loadLastReadMap(scopeKey: string): LastReadMap {
  try {
    const raw = getItemSync(`${LAST_READ_KEY_PREFIX}${scopeKey}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as LastReadMap) : {};
  } catch {
    return {};
  }
}

export function saveLastReadMap(scopeKey: string, map: LastReadMap): void {
  try {
    setItemSync(`${LAST_READ_KEY_PREFIX}${scopeKey}`, JSON.stringify(map));
  } catch {
    // ignore – Zähler sind eine Komfortfunktion
  }
}

const serverId = (m: Msg): number => {
  if (m.clientTempId) return 0;
  const n = Number(m.id);
  return Number.isFinite(n) ? n : 0;
};

/** Höchste Server-ID im Verlauf (0, wenn noch nichts vom Server geladen ist). */
export function highestServerId(messages: Msg[]): number {
  let max = 0;
  for (const m of messages) max = Math.max(max, serverId(m));
  return max;
}

/** Anzahl neuer Nachrichten anderer Personen nach `lastReadId`. */
export function countUnread(messages: Msg[], lastReadId: number | undefined): number {
  if (lastReadId === undefined) return 0;
  let n = 0;
  for (const m of messages) {
    if (m.from === 'self' || m.deleted) continue;
    if (serverId(m) > lastReadId) n += 1;
  }
  return n;
}

/**
 * ID der ersten neuen Nachricht einer anderen Person nach `lastReadId` (Issue #96),
 * oder `null`, wenn es keine ungelesenen fremden Nachrichten gibt.
 */
export function findFirstUnreadMessageId(
  messages: Msg[],
  lastReadId: number | undefined,
): string | null {
  if (lastReadId === undefined) return null;
  for (const m of messages) {
    if (m.from === 'self' || m.deleted) continue;
    if (serverId(m) > lastReadId) return m.id;
  }
  return null;
}

/**
 * Aktualisiert den „zuletzt gelesen“-Stand:
 * - Räume ohne Eintrag bekommen beim ersten Laden ihren aktuellen Stand als Startwert
 *   (sonst wären beim ersten Start alle alten Nachrichten „neu“).
 * - Der gerade geöffnete Chat gilt als gelesen.
 * Gibt dieselbe Map zurück, wenn sich nichts geändert hat.
 */
export function updateLastRead(
  prev: LastReadMap,
  channels: Channel[],
  openChannelId: string | null,
): LastReadMap {
  let next = prev;
  for (const c of channels) {
    if (c.archived) continue;
    const highest = highestServerId(c.messages);
    if (highest === 0) continue;
    const key = String(c.chatid);
    const current = prev[key];
    const isOpen = c.id === openChannelId;
    if (current === undefined || (isOpen && current < highest)) {
      if (next === prev) next = { ...prev };
      next[key] = highest;
    }
  }
  return next;
}

/** Ungelesen-Zähler für alle Räume, Schlüssel = Channel-ID. */
export function computeUnreadCounts(channels: Channel[], lastRead: LastReadMap): Record<string, number> {
  const out: Record<string, number> = {};
  for (const c of channels) {
    if (c.archived) continue;
    const n = countUnread(c.messages, lastRead[String(c.chatid)]);
    if (n > 0) out[c.id] = n;
  }
  return out;
}

/** „99+“ statt riesiger Zahlen im Badge. */
export const formatUnreadCount = (n: number): string => (n > 99 ? '99+' : String(n));
