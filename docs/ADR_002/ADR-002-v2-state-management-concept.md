# ADR-002 (v2): Einheitliches State-Management-Konzept über alle Screens („Klein anfangen, bei Bedarf wachsen“)

**Kurs:** Mobile Applications & User Experience  
**Team:** Jan Ehrler, Asinas Esber, Celine Hidiroglu, Niklas Plecevic  
**Status:** AKZEPTIERT (Erweitert & konkretisiert [ADR-002.md](./ADR-002.md))  
**Baut auf:** [ADR-001](../ADR_001/ADR-001.md) (Framework-Wahl) und [ADR-002 (v1)](./ADR-002.md) (Grundentscheidung React-Bordmittel & Custom Hooks)

---

## 1. Kontext & Verlauf (Evolution von ADR-002 v1 zu v2)

In der ursprünglichen Fassung ([ADR-002.md](./ADR-002.md)) bestand die Anwendung aus einer kleinen API-Testbench mit 3 Tabs (*API-Test*, *Chat*, *Profile*). Dafür wurde entschieden, auf externe State-Libraries zu verzichten und **React-Bordmittel gekapselt in Custom Hooks (`useAuth`, `useChat`)** zu nutzen.

Mit dem Ausbau zur vollständigen Hochschul-Chat-App **HEy!** ist die Anwendung auf **15 Screens** (`Splash`, `Login`, `Register`, `Onboarding`, `Chats`, `ChatView`, `Archive`, `Catalog`, `FreeGroup`, `Invite`, `Invitations`, `FileView`, `Profile`, `Settings`, `Notifications`) sowie globale Modals (`SubgroupModal`, `ModuleModal`) angewachsen.

Bei der Bestandsaufnahme über alle Screens hinweg zeigten sich folgende Wachstumsprobleme:
1. **Monolithischer Context (`AppContext.tsx`):** UI-State (Navigation, Modals, Toasts, Barrierefreiheits-Einstellungen, eingeklappte Modulbäume) und Server-State (Räume, Module, Profile, Einladungen, 3-Sekunden-Nachrichten-Polling) waren in einem einzigen Context zusammengefasst. Jeder Polling-Tick konnte Re-Renders in unbeteiligten UI-Komponenten auslösen.
2. **Doppelte / abweichende State-Haltung pro Screen:**
   - `useChat.ts` existierte als separater Hook, wurde aber nicht genutzt, da die Server-Logik im `AppContext` dupliziert worden war.
   - Der `Profile`-Screen rief `chatApi.getProfiles()` in einem eigenen `useEffect` am zentralen Server-State vorbei auf.
   - Das `X-Access-Token` für den HSE-Live-Server wurde in `Login`, `Register` und `Settings` jeweils mit eigenem lokalen `useState` verwaltet.
   - Der aktive Kategorie-Tab in `Chats` (`WS 26/27` | `Eigene Gruppen` | `Archiv`) lag nur in einem lokalen `useState` und ging beim Öffnen eines Chatraums verloren.

---

## 2. Team-Entscheidung nach dem Prinzip „Klein anfangen, bei Bedarf wachsen“ (AC 1)

Gemäß den Empfehlungen der Vorlesung (*State Management je Framework – Klein anfangen, bei Bedarf wachsen*) legen wir für die gesamte React-App ein **einheitliches 3-Schichten-State-Management-Konzept** fest:

| State-Kategorie | Gewählte Lösung (Aktuell – Schlanker Start) | Skalierungs-/Wachstumsstufe (Bei wachsendem Bedarf) |
| :--- | :--- | :--- |
| **1. Einfacher / lokaler UI-State** | `useState` / `useRef` direkt in der jeweiligen Screen- oder UI-Komponente | Bleibt lokal in der Komponente (`useState` / `useReducer`) |
| **2. Screen-übergreifender Client- & UI-State** | Spezialisierte React Contexts & Hooks: `UIContext` (`useUI`) + `AuthContext` (`useAuthContext` / `useAuth`) | **Zustand** (ersetzt Context-Hierarchien durch selektive Store-Subscriptions ohne Provider) |
| **3. Server-State (API-Daten, Polling, Synchronisation)** | Dedizierter Server-State-Hook `useChat` bereitgestellt über `ServerContext` (`useServerState`) | **TanStack Query** (`useQuery` mit `refetchInterval: 3000`, `useMutation` mit Cache-Invalidierung) |

