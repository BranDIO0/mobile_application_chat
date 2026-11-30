# HEy! Chat – Mobile Hochschul-Chat-App (React Native / Expo)

**HEy! Chat** ist die mobile Kurs- und Lerngruppen-Chat-App für Studierende und Dozierende der Hochschule Esslingen (Kurs *Mobile Applications & User Experience*).  
Die Anwendung verbindet sich über die HTTP-REST-API mit dem Hochschul-Chat-Server (`https://www2.hs-esslingen.de/~chkohl/chat` bzw. dem Backup-Server `https://api.chat.throin.de`) und bietet zusätzlich einen vollwertigen lokalen Mockup-Modus für Offline-Tests und UX-Demonstrationen.

---

## 1. Funktionsumfang & Aktuelle Erweiterungen

- **Modulkatalog & Hierarchische Raumstruktur (`Hauptkanal` + Unterräume):**
  - Übersichtliche Baumansicht pro Modul mit `# Hauptkanal` sowie spezialisierten Unterräumen für **Lerngruppen**, **Übungsblätter** und **Projekte** plus freie projektübergreifende Gruppen.
- **Rollen- & Berechtigungssystem (`Admin`, `Dozent`, `Schüler / Studierender`):**
  - Differenzierte Rechte für das Erstellen und Löschen von Modulen und Unterräumen, automatische `[Dozent]`-Kennzeichnung im Chat sowie **kaskadierender Löschschutz gegen tote Daten** (ein Modul kann nur gelöscht werden, wenn zuvor alle Unterräume erfolgreich entfernt wurden).
  - Details siehe: [docs/PERMISSIONS_AND_ROLES.md](docs/PERMISSIONS_AND_ROLES.md)
- **Wichtige Nachrichten & Pin-Leiste (Touch-Long-Press):**
  - Nachrichten können beim Senden oder nachträglich per **Touch-Long-Press (Gedrückthalten)** im Chat als **„Wichtig“** markiert/entpinnt werden (`[PIN_TOGGLE::<id>::1|0]` Raum-Synchronisation) und erscheinen in einer ausklappbaren Pin-Leiste mit Sprungfunktion unter dem Chat-Header.
- **Unterräume stummschalten & per Long-Press verwalten:**
  - Ein längerer Touch-Druck auf einen Unterraum in der Raumübersicht erlaubt das direkte **Stummschalten / Entstummen** (inkl. durchgestrichenem Lautstärkesymbol) sowie das direkte Löschen von Unterräumen.
- **Automatische & frei konfigurierbare Semester-Archivierung (`SSXX` / `WSXX`):**
  - Standardmäßig startet Ende Februar (`28.02.`) das Sommersemester (`SSXX`) und Ende August (`31.08.`) das Wintersemester (`WSXX`) – der Zeitraum ist in den Einstellungen frei wählbar.
  - Zu Beginn eines neuen Semesters werden alle Module + Unterräume vorheriger Semester automatisch in den Nur-Lese-Modus (`Archiv`) überführt und dort **gebündelt unter einer Semester-/Jahres-Überschrift** dargestellt.
- **Kamera-Direktaufnahme & Raum-Medienübersicht (LRU / TTL Cache-Hygiene):**
  - Direkte Fotoaufnahme mit Vorschau und Bildunterschrift, ein zentraler Medien-Screen pro Raum (*Fotos & PDFs*) sowie On-Demand-Nachladen (`getphoto`/`getfile`) mit automatischer **14-Tage-TTL / 25-Dateien / 15-MB-LRU-Bereinigung**.
- **Zuverlässiges Polling, Exponential Backoff & Offline-Warteschleife (Outbox):**
  - Sequenzielles, nicht-überlappendes Polling mit inkrementellem `fromid`, adaptiven Intervallen (`2,5 s` im offenen Chat, `10 s` in der Raumliste, pausiert im Hintergrund via `AppState`), Exponential Backoff bei Verbindungsfehlern und automatischem Nachsenden aus der Offline-Outbox.

---

## 2. Tech-Stack & Architektur-Entscheidungen

