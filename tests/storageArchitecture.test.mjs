import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_SECURE_KEYS,
  ALL_SESSION_TOKEN_KEYS,
  KV_DEVICE_KEYS,
  KV_USER_KEYS,
  LEGACY_KEYS,
  SECURE_KEYS,
  isUserScopedOrLegacyKvKey,
} from '../src/storage/storageKeys.ts';
import { createSecureStore } from '../src/storage/secureStoreCore.ts';
import { createMemoryChatDbDriver, sanitizeChannelsForDb } from '../src/storage/chatDbTypes.ts';
import { executeLogoutWipe } from '../src/storage/logoutWipeCore.ts';
import { bumpStorageGeneration, getStorageGeneration } from '../src/storage/storageGeneration.ts';

function createTestEnvironment() {
  const secureDisk = new Map();
  const kvDisk = new Map();
  const db = createMemoryChatDbDriver();
  let nativeMediaWiped = false;

  const secureBackend = {
    async getItem(key) {
      return secureDisk.get(key) ?? null;
    },
    async setItem(key, value, persistent = true) {
      if (persistent) {
        secureDisk.set(key, value);
      } else {
        secureDisk.delete(key);
      }
    },
    async removeItem(key) {
      secureDisk.delete(key);
    },
  };

  const kvBridge = {
    getItem(key) {
      return kvDisk.get(key) ?? null;
    },
    async removeItem(key) {
      kvDisk.delete(key);
    },
  };

  const secureStore = createSecureStore(secureBackend, kvBridge, {
    allSecureKeys: ALL_SECURE_KEYS,
    sessionTokenKeys: ALL_SESSION_TOKEN_KEYS,
    legacyTokenKey: LEGACY_KEYS.TOKEN,
  });

  return {
    secureDisk,
    kvDisk,
    db,
    secureStore,
    get nativeMediaWiped() {
      return nativeMediaWiped;
    },
    async runLogoutWipe() {
      return executeLogoutWipe({
        bumpGeneration: bumpStorageGeneration,
        clearSessionTokens: () => secureStore.clearSessionTokens(),
        clearDatabase: () => db.clearAll(),
        clearInMemoryExtras: () => {},
        getAllKvKeys: async () => Array.from(kvDisk.keys()),
        isUserKey: isUserScopedOrLegacyKvKey,
        removeKvKeys: async (keys) => {
          for (const k of keys) kvDisk.delete(k);
        },
        clearNativeMediaDir: async () => {
          nativeMediaWiped = true;
        },
      });
    },
  };
}

test('AC 2: tokens are stored exclusively in Secure Storage and migrated out of KV storage', async () => {
  const env = createTestEnvironment();

  // Simulate legacy plaintext tokens still sitting in localStorage / AsyncStorage
  env.kvDisk.set(SECURE_KEYS.TOKEN_LIVE, 'legacy-live-secret');
  env.kvDisk.set(SECURE_KEYS.ACCESS_TOKEN, 'hs-gateway-secret');
  env.kvDisk.set(LEGACY_KEYS.TOKEN, 'mock_tok_old_123');

  await env.secureStore.hydrate();

  // Legacy plaintext copies must be removed from KV storage immediately
  assert.equal(env.kvDisk.has(SECURE_KEYS.TOKEN_LIVE), false);
  assert.equal(env.kvDisk.has(SECURE_KEYS.ACCESS_TOKEN), false);
  assert.equal(env.kvDisk.has(LEGACY_KEYS.TOKEN), false);

  // Tokens are now in Secure Storage and hydrated in memory
  assert.equal(env.secureDisk.get(SECURE_KEYS.TOKEN_LIVE), 'legacy-live-secret');
  assert.equal(env.secureDisk.get(SECURE_KEYS.ACCESS_TOKEN), 'hs-gateway-secret');
  assert.equal(env.secureDisk.get(SECURE_KEYS.TOKEN_MOCK), 'mock_tok_old_123');
  assert.equal(env.secureStore.getItemSync(SECURE_KEYS.TOKEN_LIVE), 'legacy-live-secret');

  // Writing a new login token never touches KV storage
  await env.secureStore.setItem(SECURE_KEYS.TOKEN_LIVE, 'fresh-token-42', { persistent: true });
  assert.equal(env.secureDisk.get(SECURE_KEYS.TOKEN_LIVE), 'fresh-token-42');
  assert.equal(env.kvDisk.has(SECURE_KEYS.TOKEN_LIVE), false);
});

