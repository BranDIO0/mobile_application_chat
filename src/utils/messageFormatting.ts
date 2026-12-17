import type { Msg } from '../data/catalog';

/**
 * Returns the plain-text representation of a single message suitable for copying.
 * Prefers the message body text and falls back to the attachment filename if no text exists.
 */
export function getCopyableMessageText(msg: Msg): string {
  if (msg.deleted) return '';
  const cleanText = msg.text?.trim();
  if (cleanText) return cleanText;
  if (msg.file?.kind === 'audio') return '🎤 Sprachnachricht';
  if (msg.file?.name) return msg.file.name;
  return '';
}

/**
 * Formats one or multiple messages for clipboard export.
 * - Single message: raw text without header noise.
 * - Multiple messages: chronological lines with sender and timestamp.
 */
export function formatMessagesForCopy(messages: Msg[]): string {
  const valid = messages
    .map((m) => ({ msg: m, content: getCopyableMessageText(m) }))
    .filter((entry) => entry.content.length > 0);

  if (valid.length === 0) return '';
  if (valid.length === 1) return valid[0]!.content;

  return valid
    .map(({ msg, content }) => {
      const sender = msg.from === 'self' ? 'Du' : msg.from;
      return `[${msg.time}] ${sender}: ${content}`;
    })
    .join('\n');
}
