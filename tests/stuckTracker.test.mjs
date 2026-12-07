import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStuckTracker } from '../src/utils/stuckTracker.ts';

function setup() {
  let time = 0;
  const tracker = createStuckTracker(() => time);
  tracker.visit('chats', 'ws26');
  return { tracker, at: (next) => { time = next; } };
}

test('requires three actual changes; repeated selection is ignored', () => {
  const { tracker } = setup();
  tracker.visit('chats', 'ws26');
  tracker.visit('catalog');
  tracker.visit('invitations');
  assert.equal(tracker.getSnapshot(), null);
  tracker.visit('chats', 'archive');
  assert.deepEqual(tracker.getSnapshot(), {
    reason: 'navigation', screenId: 'chats', tabId: 'archive',
  });
});

test('screen and chat-category changes share the eight-second window', () => {
  const { tracker, at } = setup();
  tracker.visit('chats', 'custom');
  at(4000); tracker.visit('chats', 'archive');
  at(8000); tracker.visit('catalog');
  assert.equal(tracker.getSnapshot()?.reason, 'navigation');
});

test('changes older than eight seconds expire', () => {
  const { tracker, at } = setup();
  tracker.visit('catalog');
  at(4000); tracker.visit('invitations');
  at(8001); tracker.visit('chats', 'ws26');
  assert.equal(tracker.getSnapshot(), null);
});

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

test('completed action clears navigation and repetition history', () => {
  const { tracker } = setup();
  tracker.visit('catalog'); tracker.visit('invitations');
  for (let i = 0; i < 3; i++) tracker.repeatToggle('a');
  tracker.completeAction();
  tracker.visit('chats', 'ws26'); tracker.repeatToggle('a');
  assert.equal(tracker.getSnapshot(), null);
});

test('reset clears signal and starts a fresh session baseline', () => {
  const { tracker } = setup();
  for (let i = 0; i < 4; i++) tracker.repeatToggle('a');
  tracker.reset();
  tracker.repeatToggle('a');
  tracker.visit('catalog'); tracker.visit('invitations'); tracker.visit('chats', 'custom');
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
