import type { Msg, ReplyReference } from '../../data/catalog';

const REPLY_PREFIX_REGEX =
  /^\[REPLY::(?<msgId>[^:\]]+)::(?<sender>[^:\]]*)::(?<snippet>[^\]]*)\]\s*(?<rest>[\s\S]*)$/i;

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
    msg.text?.trim() || (msg.file ? `📎 ${msg.file.name}` : 'Nachricht');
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
