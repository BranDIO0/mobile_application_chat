# Technical Documentation – HEy! Chat (React Native / Expo)

## 1. Überblick & Zielsetzung

**HEy! Chat** ist eine mobile Cross-Plattform-Chat-Anwendung für Studierende und Dozierende der Hochschule Esslingen (Kurs *Mobile Applications & User Experience*).  
Gemäß [ADR-001](ADR_001/ADR-001.md) setzt die Anwendung auf **React Native (mit Expo)**, sodass die App sowohl nativ auf iOS- und Android-Smartphones (über **Expo Go**) als auch im Web (`react-native-web`) ausgeführt und getestet werden kann.

Die App kommuniziert über die HTTP-REST-API mit dem Hochschul-Chat-Server (`https://www2.hs-esslingen.de/~chkohl/chat`), unterstützt den Backup-Server (`https://api.chat.throin.de`) und enthält einen vollständigen lokalen Mock-Server (`src/api/mockServer.ts`) für Offline-Demonstrationen.

---

## 2. Architektur & 3-Schichten-State-Management ([ADR-002](ADR_002/ADR-002-v2-state-management-concept.md))

```mermaid
flowchart LR
    UI["Mobile Screens & React Native Components\n(Lokaler UI-State: useState / useRef)"] --> UIState["Cross-Screen Client State\n(useUI & useAuthContext)"]
    UI --> ServerState["Server State, Outbox & Adaptives Polling\n(useServerState / useChat)"]
    ServerState --> Storage["Lokaler Storage & Medien-Cache\n(utils/chatStorage.ts)"]
    ServerState --> API["api/chatApi.ts"]
    UIState --> API
    API --> Client["api/client.ts (fetch / mockServer)"]
    Client --> Server["HSE Chat-Server / Backup-Server"]
```

| Schicht | Verzeichnis | Verantwortlichkeit |
|---------|-------------|--------------------|
| **Screens** | `src/screens/` | Alle 15 mobilen Screens (`Auth.tsx`, `Chat.tsx`, `Groups.tsx`, `Account.tsx`) inkl. lokalem Formular-, Such- und Dialog-State |
| **Components** | `src/components/` | Wiederverwendbare UI-Bausteine (`Layout.tsx`: `StatusBar`, `ConnectionBanner`, `MainHeader`, `SubHeader`, `TabBar`, `PinnedMessagesBar`, `ChatArea`, `InputBar` sowie `CameraModal.tsx`) |
| **Cross-Screen Client-State** | `src/context/UIContext.ts` & `src/hooks/useAuth.ts` | Navigations-Stack (`screen`, `stack`, `navigate`, `back`), aktiver Chat-Tab (`ws26` \| `custom` \| `archive`), eingeklappte Modulbäume (`collapsed`), stummgeschaltete Unterräume (`mutedChannelIds`), globale Modals, Toasts, Barrierefreiheits-Settings (`useUI`) sowie Session-Token, aktive Nutzerrolle (`userRole`) und Server-Modus (`useAuthContext`) |
| **Server-State & Polling** | `src/hooks/useChat.ts` | Module, Räume, Nachrichten, adaptives Polling (`2,5 s` / `10 s`), Exponential Backoff, Offline-Outbox-Warteschleife, Wichtig-Pinning, Rollen-Guards, Kaskaden-Löschung und automatische Semester-Archivierung (`useServerState`) |
| **API-Schicht** | `src/api/` | Zustandslose HTTP-Kommunikation (`client.ts`, `chatApi.ts`) sowie lokaler In-Memory-Mock-Server (`mockServer.ts`) |
| **Utils & Domänenlogik** | `src/utils/` & `src/data/` | Initialer Modulkatalog (`catalog.ts`), 30-Zeichen-Raumparser (`roomParser.ts`), Semester-Engine (`semesterConfig.ts`), lokaler Cache & LRU/TTL-Medienverwaltung (`chatStorage.ts`), Base64-Konvertierung (`fileToBase64.ts`) |
| **Typen** | `src/types.ts` | TypeScript-Schnittstellen der Server-API und Fehlercode-Referenztabelle (`ERROR_CODES`) |

