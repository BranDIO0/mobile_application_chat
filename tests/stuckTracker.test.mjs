import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStuckTracker, PING_PONG_WINDOW_MS } from '../src/utils/stuckTracker.ts';

function setup() {
  let time = 0;
  const tracker = createStuckTracker(() => time);
  tracker.visit('chats', 'ws26');
  return { tracker, at: (next) => { time = next; } };
}

/** Produce a visible prompt via the repeated-toggle path. */
function trigger(tracker) {
  for (let i = 0; i < 4; i++) tracker.repeatToggle('a');
  assert.ok(tracker.getSnapshot());
}

// --- Navigation: only real back-and-forth counts (#100) ---

test('AC1: quickly tapping through the tabs never triggers', () => {
  const { tracker, at } = setup();
  // Issue repro: Chats → Profil → Einstellungen → Chats, repeated, all within a few seconds.
  const tour = [['profile'], ['settings'], ['chats', 'ws26'], ['catalog'], ['invitations'],
    ['notifications'], ['chats', 'ws26'], ['profile'], ['settings'], ['chats', 'ws26']];
  tour.forEach(([screen, tab], i) => { at(i * 300); tracker.visit(screen, tab); });
  assert.equal(tracker.getSnapshot(), null);
});

test('AC2: back-and-forth A → B → A → B triggers', () => {
  const { tracker } = setup();
  tracker.visit('profile');
  tracker.visit('chats', 'ws26');
  assert.equal(tracker.getSnapshot(), null);
  tracker.visit('profile');
  assert.deepEqual(tracker.getSnapshot(), { reason: 'navigation', screenId: 'profile', tabId: undefined });
});

test('back-and-forth between chat categories triggers', () => {
  const { tracker } = setup();
  tracker.visit('chats', 'archive'); tracker.visit('chats', 'ws26'); tracker.visit('chats', 'archive');
  assert.deepEqual(tracker.getSnapshot(), {
    reason: 'navigation', screenId: 'chats', tabId: 'archive',
  });
});

test('cycling through chat categories does not trigger', () => {
  const { tracker } = setup();
  for (let i = 0; i < 3; i++) {
    tracker.visit('chats', 'custom'); tracker.visit('chats', 'archive'); tracker.visit('chats', 'ws26');
  }
  assert.equal(tracker.getSnapshot(), null);
});

test('returning to a hub between different screens does not trigger', () => {
  const { tracker } = setup();
  tracker.visit('catalog'); tracker.visit('chats', 'ws26');
  tracker.visit('invitations'); tracker.visit('chats', 'ws26');
  tracker.visit('profile'); tracker.visit('chats', 'ws26');
  assert.equal(tracker.getSnapshot(), null);
});

test('opening different rooms one after another does not trigger', () => {
  const { tracker } = setup();
  tracker.visit('chat', undefined, '1'); tracker.visit('chats', 'ws26');
  tracker.visit('chat', undefined, '2'); tracker.visit('chats', 'ws26');
  tracker.visit('chat', undefined, '3');
  assert.equal(tracker.getSnapshot(), null);
});

test('jumping in and out of the same room triggers', () => {
  const { tracker } = setup();
  tracker.visit('chat', undefined, '1'); tracker.visit('chats', 'ws26'); tracker.visit('chat', undefined, '1');
  assert.equal(tracker.getSnapshot()?.reason, 'navigation');
});

test('back-and-forth must fit into the ten-second window', () => {
  const { tracker, at } = setup();
  at(1000); tracker.visit('profile');
  at(2000); tracker.visit('chats', 'ws26');
  at(1000 + PING_PONG_WINDOW_MS + 1); tracker.visit('profile');
  assert.equal(tracker.getSnapshot(), null);

  const exact = setup();
  exact.at(1000); exact.tracker.visit('profile');
  exact.at(2000); exact.tracker.visit('chats', 'ws26');
  exact.at(1000 + PING_PONG_WINDOW_MS); exact.tracker.visit('profile');
  assert.equal(exact.tracker.getSnapshot()?.reason, 'navigation');
});

test('repeated selection of the current place is not a change', () => {
  const { tracker } = setup();
  tracker.visit('profile'); tracker.visit('profile');
  tracker.visit('chats', 'ws26'); tracker.visit('chats', 'ws26');
  assert.equal(tracker.getSnapshot(), null);
});

// --- Repeated presses on one target ---

test('four presses on one target within three seconds trigger', () => {
  const { tracker, at } = setup();
  tracker.repeatToggle('module:a');
  at(1000); tracker.repeatToggle('module:a');
  at(2000); tracker.repeatToggle('module:a');
  assert.equal(tracker.getSnapshot(), null);
  at(3000); tracker.repeatToggle('module:a');
  assert.deepEqual(tracker.getSnapshot(), {
    reason: 'repeated-toggle', screenId: 'chats', tabId: 'ws26', targetId: 'module:a',
  });
});

test('presses older than three seconds expire', () => {
  const { tracker, at } = setup();
  tracker.repeatToggle('a'); tracker.repeatToggle('a'); tracker.repeatToggle('a');
  at(3001); tracker.repeatToggle('a');
  assert.equal(tracker.getSnapshot(), null);
});

test('different targets and target types do not combine', () => {
  const { tracker } = setup();
  for (let i = 0; i < 3; i++) {
    tracker.repeatToggle('module:a'); tracker.repeatToggle('semester:a');
  }
  assert.equal(tracker.getSnapshot(), null);
});

