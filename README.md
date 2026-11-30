# HSE Chat Client

It registers a user at the HSE chat server, handles the token, demonstrates the error codes
and provides a small chat client.

## Features

- **API Test tab** – the four exercise steps
  1. Register (or login if the user already exists – `452`)
  2. Show the token
  3. Validate the token (server answers after ~1 s)
  4. Trigger and explain error codes (only tests that cannot create accounts)
- **Chat tab** – rooms, create room, messages with text / PNG photo / file / location / "important" flag,
  user list, automatic refresh every 3 s
- **Logout** button in the header

## Tech stack

| Tool | Purpose |
|------|---------|
| [React 19](https://react.dev) | UI |
| [TypeScript](https://www.typescriptlang.org) | Type safety |
| [Vite](https://vite.dev) | Dev server, build, proxy to the chat server |
| [Tailwind CSS v4](https://tailwindcss.com) | Styling |
| [oxlint](https://oxc.rs) | Linting |

No other runtime dependencies.

## Project structure

```
.
├── docs/
│   ├── TECHNICAL_DOCUMENTATION.md   # architecture & how everything works
│   ├── ADR_001/
│   │   └── ADR-001.md               # Architecture Decision Record 001 (Framework)
│   └── ADR_002/
│       ├── ADR-002.md               # ADR 002 v1 (Initial State Management & Polling)
│       └── ADR-002-v2-state-management-concept.md # ADR 002 v2 (Unified 3-Tier State Concept across all screens)
├── public/                          # static files (logo, assets)
├── src/
│   ├── api/          # stateless HTTP communication & mock server (client.ts, chatApi.ts, mockServer.ts)
│   ├── context/      # cross-screen UI state (UIContext.tsx) & context provider wiring (AppContext.tsx)
│   ├── hooks/        # auth state (useAuth.ts) & server state / 3s polling (useChat.ts)
│   ├── components/   # shared layout & UI building blocks (Layout.tsx)
│   ├── screens/      # all 15 application screens (Auth.tsx, Chat.tsx, Groups.tsx, Account.tsx)
│   ├── data/         # static module catalog & types (catalog.ts)
│   ├── utils/        # room naming convention parser & file helpers (roomParser.ts, fileToBase64.ts)
│   ├── types.ts      # shared server API types + error code table
│   ├── App.tsx       # root PhoneShell component & screen router
│   └── main.tsx      # entry point
├── index.html
├── vite.config.ts    # Tailwind plugin + /api-proxy & /api-backup-proxy
└── package.json
```

Details: [docs/TECHNICAL_DOCUMENTATION.md](docs/TECHNICAL_DOCUMENTATION.md)

## State-Management-Konzept (ADR-002)

Wir verfolgen für die gesamte App einen einheitlichen Ansatz nach dem Prinzip **„Klein anfangen, bei Bedarf wachsen“** (siehe [ADR-002 v1](docs/ADR_002/ADR-002.md) und die erweiterte Spezifikation [ADR-002 v2](docs/ADR_002/ADR-002-v2-state-management-concept.md)):

| State-Art | Umsetzung in der App | Verbindliche Regel (Was gehört hierhin?) |
|-----------|----------------------|------------------------------------------|
| **1. Lokaler UI-State** | `useState` / `useRef` direkt in der jeweiligen Screen- oder UI-Komponente | Zustände, die nur innerhalb eines einzelnen Screens/Modals relevant sind: Formularfelder, lokale Validierungsfehler (`err`, `busy`), Suchbegriffe (`q`), Dropdown-/Kontextmenüs (`menu`) und lokale Bestätigungsdialoge (`confirmation`). |
| **2. Screen-übergreifender Client- & UI-State** | `useUI()` (`src/context/UIContext.tsx`) & `useAuthContext()` (`src/hooks/useAuth.ts`) | **UIContext (`useUI`):** Navigation-Stack (`screen`, `stack`, `navigate`, `back`), aktiver Kategorie-Tab (`activeChatTab`), Baum-Einklappstatus (`collapsed`), globale Modals (`subgroupModal`, `moduleModalOpen`), Toasts (`toastMsg`) und persistente Barrierefreiheits-Settings (`settings`).<br>**AuthContext (`useAuthContext`):** `userId`, `displayName`, `token`, `remember`, `serverMode` (`live`/`backup`/`mock`) und `accessToken`. *(Wachstumspfad: Zustand)* |
| **3. Server-State (API-Daten & Polling)** | `useServerState()` gekapselt in `useChat` (`src/hooks/useChat.ts`) | Alle vom Backend geladenen, gepollten und synchronisierten Daten: `modules`, `channels`, `serverRooms`, `profiles`, `invitations`, `notifs`, das 3-Sekunden-Nachrichten-Polling (`getmessages`) sowie alle Server-Mutationen (`sendMessage`, `createModule`, `createSubgroup`, `joinModule`, `sendInvite`, `respondInvitation`). Kein Screen ruft `chatApi` direkt am Server-State vorbei auf. *(Wachstumspfad: TanStack Query)* |

## Run locally

**Requirements:** [Node.js](https://nodejs.org) 20 or newer (includes npm).

```bash
# 1. install dependencies
npm install

# 2. start the dev server
npm run dev
```

Open **http://localhost:5173** in the browser.

> The dev server forwards all requests from `/api-proxy` to
> `https://www2.hs-esslingen.de/~chkohl/chat`, so no CORS issues occur.

### Other scripts

| Command | Description |
|---------|-------------|
| `npm run build` | Type check + production build into `dist/` |
| `npm run preview` | Serve the production build locally (proxy included) |
| `npm run lint` | Run oxlint |

## Usage

1. Open the **API Test** tab, enter your HSE user id (e.g. `jaehit00`), a password, nickname and full name.
2. Click **Register** (or **Login** if you get `452`). The token appears in step 2.
3. Click **Validate** – expected answer: `Token valid`.
4. Switch to the **Chat** tab to send messages.

## Links

- Chat server API (Swagger): https://www2.hs-esslingen.de/~chkohl/chat/docs/
- Built-in server manual: https://www2.hs-esslingen.de/~chkohl/chat/