test('AC 2 & AC 4: settings, drafts, last chat, chat cache, and outbox survive a simulated app restart', async () => {
  const env = createTestEnvironment();
  const scopeKey = 'live::jaehit00';

  // 1. Store token in Secure Storage
  await env.secureStore.setItem(SECURE_KEYS.TOKEN_LIVE, 'live-session-tok', { persistent: true });
  await env.secureStore.setItem(SECURE_KEYS.ACCESS_TOKEN, 'gateway-tok', { persistent: true });

  // 2. Store device settings, last opened channel, and drafts in Key-Value storage
  env.kvDisk.set(
    KV_DEVICE_KEYS.SETTINGS,
    JSON.stringify({ highContrast: true, fontSizeScale: '115', showTabLabels: true, reducedMotion: true, contextualHelp: true }),
  );
  env.kvDisk.set(`${KV_USER_KEYS.DRAFTS_PREFIX}${scopeKey}`, JSON.stringify({ '42': 'Hallo Vorlesung, meine Frage...' }));
  env.kvDisk.set(`${KV_USER_KEYS.LAST_CHANNEL_PREFIX}${scopeKey}`, '42');

  // 3. Store chat list, messages, outbox queue, and offline commands in local DB
  const channels = sanitizeChannelsForDb([
    {
      id: '42',
      chatid: 42,
      rawName: 'WS26_MOD_mathe1_MAIN',
      name: 'Mathe 1',
      icon: '📐',
      members: 24,
      messages: [
        { id: 'm1', from: 'other', senderId: 'chkohl', time: '10:00', text: 'Willkommen in Mathe 1!' },
      ],
    },
  ]);
  await env.db.saveSnapshot(scopeKey, {
    key: scopeKey,
    channels,
    modules: [],
    updatedAt: Date.now(),
  });
  await env.db.putOutboxItem({
    tempId: 'tmp-1',
    scopeKey,
    channelId: '42',
    chatid: 42,
    createdAt: 1000,
    timeLabel: '10:05',
    text: 'Offline geschriebene Nachricht',
    payload: { text: 'Offline geschriebene Nachricht' },
  });
  await env.db.enqueueCommand({
    id: 'cmd-1',
    scopeKey,
    chatid: 42,
    createdAt: 1001,
    text: '::HEY_REACT::m1::👍::1',
  });

  // Verify NO chat cache or tokens leaked into KV storage
  for (const key of env.kvDisk.keys()) {
    assert.ok(!ALL_SESSION_TOKEN_KEYS.includes(key), `Unexpected session token in KV: ${key}`);
    assert.ok(!key.startsWith(LEGACY_KEYS.CHAT_CACHE_PREFIX), `Unexpected chat cache in KV: ${key}`);
    assert.ok(!key.startsWith(LEGACY_KEYS.OUTBOX_PREFIX), `Unexpected outbox in KV: ${key}`);
  }

  // 4. Simulate full app restart (wipe in-memory mirror and re-hydrate)
  env.secureStore.resetInMemoryCache();
  assert.equal(env.secureStore.getItemSync(SECURE_KEYS.TOKEN_LIVE), null);

  await env.secureStore.hydrate();

  // Token, settings, drafts, last channel, chat history & outbox are all restored
  assert.equal(env.secureStore.getItemSync(SECURE_KEYS.TOKEN_LIVE), 'live-session-tok');
  assert.equal(JSON.parse(env.kvDisk.get(KV_DEVICE_KEYS.SETTINGS)).highContrast, true);
  assert.equal(
    JSON.parse(env.kvDisk.get(`${KV_USER_KEYS.DRAFTS_PREFIX}${scopeKey}`))['42'],
    'Hallo Vorlesung, meine Frage...',
  );
  assert.equal(env.kvDisk.get(`${KV_USER_KEYS.LAST_CHANNEL_PREFIX}${scopeKey}`), '42');

  const restoredSnap = await env.db.loadSnapshot(scopeKey);
  assert.equal(restoredSnap?.channels.length, 1);
  assert.equal(restoredSnap?.channels[0]?.messages[0]?.text, 'Willkommen in Mathe 1!');

  const restoredOutbox = await env.db.loadOutbox(scopeKey);
  assert.equal(restoredOutbox.length, 1);
  assert.equal(restoredOutbox[0]?.text, 'Offline geschriebene Nachricht');

  const restoredCmds = await env.db.loadCommands(scopeKey);
  assert.equal(restoredCmds.length, 1);
});

