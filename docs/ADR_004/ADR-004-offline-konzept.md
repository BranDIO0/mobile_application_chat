# ADR-004: Offline-Konzept – Warteschlange, Resilienz, Deduplizierung & Logout-Verhalten

**Status:** AKZEPTIERT  
**Kurs:** Mobile Applications & User Experience  
**Team:** Jan Ehrler, Asinas Esber, Celine Hidiroglu, Niklas Plecevic  
**Baut auf:** [ADR-001](../ADR_001/ADR-001.md) (React Native / Expo), [ADR-002 (v2)](../ADR_002/ADR-002-v2-state-management-concept.md) (3-Schichten-State-Management) und [ADR-003](../ADR_003/ADR-003.md) (Lokale Speicher-Architektur & Datenschutz beim Logout)

---

## 1. Kontext & Problemstellung

Studierende und Dozierende nutzen **HEy! Chat** im Hochschulalltag häufig unter instabilen Netzbedingungen (Hörsaal-WLAN, Wechsel zwischen WLAN und Mobilfunk, Tiefgarage, Bahn). Gleichzeitig gibt die vorgegebene Hochschul-Backend-API klare technische Rahmenbedingungen vor:

- **Reine HTTP-REST-Schnittstelle:** Es gibt keine WebSockets, keine Push-Kanäle und keine serverseitige Offline-Warteschlange – neue Nachrichten müssen per Polling (`getmessages`) abgerufen und per `postmessage` gesendet werden.
- **Kein serverseitiger Idempotency-Key:** Der Server vergibt Nachrichten-IDs erst beim Eintreffen eines `postmessage`-Requests und prüft keine clientseitigen Wiederholungs-Tokens.
- **Plattformübergreifender Betrieb:** Die Offline-Logik muss identisch auf **iOS/Android (Expo Go)** und im **Browser (`react-native-web`)** funktionieren – inklusive App-Neustart und datenschutzkonformem Logout auf gemeinsam genutzten Geräten.

Ohne ein strukturiertes Offline-Konzept gehen Nachrichten bei Funklöchern verloren, parallele Polls überlasten bei Störungen das Netz und Endgeräte, oder wiederholt gesendete Nachrichten erscheinen doppelt im Verlauf.

---

## 2. Betrachtete Optionen & Bewertung

| Kriterium | Option A: Nur Fehlermeldung bei fehlender Verbindung | Option B: Persistierte FIFO-Outbox + adaptives Polling mit Exponential Backoff | Option C: Externe Offline-Sync-Engine (z. B. WatermelonDB / PouchDB) |
| :--- | :---: | :---: | :---: |
| Nutzererlebnis bei Funklöchern | Ungenügend (Nachrichten gehen verloren / blockiert) | **Sehr hoch** (sofortiges Schreiben, lokaler Verlauf lesbar, automatischer Nachversand) | Sehr hoch |
| Kompatibilität mit HSE-REST-API | Hoch | **Sehr hoch** (direkt auf `getmessages`/`postmessage` zugeschnitten) | Gering (erfordert Sync-Endpunkt am Server) |
| Expo-Go- & Web-Kompatibilität | Hoch | **Sehr hoch** (`expo-network`, `expo-sqlite` + Browser-`IndexedDB`) | Gering (native Plugins / hoher Overhead) |
| Schutz vor Duplikaten & Datenlecks | Mittel | **Hoch** (Client-Signaturabgleich + Logout-Wipe-Generation) | Sehr hoch |
| Wartbarkeit im Kursprojekt | Hoch | **Hoch** (klar getrennte Hooks & DB-Treiber) | Niedrig |

---

## 3. Entscheidung

Wir entscheiden uns für **Option B**: ein leichtgewichtiges, vollständig im Client gekapseltes **Offline- & Resilienz-Konzept**, das auf der lokalen Datenbank aus [ADR-003](../ADR_003/ADR-003.md) aufsetzt und alle Offline-Abläufe zentral in der Server-State-Schicht (`src/hooks/chat/`) steuert.

### 3.1 Offline-Erkennung & Verbindungszustand
- **Netzwerkstatus (`src/hooks/chat/useNetworkReachability.ts`):**
  - **Web:** Lauscht auf `window`-Events (`online` / `offline`) und liest initial `navigator.onLine`.
  - **Nativ (iOS/Android / Expo Go):** Nutzt `expo-network` (`getNetworkStateAsync()` + `addNetworkStateListener`) und wertet sowohl `isConnected` als auch `isInternetReachable` aus.
