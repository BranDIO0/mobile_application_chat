import type { Msg, ReplyReference } from '../../data/catalog';

const REPLY_PREFIX_REGEX =
  /^\[REPLY::(?<msgId>[^:\]]+)::(?<sender>[^:\]]*)::(?<snippet>[^\]]*)\]\s*(?<rest>[\s\S]*)$/i;

const REACT_COMMAND_REGEX =
  /^\[REACT::(?<targetId>[^:\]]+)::(?<emoji>[^:\]]+)::(?<state>0|1)\]$/i;

const DELETE_COMMAND_REGEX = /^\[MSG_DELETE::(?<targetId>[^:\]]+)\]$/i;

const FORWARD_PREFIX_REGEX = /^\[FWD\]\s*(?<rest>[\s\S]*)$/i;

/**
 * Sanitizes a single wire-protocol field so delimiter tokens (`::`, `]`)
 * and line breaks cannot corrupt prefix parsing.
 */
export function sanitizeProtocolField(raw: string, maxLen: number): string {
  const cleaned = raw
    .replace(/[\r\n]+/g, ' ')
    .replace(/::/g, ':')
    .replace(/\]/g, ')')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, Math.max(1, maxLen - 1)).trimEnd()}…`;
}

/**
 * Creates a compact `ReplyReference` from a target message for previewing and sending.
 */
export function buildReplyReference(msg: Msg): ReplyReference {
  const sender = sanitizeProtocolField(msg.from === 'self' ? 'Du' : msg.from, 32) || 'Nutzer';
  const rawSnippet =
    msg.text?.trim() ||
    (msg.file ? (msg.file.kind === 'audio' ? '🎤 Sprachnachricht' : `📎 ${msg.file.name}`) : 'Nachricht');
  const snippet = sanitizeProtocolField(rawSnippet, 90) || 'Nachricht';
  return {
    msgId: sanitizeProtocolField(msg.id, 40),
    sender,
    snippet,
  };
}

/**
 * Encodes a reply reference as a server-compatible prefix for `POST postmessage`.
 */
export function buildReplyPrefix(replyTo: ReplyReference): string {
  const msgId = sanitizeProtocolField(replyTo.msgId, 40);
  const sender = sanitizeProtocolField(replyTo.sender, 32) || 'Nutzer';
  const snippet = sanitizeProtocolField(replyTo.snippet, 90) || 'Nachricht';
  return `[REPLY::${msgId}::${sender}::${snippet}]`;
}

/**
 * Extracts an optional `[REPLY::...]` prefix from raw message text.
 */
export function parseReplyPrefix(rawText?: string): {
  replyTo?: ReplyReference;
  rest: string;
} {
  if (!rawText) return { rest: '' };
  const match = rawText.match(REPLY_PREFIX_REGEX);
  if (!match || !match.groups) {
    return { rest: rawText };
  }
  return {
    replyTo: {
      msgId: match.groups.msgId.trim(),
      sender: match.groups.sender.trim() || 'Nutzer',
      snippet: match.groups.snippet.trim() || 'Nachricht',
    },
    rest: (match.groups.rest ?? '').trim(),
  };
}

/**
 * Encodes an emoji reaction toggle command for `POST postmessage`.
 */
export function buildReactionCommand(targetMsgId: string, emoji: string, active: boolean): string {
  const id = sanitizeProtocolField(targetMsgId, 40);
  const cleanEmoji = sanitizeProtocolField(emoji, 16);
  return `[REACT::${id}::${cleanEmoji}::${active ? '1' : '0'}]`;
}

/**
 * Parses a `[REACT::<targetMsgId>::<emoji>::0|1]` control message.
 */
export function parseReactionCommand(
  rawText?: string,
): { targetMsgId: string; emoji: string; active: boolean } | null {
  if (!rawText) return null;
  const match = rawText.trim().match(REACT_COMMAND_REGEX);
  if (!match || !match.groups) return null;
  return {
    targetMsgId: match.groups.targetId.trim(),
    emoji: match.groups.emoji.trim(),
    active: match.groups.state === '1',
  };
}

/**
 * Applies a single user reaction toggle onto a message's reactions map, returning
 * `undefined` when no reactions remain.
 */
export function applyReactionDelta(
  current: Record<string, string[]> | undefined,
  emoji: string,
  actorId: string,
  active: boolean,
): Record<string, string[]> | undefined {
  const normalizedActor = actorId.trim().toLowerCase();
  if (!emoji || !normalizedActor) return current;

  const next: Record<string, string[]> = {};
  if (current) {
    for (const [k, users] of Object.entries(current)) {
      if (users.length > 0) next[k] = [...users];
    }
  }

  const list = next[emoji] ? [...next[emoji]] : [];
  const exists = list.includes(normalizedActor);
  if (active && !exists) {
    list.push(normalizedActor);
  } else if (!active && exists) {
    const idx = list.indexOf(normalizedActor);
    if (idx !== -1) list.splice(idx, 1);
  }

  if (list.length > 0) next[emoji] = list;
  else delete next[emoji];

  return Object.keys(next).length > 0 ? next : undefined;
}

/**
 * Encodes a forwarded-message prefix for `POST postmessage`.
 */
export function buildForwardPrefix(): string {
  return '[FWD]';
}

/**
 * Extracts an optional `[FWD]` prefix from raw message text.
 */
export function parseForwardPrefix(rawText?: string): { forwarded: boolean; rest: string } {
  if (!rawText) return { forwarded: false, rest: '' };
  const match = rawText.match(FORWARD_PREFIX_REGEX);
  if (!match || !match.groups) return { forwarded: false, rest: rawText };
  return { forwarded: true, rest: (match.groups.rest ?? '').trim() };
}

/**
 * Encodes a soft-delete control command for `POST postmessage`.
 */
export function buildDeleteCommand(targetMsgId: string): string {
  const id = sanitizeProtocolField(targetMsgId, 40);
  return `[MSG_DELETE::${id}]`;
}

/**
 * Parses a `[MSG_DELETE::<targetMsgId>]` control message.
 */
export function parseDeleteCommand(rawText?: string): { targetMsgId: string } | null {
  if (!rawText) return null;
  const match = rawText.trim().match(DELETE_COMMAND_REGEX);
  if (!match || !match.groups) return null;
  return { targetMsgId: match.groups.targetId.trim() };
}

/**
 * Returns a tombstone version of a message with content, attachments, pin, and reactions stripped.
 */
export function markMessageDeleted(msg: Msg): Msg {
  return {
    ...msg,
    deleted: true,
    text: undefined,
    file: undefined,
    important: false,
    replyTo: undefined,
    reactions: undefined,
    forwarded: false,
  };
}
