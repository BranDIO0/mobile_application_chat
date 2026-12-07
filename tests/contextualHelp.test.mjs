import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildFeedbackEmail, FEEDBACK_RECIPIENTS, FEEDBACK_TEXT_LIMIT } from '../src/utils/feedbackEmail.ts';
import { getContextualHelp } from '../src/utils/contextualHelp.ts';

const available = { hasArchive: true, canAddSubgroup: true, hasRoom: true };

test('email draft includes all four approved recipients and captured UI context', () => {
  const draft = buildFeedbackEmail('neutral', 'Wo ist mein Kurs?', { screenId: 'chats', tabId: 'archive' });
  assert.ok(draft.url.startsWith(`mailto:${FEEDBACK_RECIPIENTS.join(',')}?`));
  assert.match(draft.body, /Bewertung: 😐 Unentschieden/);
  assert.match(draft.body, /ScreenId: chats/);
  assert.match(draft.body, /Tab: archive/);
  assert.match(draft.body, /Wo ist mein Kurs\?/);
});

test('mail content safely encodes Unicode and URL delimiters into one body', () => {
  const input = 'Ärgerlich 😡 &subject=Andere Betreffzeile? #100%\nسؤال';
  const draft = buildFeedbackEmail('frustrated', input, { screenId: 'catalog' });
  const params = new URLSearchParams(draft.url.slice(draft.url.indexOf('?') + 1));
  assert.equal(params.size, 2);
  assert.equal(params.get('subject'), 'HEy! Chat – In-App-Feedback');
  assert.ok(params.get('body').includes(input));
  assert.doesNotMatch(draft.body, /Tab:/);
});

test('description is optional and context excludes unrelated chat categories', () => {
  const draft = buildFeedbackEmail('happy', '  ', { screenId: 'notifications', tabId: 'archive' });
  assert.match(draft.body, /Keine zusätzliche Beschreibung/);
  assert.doesNotMatch(draft.body, /Tab:/);
});

test('description length is bounded and pasted null bytes are removed', () => {
  const draft = buildFeedbackEmail('neutral', '\0' + 'x'.repeat(2000), { screenId: 'chats' });
  assert.doesNotMatch(draft.body, /\0/);
  assert.ok(draft.body.endsWith('x'.repeat(FEEDBACK_TEXT_LIMIT)));
  assert.ok(!draft.body.endsWith('x'.repeat(FEEDBACK_TEXT_LIMIT + 1)));
});

test('rating is required even if called outside the form', () => {
  assert.throws(() => buildFeedbackEmail(null, '', { screenId: 'chats' }), /Bewertung/);
});

test('chats help offers invitations, archive, and subgroup creation when available', () => {
  assert.deepEqual(getContextualHelp('chats', 'ws26', available).map((a) => a.id), ['invitations', 'archive', 'subgroup']);
});

test('unavailable archive, room and subgroup links are omitted', () => {
  const unavailable = { hasArchive: false, canAddSubgroup: false, hasRoom: false };
  assert.deepEqual(getContextualHelp('chats', 'ws26', unavailable).map((a) => a.id), ['invitations', 'catalog']);
  assert.deepEqual(getContextualHelp('chat', undefined, unavailable).map((a) => a.id), ['invitations', 'chats']);
});

test('archive help returns to current chats instead of reopening the archive', () => {
  assert.deepEqual(getContextualHelp('chats', 'archive', available).map((a) => a.id), ['chats', 'catalog']);
});

test('help skips redundant links to the current screen', () => {
  assert.ok(!getContextualHelp('catalog', undefined, available).some((a) => a.id === 'catalog'));
  assert.ok(!getContextualHelp('media', undefined, available).some((a) => a.id === 'media'));
});