- **Vorder-/Hintergrund & Simulation (`src/hooks/chat/useConnectionState.ts`):**
  - Überwacht `React Native AppState` (nativ) bzw. `document.hidden` / `visibilitychange` (Web), um Polling im Hintergrund akkuschonend zu pausieren (`pollingMode: 'paused'`).
  - Unterstützt eine umschaltbare **Offline-Simulation** (`hse_chat_simulate_offline` in den Einstellungen) für reproduzierbare Tests und Live-Demonstrationen.
- **Transparenz für Nutzer (`src/components/layout/ConnectionBanner.tsx`):**
  - Zeigt bei Verbindungsverlust oder Backoff ein klares Statusbanner (Anzahl wartender Nachrichten, Countdown bis zum nächsten Versuch, Button **„Prüfen“** bzw. **„Online gehen“**).
  - Nach Rückkehr der Verbindung signalisiert ein grünes Sync-Banner das automatische Abarbeiten der Warteschlange.

### 3.2 Warteschlange (Offline-Outbox & Offline-Steuerbefehle)
Alle Schreibaktionen, die offline oder aufgrund eines transienten Netzwerkfehlers nicht sofort zugestellt werden können, landen in **zwei persistierten FIFO-Warteschlangen** (aufsteigend sortiert nach `createdAt`):

1. **Nachrichten-Outbox (`outbox_queue` / `QueuedOutboxRecord` in `src/hooks/chat/useMessageActions.ts`):**
   - Speichert Textnachrichten, Antworten (`replyTo`), Wichtig-Markierungen (`important`) sowie Datei-, Bild- und Sprachanhänge inkl. fertigem `payload` (`{ text, photo, file, important }`) und eindeutiger `tempId`.
2. **Offline-Steuerbefehle (`command_queue` / `QueuedCommandRecord` in `src/utils/offlineCommandQueue.ts`):**
   - Speichert Protokoll-Befehle für Pin-Änderungen (`[PIN_TOGGLE::...]`), Reaktionen (`[REACT::...]`) und Löschungen (`[MSG_DELETE::...]`), während lokale Overrides (`message_overrides`) die Änderung im UI sofort sichtbar machen.

**Automatisches Nachsenden (`flushOutboxQueue`):**
- Sobald `isOffline === false`, eine gültige Session aktiv ist (`token && isSessionReady`) und Einträge vorliegen, startet der automatische Flush.
- Ein Re-Entry-Lock (`flushingOutboxRef`) stellt sicher, dass niemals zwei Flush-Durchläufe parallel laufen.
- Die Einträge werden strikt **sequenziell in FIFO-Reihenfolge** gesendet (zuerst `command_queue`, danach `outbox_queue`).
- Bricht das Netz während des Flushes erneut ab (`isNetworkOrOfflineError(err)` oder `navigator.onLine === false`), wird der aktuelle Eintrag wieder auf `queued` zurückgesetzt und die Schleife sauber abgebrochen (`break`), sodass die Reihenfolge erhalten bleibt.
- Bei fachlichen Serverfehlern (z. B. ungültiger Parameter / HTTP 4xx) wird der Eintrag aus der Queue entfernt und auf `failed` gesetzt, damit er nachfolgende Nachrichten nicht dauerhaft blockiert.
- Nach erfolgreichem Versand stößt `pollMessagesNow()` sofort einen Abgleich mit dem Server an und informiert per Toast über die nachgesendeten Nachrichten.

### 3.3 Speicherung & Neustart-Persistenz
Die Speicherung folgt strikt **Schicht 3 (Lokale Datenbank)** aus [ADR-003](../ADR_003/ADR-003.md) und [STORAGE_ARCHITECTURE.md](../STORAGE_ARCHITECTURE.md) (`src/storage/chatDb.ts`, `src/utils/chatStorage.ts`):

