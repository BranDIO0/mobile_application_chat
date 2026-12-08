import type { ScreenId } from '../data/catalog';

// Team recipients approved by Soso; addresses are never taken from free-form input.
export const FEEDBACK_RECIPIENTS = [
  'asesit00@hs-esslingen.de',
  'jaehit00@hs-esslingen.de',
  'sehiit02@hs-esslingen.de',
  'niplit00@hs-esslingen.de',
] as const;
export const FEEDBACK_TEXT_LIMIT = 1000;
export const FEEDBACK_RATINGS = [
  { value: 'frustrated', emoji: '😡', label: 'Frustriert' },
  { value: 'neutral', emoji: '😐', label: 'Unentschieden' },
  { value: 'happy', emoji: '😍', label: 'Zufrieden' },
] as const;
export type FeedbackRating = typeof FEEDBACK_RATINGS[number]['value'];
export type FeedbackContext = { screenId: ScreenId; tabId?: string };

/** Build a mail draft, never send it. Include UI context, but no account or chat data. */
export function buildFeedbackEmail(rating: FeedbackRating, text: string, context: FeedbackContext) {
  const selected = FEEDBACK_RATINGS.find((item) => item.value === rating);
  if (!selected) throw new Error('Bitte eine Bewertung auswählen.');
  const cleanText = Array.from(text.replaceAll('\u0000', '').trim())
    .slice(0, FEEDBACK_TEXT_LIMIT).join('');
  const body = [
    'Feedback zu HEy! Chat',
    '',
    `Bewertung: ${selected.emoji} ${selected.label}`,
    `ScreenId: ${context.screenId}`,
    ...(context.screenId === 'chats' && context.tabId ? [`Tab: ${context.tabId}`] : []),
    '',
    'Was war gerade unklar?',
    cleanText || '(Keine zusätzliche Beschreibung)',
  ].join('\r\n');
  return {
    body,
    url: `mailto:${FEEDBACK_RECIPIENTS.join(',')}?subject=${encodeURIComponent('HEy! Chat – In-App-Feedback')}&body=${encodeURIComponent(body)}`,
  };
}