### Warum wir bewusst beim schlanken Ansatz (ohne externe Zusatz-Abhängigkeiten) bleiben:
- Die klare Trennung in **drei getrennte Context-/Hook-Bereiche** (`useUI`, `useAuthContext`, `useServerState`) löst das Kopplungs- und Re-Render-Problem sofort ohne zusätzliche Bundle-Größe.
- Durch die identischen Hook-Signaturen (`useUI()`, `useAuthContext()`, `useServerState()`) ist der Migrationspfad auf **Zustand** bzw. **TanStack Query** jederzeit ohne Umbau der 15 Screens möglich.

---

## 3. Verbindliche Regeln für das Entwicklungsteam (AC 2)

Damit **nicht pro Screen ein eigener Ansatz** entsteht, gelten für alle bestehenden und neuen Screens folgende verbindliche Regeln:

### Regel 1: Lokaler UI-State (`useState` in der Komponente)
**Was gehört hierhin?**  
Zustände, die **nur innerhalb eines einzigen Screens oder Modals** während dessen Lebensdauer relevant sind und beim Verlassen des Screens verworfen werden dürfen:
- Formulareingaben und Entwürfe (z. B. Nachrichten-Textfeld in `InputBar`, Gruppenname in `FreeGroup`, Modul-Felder in `ModuleModal`, Suchbegriff `q` im `Catalog`).
- Lokale Validierungs- und Ladezustände eines Formulars (`busy`, `err`, `tried`).
- Lokale Overlays/Dialoge innerhalb eines Screens (z. B. 3-Punkte-Menü `menu` und Lösch-/Verlassen-Bestätigungsdialog `confirmation` in `ChatView`, Passwort-Sichtbarkeits-Toggle `visible`).

### Regel 2: Screen-übergreifender Client- & UI-State (`useUI` & `useAuthContext`)
**Was gehört hierhin?**  
Client-Zustände, die **mehrere Screens betreffen** oder **einen Screen-Wechsel bzw. Reload überleben müssen**:
- **Navigation & globale UI (`useUI` aus `src/context/UIContext.tsx`):**
  - Navigations-Stack (`screen`, `stack`, `dir`, `navKey`, `navigate`, `replace`, `reset`, `back`, `tab`).
  - Screen-übergreifende Ansichtsfilter wie der aktive Chat-Kategorie-Tab (`activeChatTab`: `'ws26' | 'custom' | 'archive'`) und der Einklappzustand des Modulbaums (`collapsed`, `toggleCollapsed`, `collapseAll`, `expandAll`).
  - Globale Modals (`subgroupModal`, `moduleModalOpen`), Toast-Benachrichtigungen (`toastMsg`, `toast`) und Datei-Vorschau (`openFileState`, `openFile`).
  - Persistente Barrierefreiheits-Einstellungen (`settings`: Kontrast, Schriftgröße, Tab-Labels, reduzierte Bewegung in `localStorage`) sowie Onboarding-Fortschritt (`onboarded`, `obDone`).
- **Authentifizierung & Server-Modus (`useAuthContext` / `useAuth` aus `src/hooks/useAuth.ts`):**
  - `userId`, `displayName`, `token`, `remember`, `isSessionReady`, `validatingSession`.
  - Aktiver Backend-Endpunkt (`serverMode`: `'live' | 'backup' | 'mock'`) sowie das `accessToken` (`X-Access-Token` für den HSE-Live-Server).
  - **Verbot:** Kein Screen darf `localStorage` oder `getAccessToken()`/`setAccessToken()` direkt am `useAuthContext` vorbei lesen oder beschreiben.