| Technologie | Einsatzzweck | Referenz |
|-------------|--------------|----------|
| **React Native (mit Expo)** | Cross-Plattform Mobile UI für iOS, Android (via Expo Go) & Web (`react-native-web`) | [ADR-001](docs/ADR_001/ADR-001.md) |
| **TypeScript** | Strikte Typsicherheit über API-, State-, Parser- und UI-Schichten | `tsconfig.json` |
| **3-Tier State Management** | Strikte Trennung in lokalen UI-State, Screen-übergreifenden Client-State (`useUI`, `useAuthContext`) und Server-State (`useServerState` / `useChat`) | [ADR-002 v1](docs/ADR_002/ADR-002.md), [ADR-002 v2](docs/ADR_002/ADR-002-v2-state-management-concept.md) |
| **Lucide Icons** | Einheitliche Vektor-Icons für Raumtypen, Zustellstatus, Rollen und Aktionen | `lucide-react-native` / `lucide-react` |
| **Lokaler Storage & Cache** | Persistente Speicherung für Session-Token, Entwürfe (`[Entwurf]`), Offline-Outbox und Medien-Cache mit vollständigem Privacy-Wipe beim Logout | `src/utils/chatStorage.ts` |

### Zentrale Designentscheidungen

1. **Framework-Wahl – React Native mit Expo ([ADR-001](docs/ADR_001/ADR-001.md)):**
   - Für natives Look & Feel auf iOS und Android sowie unkompliziertes Testen auf eigenen Smartphones per QR-Code in **Expo Go** fiel die Wahl in ADR-001 auf **React Native mit Expo** (inkl. Web-Unterstützung für Entwicklung und Präsentation).
2. **Dreischichtiges State-Management ([ADR-002 v2](docs/ADR_002/ADR-002-v2-state-management-concept.md)):**
   - Nach dem Prinzip *„Klein anfangen, bei Bedarf wachsen“* ist der Zustand strikt getrennt:
     1. **Lokaler UI-State (`useState` / `useRef` im Screen):** Formulareingaben, Suchfilter, lokale Dialoge und Popover.
     2. **Screen-übergreifender Client- & UI-State (`useUI()` & `useAuthContext()`):** Navigations-Stack, aktiver Tab, eingeklappte Modulbäume, stummgeschaltete Räume, Barrierefreiheits-Settings (Hoher Kontrast WCAG AAA, Schriftgröße 100 % / 115 % / 130 %), Session-Token, aktive Rolle (`admin` / `dozent` / `student`) und Server-Modus (`live` / `backup` / `mock`).
     3. **Server-State (`useServerState()` in `useChat.ts`):** Alle Backend-Daten, das adaptive Nachrichten-Polling (`getmessages` mit `fromid`), die Offline-Outbox-Warteschleife sowie sämtliche Server-Mutationen.
3. **Server-kompatible 30-Zeichen-Raumnamenskonvention (`src/utils/roomParser.ts`):**
   - Da der HSE-Server Raumnamen auf maximal **30 ASCII-Zeichen** begrenzt (Fehler `402` bei Sonderzeichen), kodiert die App Semester, Modul und Raumtyp deterministisch im Raumnamen:
     - Modul-Hauptkanal: `<SEM>_MOD_<ModulSlug>_MAIN` (z. B. `WS26_MOD_Mathe_1_MAIN`)
     - Modul-Unterraum: `<SEM>_MOD_<Kürzel>_<SUBS|SUBE|SUBP>_<Name>` (z. B. `WS26_MOD_M1_SUBS_Team_A`)
     - Freie Gruppe: `CUSTOM_<Gruppenname>`
   - Dadurch erkennt jeder Client automatisch Semesterzugehörigkeit, Archivstatus (`sem !== activeSemesterCode`), Modulkategorie und Raumtyp ohne separate Datenbank.
4. **Übersichtliche Einstellungs-Hierarchie & Barrierefreiheit:**
   - In den Einstellungen stehen **Konto & Profil** sowie **Usability & Barrierefreiheit** (Schriftgröße, Hoher Kontrast, Text-Labels, reduzierte Animationen) direkt oben im direkten Zugriff, während Simulations-Werkzeuge (**Rollen-Simulator**, **Semester-Zeitraum & Auto-Archivierung**, **Server-Endpunkt & Offline-Simulation**) gebündelt im unteren Bereich liegen.

