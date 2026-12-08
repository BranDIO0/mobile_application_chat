# Technische Dokumentation: Rollen- & Rechteverteilung (`Admin`, `Dozent`, `Schüler / Studierender`)

**Projekt:** HEy! Chat – Mobile Hochschul-Chat-App (React Native / Expo)  
**Kurs:** Mobile Applications & User Experience  
**Verknüpfte Module:** `src/hooks/useAuth.ts`, `src/hooks/useChat.ts`, `src/utils/roomParser.ts`, `src/screens/Chat.tsx`, `src/screens/Groups.tsx`, `src/screens/Account.tsx`

---

## 1. Zielsetzung & Hintergrund

Da die vorgegebene HTTP-REST-API des Hochschul-Chat-Servers (`www2.hs-esslingen.de/~chkohl/chat`) keine native Rollendatenbank für Dozierende, Studierende und Administratoren bereitstellt, implementiert **HEy! Chat** ein deterministisches, client- und protokollseitiges **3-Rollen-Berechtigungssystem** (`UserRole = 'admin' | 'dozent' | 'student'`).

Zusätzlich verhindert eine **kaskadierende Modul-Löschlogik**, dass beim Löschen eines Moduls verwaiste Unterräume (*„tote Daten“*) auf dem Server zurückbleiben.

Standardmäßig startet jede Person in der Rolle **`admin`**, damit alle Funktionen sofort verfügbar sind. Über den **Rollen-Simulator in den Einstellungen** (analog zum Offline-Test-Schalter) kann jederzeit live und ohne Re-Login in die Sicht und Berechtigungen eines **Dozenten** oder **Schülers / Studierenden** gewechselt werden.

---

## 2. Rollen- & Berechtigungsmatrix

| Berechtigung / Funktion | `admin` (Standard) | `dozent` (Lehrende) | `student` (Schüler / Stud.) |
|-------------------------|:------------------:|:-------------------:|:---------------------------:|
| **Kursen / Modulen im Katalog beitreten (`joinModule`)** | ✅ Ja | ✅ Ja | ✅ Ja |
| **Neues Modul + Hauptkanal anlegen (`createModule`)** | ✅ Ja | ✅ Ja | ❌ Nein *(Button ausgeblendet, Hinweis im Katalog)* |
| **Unterräume (Lerngruppe, Übungsblatt, Projekt) erstellen (`createSubgroup`)** | ✅ Ja | ✅ Ja | ✅ Ja |
| **Freie Gruppen erstellen (`createCustomGroup`)** | ✅ Ja | ✅ Ja | ✅ Ja |
| **Kennzeichnung im Chat (`[Dozent]`-Badge an Nachrichten)** | ➖ Nur bei Dozenten-Kennung | ✅ Automatisch bei jeder Nachricht | ❌ Nein |
| **Eigene Unterräume & eigene freie Gruppen löschen** | ✅ Ja | ✅ Ja | ✅ Ja |
| **Fremde Unterräume & fremde freie Gruppen löschen** | ✅ Ja *(Admin-Override, nur in der App – der Live-Server lässt nur den Owner löschen, siehe Abschnitt 5)* | ❌ Nein | ❌ Nein |
| **Eigene Module (inkl. Kaskaden-Löschung aller Unterräume) löschen** | ✅ Ja | ✅ Ja | ❌ Nein |
| **Fremde Module (inkl. Kaskaden-Löschung aller Unterräume) löschen** | ✅ Ja *(Admin-Override, nur in der App – der Live-Server lässt nur den Owner löschen, siehe Abschnitt 5)* | ❌ Nein | ❌ Nein |
| **Hauptchat (`chatid === 0`) löschen** | ❌ Systemraum geschützt | ❌ Systemraum geschützt | ❌ Systemraum geschützt |

---

## 3. Technische Architektur & Datenfluss

```mermaid
flowchart TD
    Auth["useAuth (src/hooks/useAuth.ts)\nuserRole: 'admin' | 'dozent' | 'student'\n(persistiert in AsyncStorage / localStorage)"]
    Settings["Settings (src/screens/Account.tsx)\n3-Wege Rollen-Simulator\n(Admin · Dozent · Schüler/Stud.)"]
    ChatHook["useChat (src/hooks/useChat.ts)\nBerechtigungs-Guards & Mutationen"]
    
    Settings -->|setUserRole| Auth
    Auth -->|userRole| ChatHook
    
    ChatHook --> Guard1["canCreateModule\n(userRole === 'admin' || userRole === 'dozent')"]
    ChatHook --> Guard2["isChannelOwnedByUser(channel)\n(Prüft Server-Owner, lokale Erstellung & Modul-Owner)"]
    ChatHook --> Guard3["canDeleteChannel(channel)\n(Prüft Rolle + Raumtyp MAIN vs. SUB + Ownership)"]
    ChatHook --> Send["sendMessage()\n(Setzt bei userRole === 'dozent' automatisch '[Dozent] ' Präfix)"]
    ChatHook --> Cascade["deleteChannel(chId)\n(Kaskaden-Löschung: Erst alle Unterräume, dann Modul-Hauptkanal)"]
```