### Verbindliche State-Management-Regeln (ADR-002 v1 & v2)
Nach dem Prinzip **„Klein anfangen, bei Bedarf wachsen“** ist der gesamte Anwendungszustand in drei klar abgegrenzte Ebenen unterteilt:
1. **Lokaler UI-State (`useState` / `useRef` direkt im Screen):** Formularfelder, Validierungsfehler, Suchbegriffe (`q`), lokale Aktionsmenüs (`actionMsgId`, Long-Press-Sheets) und Bestätigungsdialoge (`ChatActionConfirm`).
2. **Screen-übergreifender Client- & UI-State (`useUI()` & `useAuthContext()`):** Navigationshistorie, Kategorie-Tabs, Baum-Einklappstatus, Raum-Stummschaltung, Barrierefreiheits-Einstellungen, Auth-Session und aktive Rolle (`admin` / `dozent` / `student`).
3. **Server-State (`useServerState()` via `useChat`):** Alle vom Server geladenen und gepollten Daten sowie sämtliche Server-Mutationen. Kein Screen ruft `chatApi` direkt am Server-State vorbei auf.

---

## 3. Rollen- & Berechtigungssystem (`Admin`, `Dozent`, `Schüler / Studierender`)

Die detaillierte technische Spezifikation der Rechteverteilung, der `[Dozent]`-Kennzeichnung und der kaskadierenden Modul-Löschung befindet sich in:
- **[`docs/PERMISSIONS_AND_ROLES.md`](PERMISSIONS_AND_ROLES.md)**

Kurzüberblick:
- **`admin` (Standard):** Vollzugriff – darf Module und Räume erstellen sowie alle Räume und Module (inkl. aller Unterräume) löschen.
- **`dozent`:** Darf Module und Räume erstellen, wird bei gesendeten Nachrichten automatisch mit dem `[Dozent]`-Badge gekennzeichnet und darf eigene Module (kaskadierend mit allen Unterräumen) sowie eigene Unterräume löschen.
- **`student` (Schüler / Studierender):** Darf Modulen beitreten, Unterräume (`Lerngruppe`, `Übungsblatt`, `Projekt`) und freie Gruppen erstellen sowie **ausschließlich eigene Unterräume/Gruppen** löschen (keine Modul-Erstellung, keine Modul-Löschung).

---

## 4. Automatische Semester-Archivierung (`SSXX` / `WSXX`)

Die Semester-Engine in `src/utils/semesterConfig.ts` und `src/utils/roomParser.ts` steuert automatisch, welche Module und Unterräume zum aktiven Semester gehören und welche ins Nur-Lese-Archiv verschoben werden:

1. **Standard-Stichtage (frei konfigurierbar in den Einstellungen):**
   - **Ende Februar (`28.02.`)** → Beginn Sommersemester (`SSXX`, z. B. `SS27`)
   - **Ende August (`31.08.`)** → Beginn Wintersemester (`WSXX`, z. B. `WS26`)
2. **Automatische Komplett-Archivierung zu Semesterbeginn:**
   - Jeder Raum trägt im Server-Namen das Semester-Präfix (`<SEM>_MOD_...`).
   - Sobald ein neues Semester aktiv wird (`sem !== activeSemesterCode`), werden sowohl der `MAIN`-Hauptkanal als auch alle zugehörigen Unterräume (`SUBS`, `SUBE`, `SUBP`) automatisch als `archived: true` (Nur-Lese-Modus) markiert.
3. **Gebündelte Darstellung im Archiv-Tab:**
   - Im Tab **`Archiv`** werden alle archivierten Chats zuerst nach ihrem **Semester / Studienjahr** unter einer gemeinsamen Überschrift gebündelt (z. B. `WS 26/27 — Wintersemester 2026/27`, darunter `SS 2025 — Sommersemester 2025`) und innerhalb jedes Semesters modulweise (`Hauptkanal` + eingerückte Unterräume) dargestellt.

---

## 5. Kommunikation mit dem HSE-Chat-Server & Polling-Konzept

Der HSE-Chat-Server stellt einen zentralen Endpunkt bereit, bei dem die jeweilige Aktion über den Parameter `request` gesteuert wird:

