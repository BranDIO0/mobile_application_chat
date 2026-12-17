# HEy! Chat – Mobile Hochschul-Chat-App (React Native & Expo)

**HEy! Chat** ist die mobile Kurs-, Modul- und Lerngruppen-Chat-App für Studierende und Dozierende der Hochschule Esslingen (Kurs *Mobile Applications & User Experience*).  
Die App ist vollständig mit **React Native (Expo SDK 58)** und **TypeScript** umgesetzt und läuft sowohl nativ auf **iOS- und Android-Smartphones (über Expo Go)** als auch im mobilen Browser (`react-native-web`).

Als Backend nutzt die App die HTTP-REST-API des Hochschul-Chat-Servers (`https://www2.hs-esslingen.de/~chkohl/chat`) sowie den Backup-Server (`https://api.chat.throin.de`) und enthält zusätzlich einen vollwertigen lokalen **Mockup-Server** für Offline-Tests, Rollen-Tests und Semesterwechsel-Simulationen.

---

## 1. Projekt lokal starten (Schritt-für-Schritt)

### Voraussetzungen
- **[Node.js](https://nodejs.org) v20 oder neuer** (inkl. `npm`)
- **Für echtes Smartphone-Testing (empfohlen):** Die kostenlose App **Expo Go** aus dem Apple App Store (iOS) bzw. Google Play Store (Android) – Smartphone und Laptop sollten im selben WLAN sein (oder per `--tunnel` verbinden).

### Installation & Start

```bash
# 1. Repository klonen und in den Projektordner wechseln
git clone <repository-url>
cd HEy_Chat

# 2. Abhängigkeiten installieren
npm install

# 3a. Auf dem Smartphone starten (iOS & Android via Expo Go)
npm start

# 3b. Im Browser (Smartphone-/Tablet-Ansicht) starten
npm run web
```

#### So testest du auf dem Smartphone (Expo Go)
1. Führe `npm start` aus. Das Start-Skript ([scripts/start-expo.mjs](scripts/start-expo.mjs)) erkennt automatisch deine echte WLAN-/LAN-IP (und ignoriert virtuelle VirtualBox-, VMware- oder VPN-Adapter) und zeigt im Terminal den **QR-Code** an.
2. **iOS:** Öffne die Standard-Kamera-App und scanne den QR-Code → Tippe auf *„In Expo Go öffnen“*.
3. **Android:** Öffne die **Expo Go**-App und scanne den QR-Code direkt in der App.
4. *(Falls die Windows-Firewall oder das Hochschul-WLAN Port `8081` blockiert, starte alternativ per Tunnel: `npm run start:tunnel`.)*

> **Hinweis zur Browser-Ansicht (`npm run web`):**  
> HEy! Chat wurde gezielt als native Smartphone-App ohne künstlichen Handy-Rahmen entwickelt. Wenn du die App im Desktop-Browser mit einer Breite von `> 920 px` öffnest, erscheint automatisch ein Hinweis, das Fenster in ein **Smartphone- oder Tablet-Format** (z. B. Chrome DevTools → `Strg + Umschalt + M`) zu verkleinern oder die App in **Expo Go** zu öffnen.

#### Datenquelle & Anmeldung beim ersten Start
Direkt auf dem Login-Screen (sowie jederzeit in den *Einstellungen → Datenquelle & Server-Verbindung*) kannst du zwischen drei Modi wählen:
- **`HSE-Live`:** Echter Hochschul-Server (`www2.hs-esslingen.de/~chkohl/chat`). Erfordert den Kurs-`X-Access-Token` (wird nur lokal auf dem Gerät gespeichert – alternativ per `.env.local` als `EXPO_PUBLIC_ACCESS_TOKEN=...`). Auf **iOS/Android** funktioniert der Live-Server direkt ohne CORS-Probleme.
- **`Backup-Server`:** Alternativer Live-Server (`api.chat.throin.de`, ohne Access-Token).
- **`Mockup`:** Vollständiger lokaler In-Memory-Server mit vorgefertigten Modulen (`Mathe 1`, `Prog 1`, `DB Systeme`), Unterräumen, Archiv-Kurs (`SS 25`), Nachrichten und Anhängen – ideal zum sofortigen Ausprobieren aller Funktionen (Login mit beliebiger Kennung, Passwort optional).

### Alle verfügbaren npm-Skripte

| Befehl | Beschreibung |
|--------|--------------|
| `npm start` | Startet den Expo Metro Dev-Server mit QR-Code für **Expo Go** (iOS & Android) |
| `npm run web` / `npm run dev` | Startet die App im Web-Modus (`react-native-web` via Metro Bundler) |
| `npm run android` | Startet direkt auf einem verbundenen Android-Gerät oder Android-Emulator |
| `npm run ios` | Startet direkt im iOS-Simulator (macOS) |
| `npm run typecheck` | Führt die strikte TypeScript-Typprüfung aus (`tsc --noEmit`) |
| `npm run lint` | Prüft den gesamten Code mit `oxlint` |
| `npm run build` | Führt Typprüfung + Expo-Web-Production-Export (`dist/`) aus |

---

## 2. Technische Designentscheidungen

Alle wesentlichen Architekturentscheidungen wurden bewusst getroffen und in ADRs sowie technischen Dokumenten festgehalten:

### 2.1 Framework: React Native mit Expo ([ADR-001](docs/ADR_001/ADR-001.md))
- **Entscheidung:** Natives Cross-Plattform-UI mit **React Native 0.88**, **Expo SDK 58**, **`react-native-safe-area-context`** und **`lucide-react-native`**, ergänzt um **`react-native-web`** für Web-Kompatibilität.
- **Begründung:** Echtes natives Bediengefühl (Touch-Gesten, `KeyboardAvoidingView`, natives `Pressable onLongPress` + `expo-haptics`, direkter Hardwarezugriff über `expo-camera`, `expo-image-picker`, `expo-document-picker`, `expo-sharing`) sowie sofortiges Testen im Team per QR-Code über Expo Go – ohne native Xcode-/Android-Studio-Setup-Hürde. Auf Mobilgeräten entfällt zudem die Browser-CORS-Problematik beim Zugriff auf den HSE-Live-Server.

### 2.2 Dreischichtiges State-Management ([ADR-002 v2](docs/ADR_002/ADR-002-v2-state-management-concept.md))
Nach dem Prinzip **„Klein anfangen, bei Bedarf wachsen“** ist der gesamte App-State strikt in drei Schichten getrennt:

| Schicht | Implementierung | Verantwortlichkeit |
|---------|-----------------|--------------------|
| **1. Lokaler UI-State** | `useState` / `useRef` im Screen | Formularfelder, Validierungsfehler, Suchbegriffe, geöffnete Kontextmenüs, lokale Bestätigungsdialoge (`ChatActionConfirm`). |
| **2. Screen-übergreifender Client- & UI-State** | `useUI()` ([UIContext.ts](src/context/UIContext.ts)) & `useAuthContext()` ([useAuth.ts](src/hooks/useAuth.ts)) | Navigations-Stack, aktiver Chat-Tab, eingeklappte Modulbäume, stummgeschaltete Unterräume (`mutedChannelIds`), globale Modals, Toasts, Barrierefreiheits-Einstellungen (`settings`), Session-Token, aktive Nutzerrolle (`admin` / `dozent` / `student`) und Server-Modus. |
| **3. Server-State & Synchronisation** | `useServerState()` in [useChat.ts](src/hooks/useChat.ts) | Alle Backend-Daten (`modules`, `channels`, `profiles`, `invitations`, `notifs`), das adaptive Polling, die Offline-Outbox-Warteschleife, Rollen-Guards, Kaskaden-Löschung und die Semester-Archivierung. Screens rufen niemals direkt `fetch` oder `chatApi` am Server-State vorbei auf. |

### 2.3 Deterministische 30-Zeichen-Raumnamenskonvention ([roomParser.ts](src/utils/roomParser.ts))
- **Problem:** Der HSE-Chat-Server bietet nur flache Chaträume ohne Modul-Hierarchie, ohne Unterraum-Typen und ohne Semester-Felder, und begrenzt Raumnamen auf **max. 30 ASCII-Zeichen** (Fehler `402` bei Sonderzeichen/Umlauten).
- **Lösung:** Semester, Modul und Raumtyp werden kompakt und fehlertolerant im Raumnamen kodiert (`sanitizeServerToken` wandelt Umlaute um und kappt sauber auf `<= 30` Zeichen):
  - **Modul-Hauptkanal:** `<SEM>_MOD_<ModulSlug>_MAIN` (z. B. `WS26_MOD_Mathe_1_MAIN`)
  - **Modul-Unterraum:** `<SEM>_MOD_<Kürzel>_<SUBS|SUBE|SUBP>_<Name>` (`SUBS` = Lerngruppe, `SUBE` = Übungsblatt, `SUBP` = Projekt)
  - **Freie Gruppe:** `CUSTOM_<Name>`
- **Effekt:** Jeder Client rekonstruiert daraus deterministisch die vollständige Modul-Baumstruktur, das zugehörige Semester und den Archivstatus – ganz ohne eigene Datenbank.

### 2.4 Sequenzielles, adaptives Polling, Exponential Backoff & Offline-Outbox ([ADR-004](docs/ADR_004/ADR-004-offline-konzept.md), [useChat.ts](src/hooks/useChat.ts))
- **Kein Request-Overlap:** Statt `setInterval` plant `useChat` den nächsten Poll erst im `finally`-Block per `setTimeout`, nachdem der vorherige Request abgeschlossen ist.
- **Inkrementelles `fromid`:** Es wird immer die höchste bestätigte Server-Nachrichten-ID (`getHighestServerMessageId`) mitgesendet, sodass nur wirklich neue Nachrichten übertragen werden.
- **Adaptive Intervalle & `AppState`:** `2,5 s` im offenen Chat, `10 s` in der Raumliste; sobald die App in den Hintergrund wechselt (`React Native AppState !== 'active'`) oder offline ist, pausiert das Polling akkuschonend.
- **Resilienz & Zustellstatus:** Bei Verbindungsfehlern greift **Exponential Backoff** (bis `30 s`) inkl. `<ConnectionBanner />`. Offline verfasste Nachrichten landen in der lokalen **Outbox-Warteschleife** (`queued`) und werden bei Rückkehr der Verbindung automatisch in FIFO-Reihenfolge nachgesendet (`queued` → `sending` → `sent` → `synced` bzw. `failed` mit 1-Tap-Retry).

### 2.5 Plattformübergreifender Storage & Medien-Cache-Hygiene ([ADR-003](docs/ADR_003/ADR-003.md), [STORAGE_ARCHITECTURE.md](docs/STORAGE_ARCHITECTURE.md))
- **Hydratisierter Key-Value-Adapter:** Beim App-Start hydratisiert `hydratePlatformStorage()` alle Schlüssel aus `@react-native-async-storage/async-storage` in einen synchronen In-Memory-Cache, sodass Einstellungen, Entwürfe (`[Entwurf]`) und Session-Daten verzögerungsfrei auf iOS, Android und Web verfügbar sind.
- **On-Demand-Medien & LRU/TTL-Bereinigung:** Anhänge (`photoid`/`fileid`) werden erst beim Öffnen über `getphoto`/`getfile` geladen und nativ in `expo-file-system` (`cacheDirectory`) abgelegt. Eine automatische Bereinigung begrenzt den Medien-Cache auf **max. 25 Dateien / 15 MB (LRU)** und entfernt Einträge älter als **14 Tage (TTL)**.
- **Datenschutz beim Logout:** `wipeLocalCacheOnLogout()` löscht alle lokal zwischengespeicherten Chatverläufe, Outbox-Einträge, Entwürfe und gecachten Medien vollständig vom Gerät.

### 2.6 Rollen- & Rechtesystem inkl. Kaskaden-Löschschutz ([docs/PERMISSIONS_AND_ROLES.md](docs/PERMISSIONS_AND_ROLES.md))
- **3 Rollen (`admin` | `dozent` | `student`):** Standardmäßig `admin`; über den **Rollen-Simulator** in den Einstellungen live umschaltbar. Dozierende werden im Chat automatisch mit `[Dozent]` markiert und dürfen eigene Module/Räume verwalten; Studierende dürfen Unterräume und freie Gruppen erstellen sowie nur eigene Räume löschen.
- **Schutz vor toten Daten:** Beim Löschen eines Moduls ermittelt `getModuleSubchannels()` alle zugehörigen Unterräume, zeigt sie im Bestätigungsdialog an und löscht **zuerst sequenziell jeden Unterraum**, bevor der Modul-Hauptkanal entfernt wird.

### 2.7 Automatische & konfigurierbare Semester-Archivierung ([semesterConfig.ts](src/utils/semesterConfig.ts))
- **Standard-Stichtage:** Ende Februar (`28.02.`) startet automatisch `SSXX`, Ende August (`31.08.`) startet automatisch `WSXX`. Beide Stichtage sind in den Einstellungen frei konfigurierbar (plus Semester-Simulator zum direkten Vorführen eines Semesterwechsels).
- **Komplett-Archivierung & Semester-Bündelung:** Weicht das Semester-Präfix eines Raums vom aktiven Semester ab (`sem !== activeSemesterCode`), werden das Modul samt all seinen Unterräumen automatisch in den Nur-Lese-Modus (`archived: true`) überführt und im Tab **`Archiv`** unter gemeinsamen **Semester-/Jahres-Überschriften** (z. B. `WS 26/27 — Wintersemester 2026/27`, `SS 2025 — Sommersemester 2025`) gebündelt.

### 2.8 Zentrales Theme-System & Barrierefreiheit ([src/theme/theme.ts](src/theme/theme.ts))
- Alle HSE-Design-Tokens (`#002b49` Navy, `#e30039` Red, `#eaf1f7` Chat-Hintergrund), der **Hohe Kontrast (WCAG AAA)** und die dynamische **Schriftgrößen-Skalierung (100 % / 115 % / 130 %)** werden zentral über `useTheme()` berechnet und an sämtliche Screens verteilt.
- In den Einstellungen stehen **Konto & Profil** sowie **Usability & Barrierefreiheit** direkt oben, während Simulations- und Entwickler-Optionen (Rollen-Simulator, Semester-Zeitraum, Server-Endpunkt, Offline-Simulation) gebündelt im unteren Bereich liegen.

---

## 3. Projektstruktur

```text
.
├── assets/
│   └── hey-logo.png                             # App-Icon, Splash-Screen & Header-Logo
├── docs/
│   ├── TECHNICAL_DOCUMENTATION.md               # Gesamte technische Architektur & API-Abläufe
│   ├── PERMISSIONS_AND_ROLES.md                 # Technische Dokumentation der Rollen & Rechteverteilung
│   ├── STORAGE_ARCHITECTURE.md                  # Bestandsaufnahme & Zuordnung aller lokalen Speicherarten
│   ├── ADR_001/
│   │   └── ADR-001.md                           # Architecture Decision Record 001 (React Native / Expo)
│   ├── ADR_002/
│   │   ├── ADR-002.md                           # ADR 002 v1 (Initial State Management & Polling)
│   │   └── ADR-002-v2-state-management-concept.md # ADR 002 v2 (Unified 3-Tier State Concept)
│   ├── ADR_003/
│   │   └── ADR-003.md                           # ADR 003 (Lokale Speicher-Architektur & Logout-Datenschutz)
│   └── ADR_004/
│       └── ADR-004-offline-konzept.md           # ADR 004 (Offline-Konzept, Outbox, Backoff & Deduplizierung)
├── src/
│   ├── api/
│   │   ├── mock/           # Mock-Seed-Daten (mockSeed.ts) & In-Memory-Store (mockStore.ts)
│   │   ├── client.ts       # HTTP-Client, Token-Header & Offline-Simulation
│   │   ├── chatApi.ts      # Typisierte Server-API-Kommandos
│   │   └── mockServer.ts   # Lokaler Mock-Request-Dispatcher
│   ├── components/
│   │   ├── camera/         # Foto-Vorschau & Caption-Eingabe (CameraPreview.tsx)
│   │   ├── chat/           # ChatArea, InputBar, PinnedMessagesBar, MessageStatusBadge
│   │   ├── common/         # Wiederverwendbare Bausteine (ConfirmDialog, ServerModeSelector, AccessTokenInput)
│   │   ├── layout/         # Headers (mit HEy!-Logo), TabBar & ConnectionBanner
│   │   ├── CameraModal.tsx # Expo-Kamera-Viewfinder & Galerie-Picker
│   │   ├── Layout.tsx      # Barrel-Re-Export für Layout- & Chat-Chrome
│   │   └── SelectField.tsx # Plattformübergreifender Dropdown-/Modal-Picker
│   ├── context/            # Cross-Screen UI-State (UIContext.ts) & Provider-Wiring (AppContext.tsx)
│   ├── data/               # Initialer Modulkatalog & Domänentypen (catalog.ts)
│   ├── hooks/
│   │   ├── chat/           # Domänen-Hooks (Polling, MessageActions, RoomActions, RoomPermissions, RoomSync, InviteActions, MediaCache, ConnectionState)
│   │   ├── useAuth.ts      # Auth-Flow, Session-Hydration & Rollen-State
│   │   └── useChat.ts      # Schlanker Server-State-Orchestrator
│   ├── screens/
│   │   ├── account/        # ProfileScreen, SettingsScreen, RoleSimulatorSection, SemesterSettingsSection, NotificationsScreen, LogoutButton
│   │   ├── auth/           # SplashScreen, LoginScreen, RegisterScreen, OnboardingScreen
│   │   ├── chat/           # ChatsScreen, ChatViewScreen, ArchiveScreen, TreeGroup, SubroomActionSheet, ModuleModal, SubgroupModal
│   │   ├── groups/         # CatalogScreen, FreeGroupScreen, InviteScreen, InvitationsScreen, FileViewScreen, RoomMediaScreen
│   │   └── *.tsx           # Schlanke Barrel-Re-Exports (Auth.tsx, Account.tsx, Chat.tsx, Groups.tsx)
│   ├── theme/              # HSE-Farb-Tokens, WCAG AAA Hoher Kontrast & Font-Scaling (theme.ts)
│   ├── utils/
│   │   ├── room/           # Deterministische Raumnamen (roomNameBuilder.ts) & Nachrichten-Parser (messageParser.ts)
│   │   ├── chatStorage.ts  # Chat-Snapshot-, Entwurfs- & Outbox-Persistenz
│   │   ├── mediaCache.ts   # LRU-/TTL-Medien-Cache (max. 25 Dateien / 15 MB / 14 Tage)
│   │   ├── platformStorage.ts # Hydratisierter AsyncStorage-/Web-Storage-Adapter
│   │   ├── roomParser.ts   # Raum-Parsing-Orchestrator & Semester-Zuordnung
│   │   └── semesterConfig.ts  # Automatische & konfigurierbare Semester-Stichtage
│   ├── types.ts            # Server-API-Typen & Fehlercode-Referenz (ERROR_CODES)
│   └── App.tsx             # Root-Shell (SafeAreaProvider, Desktop-Format-Hinweis, Screen-Router)
├── app.json          # Expo-Konfiguration (Permissions für Kamera & Galerie, Icons)
├── babel.config.js   # Babel-Preset für Expo
├── index.ts          # React-Native-Einstiegspunkt (registerRootComponent)
├── tsconfig.json     # TypeScript-Konfiguration (extends expo/tsconfig.base)
└── package.json      # Expo / React Native Abhängigkeiten & Skripte
```

---

## 4. Entwicklungs- & Git-Workflow (1 Issue pro Commit)

Im Projekt verfolgen wir einen strikten, nachvollziehbaren Issue- und Commit-Workflow:

- **Für jeden Commit existiert ein zugehöriges GitHub-Issue (1 Commit = 1 Issue / 1 abgrenzbares Arbeitspaket):**
  - Jede neue Funktion, jedes UX-Refactoring und jeder Bugfix wird als eigenes GitHub-Issue mit klaren Akzeptanzkriterien erfasst und in einem atomaren, in sich geschlossenen Commit nach *Conventional Commits* (`feat(#ID): ...`, `fix(#ID): ...`, `refactor(#ID): ...`, `docs(#ID): ...`) umgesetzt.
  - Dadurch bleibt jede technische Designentscheidung in der Git-Historie direkt mit dem zugehörigen Issue verknüpft.

### 4.1 Definition of Ready (DoR)

Ein GitHub-Issue ist bereit für die Umsetzung, wenn folgende Kriterien erfüllt sind:

- [ ] **Problem & Ziel klar beschrieben:** Das Issue enthält eine verständliche Beschreibung des Nutzerproblems bzw. der User Story sowie den Bezug (z. B. Vorlesungsfolie, Storyboard, Usability-Test oder gemeldeter Bug).
- [ ] **Testbare Akzeptanzkriterien vorhanden:** Mindestens eine konkrete Checkliste (`[ ]`), anhand derer eindeutig geprüft werden kann, ob das Issue erfüllt ist.
- [ ] **UI-/UX-Verhalten geklärt:** Betroffene Screens, Zustände (z. B. Leerzustand, Fehlerfall, Offline-Anzeige) sowie Anforderungen an Barrierefreiheit (Hoher Kontrast, Schriftgrößen-Skalierung) sind abgestimmt.
- [ ] **Technische Rahmenbedingungen & Abhängigkeiten bekannt:** Betroffene API-Endpunkte (`HSE-Live` / `Backup-Server` / `Mockup`), bestehende ADRs (State-Management, Speicher-Architektur, Offline-Konzept) und eventuelle Vorbedingungen sind benannt; es bestehen keine ungeklärten Blocker.
- [ ] **Umsetzbare Größe:** Das Issue ist so geschnitten, dass es eigenständig auf einem Feature-/Fix-Branch bearbeitet und in einem überschaubaren Pull Request abgeschlossen werden kann.

### 4.2 Definition of Done (DoD)

Ein Issue gilt erst als abgeschlossen (*Done*), wenn alle folgenden Punkte erfüllt sind:

- [ ] **Akzeptanzkriterien erfüllt:** Alle im Issue definierten Akzeptanzkriterien sind vollständig umgesetzt und verifiziert.
- [ ] **Typprüfung & Linting fehlerfrei:** `npm run typecheck` (`tsc --noEmit`) und `npm run lint` (`oxlint`) laufen ohne Fehler durch.
- [ ] **Automatisierte Tests grün:** Die bestehenden Unit-Tests (`npm run test:storage`, `npm run test:stuck`, `npm run test:help` sowie betroffene Suiten unter `tests/`) laufen erfolgreich durch; für neue Kernlogik wurden passende Unit-Tests ergänzt.
- [ ] **Manuell auf Zielplattformen geprüft:** Die Änderung wurde in der mobilen Web-Ansicht (`npm run web`) und – bei UI-, Geräte-, Kamera-, Audio- oder Offline-Änderungen – auf einem echten Smartphone über **Expo Go** (`npm start`) getestet (inkl. Randfällen wie Offline-Modus, Rollenwechsel und Hoher Kontrast).
- [ ] **Architekturregeln eingehalten:** Die Vorgaben aus [ADR-001](docs/ADR_001/ADR-001.md), [ADR-002 v2](docs/ADR_002/ADR-002-v2-state-management-concept.md), [ADR-003](docs/ADR_003/ADR-003.md) und [ADR-004](docs/ADR_004/ADR-004-offline-konzept.md) werden eingehalten (keine direkten API-Aufrufe aus Screens, keine Tokens im `localStorage`, sauberer Logout-Wipe).
- [ ] **Review & Merge über Pull Request:** Änderungen wurden über einen eigenen Branch mit klaren Conventional Commits inkl. Issue-Verweis (`#ID`) eingereicht, gereviewt und in `main` gemerged.
- [ ] **Dokumentation aktuell:** Bei neuen Features, Architekturentscheidungen oder Workflow-Änderungen wurden `README.md`, betroffene ADRs bzw. Dokumente unter `docs/` mitgepflegt.

---

## 5. KI-Einsatz

Im Projekt setzen wir KI-Werkzeuge gezielt als unterstützende Hilfsmittel für Design, Entwicklung, Tests und Dokumentation ein. Die folgende Übersicht dokumentiert transparent Werkzeug, Einsatzzweck und Umfang und wird im Projektverlauf **laufend gepflegt** *(Stand: Dezember 2026)*.

| Werkzeug | Wofür eingesetzt (Einsatzbereich) | Umfang | Qualitätssicherung durch das Team |
| :--- | :--- | :--- | :--- |
| **GitHub Copilot** | Inline-Code-Vervollständigung im Editor, kleinere Bugfixes, Unterstützung bei Merge-Konflikten in Pull Requests (`copilot-swe-agent`). | Punktuell bis mittel (wiederkehrende Code-Muster, Konfliktauflösung, kleinere Korrekturen). | Review jeder Änderung im Diff/PR, Prüfung über `typecheck`, `lint` und manuelle Tests. |
| **Antigravity (Google Gemini)** | Erstellen von Implementation Plans, Feature-Umsetzung über mehrere Dateien, Refactorings, Unit-Tests sowie technische Dokumentation & ADRs. | Mittel bis hoch bei klar spezifizierten Arbeitspaketen und Dokumentation auf Basis des bestehenden Codebestands. | Freigabe der Pläne vor Umsetzung, vollständiges Code-Review, Ausführung aller Tests sowie Gegentest in Web & Expo Go. |
| **Claude** | Code-Entwicklung, Fehlersuche/Debugging, Architektur- und State-/Storage-Überlegungen sowie Formulierungshilfen für technische Texte. | Mittel bis hoch bei komplexeren Modulen, Fehleranalysen und Strukturierungsaufgaben. | Eigenständige Prüfung der Architektur-Entscheidungen im Team, Verifikation gegen die HSE-Server-API und Akzeptanzkriterien. |
| **Figma KI** | UI-/UX-Ideenfindung, schnelle Screen-Entwürfe, Layout-Varianten und Visualisierung der Benutzeroberfläche im Designprozess. | Unterstützend in der Konzept- und Entwurfsphase (Screens, Komponenten-Ideen). | Anpassung an das HSE-Corporate-Design, Barrierefreiheits-Anforderungen (Hoher Kontrast / Schriftgrößen) und Feedback aus dem Usability-Test. |

### Grundsätze für den KI-Einsatz im Team
- **Verantwortung bleibt beim Team:** Alle Architekturentscheidungen, Priorisierungen und Endabnahmen liegen vollständig bei den Teammitgliedern. Kein KI-generierter Code wird ungeprüft übernommen.
- **Verifikation vor Merge:** Jede KI-unterstützte Änderung durchläuft dieselbe Definition of Done (`npm run typecheck`, `npm run lint`, Unit-Tests, manueller Test in Web/Expo Go und PR-Review).
- **Datenschutz & Sicherheit:** Sensible Zugangsdaten (persönliche Passwörter, echte Session-Tokens, das Hochschul-`X-Access-Token`) sowie personenbezogene Daten aus Interviews/Usability-Tests werden nicht an externe KI-Dienste weitergegeben.
- **Laufende Pflege:** Kommen neue Werkzeuge hinzu oder ändert sich der Einsatzumfang wesentlich, wird diese Tabelle im zugehörigen PR direkt mitaktualisiert.

---

## 6. Weiterführende Dokumentation & Links

- **Technische Gesamtdokumentation:** [docs/TECHNICAL_DOCUMENTATION.md](docs/TECHNICAL_DOCUMENTATION.md)
- **Rollen- & Rechteverteilung:** [docs/PERMISSIONS_AND_ROLES.md](docs/PERMISSIONS_AND_ROLES.md)
- **Speicher-Architektur:** [docs/STORAGE_ARCHITECTURE.md](docs/STORAGE_ARCHITECTURE.md)
- **Architekturentscheidungen:** [ADR-001 (Framework)](docs/ADR_001/ADR-001.md) · [ADR-002 v2 (State Management)](docs/ADR_002/ADR-002-v2-state-management-concept.md) · [ADR-003 (Speicher-Architektur)](docs/ADR_003/ADR-003.md) · [ADR-004 (Offline-Konzept)](docs/ADR_004/ADR-004-offline-konzept.md)
- **HSE Chat-Server API (Swagger):** https://www2.hs-esslingen.de/~chkohl/chat/docs/
- **HSE Chat-Server Handbuch:** https://www2.hs-esslingen.de/~chkohl/chat/
- **Backup Chat-Server:** https://api.chat.throin.de