### 3.1 Speicherung & Rollen-Simulator (`src/hooks/useAuth.ts`)
- Der Typ `UserRole` ist definiert als:
  ```ts
  export type UserRole = 'admin' | 'dozent' | 'student';
  ```
- Die aktive Rolle wird unter dem Schlüssel `hey_user_role` persistent gespeichert (Standardwert: `'admin'`).
- In `Settings` (`src/screens/Account.tsx`) befindet sich unter **„Ansicht & Rolle simulieren (Rechte-Test)“** eine `radiogroup` mit den drei Optionen **Admin**, **Dozent** und **Schüler / Stud.**. Ein Wechsel aktualisiert sofort reaktiv alle Screens (`Chats`, `ChatView`, `Catalog`, `Profile`).

### 3.2 Ownership-Erkennung (`isChannelOwnedByUser` in `src/hooks/useChat.ts` & `src/utils/roomParser.ts`)
Ein Raum gilt für den aktuell angemeldeten Nutzer (`userId`) als **eigener Raum (`isOwner: true`)**, wenn mindestens eine der folgenden Bedingungen zutrifft:
1. **Server-Metadaten (`isRoomOwnedByUser` in `roomParser.ts`):**
   - Das vom Server gelieferte Raum-Objekt (`getchats`) besitzt `role === 'owner'` oder `room.owner.userid.toLowerCase() === userId.toLowerCase()`.
2. **In der aktuellen Session erstellte Räume / Module:**
   - Der Raum oder das zugehörige Modul wurde vom Nutzer selbst über `createModule`, `createSubgroup` oder `createCustomGroup` angelegt (`localChannelsRef` / `localModulesRef`).
3. **Mockup-Demonstrationsmodus (`isMockModeEnabled()`):**
   - Im lokalen Mockup-Modus sind Raum `#2` (`Lerngruppe A`) und Raum `#6` (`Webtech-Proj.`) als eigene Räume des Nutzers markiert sowie in der Rolle `dozent` das Modul `Mathe 1`, damit alle Berechtigungsfälle sofort ohne manuelles Anlegen getestet werden können.

### 3.3 Berechtigungs-Guards (`canCreateModule` & `canDeleteChannel`)
In `src/hooks/useChat.ts` kapseln zwei zentrale Funktionen die gesamte Entscheidungslogik:

```ts
const canCreateModule = userRole === 'admin' || userRole === 'dozent';

const canDeleteChannel = useCallback(
  (c?: Channel): boolean => {
    if (!c || c.chatid === 0) return false;
    // 1. Admin darf alle Räume und Module löschen
    if (userRole === 'admin') return true;

    const isMainModuleRoom =
      Boolean(c.moduleId) &&
      (c.subtype === 'main' ||
        c.name.toLowerCase() === 'hauptkanal' ||
        /[:_]MAIN$/i.test(c.rawName));

    // 2. Dozent darf eigene Module und eigene Unterräume löschen
    if (userRole === 'dozent') {
      return isChannelOwnedByUser(c);
    }

    // 3. Schüler / Studierender ('student') darf niemals Module (Hauptkanäle) löschen,
    //    sondern ausschließlich eigene Unterräume oder eigene freie Gruppen
    if (isMainModuleRoom) return false;
    return isChannelOwnedByUser(c);
  },
  [userRole, isChannelOwnedByUser],
);
```

---

## 4. Kennzeichnung von Dozierenden im Chat (`[Dozent]`-Badge)

Damit Nachrichten von Lehrenden auf allen Clients (auch über den unmodifizierten HSE-Chat-Server) zuverlässig als Dozenten-Nachricht erkennbar sind, nutzt **HEy! Chat** eine zweistufige Kennzeichnung:

1. **Beim Senden (`sendMessage` in `src/hooks/useChat.ts`):**
   - Ist `userRole === 'dozent'` aktiv (oder gehört die `userId` zu einer bekannten Dozenten-Kennung via `isDozentUser(userId)`), wird die Nachricht lokal mit `dozent: true` markiert und der an den Server gesendete Text automatisch mit dem Präfix `[Dozent] ` versehen.
2. **Beim Empfangen (`parseChatMessage` in `src/utils/roomParser.ts`):**
   - Empfängt ein Client eine Nachricht, die mit `[Dozent]` beginnt (oder von einer Dozenten-Kennung stammt), entfernt der Parser das technische Text-Präfix `[Dozent]` aus dem Fließtext und setzt `msg.dozent = true`.
   - Die UI (`ChatArea` in `src/components/Layout.tsx`) rendert daraufhin neben dem Absendernamen das rote **`Dozent`**-Badge (`badge-dozent`).

---

## 5. Kaskadierende Modul-Löschung (Schutz vor „toten Daten“)