test('AC 3 & AC 4: logout wipes tokens, DB cache, outbox, drafts, and user UI keys while preserving device settings', async () => {
  const env = createTestEnvironment();
  const userAScope = 'live::jaehit00';

  // Populate User A's data across all 3 storage tiers
  await env.secureStore.setItem(SECURE_KEYS.TOKEN_LIVE, 'secret-user-a', { persistent: true });
  await env.secureStore.setItem(SECURE_KEYS.TOKEN_MOCK, 'mock_tok_user_a', { persistent: true });
  await env.secureStore.setItem(SECURE_KEYS.ACCESS_TOKEN, 'hs-gateway-token', { persistent: true });

  env.kvDisk.set(KV_DEVICE_KEYS.SETTINGS, JSON.stringify({ highContrast: true, fontSizeScale: '130' }));
  env.kvDisk.set(KV_DEVICE_KEYS.SEMESTER_CONFIG, JSON.stringify({ mode: 'auto' }));
  env.kvDisk.set(KV_DEVICE_KEYS.SERVER_MODE, 'live');
  env.kvDisk.set('hse_chat_mock_db_v2', JSON.stringify({ users: [] })); // simulated remote server

  env.kvDisk.set(KV_USER_KEYS.DISPLAY_NAME, 'Jan Ehrler');
  env.kvDisk.set(KV_USER_KEYS.MUTED_CHANNELS, JSON.stringify(['42']));
  env.kvDisk.set(KV_USER_KEYS.ROLE_SIMULATION, 'student');
  env.kvDisk.set(`${KV_USER_KEYS.DRAFTS_PREFIX}${userAScope}`, JSON.stringify({ '42': 'Vertraulicher Entwurf' }));
  env.kvDisk.set(`${KV_USER_KEYS.LAST_CHANNEL_PREFIX}${userAScope}`, '42');
  env.kvDisk.set(`${KV_USER_KEYS.HELP_COOLDOWN_PREFIX}live:jaehit00`, '9999999999');

  await env.db.saveSnapshot(userAScope, {
    key: userAScope,
    channels: [
      {
        id: '42',
        chatid: 42,
        rawName: 'Private Group',
        name: 'Private Group',
        icon: '🔒',
        members: 2,
        messages: [{ id: 'p1', from: 'self', senderId: 'jaehit00', time: '12:00', text: 'Geheim!' }],
      },
    ],
    modules: [],
    updatedAt: Date.now(),
  });
  await env.db.putOutboxItem({
    tempId: 'tmp-secret',
    scopeKey: userAScope,
    channelId: '42',
    chatid: 42,
    createdAt: 2000,
    timeLabel: '12:01',
    text: 'Ungesendete geheime Nachricht',
    payload: { text: 'Ungesendete geheime Nachricht' },
  });
  await env.db.saveOverrides(userAScope, 'pins', { '42': { p1: true } });
  await env.db.putMediaBlob({
    mediaKey: 'photo::99',
    fileName: 'tafel.jpg',
    kind: 'img',
    dataUrl: 'data:image/jpeg;base64,AAAA',
    sizeBytes: 4,
    createdAt: 1000,
    lastAccessedAt: 1000,
  });

  const genBefore = getStorageGeneration();

  // Execute logout privacy wipe
  const result = await env.runLogoutWipe();

  // 1. Storage write generation incremented (blocks any in-flight async writes)
  assert.ok(result.generation > genBefore);

  // 2. All personal session tokens removed from Secure Storage & memory
  assert.equal(env.secureDisk.has(SECURE_KEYS.TOKEN_LIVE), false);
  assert.equal(env.secureDisk.has(SECURE_KEYS.TOKEN_MOCK), false);
  assert.equal(env.secureStore.getItemSync(SECURE_KEYS.TOKEN_LIVE), null);
  assert.equal(env.secureStore.getItemSync(SECURE_KEYS.TOKEN_MOCK), null);
  // Device-level HS gateway token remains intact
  assert.equal(env.secureDisk.get(SECURE_KEYS.ACCESS_TOKEN), 'hs-gateway-token');

  // 3. Entire local database wiped (User B sees zero chats, messages, outbox, overrides, media)
  assert.equal(await env.db.loadSnapshot(userAScope), null);
  assert.deepEqual(await env.db.loadOutbox(userAScope), []);
  assert.deepEqual(await env.db.loadCommands(userAScope), []);
  assert.equal(await env.db.loadOverrides(userAScope, 'pins'), null);
  assert.deepEqual(await env.db.listMediaBlobs(), []);
  assert.equal(env.nativeMediaWiped, true);

  // 4. All user-scoped KV entries removed
  assert.equal(env.kvDisk.has(KV_USER_KEYS.DISPLAY_NAME), false);
  assert.equal(env.kvDisk.has(KV_USER_KEYS.MUTED_CHANNELS), false);
  assert.equal(env.kvDisk.has(KV_USER_KEYS.ROLE_SIMULATION), false);
  assert.equal(env.kvDisk.has(`${KV_USER_KEYS.DRAFTS_PREFIX}${userAScope}`), false);
  assert.equal(env.kvDisk.has(`${KV_USER_KEYS.LAST_CHANNEL_PREFIX}${userAScope}`), false);
  assert.equal(env.kvDisk.has(`${KV_USER_KEYS.HELP_COOLDOWN_PREFIX}live:jaehit00`), false);

  // 5. Device settings remain intact after logout
  assert.equal(env.kvDisk.has(KV_DEVICE_KEYS.SETTINGS), true);
  assert.equal(env.kvDisk.has(KV_DEVICE_KEYS.SEMESTER_CONFIG), true);
  assert.equal(env.kvDisk.has(KV_DEVICE_KEYS.SERVER_MODE), true);
  assert.equal(env.kvDisk.has('hse_chat_mock_db_v2'), true);
});