- **Nativ (iOS/Android):** `expo-sqlite` (`hey_chat_cache.db`) mit normalisierten Tabellen und Transaktionen.
- **Web:** Browser-`IndexedDB` (`hey_chat_cache_db`) – umgeht das 5-MB-Limit von `localStorage`.
- **Fallback & Tests:** In-Memory-Treiber (`createMemoryChatDbDriver()`).
- **Persistierte Offline-Daten:** `chats`, `messages` (gecappt auf die letzten 120 Nachrichten je Raum in `sanitizeChannelsForDb`, große Inline-Data-URLs `> 250 KB` werden separat im Medien-Cache gehalten), `meta_snapshots`, `outbox_queue`, `command_queue`, `message_overrides` sowie `media_blobs` / nativer `cacheDirectory`-Medien-Cache (LRU/TTL: max. 25 Dateien, 15 MB, 14 Tage).
- **Konto- & Server-Isolation:** Sämtliche Einträge sind über `scopeKey` (`${serverMode}::${userId}`) getrennt, sodass z. B. Mockup- und Live-Daten niemals vermischt werden.
- **Hydration beim App-Start (`src/hooks/useChat.ts`):** Beim Start werden Cache-Snapshot, `outbox_queue` und Overrides parallel geladen; offene Outbox-Einträge werden den jeweiligen Räumen sofort wieder als `queued`-Nachrichten angehängt, sodass Offline-Nachrichten einen App-Neustart vollständig überleben. Historische KV-Einträge aus älteren Versionen werden einmalig automatisch über `migrateLegacyChatKvToDb()` übernommen.

### 3.4 Wiederholversuche mit Exponential Backoff & adaptivem Polling
Um Server und Akku bei Störungen nicht zu überlasten, kombiniert `src/hooks/chat/useChatPolling.ts` **nicht-überlappendes Polling** mit **Exponential Backoff**:

- **Kein Request-Overlap:** Statt `setInterval` wird der nächste Poll-Timer erst im `finally`-Block per `setTimeout` geplant, nachdem der laufende Request abgeschlossen ist (zusätzlich abgesichert durch `inFlight`).
- **Adaptive Basisintervalle (`src/hooks/chat/chatHelpers.ts`):**
  - Offener Chat (`screen === 'chat'`): **`2,5 s`** (`CHAT_POLL_INTERVAL_MS = 2500`)
  - Chatliste / andere Screens: **`10 s`** (`LIST_POLL_INTERVAL_MS = 10000`)
  - App im Hintergrund oder Offline: **Polling pausiert vollständig**
- **Exponential Backoff bei Fehlern (`computeBackoffDelayMs`):**
  - Formel: `min(30 000 ms, baseMs * 2^min(consecutiveErrors, 4))` (`MAX_BACKOFF_INTERVAL_MS = 30000`)
  - Offener Chat: `2,5 s` → `5 s` → `10 s` → `20 s` → **`30 s` (Cap)**
  - Raumliste: `10 s` → `20 s` → **`30 s` (Cap)**
- **Sofortiger Reset:** Sobald ein Poll wieder erfolgreich ist, das OS/Browser-Netzwerk wieder online meldet (`onBecameOnline`) oder der Nutzer im `<ConnectionBanner />` auf **„Prüfen“** tippt (`retryConnectionNow`), wird `consecutivePollErrors` auf `0` zurückgesetzt und sofort synchronisiert.
- **Fehlerklassifizierung (`isNetworkOrOfflineError`):**
  - *Transiente Netz-/Offline-Fehler* → automatische Wiederholung nach Rückkehr der Verbindung bzw. per Backoff (`queued`).
  - *Permanente Server-/Validierungsfehler* → kein Endlos-Retry; Nachricht erhält Status `failed` mit manuellem **1-Tap-Retry** (`retryMessage`).

### 3.5 Sendestatus-Lebenszyklus (`MsgDeliveryStatus`)
Eigene Nachrichten (`from === 'self'`) zeigen über `src/components/chat/MessageStatusBadge.tsx` jederzeit transparent ihren aktuellen Zustellstatus an:

| Status | Anzeige in der UI | Bedeutung |
| :--- | :--- | :--- |
| `queued` | Gelbe Pill mit Uhr-Icon (*„In Schleife“*) | Offline oder nach Netzwerkfehler lokal in `outbox_queue` gespeichert; wird automatisch nachgesendet. |
| `sending` | `ActivityIndicator` + *„Senden…“* | HTTP-`postmessage`-Request läuft aktuell. |
| `sent` | Einzelnes Häkchen (`✓`) | Server hat `postmessage` angenommen; Bestätigung über den nächsten `getmessages`-Poll steht noch aus. |
| `synced` | Doppeltes Häkchen (`✓✓`) | Nachricht wurde per `getmessages` mit echter numerischer Server-ID bestätigt. |
| `failed` | Rote Pill (*„Fehler · Erneut“* + Retry-Icon) | Nicht-transiente Fehlermeldung vom Server; Antippen startet `retryMessage()` mit dem gespeicherten `rawPayload`. |

