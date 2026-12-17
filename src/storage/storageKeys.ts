import type { ServerMode } from '../api/mockServer';

/**
 * Central registry of all local persistence keys in HEy! Chat.
 * See `docs/ADR_003/ADR-003.md` and `docs/STORAGE_ARCHITECTURE.md` for storage tier rules.
 */

/** Tier 1: Sensitive tokens — stored EXCLUSIVELY in Secure Storage (Keychain / Keystore / Web Secure Store). */
export const SECURE_KEYS = {
  TOKEN_LIVE: 'token_live',
  TOKEN_BACKUP: 'token_backup',
  TOKEN_MOCK: 'token_mock',
  ACCESS_TOKEN: 'hse_chat_access_token',
} as const;

export type SecureStorageKey = (typeof SECURE_KEYS)[keyof typeof SECURE_KEYS];

export const ALL_SESSION_TOKEN_KEYS: readonly SecureStorageKey[] = [
  SECURE_KEYS.TOKEN_LIVE,
  SECURE_KEYS.TOKEN_BACKUP,
  SECURE_KEYS.TOKEN_MOCK,
];

export const ALL_SECURE_KEYS: readonly SecureStorageKey[] = [
  ...ALL_SESSION_TOKEN_KEYS,
  SECURE_KEYS.ACCESS_TOKEN,
];

export function getSessionTokenKey(mode: ServerMode): SecureStorageKey {
  if (mode === 'mock') return SECURE_KEYS.TOKEN_MOCK;
  if (mode === 'backup') return SECURE_KEYS.TOKEN_BACKUP;
  return SECURE_KEYS.TOKEN_LIVE;
}

/** Tier 2a: Device-level Key-Value preferences (preserved across logout). */
export const KV_DEVICE_KEYS = {
  SETTINGS: 'hey_settings',
  SEMESTER_CONFIG: 'hey_semester_config_v1',
  SERVER_MODE: 'hse_chat_server_mode',
  LEGACY_MOCK_MODE: 'hse_chat_use_mock',
  SIMULATE_OFFLINE: 'hse_chat_simulate_offline',
  ONBOARDED: 'onboarded',
  ONBOARDING_DONE: 'obDone',
  REMEMBER_SESSION: 'remember',
} as const;

/** Tier 2b: User-scoped Key-Value state (MUST be wiped on logout). */
export const KV_USER_KEYS = {
  USER_ID: 'userId',
  DISPLAY_NAME: 'displayName',
  ROLE_SIMULATION: 'hey_user_role_sim',
  MUTED_CHANNELS: 'hey_muted_channels_v1',
  MODULE_FACULTIES: 'hey_chat_module_faculties_v1',
  DRAFTS_PREFIX: 'hey_chat_drafts_v2::',
  LAST_CHANNEL_PREFIX: 'hey_last_channel_',
  HELP_COOLDOWN_PREFIX: 'hey_help_cooldown_v1:',
} as const;

/** Legacy keys migrated away from Key-Value storage (cleaned on startup and logout). */
export const LEGACY_KEYS = {
  TOKEN: 'token',
  USER_ROLE: 'hey_user_role',
  DRAFTS_V1: 'hey_chat_drafts_v1',
  CHAT_CACHE_PREFIX: 'hey_chat_cache_v2::',
  OUTBOX_PREFIX: 'hey_chat_outbox_v2::',
  CMD_QUEUE_PREFIX: 'hey_chat_cmd_queue_v1::',
  PIN_OVERRIDES: 'hey_chat_pin_overrides_v1',
  REACTION_OVERRIDES: 'hey_chat_reaction_overrides_v1',
  DELETED_OVERRIDES: 'hey_chat_deleted_overrides_v1',
  MEDIA_INDEX: 'hey_chat_media_index_v2',
  MEDIA_BLOB_PREFIX: 'hey_chat_media_blob_v2::',
} as const;

/**
 * Returns true for any Key-Value key containing user-specific data or legacy chat/token remnants
 * that must be deleted on logout. Device settings (`KV_DEVICE_KEYS`) and the dev mock server DB
 * (`hse_chat_mock_db_v2`) intentionally return false.
 */
export function isUserScopedOrLegacyKvKey(key: string): boolean {
  if (
    key === KV_USER_KEYS.DISPLAY_NAME ||
    key === KV_USER_KEYS.ROLE_SIMULATION ||
    key === KV_USER_KEYS.MUTED_CHANNELS ||
    key === KV_USER_KEYS.MODULE_FACULTIES ||
    key === LEGACY_KEYS.TOKEN ||
    key === LEGACY_KEYS.USER_ROLE ||
    key === LEGACY_KEYS.DRAFTS_V1 ||
    key === LEGACY_KEYS.PIN_OVERRIDES ||
    key === LEGACY_KEYS.REACTION_OVERRIDES ||
    key === LEGACY_KEYS.DELETED_OVERRIDES ||
    key === LEGACY_KEYS.MEDIA_INDEX ||
    (ALL_SESSION_TOKEN_KEYS as readonly string[]).includes(key)
  ) {
    return true;
  }

  return (
    key.startsWith(KV_USER_KEYS.DRAFTS_PREFIX) ||
    key.startsWith(KV_USER_KEYS.LAST_CHANNEL_PREFIX) ||
    key.startsWith(KV_USER_KEYS.HELP_COOLDOWN_PREFIX) ||
    key.startsWith(LEGACY_KEYS.CHAT_CACHE_PREFIX) ||
    key.startsWith(LEGACY_KEYS.OUTBOX_PREFIX) ||
    key.startsWith(LEGACY_KEYS.CMD_QUEUE_PREFIX) ||
    key.startsWith(LEGACY_KEYS.MEDIA_BLOB_PREFIX)
  );
}