test('key classification distinguishes user/legacy keys from device settings', () => {
  assert.equal(isUserScopedOrLegacyKvKey(KV_DEVICE_KEYS.SETTINGS), false);
  assert.equal(isUserScopedOrLegacyKvKey(KV_DEVICE_KEYS.SEMESTER_CONFIG), false);
  assert.equal(isUserScopedOrLegacyKvKey(KV_DEVICE_KEYS.SERVER_MODE), false);
  assert.equal(isUserScopedOrLegacyKvKey('hse_chat_mock_db_v2'), false);

  assert.equal(isUserScopedOrLegacyKvKey(`${KV_USER_KEYS.DRAFTS_PREFIX}live::jaehit00`), true);
  assert.equal(isUserScopedOrLegacyKvKey(`${KV_USER_KEYS.LAST_CHANNEL_PREFIX}live::jaehit00`), true);
  assert.equal(isUserScopedOrLegacyKvKey(KV_USER_KEYS.MUTED_CHANNELS), true);
  assert.equal(isUserScopedOrLegacyKvKey(KV_USER_KEYS.DISPLAY_NAME), true);
  assert.equal(isUserScopedOrLegacyKvKey(LEGACY_KEYS.DRAFTS_V1), true);
  assert.equal(isUserScopedOrLegacyKvKey(`${LEGACY_KEYS.CHAT_CACHE_PREFIX}live::jaehit00`), true);
  assert.equal(isUserScopedOrLegacyKvKey(SECURE_KEYS.TOKEN_LIVE), true);
});