```mermaid
stateDiagram-v2
    [*] --> queued : Offline verfasst
    [*] --> sending : Online gesendet
    queued --> sending : Verbindung aktiv (flushOutboxQueue)
    sending --> queued : Netzwerkfehler (isNetworkOrOfflineError)
    sending --> sent : postmessage OK (HTTP 200)
    sending --> failed : Server-/Validierungsfehler
    failed --> sending : 1-Tap-Retry (online)
    failed --> queued : 1-Tap-Retry (offline)
    sent --> synced : Durch getmessages-Poll bestätigt
    synced --> [*]
```

### 3.6 Doppelte Nachrichten vermeiden (Deduplizierung)
Da die Server-API keine Client-IDs zurückgibt, verhindern fünf ineinandergreifende Mechanismen doppelte Einträge im Chatverlauf:

1. **Temporäre Client-IDs (`clientTempId`):** Optimistische Nachrichten erhalten eine eindeutige lokale ID (`temp-<timestamp>-<rand>` bzw. `temp-file-...`) und werden bei der Ermittlung der höchsten Server-ID (`getHighestServerMessageId`) strikt ignoriert.
2. **Inkrementelles `fromid`-Polling:** `highestIdByRoomRef` merkt sich pro Raum die höchste bestätigte numerische Server-ID und sendet sie als `fromid` an `getmessages`, sodass bereits bestätigte Nachrichten gar nicht erneut übertragen werden.
3. **Server-ID-Map in `mergeRoomMessages()` (`src/hooks/chat/chatHelpers.ts`):** Alle bestätigten Server-Nachrichten werden in einer `Map<string, Msg>` (`confirmedById`) nach ihrer numerischen Server-ID zusammengeführt. Selbst bei wiederholter Auslieferung derselben Server-ID entsteht kein Duplikat.
4. **Optimistic Reconciliation per Signaturvergleich (`isSameMsgSignature`):** Sobald eine eigene Nachricht (`from === 'self'`) per `getmessages` vom Server zurückkommt, sucht `mergeRoomMessages()` die passende lokale optimistische Nachricht im Status `sending`, `sent` oder `queued` anhand von `(text, file?.name, replyTo?.msgId, forwarded)` und ersetzt sie nahtlos durch die bestätigte `synced`-Nachricht.
5. **Schutz vor Doppel-Enqueue & Doppel-Flush:**
   - `flushingOutboxRef` verhindert paralleles Abarbeiten derselben Outbox.
   - `enqueueOutboxMessage` dedupliziert vor dem Speichern nach `tempId`.
   - Bei der App-Start-Hydration in `useChat.ts` filtert `existingTempIds` bereits im Snapshot enthaltene Outbox-Einträge heraus.

### 3.7 Verhalten beim Logout
Beim Abmelden (`logout`) oder Löschen des Kontos (`deleteAccount`) greift der deterministische Privacy-Wipe aus [ADR-003](../ADR_003/ADR-003.md) (`wipeLocalCacheOnLogout()` → `src/storage/logoutWipeCore.ts`):

1. **Write-Generation hochzählen (`bumpStorageGeneration()`):** Alle laufenden oder verzögerten asynchronen Schreiboperationen (`saveChatDbSnapshotGuarded`, `putOutboxItemGuarded`, `enqueueCommandGuarded`) prüfen die Generation und werden bei Abweichung sofort verworfen (kein verspätetes Zurückschreiben nach dem Logout).
2. **In-Memory-State leeren:** `outboxQueue`, `channels`, `drafts`, Overrides und `highestIdByRoomRef` werden sofort zurückgesetzt.
3. **Persistente Offline-Daten löschen:** Alle persönlichen Session-Tokens (Secure Storage), sämtliche Tabellen/Stores der lokalen Datenbank (`outbox_queue`, `command_queue`, `chats`, `messages`, `meta_snapshots`, `message_overrides`, `media_blobs`), nutzerbezogene KV-Keys (Entwürfe, zuletzt geöffneter Chat, stummgeschaltete Räume) sowie der native Medien-Cache werden vollständig entfernt.
4. **Bewusste Entscheidung zu ungesendeten Offline-Nachrichten:** Aus Datenschutzgründen (Shared-Device-Tauglichkeit an Hochschulgeräten) werden noch nicht versendete Nachrichten in `outbox_queue` und `command_queue` beim Logout **bewusst verworfen** und nicht für eine spätere Sitzung auf dem Gerät belassen. Der Nutzer erhält eine direkte Rückmeldung (*„Abgemeldet · Lokaler Cache gelöscht“*). Nicht-personenbezogene Geräteeinstellungen (Barrierefreiheit, Semester-Stichtage, Server-Modus) bleiben erhalten.