### Problemstellung
Auf dem HSE-Chat-Server sind sowohl der `Hauptkanal` eines Moduls (z. B. `WS26_MOD_Mathe_1_MAIN`) als auch dessen Unterräume (`WS26_MOD_M1_SUBS_Lerngruppe_A`, `WS26_MOD_M1_SUBE_Uebungsblatt_3`) technisch eigenständige Chat-Räume mit eigener `chatid`.  
Würde beim Löschen eines Moduls nur der `MAIN`-Raum gelöscht, blieben sämtliche Unterräume als verwaiste Räume (*„tote Daten“*) ohne Modul-Hauptkanal auf dem Server zurück.

### Technische Lösung in `getModuleSubchannels` & `deleteChannel`
1. **Ermittlung aller Unterräume (`getModuleSubchannels(moduleId)`):**
   - Durchsucht sowohl die lokal beigetretenen `channels` als auch alle bekannten Server-Räume (`serverRooms`) nach sämtlichen Unterräumen (`subtype !== 'main'`), die zu `moduleId` gehören.
2. **Transaktionale Löschreihenfolge (`deleteChannel(chId)`):**
   - Wird das Löschen für den `Hauptkanal` eines Moduls ausgelöst, prüft der Bestätigungsdialog (`ChatActionConfirm`) vorab alle zugehörigen Unterräume und listet diese dem Nutzer explizit auf (*„Schutz vor toten Daten: Folgende Unterräume werden automatisch zuerst entfernt“*).
   - Nach Bestätigung löscht `deleteChannel` **zuerst sequenziell jeden einzelnen Unterraum** über `chatApi.deleteChat(token, sub.chatid)`.
   - Schlägt das Löschen eines Unterraums fehl (z. B. fehlende Berechtigung auf dem Live-Server), bricht der Vorgang kontrolliert ab, sodass der `Hauptkanal` bestehen bleibt und niemals verwaiste Unterräume entstehen.
   - Erst wenn alle Unterräume erfolgreich gelöscht wurden, wird der `Hauptkanal` des Moduls selbst gelöscht und das Modul im Katalog zurückgesetzt.

### Edge Case: Unterräume anderer Personen (Issue #59)

**Problem:** Der HSE-Server erlaubt `deletechat` **nur dem Eigentümer (Owner)** eines Raums, sonst antwortet er mit **Fehler 460**. Unterräume eines Moduls können aber von anderen Personen angelegt worden sein (z. B. eine Lerngruppe von Studierenden im Modul einer Dozentin). Die App-Rollen `admin` und `dozent` sind nur clientseitig simuliert und ändern daran nichts – auch ein „Admin“ kann auf dem Live-Server keine fremden Räume löschen.

Ohne Vorab-Prüfung lief die Kaskade so ab: Eigene Unterräume wurden gelöscht, beim ersten fremden Unterraum kam Fehler 460, der Vorgang brach ab. Ergebnis war ein **halb gelöschtes Modul**, bereits gelöschte Räume blieben bis zum nächsten Neuladen in der Liste sichtbar, und die Fehlermeldung nannte weder den betroffenen Raum noch, was schon gelöscht war.

**Lösung:**
1. **Vorab-Prüfung (`getModuleDeletionCheck` in `useRoomPermissions.ts`):** Vor dem Löschen wird für den Hauptkanal und jeden Unterraum anhand der Server-Daten (`role` / `owner` aus `getchats`, Hilfsfunktion `getRoomOwnership` in `src/utils/room/roomOwnership.ts`) geprüft, wem er gehört. Ausschlaggebend ist dabei die Eigentümerschaft **laut Server**, nicht die simulierte App-Rolle und nicht die Eigentümerschaft des Moduls.
2. **Blockieren statt halb löschen:** Gehört ein Raum eindeutig jemand anderem, wird **nichts** gelöscht. Der Bestätigungsdialog (`ChatActionConfirm`) zeigt „Modul kann nicht gelöscht werden“, listet die betroffenen Räume mit Eigentümer:in auf und blendet den Löschen-Button aus. Die Eigentümer:innen müssen ihre Räume zuerst selbst löschen.
3. **Absicherung bei veralteten Daten:** Liefert der Server keine Owner-Infos oder haben sie sich inzwischen geändert und es kommt trotzdem mitten in der Kaskade ein Fehler, nimmt `deleteChannel` die bereits gelöschten Räume sofort aus der Liste, meldet genau, bei welchem Raum abgebrochen wurde und was schon gelöscht ist, und lädt die Räume neu.
4. **Mockup:** Der Mock-Server verhält sich jetzt wie der Live-Server: Räume haben einen Owner, und `deletechat` auf einen fremden Raum liefert Fehler 460. Im Demo-Datensatz gehört `Übungsblatt 3` (#3) der Person `abcdit09`, sodass sich der Edge Case beim Löschen von „Mathe 1“ direkt nachstellen lässt.
