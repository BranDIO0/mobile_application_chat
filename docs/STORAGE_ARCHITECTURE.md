# Lokale Speicher-Architektur (Bestandsaufnahme & Zuordnung)

Diese Dokumentation ergänzt [ADR-003](./ADR_003/ADR-003.md) und bildet die verbindliche Bestandsaufnahme aller lokal gespeicherten Daten in **HEy! Chat** (AC 1–AC 4). Alle Schlüssel-Konstanten sind zentral in [`src/storage/storageKeys.ts`](../src/storage/storageKeys.ts) definiert.

---

## 1. Zuordnung der Speichertypen

| Datenart | Schlüssel / Tabelle | Speichertyp (Nativ / Web) | Scope | Beim Logout |
| :--- | :--- | :--- | :--- | :--- |
| **Session-Tokens (Login / Register)** | `token_live`, `token_backup`, `token_mock` | **Secure Storage** (`expo-secure-store` / Web Crypto + IDB Keystore bzw. `sessionStorage`) | Nutzer / Server | **Vollständig gelöscht** |
| **API-Gateway-Token (`X-Access-Token`)** | `hse_chat_access_token` | **Secure Storage** (`expo-secure-store` / Web Crypto + IDB Keystore) | Gerät (HS-Gateway) | Bleibt erhalten |
| **Barrierefreiheit & App-Einstellungen** | `hey_settings` (`highContrast`, `fontSizeScale`, `showTabLabels`, `reducedMotion`, `contextualHelp`) | **Key-Value** (`AsyncStorage` / `localStorage`) | Gerät | Bleibt erhalten |
| **Semester- & Server-Einstellungen** | `hey_semester_config_v1`, `hse_chat_server_mode`, `hse_chat_simulate_offline`, `remember`, `onboarded`, `obDone` | **Key-Value** (`AsyncStorage` / `localStorage`) | Gerät | Bleibt erhalten |
| **Nachrichten-Entwürfe** | `hey_chat_drafts_v2::<scope>` | **Key-Value** (`AsyncStorage` / `localStorage`) | Nutzer / Server | **Vollständig gelöscht** |
| **Zuletzt geöffneter Chat** | `hey_last_channel_<scope>` | **Key-Value** (`AsyncStorage` / `localStorage`) | Nutzer / Server | **Vollständig gelöscht** |
| **Stummgeschaltete Räume & Nutzer-UI** | `hey_muted_channels_v1`, `hey_chat_module_faculties_v1`, `hey_user_role_sim`, `displayName`, `hey_help_cooldown_v1:<scope>` | **Key-Value** (`AsyncStorage` / `localStorage`) | Nutzer | **Vollständig gelöscht** |
| **Chatliste (Metadaten)** | Tabelle/Store `chats` | **Lokale DB** (`expo-sqlite` / `IndexedDB`) | Nutzer / Server | **Vollständig gelöscht** |
| **Nachrichtenverläufe je Chat** | Tabelle/Store `messages` | **Lokale DB** (`expo-sqlite` / `IndexedDB`) | Nutzer / Server | **Vollständig gelöscht** |
| **Module, Einladungen & Profile (Cache)** | Tabelle/Store `meta_snapshots` | **Lokale DB** (`expo-sqlite` / `IndexedDB`) | Nutzer / Server | **Vollständig gelöscht** |
| **Offline-Ausgangs-Queue** | Tabelle/Store `outbox_queue` | **Lokale DB** (`expo-sqlite` / `IndexedDB`) | Nutzer / Server | **Vollständig gelöscht** |
| **Offline-Steuerbefehle (Pins/Reaktionen/Löschen)** | Tabelle/Store `command_queue` | **Lokale DB** (`expo-sqlite` / `IndexedDB`) | Nutzer / Server | **Vollständig gelöscht** |
| **Lokale Nachrichten-Overrides** | Tabelle/Store `message_overrides` (`pins`, `reactions`, `deleted`) | **Lokale DB** (`expo-sqlite` / `IndexedDB`) | Nutzer / Server | **Vollständig gelöscht** |
| **Medien-Cache (Bilder / PDFs)** | Nativ: `FileSystem.cacheDirectory/hey_media_cache/` + `hey_chat_media_index_v2`<br>Web: IndexedDB Store `media_blobs` | **FileSystem (nativ)** / **IndexedDB (Web)** | Gerät / Sitzung | **Vollständig gelöscht** |
| **Mock-Server-Datenbank (nur Demo-Modus)** | `hse_chat_mock_db_v2` | **Key-Value** (simuliert entfernten Server) | Dev / Demo | Bleibt (Server-Simulation) |

---

## 2. Migrierte Alt-Schlüssel (Legacy Cleanup)

Beim App-Start und beim Logout werden historische Schlüssel aus früheren App-Versionen automatisch migriert bzw. entfernt:
- **Alt-Tokens im KV-Speicher:** `token`, `token_live`, `token_backup`, `token_mock`, `hse_chat_access_token` → werden einmalig in den Secure Storage übertragen und aus `localStorage`/`AsyncStorage` gelöscht.
- **Alt-Chat-Cache & Alt-Queues im KV-Speicher:** `hey_chat_cache_v2::*`, `hey_chat_outbox_v2::*`, `hey_chat_cmd_queue_v1::*` → offene Outbox-/Command-Einträge werden in SQLite/IndexedDB übernommen, danach werden alle Alt-Keys gelöscht.
- **Alt-Overrides & globale Entwürfe:** `hey_chat_drafts_v1`, `hey_chat_pin_overrides_v1`, `hey_chat_reaction_overrides_v1`, `hey_chat_deleted_overrides_v1`, `hey_user_role`, `hey_chat_media_blob_v2::*`.

---

## 3. Verifikation (AC 4)

- **Automatisiert:** `npm run test:storage` prüft Speichertrennung, Neustart-Persistenz, vollständigen Logout-Wipe und Schutz vor In-Flight-Race-Conditions.
- **Manuell im Browser (DevTools → Application):**
  - *Local Storage:* Nur Einstellungen, Entwürfe (`hey_chat_drafts_v2::*`) und `hey_last_channel_*` — **keine** Tokens und **keine** Chat-JSON-Blobs.
  - *IndexedDB → `hey_chat_cache_db`:* `chats`, `messages`, `meta_snapshots`, `outbox_queue`, `command_queue`, `message_overrides`, `media_blobs`.
  - *IndexedDB → `hey_secure_keystore` / Session Storage:* Verschlüsselte bzw. sitzungsgebundene Tokens.
  - *Nach Logout:* Keine Session-Tokens im Secure Storage, alle Stores in `hey_chat_cache_db` leer, Entwürfe/LastChannel/Muted aus Local Storage entfernt, Barrierefreiheits-Einstellungen weiterhin aktiv.
