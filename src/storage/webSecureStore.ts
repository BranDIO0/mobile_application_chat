/**
 * Web Secure Storage adapter (ADR-003):
 * - NEVER writes tokens to `window.localStorage`.
 * - Non-persistent tokens (`persistent = false`) are kept in `window.sessionStorage`
 *   (automatically cleared when the browser tab closes).
 * - Persistent tokens (`persistent = true`) are encrypted via Web Crypto (`AES-GCM`)
 *   with a non-extractable `CryptoKey` stored in a dedicated IndexedDB (`hey_secure_keystore`),
 *   falling back to `sessionStorage` on insecure HTTP origins where `crypto.subtle` is unavailable.
 */

const KEYSTORE_DB_NAME = 'hey_secure_keystore';
const KEYSTORE_DB_VERSION = 1;
const KEYS_STORE = 'keys';
const SECRETS_STORE = 'secrets';
const MASTER_KEY_ID = 'master_aes_gcm';
const SESSION_PREFIX = 'hey_sec_sess::';

interface EncryptedSecretRecord {
  key: string;
  iv: number[];
  ciphertext: number[];
}

function hasSessionStorage(): boolean {
  return typeof window !== 'undefined' && typeof window.sessionStorage !== 'undefined';
}

function hasWebCryptoAndIdb(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.indexedDB !== 'undefined' &&
    typeof window.crypto !== 'undefined' &&
    typeof window.crypto.subtle !== 'undefined'
  );
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openKeystoreDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    const req = window.indexedDB.open(KEYSTORE_DB_NAME, KEYSTORE_DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(KEYS_STORE)) {
        db.createObjectStore(KEYS_STORE);
      }
      if (!db.objectStoreNames.contains(SECRETS_STORE)) {
        db.createObjectStore(SECRETS_STORE, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error ?? new Error('Failed to open secure keystore DB'));
    };
  });
  return dbPromise;
}

function idbRequest<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB request failed'));
  });
}

async function getOrCreateMasterKey(db: IDBDatabase): Promise<CryptoKey> {
  const readTx = db.transaction(KEYS_STORE, 'readonly');
  const existing = (await idbRequest(
    readTx.objectStore(KEYS_STORE).get(MASTER_KEY_ID),
  )) as CryptoKey | undefined;
  if (existing) return existing;

  const generated = await window.crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    false, // non-extractable
    ['encrypt', 'decrypt'],
  );
  const writeTx = db.transaction(KEYS_STORE, 'readwrite');
  await idbRequest(writeTx.objectStore(KEYS_STORE).put(generated, MASTER_KEY_ID));
  return generated;
}

export async function getWebSecureItem(key: string): Promise<string | null> {
  if (hasSessionStorage()) {
    try {
      const sess = window.sessionStorage.getItem(`${SESSION_PREFIX}${key}`);
      if (sess !== null) return sess;
    } catch {
      // ignore sessionStorage errors
    }
  }
  if (!hasWebCryptoAndIdb()) return null;
  try {
    const db = await openKeystoreDb();
    const tx = db.transaction(SECRETS_STORE, 'readonly');
    const record = (await idbRequest(
      tx.objectStore(SECRETS_STORE).get(key),
    )) as EncryptedSecretRecord | undefined;
    if (!record) return null;

    const masterKey = await getOrCreateMasterKey(db);
    const iv = new Uint8Array(record.iv);
    const data = new Uint8Array(record.ciphertext);
    const plainBuf = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      masterKey,
      data,
    );
    return new TextDecoder().decode(plainBuf);
  } catch {
    return null;
  }
}

export async function setWebSecureItem(
  key: string,
  value: string,
  persistent = true,
): Promise<void> {
  if (!persistent || !hasWebCryptoAndIdb()) {
    if (hasSessionStorage()) {
      try {
        window.sessionStorage.setItem(`${SESSION_PREFIX}${key}`, value);
      } catch {
        // ignore quota errors
      }
    }
    if (hasWebCryptoAndIdb()) {
      await removeFromKeystoreDb(key);
    }
    return;
  }

  // Persistent encrypted storage in dedicated IndexedDB keystore
  if (hasSessionStorage()) {
    try {
      window.sessionStorage.removeItem(`${SESSION_PREFIX}${key}`);
    } catch {
      // ignore
    }
  }
  try {
    const db = await openKeystoreDb();
    const masterKey = await getOrCreateMasterKey(db);
    const iv = window.crypto.getRandomValues(new Uint8Array(12));
    const encoded = new TextEncoder().encode(value);
    const cipherBuf = await window.crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      masterKey,
      encoded,
    );
    const record: EncryptedSecretRecord = {
      key,
      iv: Array.from(iv),
      ciphertext: Array.from(new Uint8Array(cipherBuf)),
    };
    const tx = db.transaction(SECRETS_STORE, 'readwrite');
    await idbRequest(tx.objectStore(SECRETS_STORE).put(record));
  } catch {
    // Fallback to sessionStorage rather than ever writing to localStorage
    if (hasSessionStorage()) {
      try {
        window.sessionStorage.setItem(`${SESSION_PREFIX}${key}`, value);
      } catch {
        // ignore
      }
    }
  }
}

async function removeFromKeystoreDb(key: string): Promise<void> {
  if (!hasWebCryptoAndIdb()) return;
  try {
    const db = await openKeystoreDb();
    const tx = db.transaction(SECRETS_STORE, 'readwrite');
    await idbRequest(tx.objectStore(SECRETS_STORE).delete(key));
  } catch {
    // ignore
  }
}

export async function removeWebSecureItem(key: string): Promise<void> {
  if (hasSessionStorage()) {
    try {
      window.sessionStorage.removeItem(`${SESSION_PREFIX}${key}`);
    } catch {
      // ignore
    }
  }
  await removeFromKeystoreDb(key);
}
