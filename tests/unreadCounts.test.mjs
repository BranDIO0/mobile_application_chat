import { registerHooks } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';

// platformStorage nutzt AsyncStorage/React Native und wird für reine Logik-Tests gemockt.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === './platformStorage') {
      return { shortCircuit: true, url: 'mock:platformStorage' };
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url === 'mock:platformStorage') {
      return {
        shortCircuit: true,
        format: 'module',
        source: 'export const getItemSync = () => null; export const setItemSync = () => {};',
      };
    }
    return nextLoad(url, context);
  },
});

const {
  countUnread,
  findFirstUnreadMessageId,
  updateLastRead,
} = await import('../src/utils/unreadCounts.ts');

function msg(id, overrides = {}) {
  return {
    id: String(id),
    from: 'other',
    time: '10:00',
    text: `Nachricht ${id}`,
    ...overrides,
  };
}

function channel(id, chatid, messages, overrides = {}) {
  return {
    id,
    chatid,
    rawName: `room_${chatid}`,
    name: `Raum ${chatid}`,
    icon: '💬',
    members: 3,
    messages,
    ...overrides,
  };
}

test('findFirstUnreadMessageId returns null when lastReadId is undefined', () => {
  const messages = [msg(1), msg(2)];
  assert.equal(findFirstUnreadMessageId(messages, undefined), null);
});

test('findFirstUnreadMessageId returns null when all messages are already read', () => {
  const messages = [msg(1), msg(2), msg(3)];
  assert.equal(findFirstUnreadMessageId(messages, 3), null);
});

test('findFirstUnreadMessageId ignores own, deleted, and optimistic messages', () => {
  const messages = [
    msg(10),
    msg(11, { from: 'self' }),
    msg(12, { deleted: true }),
    msg(13, { clientTempId: 'tmp-13' }),
  ];
  assert.equal(findFirstUnreadMessageId(messages, 10), null);
  assert.equal(countUnread(messages, 10), 0);
});

test('findFirstUnreadMessageId returns the first unread incoming message id', () => {
  const messages = [
    msg(10),
    msg(11, { from: 'self' }),
    msg(12, { deleted: true }),
    msg(13),
    msg(14),
  ];
  assert.equal(findFirstUnreadMessageId(messages, 10), '13');
  assert.equal(countUnread(messages, 10), 2);
});

test('snapshot captured before updateLastRead keeps first unread id after marking read', () => {
  const ch = channel('ch-1', 101, [msg(10), msg(11), msg(12)]);
  const beforeMap = { '101': 10 };

  // Beim Öffnen zuerst alten Stand merken, danach auf gelesen setzen.
  const entryLastReadId = beforeMap[String(ch.chatid)];
  const afterMap = updateLastRead(beforeMap, [ch], 'ch-1');

  assert.equal(afterMap['101'], 12);
  assert.equal(countUnread(ch.messages, afterMap['101']), 0);
  assert.equal(findFirstUnreadMessageId(ch.messages, entryLastReadId), '11');
});