### Regel 3: Server-State (`useServerState` / `useChat` aus `src/hooks/useChat.ts`)
**Was gehört hierhin?**  
Alle Daten, die vom Chat-Server (`www2.hs-esslingen.de`, Backup-Server oder `mockServer`) stammen, gepollt oder dorthin mutiert werden:
- **Abfragen & Synchronisation:**
  - `modules`, `channels`, `serverRooms` (`getchats` inkl. Namenskonventions-Parser für `WS26_MOD_*` und `CUSTOM_*`).
  - `profiles` (`getprofiles`) und `invitations` (`getinvites`).
  - **Nachrichten-Polling (`getmessages`):** Zentrales 3-Sekunden-Intervall für den aktiven Raum (`activeChannel`) mit inkrementeller `lastId`-Abfrage und Deduplizierung.
- **Mutationen:**
  - `sendMessage`, `attachFile` (`postmessage`), `createModule`, `createSubgroup`, `createCustomGroup` (`createchat`), `joinModule`, `joinRoomById`, `respondInvitation` (`joinchat`, `rejectinvite`), `leaveChannel` (`leavechat`), `deleteChannel` (`deletechat`), `sendInvite` (`invite`).
- **Verbot:** Kein Screen und keine UI-Komponente darf `chatApi.*` oder `fetch` direkt in einem eigenen `useEffect` aufrufen. Alle Server-Daten werden ausschließlich über `useServerState()` bezogen und mutiert.

---

## 4. Architektur-Diagramm der State-Trennung (AC 4)

```mermaid
flowchart TB
    subgraph Screens["Screens & UI-Komponenten (src/screens/*, src/components/*)"]
        LocalState["Lokaler UI-State (useState)\nFormular-Inputs, Suchfeld, Dropdown-Menü, Bestätigungsdialog"]
    end

    subgraph ClientLayer["Screen-übergreifender Client-State"]
        UI["UIContext / useUI()\nNavigation-Stack, activeChatTab, collapsed,\nModals, Toasts, Accessibility-Settings"]
        Auth["AuthContext / useAuthContext() (useAuth.ts)\nuserId, displayName, token, remember,\nserverMode (live/backup/mock), accessToken"]
    end

    subgraph ServerLayer["Server-State (useChat.ts)"]
        Server["ServerContext / useServerState()\nmodules, channels, messages (3s Polling),\nprofiles, invitations, notifs & API-Mutationen"]
    end

    subgraph APILayer["Zustandslose API-Schicht (src/api/*)"]
        ChatAPI["chatApi.ts & client.ts / mockServer.ts"]
    end

    Screens -->|"useUI()"| UI
    Screens -->|"useAuthContext()"| Auth
    Screens -->|"useServerState()"| Server
    Server -->|"token, serverMode"| Auth
    Server -->|"GET / POST"| ChatAPI
    Auth -->|"login, register, validatetoken, logout"| ChatAPI
```

---

## 5. Konsequenzen & Wartbarkeit 

1. **Saubere Trennung von UI- und Server-State:**
   - `PhoneShell` (`src/App.tsx`) abonniert nur noch `useUI()`. Ein 3-Sekunden-Polling-Tick im Server-State löst kein Re-Render der gesamten App-Hülle oder Navigation mehr aus.
   - Reine UI-Interaktionen (z. B. Ein-/Ausklappen im Modulbaum, Öffnen eines Modals, Wechseln der Schriftgröße) berühren den Server-State nicht.
2. **Keine doppelten State-Haltungen mehr:**
   - `useChat.ts` ist als einziger Server-State-Hook aktiv; der monolithische Code aus `AppContext.tsx` und der redundante `getProfiles`-Fetch aus `Profile` wurden entfernt.
   - `X-Access-Token` und `activeChatTab` werden konsistent im jeweiligen Context (`useAuthContext` bzw. `useUI`) gehalten.
3. **Klarer Leitfaden für neue Features:**
   - Jedes Teammitglied kann anhand der 3 Regeln sofort entscheiden, ob ein neuer Zustand in `useState` (lokal), `useUI`/`useAuth` (Client-State) oder `useChat` (Server-State) gehört.
