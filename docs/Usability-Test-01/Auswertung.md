# Usability-Evaluation & Ticket-Ableitung – HEy!

## 1. Quantitative & Qualitative Gesamtauswertung (N = 3 Testpersonen)

### 1.1 Single Ease Question (SEQ: 1 = sehr schwierig, 7 = sehr einfach)

| Aufgabe | Szenario | TP 1 | TP 2 | TP 3 | **Ø (Mittelwert)** | Zögern / Überlegen beim Klick? |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| **Task 1** | Konto erstellen / Login & Onboarding | 7 | 7 | 7 | **7,00** | 0/3 (Nein) |
| **Task 2** | Modulkatalog: Kurs beitreten & Hauptkanal öffnen | 4 | 6 | 5 | **5,00** | 2/3 (TP 1: Unübersichtlicher Chat; TP 3: Hauptgruppe nach Beitritt finden) |
| **Task 3** | Untergruppe in *Mathe 1* erstellen & Nachricht/Datei senden | 6 | 7 | 7 | **6,67** | 0/3 (Nein – aber TP 2 & TP 3 merken fehlende Typ-Abgrenzung an) |
| **Task 4** | Kommiliton:in per Kürzel einladen & eigene Einladungen prüfen | 6 | 6 | 6 | **6,00** | 1/3 (TP 2: Symbol nicht eindeutig; TP 3: Offene Einladungen nicht sofort gefunden) |
| **Task 5** | Vergangenen Kurs (Archiv) finden & Anzeigenamen ändern | 6 | 6 | 7 | **6,33** | 1/3 (TP 1: Initiales Finden nicht leicht; TP 2: Musste ganz unten gesucht werden) |

---