---

## 4. Architektur-Überblick (Offline-Datenfluss)

```mermaid
flowchart LR
    UI["ChatView / InputBar\n(MessageStatusBadge + ConnectionBanner)"] -->|sendMessage / attachFile| MA["useMessageActions"]
    Net["useNetworkReachability\n(expo-network / navigator.onLine)"] --> Conn["useConnectionState\n(AppState + Backoff + Offline-Sim)"]
    Conn -->|isOffline = false| MA
    Conn -->|Polling-Intervall / Pause| Poll["useChatPolling\n(sequenziell + fromid + Backoff)"]

    MA -->|Offline / Netzfehler| DB[("Lokale DB (ADR-003)\noutbox_queue & command_queue\nSQLite / IndexedDB")]
    DB -->|FIFO flushOutboxQueue| API["chatApi.postMessage"]
    MA -->|Online| API
    API -->|200 OK → pollMessagesNow| Poll
    Poll -->|mergeRoomMessages\nDeduplizierung| State["channels State\n(synced)"]

    Logout["logout / deleteAccount"] -->|bumpStorageGeneration +\nclearAll| DB
```

---

## 5. Konsequenzen, Risiken & Verifikation

### Positive Folgen
- **Unterbrechungsfreie Nutzung im Campus-Alltag:** Bereits geladene Chats bleiben offline lesbar; neue Nachrichten und Anhänge können ohne Datenverlust verfasst und automatisch nachgesendet werden.
- **Netz- & Akkuschonung:** Adaptives Polling (`2,5 s` / `10 s`), Hintergrund-Pause und Exponential Backoff (bis `30 s`) verhindern Request-Stürme bei Server- oder WLAN-Ausfällen.
- **Klares Nutzerfeedback:** Durch `<ConnectionBanner />` und die 5 Zustände in `MessageStatusBadge` ist jederzeit erkennbar, ob eine Nachricht wartet, sendet, angekommen oder fehlgeschlagen ist.
- **Datenschutz garantiert:** Der Generation-geschützte Logout-Wipe verhindert Datenreste auf gemeinsam genutzten Geräten.

### Bekannte Grenzen & Risiken
- **Kein serverseitiger Idempotency-Key:** Bricht die Netzwerkverbindung genau *nachdem* der HSE-Server ein `postmessage` gespeichert hat, aber *bevor* die HTTP-200-Antwort den Client erreicht, stuft der Client den Fehler als transient ein und sendet beim nächsten Flush erneut. Da der Server keine Client-UUID prüft, kann in diesem seltenen Grenzfall ein Duplikat auf Serverseite entstehen. *Mitigation:* Strikt sequenzielles Senden ohne parallele Retries und sofortiges Entfernen aus `outbox_queue` nach HTTP 200.
- **Verlust ungesendeter Outbox-Nachrichten bei manuellem Logout:** Da beim Logout die gesamte lokale Datenbank geleert wird, gehen zu diesem Zeitpunkt noch ungesendete Offline-Nachrichten verloren. *Mögliche Weiterentwicklung:* Vor dem Logout eine zusätzliche Bestätigung anzeigen, falls `outboxQueue.length > 0`.
- **Anhangsgröße im Cache:** Sehr große Base64-Anhänge werden beim Snapshot-Speichern ab `250 KB` aus der Inline-Nachricht ausgelagert und über den separaten Medien-Cache (LRU/TTL) verwaltet.

### Verifikation
- **Automatisiert:** `npm run test:storage` (`tests/storageArchitecture.test.mjs`) prüft Outbox-/Command-Persistenz über Neustarts hinweg, vollständigen Logout-Wipe und Schutz vor In-Flight-Race-Conditions.
- **Manuell (Web & Expo Go):** Über *Einstellungen → Offline-Simulation* (oder Flugmodus) Nachrichten und Pins absetzen, Status `In Schleife` und `<ConnectionBanner />` prüfen, App ggf. neu laden, wieder online gehen und automatischen FIFO-Versand (`✓` → `✓✓`) ohne Duplikate sowie anschließendes Leeren beim Logout verifizieren.