| HTTP-Methode | Parameter-Übergabe | Verwendet für |
|--------------|--------------------|---------------|
| `GET` | Query-String (`?request=getchats&token=…`) | Alle Befehle außer `postmessage` (`login`, `register`, `logout`, `deregister`, `validatetoken`, `getchats`, `createchat`, `deletechat`, `joinchat`, `leavechat`, `getmessages`, `getphoto`, `getfile`, `getprofiles`, `invite`, `getinvites`, `rejectinvite`) |
| `POST` | JSON-Body (`{ "request": "postmessage", "token": "…", … }`) | `postmessage` (Text, Base64-Foto `photo`, Base64-Datei `file`, GPS-Standort `position`) |

### Adaptives, nicht-überlappendes Polling & Offline-Outbox (`src/hooks/useChat.ts`)
- **Kein Request-Overlap:** Statt eines starren `setInterval` plant `useChat` den nächsten Poll erst im `finally`-Block nach vollständigem Abschluss des vorherigen Requests (`setTimeout`).
- **Inkrementelles `fromid`:** `getHighestServerMessageId` ermittelt die höchste vom Server bestätigte Nachrichten-ID eines Raums und übergibt sie als `fromid` an `getmessages`, sodass nur neue Nachrichten übertragen werden.
- **Adaptive Intervalle & Exponential Backoff:**
  - Offener Chat (`screen === 'chat'`): **2,5 s**
  - Raumliste / andere Screens: **10 s**
  - App im Hintergrund (`AppState` / `document.hidden`) oder Offline: **Polling pausiert**
  - Bei Server-/Netzwerkfehlern: **Exponential Backoff** bis max. `30 s` inkl. sichtbarem `<ConnectionBanner />`.
- **Offline-Outbox & Zustellstatus:**
  - Jede eigene Nachricht durchläuft einen klaren Status (`sending` → `queued` bei Offline → `sent` → `synced` bzw. `failed` mit 1-Tap-Retry).
  - Im Offline-Modus verfasste Nachrichten werden lokal in der Outbox gespeichert und bei wiederkehrender Verbindung automatisch in FIFO-Reihenfolge an den Server gesendet.

---

## 6. Kamera, Medien-Übersicht & Lokale Cache-Hygiene (LRU / TTL)

- **Direkte Kamera-Aufnahme (`src/components/CameraModal.tsx`):** Erlaubt das direkte Aufnehmen von Fotos (inkl. Wechsel zwischen Front- und Rückkamera sowie Galerie-Fallback), eine Bildvorschau und das Hinzufügen einer Text-Bildunterschrift vor dem Versand.
- **Raum-Medienübersicht (`RoomMedia` in `src/screens/Groups.tsx`):** Über das Ordner-Icon im Chat-Header erreichbar; bündelt alle im Raum geteilten Fotos (2-Spalten-Galerie) und Dokumente (`PDFs`).
- **On-Demand-Nachladen & LRU/TTL-Speicherbereinigung (`src/utils/chatStorage.ts`):**
  - Anhänge (`photoid` / `fileid`) werden erst beim Antippen über `getphoto` / `getfile` nachgeladen und lokal im `media_blobs`-Store gecacht.
  - Automatische Cache-Hygiene beim App-Start und in den Einstellungen: Einträge älter als **14 Tage (TTL)** sowie Überschreitungen von **max. 25 Dateien oder 15 MB (LRU)** werden automatisch bereinigt.
  - Beim **Logout** löscht `wipeLocalCacheOnLogout()` aus Datenschutzgründen sämtliche lokal zwischengespeicherten Nachrichten, Entwürfe, Outbox-Einträge und Medien.

---

## 7. Server-Fehlercodes (`src/types.ts`)

| Code | Bedeutung |
|------|-----------|
| `402` | Ungültige Zeichen im Parameter (z. B. Sonderzeichen im Raumnamen) |
| `451` | Ungültiges Format des Hochschulkürzels (erwartet: 4 Buchstaben + `it` + 2 Ziffern) |
| `452` | Nutzer existiert bereits |
| `453` | Passwort zu kurz (mind. 6 Zeichen) |
| `454` | Unbekannte Nutzerkennung |
| `455` | Falsches Passwort |
| `456` | Ungültiges oder abgelaufenes Sitzungs-Token |
| `457` | Ungültige `photoid` / `fileid` |
| `458` | Ungültige `chatid` |
| `462` | Raumname zu kurz oder zu lang (max. 30 Zeichen) |
| `466` / `467` | Nickname zu kurz / zu lang (2–30 Zeichen) |
| `468` / `469` | Vollständiger Name zu kurz / zu lang (2–30 Zeichen) |
