import type { Channel, Module, Msg } from '../data/catalog';
import { resolveMessageDateLabel } from './room/messageParser';

export interface TextSegment {
  text: string;
  match: boolean;
}

export interface GlobalMessageHit {
  channel: Channel;
  channelTitle: string;
  msg: Msg;
  senderLabel: string;
  dateTimeLabel: string;
  snippet: string;
}

export interface GlobalSearchResult {
  channels: Array<{ channel: Channel; subtitle: string }>;
  messages: GlobalMessageHit[];
}

/**
 * Splits `text` into normal and matching segments (case-insensitive, safe against regex characters).
 */
export function splitTextByHighlight(text: string, query: string): TextSegment[] {
  const needle = query.trim();
  if (!needle || !text) {
    return text ? [{ text, match: false }] : [];
  }

  const lowerText = text.toLowerCase();
  const lowerNeedle = needle.toLowerCase();
  const needleLen = lowerNeedle.length;
  const segments: TextSegment[] = [];

  let cursor = 0;
  let matchIdx = lowerText.indexOf(lowerNeedle, cursor);
  while (matchIdx !== -1) {
    if (matchIdx > cursor) {
      segments.push({ text: text.slice(cursor, matchIdx), match: false });
    }
    segments.push({ text: text.slice(matchIdx, matchIdx + needleLen), match: true });
    cursor = matchIdx + needleLen;
    matchIdx = lowerText.indexOf(lowerNeedle, cursor);
  }

  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor), match: false });
  }
  return segments;
}

/**
 * Builds a concise contextual snippet around the first case-insensitive occurrence of `query`.
 */
export function buildMatchSnippet(text: string, query: string, maxLength = 96): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLength) return clean;

  const lower = clean.toLowerCase();
  const idx = lower.indexOf(query.trim().toLowerCase());
  if (idx === -1) {
    return `${clean.slice(0, maxLength - 1).trimEnd()}…`;
  }

  const lead = Math.floor((maxLength - query.trim().length) / 2);
  const start = Math.max(0, idx - Math.max(16, lead));
  const end = Math.min(clean.length, start + maxLength);
  const prefix = start > 0 ? '…' : '';
  const suffix = end < clean.length ? '…' : '';
  return `${prefix}${clean.slice(start, end).trim()}${suffix}`;
}

function getSearchableMessageText(msg: Msg): string {
  if (msg.deleted) return '';
  const parts: string[] = [];
  if (msg.text?.trim()) parts.push(msg.text.trim());
  if (msg.file?.name) parts.push(msg.file.name);
  return parts.join(' · ');
}

/**
 * Finds all matching non-deleted message IDs inside a single chat in chronological order.
 */
export function findInChatMatchIds(messages: Msg[], query: string): string[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return [];

  const ids: string[] = [];
  for (const msg of messages) {
    if (msg.deleted) continue;
    const content = getSearchableMessageText(msg).toLowerCase();
    if (content.includes(needle)) {
      ids.push(msg.id);
    }
  }
  return ids;
}

function resolveChannelTitle(channel: Channel, mod?: Module): string {
  if (channel.archived) {
    const base = channel.archivedModuleTitle
      ? `${channel.archivedModuleTitle} · ${channel.name}`
      : channel.name;
    return `${base} (${channel.semesterCode ?? 'Archiv'})`;
  }
  if (mod) return `${mod.short} · ${channel.name}`;
  return channel.name;
}

/**
 * Searches all loaded channels (names & module metadata) and message contents across rooms.
 */
export function searchGlobalChatsAndMessages(
  channels: Channel[],
  moduleOf: (c?: Channel) => Module | undefined,
  query: string,
  maxMessageHits = 60,
): GlobalSearchResult {
  const needle = query.trim().toLowerCase();
  if (!needle) return { channels: [], messages: [] };

  const matchedChannels: Array<{ channel: Channel; subtitle: string }> = [];
  const messageHits: GlobalMessageHit[] = [];

  for (const ch of channels) {
    const mod = moduleOf(ch);
    const channelTitle = resolveChannelTitle(ch, mod);
    const roomHaystack = [
      ch.name,
      ch.rawName,
      mod?.short,
      mod?.full,
      mod?.code,
      ch.archivedModuleTitle,
      ch.semesterCode,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    if (roomHaystack.includes(needle)) {
      const subtitle = ch.archived
        ? `Archiv · ${ch.semesterCode ?? 'Alt'}`
        : mod
          ? `${mod.short} · #${ch.chatid}`
          : `Eigene Gruppe · #${ch.chatid}`;
      matchedChannels.push({ channel: ch, subtitle });
    }

    if (messageHits.length >= maxMessageHits) continue;

    // Scan newest messages first per room for most relevant hits
    for (let i = ch.messages.length - 1; i >= 0; i -= 1) {
      const msg = ch.messages[i]!;
      if (msg.deleted) continue;
      const content = getSearchableMessageText(msg);
      if (!content || !content.toLowerCase().includes(needle)) continue;

      const senderLabel = msg.from === 'self' ? 'Du' : msg.from;
      const resolvedDateLabel = resolveMessageDateLabel(msg);
      const dateTimeLabel = resolvedDateLabel ? `${resolvedDateLabel}, ${msg.time}` : msg.time;
      messageHits.push({
        channel: ch,
        channelTitle,
        msg,
        senderLabel,
        dateTimeLabel,
        snippet: buildMatchSnippet(content, needle),
      });

      if (messageHits.length >= maxMessageHits) break;
    }
  }

  return { channels: matchedChannels, messages: messageHits };
}