### 1.2 Was bereits sehr gut funktioniert (Positive Findings)
* **Login & Onboarding (Task 1 – Ø 7,0):** Durchgängig als *„selbsterklärend"*, *„übersichtlich"* und *„eindeutig"* bewertet. Hochschulkürzel und Passwortanforderungen wurden sofort verstanden.
* **Archiv-Read-Only-Modus (Frage 7):** Alle 3 Testpersonen erkannten im archivierten Kurs sofort und ohne Rückfragen, warum dort nicht mehr geschrieben werden kann ([`Archive`](file:///c:/Users/Jan/Documents/Studium/Vorlesunges_Skripte/WiSe_2026/MobileUI/Übung/src/screens/Chat.tsx#L190-L211)).
* **Rollen-Kennzeichnung `[Dozent]` (Frage 6):** Der visuelle Unterschied zwischen Studierenden- und Dozierenden-Nachrichten fiel allen sofort positiv auf und wurde als hilfreich im Studienalltag bewertet (TP 1 wünscht sich das Badge lediglich *„ein bisschen dezenter"*).
* **Grundlegende Datei- & Chat-Interaktion (Task 3):** Symbole im Chat und beim Datei-Upload entsprechen bekannten Mental Models (*„funktioniert wie bei jeder Chat-App"*).

---

## 2. Usability-Findings (Schweregrad 3 – 4)

> [!IMPORTANT]
> **Bewertungsskala (angelehnt an Jakob Nielsen):**
> * **Schweregrad 4 (Usability-Katastrophe / Kritisch):** Verhindert oder verzögert zentrale Arbeitsabläufe massiv; betrifft die Kern-Architektur der App bei realistischer Nutzung (5–6 Module pro Semester). Muss zwingend vor dem Release behoben werden.
> * **Schweregrad 3 (Schwerwiegendes Usability-Problem):** Führt zu deutlichem Zögern, Suchaufwand oder Fehlbedienung (niedrigerer SEQ-Wert, explizite Nennung als „Größte Hürde"). Hohe Priorität.

---

### Finding F1: Visuelle Überladung & fehlende Skalierbarkeit der Chat-Baumstruktur (`Chats`)
* **Schweregrad:** **4 (Kritisch)**
* **Betroffene Komponenten:** [`Chats`](file:///c:/Users/Jan/Documents/Studium/Vorlesunges_Skripte/WiSe_2026/MobileUI/Übung/src/screens/Chat.tsx#L76-L133), [`TreeGroup`](file:///c:/Users/Jan/Documents/Studium/Vorlesunges_Skripte/WiSe_2026/MobileUI/Übung/src/screens/Chat.tsx#L21-L74)
* **Evidenz aus den Tests:**
  * Niedrigster SEQ-Wert im gesamten Test (**Task 2: Ø 5,0**, TP 1 vergibt **4/7**).
  * **TP 1:** *„Chat-Liste wirkt zu viel"*, *„Ist zu viel [bei 5–6 Kursen]"*, *„Ein Button (und nicht unter jedem Modul) und dann Modul für Untergruppe wählen"*, *„Größte Hürde: Chat-Liste, Rest lassen"*.
  * **TP 2:** *„Wenn viele Gruppen, verschwindet die Übersicht – alles sollte initial zugeklappt sein"*, *„Größte Hürde: [...] nicht aufgeklappt"*.
  * **TP 3:** *„Wenn alle Module da stehen, wird es unübersichtlich – muss aufgepasst werden, wenn zu viele Module auf einmal sind"*.
* **Ursachenanalyse:**
  1. In [`Chats`](file:///c:/Users/Jan/Documents/Studium/Vorlesunges_Skripte/WiSe_2026/MobileUI/Übung/src/screens/Chat.tsx#L87-L96) sind standardmäßig mehrere Module gleichzeitig aufgeklappt (`collapsed` enthält initial nur das Archiv).
  2. Unter **jedem einzelnen** aufgeklappten Modul wird permanent ein eigener `+ Untergruppe`-Button ([`tree-add`](file:///c:/Users/Jan/Documents/Studium/Vorlesunges_Skripte/WiSe_2026/MobileUI/Übung/src/screens/Chat.tsx#L66-L71)) gerendert. Bei 5–6 Kursen entstehen so 6–7 wiederholte Aktions-Buttons in derselben Liste.
  3. Hauptkanal und Untergruppen nutzen exakt dasselbe Icon (`MessageCircle`) und denselben Farbton, wodurch die Hierarchie zwischen Modul-Header, Hauptkanal und Untergruppen verschwimmt.

---

### Finding F2: Fehlende Weiterleitung / Orientierungsverlust nach Kursbeitritt im Modulkatalog
* **Schweregrad:** **3 (Schwerwiegend)**
* **Betroffene Komponenten:** [`Catalog`](file:///c:/Users/Jan/Documents/Studium/Vorlesunges_Skripte/WiSe_2026/MobileUI/Übung/src/screens/Groups.tsx#L17-L93), [`joinModule`](file:///c:/Users/Jan/Documents/Studium/Vorlesunges_Skripte/WiSe_2026/MobileUI/Übung/src/context/AppContext.tsx)
* **Evidenz aus den Tests:**
  * **TP 3 (Task 2 – SEQ 5):** Musste überlegen, wo hingeklickt werden soll: *„Hauptgruppe nach Beitritt finden"*, *„Wusste nach Beitritt nicht, wohin ich muss zum Hauptchat"*.
  * **Expliziter Lösungswunsch (TP 3):** *„Wenn im Modulkatalog auf Beitreten gedrückt wird, [soll man] sofort in die Hauptgruppe weitergeleitet werden"* bzw. *„Wenn ich Gruppe beitrete, dann soll Dropdown mit Kanälen geöffnet werden"*.
* **Ursachenanalyse:**
  * Klickt ein:e Nutzer:in im [`Catalog`](file:///c:/Users/Jan/Documents/Studium/Vorlesunges_Skripte/WiSe_2026/MobileUI/Übung/src/screens/Groups.tsx#L63-L83) auf `Beitreten`, wechselt der Button lediglich zum statischen Badge `✓ Beigetreten` (plus kleinem `+`-Icon für Untergruppen). Es gibt weder einen direkten Sprung in den Hauptkanal noch einen klickbaren Button *„Zum Hauptkanal"*. Die Testperson muss selbstständig über die untere TabBar zurück zu *Chats* wechseln und dort den neuen Kurs in der (ohnehin vollen) Baumstruktur suchen.

---

### Finding F3: Fehlende visuelle Differenzierung von Untergruppen-Typen & Hauptkanälen
* **Schweregrad:** **3 (Schwerwiegend)**
* **Betroffene Komponenten:** [`TreeGroup`](file:///c:/Users/Jan/Documents/Studium/Vorlesunges_Skripte/WiSe_2026/MobileUI/Übung/src/screens/Chat.tsx#L50-L63), [`SubgroupModal`](file:///c:/Users/Jan/Documents/Studium/Vorlesunges_Skripte/WiSe_2026/MobileUI/Übung/src/screens/Chat.tsx#L258-L265)
* **Evidenz aus den Tests:**
  * **TP 2:** *„Wie kommen Typen zustande?"*, *„Farbton Untergruppe nicht ganz ersichtlich"*, *„Untergruppen deutlicher abheben"*.
  * **TP 3:** *„Probleme bei Typfindung"*, *„Untergruppe-Unterscheidung kontrastreicher"*, *„Untergruppe: Icons ändern abhängig vom Typ"*, *„Größte Hürde: Icons bei Untergruppen"*.
* **Ursachenanalyse:**
  * Beim Erstellen einer Untergruppe im [`SubgroupModal`](file:///c:/Users/Jan/Documents/Studium/Vorlesunges_Skripte/WiSe_2026/MobileUI/Übung/src/screens/Chat.tsx#L259-L264) muss zwingend ein **Typ** (*Lerngruppe*, *Übungsblatt*, *Projekt*) ausgewählt werden.
  * In der Chat-Liste ([`TreeGroup`](file:///c:/Users/Jan/Documents/Studium/Vorlesunges_Skripte/WiSe_2026/MobileUI/Übung/src/screens/Chat.tsx#L56-L61)) hat diese Auswahl jedoch **keinerlei sichtbare Auswirkung**: Alle Kanäle erhalten dasselbe generische Sprechblasen-Icon (`MessageCircle`), und der gewählte Typ wird nirgends als Badge, Farbe oder spezifisches Icon angezeigt. Das verletzt das UX-Prinzip des *Systemstatus-Feedbacks* und erschwert das Scannen der Kanalliste.

---

### Finding F4: Uneindeutiges Einladen-Icon im Chat & versteckte Platzierung offener Einladungen
* **Schweregrad:** **3 (Schwerwiegend)**
* **Betroffene Komponenten:** [`ChatView`](file:///c:/Users/Jan/Documents/Studium/Vorlesunges_Skripte/WiSe_2026/MobileUI/Übung/src/screens/Chat.tsx#L156-L185), [`TabBar`](file:///c:/Users/Jan/Documents/Studium/Vorlesunges_Skripte/WiSe_2026/MobileUI/Übung/src/components/Layout.tsx) / `Invitations`
* **Evidenz aus den Tests:**
  * Alle 3 Testpersonen bewerteten Task 4 mit **SEQ 6** (keine Bestnote).
  * **TP 1:** Nutzte das `⋮`-Drei-Punkte-Menü statt des direkten Header-Buttons bzw. suchte die Funktion außerhalb des Chats.
  * **TP 2:** Musste beim Klicken überlegen (*„Ja – Symbol nicht eindeutig"*, *„Deutlichere Icons fürs Personen hinzufügen"*, *„Größte Hürde: Einlade-Symbole"*).
  * **TP 3:** *„Wurde gefunden, aber musste kurz überlegen"*, *„Offene Einladungen werden nicht sofort gefunden – nicht ganz offensichtlich, wo es ist"*.
* **Ursachenanalyse:**
  * Im [`ChatView`-Header](file:///c:/Users/Jan/Documents/Studium/Vorlesunges_Skripte/WiSe_2026/MobileUI/Übung/src/screens/Chat.tsx#L160-L162) wird das generische Gruppen-Icon `<Users />` (zwei Personen ohne Plus) verwendet, obwohl die Aufgabe im Testleitfaden (und die Erwartungshaltung der Nutzer) ein **`<UserPlus />`-Icon** (Person mit Plus) fürs Einladen vorsieht. `<UserPlus />` ist aktuell erst im versteckten `⋮`-Menü ([Zeile 173](file:///c:/Users/Jan/Documents/Studium/Vorlesunges_Skripte/WiSe_2026/MobileUI/Übung/src/screens/Chat.tsx#L173)) sichtbar.
  * Zudem sind *eigene offene Einladungen* für Nutzer:innen, die sich gerade innerhalb eines Chats oder im Einladen-Dialog befinden, nicht direkt verknüpft oder über einen Schnellzugriff im Header/Invite-Screen erreichbar.

---

### Finding F5: Auffindbarkeit & fehlende Semester-Gruppierung des Archivs bei vielen Modulen
* **Schweregrad:** **3 (Schwerwiegend)**
* **Betroffene Komponenten:** [`Chats`](file:///c:/Users/Jan/Documents/Studium/Vorlesunges_Skripte/WiSe_2026/MobileUI/Übung/src/screens/Chat.tsx#L104-L106)
* **Evidenz aus den Tests:**
  * **TP 1 (Task 5 – SEQ 6, Zögern: Ja):** *„Initiales Finden war nicht leicht – wenn man es einmal weiß, offensichtlich"*.
  * **TP 2 (Task 5 – SEQ 6):** *„Musste aber gesucht werden, da ganz unten. Nicht unten, sondern eher oben machen [z. B. Filter/Tab]. Bessere Gruppierung nach Jahr oder Semester wegen vielen Modulen, die es sein könnten."*
* **Ursachenanalyse:**
  * Das Archiv ist aktuell als einzelner, standardmäßig zugeklappter Baumknoten (`Archiv SS25`) ganz am Ende der langen `Chats`-Liste platziert. Bei 5–6 aktiven Modulen plus „Eigene Gruppen" rutscht das Archiv weit unter den sichtbaren Bereich (*Below the Fold*). Zudem fehlt bei mehreren vergangenen Semestern eine Gruppierung nach Semester/Jahr oder ein schneller Filter-Chip (z. B. `Aktiv` | `Archiv`) im oberen Bereich der Chat-Ansicht.

---

## 3. Abgeleitete Entwicklungs-Tickets (Backlog)

Die folgenden Tickets adressieren alle Findings der Schweregrade 3 und 4 sowie das wiederholte Zusatz-Feedback aus den Abschlussfragen:

---

### TICKET-01: Überarbeitung der Chat-Baumstruktur (Initialer Collapse-State, Filter-Tabs & Globaler Create-Button)
* **Bezug:** Finding F1 (Schweregrad 4), Finding F5 (Schweregrad 3)
* **Priorität:** 🔴 Höchste (Blocker / P0)
* **Betroffene Dateien:** [`src/screens/Chat.tsx`](file:///c:/Users/Jan/Documents/Studium/Vorlesunges_Skripte/WiSe_2026/MobileUI/Übung/src/screens/Chat.tsx), [`src/context/AppContext.tsx`](file:///c:/Users/Jan/Documents/Studium/Vorlesunges_Skripte/WiSe_2026/MobileUI/Übung/src/context/AppContext.tsx)
* **User Story:** *Als Studierende:r mit 5–6 Kursen im Semester möchte ich eine aufgeräumte, kompakte Chat-Übersicht haben, damit ich nicht durch permanente „+ Untergruppe"-Buttons und aufgeklappte Listen den Überblick verliere.*
* **Umsetzungsdetails & Akzeptanzkriterien (AC):**
  - [ ] **AC 1 (Initial zugeklappt / Accordion-Modus):** Module sind initial zugeklappt (oder maximal das zuletzt aktive Modul ist geöffnet). Optional: Öffnen eines Moduls klappt andere automatisch zu oder bietet einen „Alle einklappen"-Toggle.
  - [ ] **AC 2 (Reduktion der `+ Untergruppe`-Buttons):** Der permanente, großflächige `+ Untergruppe`-Button unter *jedem* einzelnen Modul wird entfernt. Stattdessen gibt es:
    1. Ein kompaktes `+`-Icon direkt rechts in der Modul-Kopfzeile (`tree-head`) **oder**
    2. Einen zentralen Action-Button (`+ Gruppe / Untergruppe`), bei dem im Modal das zugehörige Modul per Dropdown vorausgewählt/gewechselt werden kann (Feedback TP 1).
  - [ ] **AC 3 (Semester-/Archiv-Filter oben statt ganz unten):** Oberhalb der Chat-Liste werden kompakte Segmented-Control-Tabs / Filter-Chips eingefügt (`Aktuelles Semester (WS26)` | `Eigene Gruppen` | `Archiv (SS25)`), damit das Archiv sofort oben auffindbar ist (Feedback TP 1 & TP 2) und nach Semestern gruppiert werden kann.

---

### TICKET-02: Visuelle Differenzierung von Hauptkanal & Untergruppen-Typen (Icons, Farben & Kontrast)
* **Bezug:** Finding F3 (Schweregrad 3), Finding F1 (Schweregrad 4)
* **Priorität:** 🟠 Hoch (P1)
* **Betroffene Dateien:** [`src/screens/Chat.tsx`](file:///c:/Users/Jan/Documents/Studium/Vorlesunges_Skripte/WiSe_2026/MobileUI/Übung/src/screens/Chat.tsx), [`src/data/catalog.ts`](file:///c:/Users/Jan/Documents/Studium/Vorlesunges_Skripte/WiSe_2026/MobileUI/Übung/src/data/catalog.ts), [`src/index.css`](file:///c:/Users/Jan/Documents/Studium/Vorlesunges_Skripte/WiSe_2026/MobileUI/Übung/src/index.css)
* **User Story:** *Als Nutzer:in möchte ich in der Kanalliste sofort anhand von Icon, Farbe und Einrückung erkennen, ob es sich um den offiziellen Hauptkanal, eine Lerngruppe, ein Übungsblatt oder ein Projekt handelt.*
* **Umsetzungsdetails & Akzeptanzkriterien (AC):**
  - [ ] **AC 1 (Typ-spezifische Icons):** In [`TreeGroup`](file:///c:/Users/Jan/Documents/Studium/Vorlesunges_Skripte/WiSe_2026/MobileUI/Übung/src/screens/Chat.tsx#L50-L63) werden je nach Kanal-Typ unterschiedliche Lucide-Icons gerendert:
    * **Hauptkanal (`# Allgemein`):** `<Megaphone />` oder `<Hash />` (optisch hervorgehoben als Hauptkanal)
    * **Typ „Lerngruppe":** `<Users />` oder `<BookOpen />`
    * **Typ „Übungsblatt":** `<FileText />` oder `<ClipboardList />`
    * **Typ „Projekt":** `<FolderKanban />` oder `<Code />`
  - [ ] **AC 2 (Kontrast & Hierarchie):** Untergruppen erhalten eine klare visuelle Einrückung (z. B. vertikale Baum-Linie links) sowie einen kontrastreichen Typ-Tag/Farbakzent (Feedback TP 2 & TP 3: *„Untergruppen deutlicher/kontrastreicher abheben"*).

---

### TICKET-03: Direkter Flow nach Kursbeitritt im Modulkatalog („Zum Hauptkanal"-Weiterleitung)
* **Bezug:** Finding F2 (Schweregrad 3)
* **Priorität:** 🟠 Hoch (P1)
* **Betroffene Dateien:** [`src/screens/Groups.tsx`](file:///c:/Users/Jan/Documents/Studium/Vorlesunges_Skripte/WiSe_2026/MobileUI/Übung/src/screens/Groups.tsx#L63-L84), [`src/context/AppContext.tsx`](file:///c:/Users/Jan/Documents/Studium/Vorlesunges_Skripte/WiSe_2026/MobileUI/Übung/src/context/AppContext.tsx)
* **User Story:** *Als Studierende:r möchte ich nach dem Klick auf „Beitreten" im Modulkatalog direkt in den Hauptkanal des Kurses gelangen (oder mit einem Klick dorthin springen können), ohne erst manuell in der Chat-Liste danach suchen zu müssen.*
* **Umsetzungsdetails & Akzeptanzkriterien (AC):**
  - [ ] **AC 1 (Direkt-Navigation oder Action-Toast):** Beim Klick auf `Beitreten` in [`Catalog`](file:///c:/Users/Jan/Documents/Studium/Vorlesunges_Skripte/WiSe_2026/MobileUI/Übung/src/screens/Groups.tsx#L79-L81) wird das entsprechende Modul in der Chat-Liste automatisch aufgeklappt (`collapsed` bereinigt) und der Nutzer direkt in den Hauptkanal (`ChatView`) navigiert (oder erhält einen klickbaren Button `Hauptkanal öffnen →` direkt am Kurseintrag im Katalog).
  - [ ] **AC 2 (Klickbare „Beigetreten"-Zeile):** Bei bereits beigetretenen Kursen im Modulkatalog öffnet ein Klick auf die Modulkarte oder auf das `Beigetreten`-Badge direkt den zugehörigen Hauptkanal.

---

### TICKET-04: Eindeutiges Einladen-Icon (`UserPlus`) im Chat-Header & Verknüpfung offener Einladungen
* **Bezug:** Finding F4 (Schweregrad 3)
* **Priorität:** 🟠 Hoch (P1)
* **Betroffene Dateien:** [`src/screens/Chat.tsx`](file:///c:/Users/Jan/Documents/Studium/Vorlesunges_Skripte/WiSe_2026/MobileUI/Übung/src/screens/Chat.tsx#L160-L165), [`src/screens/Groups.tsx`](file:///c:/Users/Jan/Documents/Studium/Vorlesunges_Skripte/WiSe_2026/MobileUI/Übung/src/screens/Groups.tsx#L206-L250)
* **User Story:** *Als Gruppenmitglied möchte ich das Einladen-Symbol im Chat-Header sofort als „Person hinzufügen" erkennen und von dort aus auch meine eigenen offenen Einladungen schnell prüfen können.*
* **Umsetzungsdetails & Akzeptanzkriterien (AC):**
  - [ ] **AC 1 (`UserPlus`-Icon im Header):** In [`ChatView`](file:///c:/Users/Jan/Documents/Studium/Vorlesunges_Skripte/WiSe_2026/MobileUI/Übung/src/screens/Chat.tsx#L160-L162) wird das generische `<Users size={22} />`-Icon durch `<UserPlus size={22} />` (optional ergänzt durch ein kurzes Label oder Tooltip `Einladen`) ersetzt.
  - [ ] **AC 2 (Querverlinkung zu „Meine offenen Einladungen"):** Im Screen [`Invite`](file:///c:/Users/Jan/Documents/Studium/Vorlesunges_Skripte/WiSe_2026/MobileUI/Übung/src/screens/Groups.tsx#L206) (oder im Header der Chat-Übersicht) wird ein direkter Banner/Link *„Offene Einladungen ansehen (X)"* integriert, damit Nutzer:innen, die im Einladen-Kontext nach ihren eigenen Einladungen suchen (Task 4, TP 3), ohne Umweg zum Tab `Einladungen` gelangen.

---

### TICKET-05 (Nice-to-Have / Schweregrad 2): Dezentere Gestaltung des `[Dozent]`-Badges
* **Bezug:** Frage 6 (TP 1: *„Deutlicher und sofortiger Unterschied – bisschen dezenter machen"*)
* **Priorität:** 🟢 Niedrig (P2 – Polish)
* **Betroffene Dateien:** [`src/components/Layout.tsx`](file:///c:/Users/Jan/Documents/Studium/Vorlesunges_Skripte/WiSe_2026/MobileUI/Übung/src/components/Layout.tsx), [`src/index.css`](file:///c:/Users/Jan/Documents/Studium/Vorlesunges_Skripte/WiSe_2026/MobileUI/Übung/src/index.css)
* **Akzeptanzkriterien (AC):**
  - [ ] **AC 1:** Die visuelle Hervorhebung von Dozierenden-Nachrichten (`[Dozent]`) bleibt klar erkennbar, wird aber in Sättigung/Rahmendicke leicht entschärft, sodass längere Dozierenden-Nachrichten den Lesefluss im Chat nicht visuell erschlagen.
## **4. Feature- & Erweiterungs-Tickets aus den Nutzergesprächen**

Neben den reinen Usability-Hürden kamen in den Nachgesprächen (insb. zu Frage 10 _„Fehlendes Feature / Alleinstellungsmerkmal gegenüber Discord & WhatsApp"_ sowie durch Beobachtung beim Testen) vier weiterführende Produkt-Ideen auf:

---

### **TICKET-06: Barrierefreiheit (Accessibility / A11y-Modus & WCAG-Konformität)**

- **Bezug:** Nutzergespräche + Beobachtungen zu Farbkontrasten (TP 2/TP 3: _„Farbton Untergruppe nicht ganz ersichtlich"_, _„Unterscheidung kontrastreicher"_) & Icon-only Navigation (`TabBar`).
- **Priorität:** 🟠 Hoch (P1 – Inklusion & Mobile UI Best Practices)
- **Betroffene Dateien:** `src/screens/Account.tsx`, `src/components/Layout.tsx`, `src/index.css`, `src/context/AppContext.tsx`
- **User Story:** _Als Studierende:r mit Sehbeeinträchtigung oder motorischen Einschränkungen möchte ich Schriftgröße, Kontrast und sichtbare Text-Labels anpassen können sowie eine vollständige Screenreader-Unterstützung haben, um HEy! barrierefrei nutzen zu können._
- **Umsetzungsdetails & Akzeptanzkriterien (AC):**
    - **AC 1 (Barrierefreiheits-Sektion in `Settings`):** Neue Einstellungsoptionen unter `Einstellungen → Barrierefreiheit`:
        - **Hoher Kontrast (High-Contrast Mode):** Erhöht Kontrastverhältnisse auf mindestens WCAG AA/AAA (4.5:1 bzw. 7:1), insbesondere bei Untergruppen, gedämpften Texten (`muted`) und Badges.
        - **Schriftgröße skalieren:** Auswahl zwischen `Standard (100 %)`, `Groß (115 %)` und `Sehr groß (130 %)` über CSS-Custom-Properties.
        - **Text-Labels in der TabBar einblenden:** Ergänzt die reinen Icons in der unteren `TabBar` um sichtbare Beschriftungen (`Chats`, `Katalog`, `Einladungen`, `Infos`).
    - **AC 2 (Screenreader & Semantik):** Alle interaktiven Elemente (insb. Icon-Buttons im Header und Modal-Overlays) erhalten aussagekräftige `aria-label`-, `aria-live="polite"`- (für eingehende Nachrichten & Toasts) und `role="dialog"`-Attribute sowie mindestens `44×44 px` Touch-Target-Größe.
    - **AC 3 (`prefers-reduced-motion`):** Respektiert die Systemeinstellung zur Reduzierung von Animationen.

---

### **TICKET-07: KI-Assistent im Kurs-Chat (Chat-Zusammenfassung & automatische Termin-/Pin-Extraktion)**

- **Bezug:** Nutzergespräche & Frage 10 (TP 1: _„Gibt halt Discord, wieso dann das? Anderes Merkmal fehlt, um sich von Bestehendem abzuheben"_).
- **Priorität:** 🟠 Hoch (P1 – Key Differentiator / USP gegenüber WhatsApp & Discord)
- **Betroffene Dateien:** `src/screens/Chat.tsx`, `src/components/Layout.tsx`, `src/data/catalog.ts`
- **User Story:** _Als Studierende:r möchte ich mir lange Chatverläufe per Klick von einer KI zusammenfassen lassen und wichtige Nachrichten (z. B. Klausurtermine, Abgabefristen, Dozierenden-Hinweise) automatisch hervorgehoben bekommen, damit ich keine prüfungsrelevanten Infos im Chat-Rauschen verpasse._
- **Umsetzungsdetails & Akzeptanzkriterien (AC):**
    - **AC 1 (✨ KI-Zusammenfassung / „Was habe ich verpasst?"):** Im `ChatView` wird ein `✨ KI-Zusammenfassung`-Button (im SubHeader oder als schwebendes Chip-Banner bei ungelesenen Nachrichten) angeboten. Ein Klick öffnet ein kompaktes Bottom-Sheet/Banner mit:
        - **TL;DR (Kernaussagen)** der letzten Nachrichten im Kanal
        - **Offene Fragen / To-Dos** aus den Lerngruppen
    - **AC 2 (Automatische Erkennung & Anzeige von Terminen / wichtigen Nachrichten):**
        - Nachrichten mit Datums-/Zeitangaben (z. B. _„Abgabe Übungsblatt 3 am Fr, 15.11. um 14:00 Uhr"_, _„Klausur am …"_, _„Raumwechsel"_) sowie `[Dozent]`-Ankündigungen (Feld `important?: boolean` in `Msg` ist im Datenmodell bereits vorbereitet!) werden automatisch erkannt.
        - Oben im `ChatView` erscheint eine ausklappbare Leiste **📌 Wichtige Infos & Termine (X)**, die alle erkannten Fristen, Klausurtermine und Dozierenden-Pins gebündelt anzeigt (mit Sprungmarke zur Original-Nachricht).

---

### **TICKET-08: Proaktive kontextsensitive Hilfe & In-App-Feedback bei Frustrations-/„Stuck"-Erkennung**

- **Bezug:** Nutzergespräche & Beobachtung aus Frage 2 (_„Gab es in diesem Schritt einen Moment, in dem du kurz überlegen musstest, wo du hinklicken sollst?"_).
- **Priorität:** 🟡 Mittel (P1/P2 – Smart UX & Continuous Feedback)
- **Betroffene Dateien:** `src/context/AppContext.tsx`, `src/components/Layout.tsx`, neues Hook/Widget `src/hooks/useStuckDetection.ts`
- **User Story:** _Als Nutzer:in, der/die in einem Flow nicht weiterweiß und mehrfach hin- und herklickt, möchte ich unaufdringlich Hilfe für den aktuellen Screen oder ein schnelles Feedback-Formular angeboten bekommen, damit ich mein Ziel trotzdem erreiche und Hürden direkt melden kann._
- **Umsetzungsdetails & Akzeptanzkriterien (AC):**
    - **AC 1 (Heuristik zur „Stuck"-Erkennung):** Ein leichter Hintergrund-Tracker erkennt typische Orientierungslosigkeits-Muster:
        - **Rapid Tab/Screen Switching:** ≥3\ge 3≥3 Screen- oder Tab-Wechsel innerhalb von 8 Sekunden ohne abgeschlossene Aktion (z. B. Suche nach dem Hauptkanal nach Beitritt oder Suche nach offenen Einladungen).
        - **Rage Clicks / Repeated Toggles:** Mehrfaches schnelles Auf- und Zuklappen von Modul-Bäumen in `Chats` oder Klicks auf nicht-interaktive Badges (wie `✓ Beigetreten`).
    - **AC 2 (Nicht-invasives Hilfe-/Feedback-Prompt):** Sobald der Stuck-Zustand erkannt wird, blendet sich unten ein dezenter, wegwischbarer Hilfe-Banner/Toast ein:
        - **Text:** _„Suchst du etwas Bestimmtes? Brauchst du Unterstützung oder möchtest du uns Feedback geben?"_
        - **Aktion 1 – `Kurzhilfe anzeigen`:** Zeigt kontextabhängige Quick-Links für den aktuellen Screen (z. B. _„Direkt zu deinen offenen Einladungen"_, _„Archivierte Kurse öffnen"_, _„Untergruppe anlegen"_).
        - **Aktion 2 – `Feedback geben`:** Öffnet ein Mini-Modal (1-Klick-Bewertung 😡/😐/😍 + kurzes Freitextfeld _„Was war gerade unklar?"_), das direkt den aktuellen `ScreenId`-Kontext mitschickt.
    - **AC 3 (Cooldown / Nicht nerven):** Nach dem Schließen wird der Prompt für die aktuelle Sitzung (oder mind. 10 Minuten) unterdrückt bzw. kann in den Einstellungen deaktiviert werden.

---

### **🎫 TICKET-09: Studiengangs-Erkennung anhand des HS-Kürzels & automatische Modul-Vorfilterung**

- **Bezug:** Nutzergespräche + Frage 10 (TP 3: _„Wenn alle Module da stehen, wird es unübersichtlich – muss aufgepasst werden, wenn zu viele Module auf einmal sind"_).
- **Priorität:** 🟠 Hoch (P1 – Personalisierung & Reduktion von Information Overload)
- **Betroffene Dateien:** `src/screens/Groups.tsx`, `src/data/catalog.ts`, `src/screens/Auth.tsx`, `src/screens/Account.tsx`
- **User Story:** _Als Studierende:r der Hochschule Esslingen möchte ich, dass die App anhand meines Hochschulkürzels (z. B. `...it...` für IT/Informatik, `...sw...` für Softwaretechnik, `...wi...` für Wirtschaftsinformatik, `...mb...` für Maschinenbau) automatisch meinen Studiengang erkennt und im Modulkatalog standardmäßig nur die für mich relevanten Module anzeigt._
- **Umsetzungsdetails & Akzeptanzkriterien (AC):**
    - **AC 1 (Studiengangs-Parser aus dem HS-Kürzel):** An der Hochschule Esslingen folgen Kürzel dem Schema `[4 Buchstaben Nachname/Vorname][2 Buchstaben Studiengang/Fakultät][2 Ziffern]` (z. B. `jaehit00` →\rightarrow→ `it` = Informatik / Informationstechnik, `abcdsw01` →\rightarrow→ `sw` = Softwaretechnik, `abcdwi02` →\rightarrow→ `wi` = Wirtschaftsinformatik). Eine Hilfsfunktion `parseProgramFromUserId(userId)` extrahiert das Studiengangskürzel automatisch beim Login/Registrieren.
    - **AC 2 (Vorfilterung im `Catalog`):**
        - Module in `INITIAL_MODULES` erhalten ein Feld `programs: string[]` (z. B. `['it', 'sw', 'wi']`).
        - Im Modulkatalog ist standardmäßig der Filter-Chip **„Mein Studiengang (`IT — Informatik`)"** aktiv, sodass nur passende Module angezeigt werden.
        - Über einen Toggle-Chip **„Alle Studiengänge anzeigen"** können bei Bedarf weiterhin fachübergreifende Wahlpflichtmodule eingeblendet werden.
    - **AC 3 (Dynamische Anzeige im `Profile`):** Der aktuell statisch codierte Chip `Informatik B.Sc.` in `Profile` wird dynamisch aus dem erkannten HS-Kürzel der eingeloggten Person befüllt