---

## 3. Projektstruktur

```text
.
├── docs/
│   ├── TECHNICAL_DOCUMENTATION.md               # Gesamte technische Architektur & API-Abläufe
│   ├── PERMISSIONS_AND_ROLES.md                 # Technische Dokumentation der Rollen & Rechteverteilung
│   ├── ADR_001/
│   │   └── ADR-001.md                           # Architecture Decision Record 001 (React Native / Expo)
│   └── ADR_002/
│       ├── ADR-002.md                           # ADR 002 v1 (Initial State Management & Polling)
│       └── ADR-002-v2-state-management-concept.md # ADR 002 v2 (Unified 3-Tier State Concept)
├── public/                                      # Statische Assets (HEy!-Logo)
├── src/
│   ├── api/          # Zustandslose HTTP-Kommunikation & Mock-Server (client.ts, chatApi.ts, mockServer.ts)
│   ├── context/      # Screen-übergreifender UI-State (UIContext.ts) & Provider-Wiring (AppContext.tsx)
│   ├── hooks/        # Auth- & Rollen-State (useAuth.ts) sowie Server-State & Polling (useChat.ts)
│   ├── components/   # Wiederverwendbare UI-Bausteine (Layout.tsx, CameraModal.tsx)
│   ├── screens/      # Alle 15 App-Screens (Auth.tsx, Chat.tsx, Groups.tsx, Account.tsx)
│   ├── data/         # Modulkatalog & Domänentypen (catalog.ts)
│   ├── utils/        # Raum-Parser (roomParser.ts), Semester-Engine (semesterConfig.ts), Storage (chatStorage.ts)
│   ├── types.ts      # Server-API-Typen & Fehlercode-Tabelle
│   └── App.tsx       # Root-Shell & Screen-Navigation
└── package.json
```

Weiterführende Dokumentation:
- [Technische Gesamtdokumentation (`docs/TECHNICAL_DOCUMENTATION.md`)](docs/TECHNICAL_DOCUMENTATION.md)
- [Rollen- & Rechteverteilung (`docs/PERMISSIONS_AND_ROLES.md`)](docs/PERMISSIONS_AND_ROLES.md)

---

## 4. Entwicklungs- & Git-Workflow (1 Issue pro Commit)

Im Projekt verfolgen wir einen strikten, nachvollziehbaren Issue- und Commit-Workflow:

- **Für jeden Commit existiert ein zugehöriges GitHub-Issue (1 Commit = 1 Issue / 1 abgrenzbares Arbeitspaket):**
  - Jede funktionale Erweiterung, jedes UX-Refactoring und jeder Bugfix wird als eigenes Issue bzw. klar abgegrenztes Ticket-Arbeitspaket erfasst und in einem atomaren, in sich geschlossenen Commit nach dem *Conventional Commits*-Standard (`feat(...)`, `fix(...)`, `refactor(...)`, `docs(...)`) umgesetzt.
  - Dadurch lässt sich jede Design- und Architekturentscheidung in der Git-Historie direkt auf das jeweilige Issue und die zugehörigen Akzeptanzkriterien zurückführen.

---

## 5. Lokale Ausführung & Befehle

**Voraussetzungen:** [Node.js](https://nodejs.org) 20+ (inkl. `npm`) sowie für das Testen auf physischen Smartphones die App **Expo Go** (iOS / Android).

```bash
# 1. Abhängigkeiten installieren
npm install

# 2. Entwicklungsserver starten
npm run dev
```

| Befehl | Beschreibung |
|--------|--------------|
| `npm run dev` | Startet den lokalen Entwicklungsserver (inkl. API-Proxy für Browser-Tests bzw. Expo Dev-Server) |
| `npm run build` | Führt die TypeScript-Typprüfung und den Production-Build aus |
| `npm run lint` | Prüft den gesamten Quellcode mit `oxlint` auf Code-Qualität und React-Regeln |

---

## 6. Weiterführende Links

- **HSE Chat-Server API (Swagger):** https://www2.hs-esslingen.de/~chkohl/chat/docs/
- **HSE Chat-Server Handbuch:** https://www2.hs-esslingen.de/~chkohl/chat/
- **Backup Chat-Server:** https://api.chat.throin.de
