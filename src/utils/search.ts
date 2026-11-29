/**
 * Reine Hilfsfunktionen für die Nachrichtensuche (Issue #33).
 * Keine React-Abhängigkeit, damit die Logik leicht testbar bleibt.
 */
import type { Channel, Module, Msg } from '../data/catalog';

/** Ein Treffer im Text: [Start, Ende) als Zeichen-Index. */
export type Range = [start: number, end: number];

/** Ein einzelner Treffer innerhalb eines Chats: Nachricht + n-tes Vorkommen darin. */
export type InChatHit = { msgId: string; occ: number };

export type ChannelHit = { channel: Channel; label: string };
export type MessageHit = { channel: Channel; label: string; msg: Msg; snippet: string };

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Alle Fundstellen von `query` in `text` – Groß-/Kleinschreibung wird ignoriert (AC 5). */
export function findRanges(text: string | undefined, query: string): Range[] {
  const q = query.trim();
  if (!text || !q) return [];
  const re = new RegExp(escapeRegExp(q), 'giu');
  const out: Range[] = [];
  for (const m of text.matchAll(re)) {
    out.push([m.index, m.index + m[0].length]);
  }
  return out;
}

export const matches = (text: string | undefined, query: string) =>
  findRanges(text, query).length > 0;

/** Alle Treffer eines Chats in chronologischer Reihenfolge – Grundlage für „2 / 7“ (AC 3). */
export function collectInChatHits(messages: Msg[], query: string): InChatHit[] {
  if (!query.trim()) return [];
  const hits: InChatHit[] = [];
  for (const m of messages) {
    findRanges(m.text, query).forEach((_, occ) => hits.push({ msgId: m.id, occ }));
  }
  return hits;
}

export const hitKey = (h: InChatHit) => `${h.msgId}:${h.occ}`;

/** Kurzer Textausschnitt rund um den ersten Treffer, z. B. „…bis Freitag hochladen…“ (AC 1). */
export function makeSnippet(text: string, query: string, radius = 32): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  const first = findRanges(flat, query)[0];
  if (!first || flat.length <= radius * 2 + query.length) return flat;
  let start = Math.max(0, first[0] - radius);
  let end = Math.min(flat.length, first[1] + radius);
  // nicht mitten im Wort abschneiden
  const prevSpace = flat.lastIndexOf(' ', start);
  if (start > 0 && prevSpace !== -1 && first[0] - prevSpace < radius + 12) start = prevSpace + 1;
  const nextSpace = flat.indexOf(' ', end);
  if (end < flat.length && nextSpace !== -1 && nextSpace - first[1] < radius + 12) end = nextSpace;
  return `${start > 0 ? '…' : ''}${flat.slice(start, end)}${end < flat.length ? '…' : ''}`;
}

/** Anzeigename eines Chats inkl. Modul, z. B. „Mathe 1 · Lerngruppe A“. */
export function channelLabel(c: Channel, mod?: Module): string {
  const base = mod ? `${mod.short} · ${c.name}` : c.name;
  return c.archived ? `${base} (Archiv)` : base;
}

/** „Heute“, „Gestern“ oder „09.11.2026“. */
export function formatMsgDate(ts: number | undefined, now = new Date()): string {
  if (ts === undefined) return '';
  const d = new Date(ts);
  const startOfDay = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diffDays = Math.round((startOfDay(now) - startOfDay(d)) / 86_400_000);
  if (diffDays === 0) return 'Heute';
  if (diffDays === 1) return 'Gestern';
  return d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

/**
 * Globale Suche über alle geladenen Chats (AC 1):
 * Chat-/Gruppennamen und Nachrichteninhalte. Nachrichten neueste zuerst.
 */
export function searchAll(
  channels: Channel[],
  moduleOf: (c: Channel) => Module | undefined,
  query: string,
): { channels: ChannelHit[]; messages: MessageHit[] } {
  const q = query.trim();
  if (!q) return { channels: [], messages: [] };

  const channelHits: ChannelHit[] = [];
  const messageHits: MessageHit[] = [];

  for (const c of channels) {
    const mod = moduleOf(c);
    const label = channelLabel(c, mod);
    if (matches(label, q) || matches(mod?.full, q)) channelHits.push({ channel: c, label });
    for (const msg of c.messages) {
      if (msg.text && matches(msg.text, q)) {
        messageHits.push({ channel: c, label, msg, snippet: makeSnippet(msg.text, q) });
      }
    }
  }

  messageHits.sort((a, b) => (b.msg.timestamp ?? 0) - (a.msg.timestamp ?? 0));
  return { channels: channelHits, messages: messageHits };
}