test('changing context breaks a target repetition sequence', () => {
  const { tracker } = setup();
  for (let i = 0; i < 3; i++) tracker.repeatToggle('a');
  tracker.visit('chats', 'archive');
  tracker.repeatToggle('a');
  assert.equal(tracker.getSnapshot(), null);
});

test('four presses on a selected navigation tab trigger even without a route change', () => {
  const { tracker } = setup();
  for (let i = 0; i < 4; i++) {
    tracker.visit('chats', 'ws26');
    tracker.repeatToggle('navigation-tab:chats');
  }
  assert.equal(tracker.getSnapshot()?.targetId, 'navigation-tab:chats');
});

test('selected category taps do not combine with course or bottom-tab taps', () => {
  const { tracker } = setup();
  for (let i = 0; i < 3; i++) {
    tracker.repeatToggle('chat-tab:ws26');
    tracker.repeatToggle('module:ws26');
    tracker.repeatToggle('navigation-tab:chats');
  }
  assert.equal(tracker.getSnapshot(), null);
  tracker.repeatToggle('chat-tab:ws26');
  assert.equal(tracker.getSnapshot()?.targetId, 'chat-tab:ws26');
});

// --- Lifecycle ---

test('completed action clears navigation and repetition history', () => {
  const { tracker } = setup();
  tracker.visit('profile'); tracker.visit('chats', 'ws26');
  for (let i = 0; i < 3; i++) tracker.repeatToggle('a');
  tracker.completeAction();
  tracker.visit('profile'); tracker.repeatToggle('a');
  assert.equal(tracker.getSnapshot(), null);
});

test('completed action keeps the current place as the new baseline', () => {
  const { tracker } = setup();
  tracker.visit('profile');
  tracker.completeAction();
  tracker.visit('chats', 'ws26'); tracker.visit('profile'); tracker.visit('chats', 'ws26');
  assert.equal(tracker.getSnapshot()?.reason, 'navigation');
});

test('reset clears signal and starts a fresh session baseline', () => {
  const { tracker } = setup();
  trigger(tracker);
  tracker.reset();
  tracker.repeatToggle('a');
  tracker.visit('profile'); tracker.visit('chats', 'ws26'); tracker.visit('profile');
  assert.equal(tracker.getSnapshot(), null);
});

test('untracked auth screens clear detection and ignore repeated toggles', () => {
  const { tracker } = setup();
  tracker.visit(null);
  for (let i = 0; i < 4; i++) tracker.repeatToggle('a');
  tracker.visit('chats', 'ws26');
  assert.equal(tracker.getSnapshot(), null);
});

test('snapshot is stable, emits once per detection, and can be cleared', () => {
  const { tracker } = setup();
  let calls = 0;
  const unsubscribe = tracker.subscribe(() => calls++);
  for (let i = 0; i < 4; i++) tracker.repeatToggle('a');
  const signal = tracker.getSnapshot();
  tracker.repeatToggle('a');
  assert.equal(tracker.getSnapshot(), signal);
  assert.equal(calls, 1);
  tracker.completeAction();
  assert.equal(calls, 2);
  assert.equal(tracker.getSnapshot(), null);
  unsubscribe();
  for (let i = 0; i < 4; i++) tracker.repeatToggle('b');
  assert.equal(calls, 2);
});

// --- Dismissal lasts for the session (#100) ---

test('AC3: after closing, help does not return in the same session', () => {
  const { tracker, at } = setup();
  trigger(tracker);
  tracker.dismiss();
  assert.equal(tracker.getSnapshot(), null);
  // Far beyond the old ten-minute cooldown, both heuristics stay silent.
  at(24 * 60 * 60 * 1000);
  tracker.visit('profile'); tracker.visit('chats', 'ws26'); tracker.visit('profile');
  for (let i = 0; i < 8; i++) tracker.repeatToggle('a');
  assert.equal(tracker.getSnapshot(), null);
});

test('a new session (login, account or server switch) brings help back', () => {
  const { tracker } = setup();
  trigger(tracker);
  tracker.dismiss();
  tracker.reset(); tracker.visit('chats', 'ws26');
  tracker.visit('profile'); tracker.visit('chats', 'ws26'); tracker.visit('profile');
  assert.equal(tracker.getSnapshot()?.reason, 'navigation');
});

test('closing without a visible prompt does not hide future help', () => {
  const { tracker } = setup();
  tracker.dismiss();
  trigger(tracker);
});

test('successful actions and preference toggles cannot undo a dismissal', () => {
  const { tracker } = setup();
  trigger(tracker);
  tracker.dismiss(); tracker.completeAction();
  tracker.setEnabled(false); tracker.setEnabled(true);
  for (let i = 0; i < 4; i++) tracker.repeatToggle('a');
  tracker.visit('profile'); tracker.visit('chats', 'ws26'); tracker.visit('profile');
  assert.equal(tracker.getSnapshot(), null);
});

test('disabling hides an existing signal and ignores both detection paths', () => {
  const { tracker } = setup();
  trigger(tracker);
  tracker.setEnabled(false);
  assert.equal(tracker.getSnapshot(), null);
  tracker.visit('profile'); tracker.visit('chats', 'ws26'); tracker.visit('profile');
  for (let i = 0; i < 8; i++) tracker.repeatToggle('a');
  tracker.setEnabled(true);
  assert.equal(tracker.getSnapshot(), null);
  for (let i = 0; i < 3; i++) tracker.repeatToggle('a');
  assert.equal(tracker.getSnapshot(), null);
  tracker.repeatToggle('a');
  assert.equal(tracker.getSnapshot()?.reason, 'repeated-toggle');
});
