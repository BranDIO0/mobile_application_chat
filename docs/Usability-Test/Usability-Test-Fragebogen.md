# Usability-Test- & Interview-Leitfaden (Feature-Stop / Live-Test)

Dieser Leitfaden dient dazu, **HEy! Chat** nach dem Feature-Stop direkt mit **Live-Daten** gemeinsam mit Studierenden und Dozierenden der Hochschule Esslingen zu testen.  

Er führt die Testperson systematisch durch alle implementierten Kernfunktionen, erfasst Beobachtungen zur Bedienbarkeit und sammelt konkretes Feedback für gezielte Nachbesserungen (Bugfixes & UX-Feinschliff).

---
## 1. Rahmenbedingungen & Vorbereitung (Moderator:in)
- **Methode:** Moderierter Usability-Test mit **Lautem Denken (*Think-Aloud*)** und kurzem Abschluss-Interview
- **Wichtigste Regel für die Moderation:** Erst beobachten, nicht sofort helfen. Wenn die Testperson zögert, nachfragen: *„Was erwartest du, was hier passiert?“* statt den Button zu zeigen.
### Checkliste vor Testbeginn (Live-Betrieb)
- [ ] **Testgerät bereit:** Smartphone mit **Expo Go** (`npm start` / `npm run start:tunnel`) oder mobiler Browser (`npm run web`, Smartphone-Breite)
- [ ] **Live-Server geprüft:** `HSE-Live` (`www2.hs-esslingen.de/~chkohl/chat`) inkl. gültigem **`X-Access-Token`** *(oder alternativ `Backup-Server`: `api.chat.throin.de`)*
- [ ] **Zweitgerät / Moderator-Account eingeloggt:** Für Live-Gegenproben (Nachrichten empfangen, Einladung senden/annehmen, Reaktionen & Antworten in Echtzeit testen)
- [ ] **Test-Medien griffbereit:** 1 kleines Test-PDF auf dem Gerät (für Block F)
- [ ] **Berechtigungen:** Hinweis geben, dass für Kamera, Galerie und Mikrofon beim ersten Nutzen Systemabfragen erscheinen
- [ ] **Protokollierung:** Notizen (oder nach Einverständnis Bildschirm-/Audioaufnahme) gestartet
### Einstiegs-Briefing (laut vorlesen)
> „Wir haben unsere Hochschul-Chat-App **HEy! Chat** jetzt auf einem fertigen Stand mit echten Live-Daten. Heute möchten wir herausfinden, was schon gut funktioniert und wo es noch hakt.  

> **Wichtig:** Wir testen die App, nicht dich – es gibt keine falschen Klicks. Bitte sprich einfach laut aus, was du gerade suchst, denkst oder erwartest.“
---
### Kurzer Einstieg (1–2 Min.)
1. *„Wie tauschst du dich aktuell in deinen Vorlesungen und Lerngruppen aus?“*
2. *„Worauf achtest du bei einer neuen Chat-App als Erstes?“*
> **Notizen:**
>
---
## 3. Geführter Funktions-Durchlauf (Live-Aufgaben) 

> **Bewertung pro Aufgabe (Moderator:in):**  
> `[ ]` Ohne Hilfe gelöst · `[ ]` Mit kleinem Hinweis gelöst · `[ ]` Nicht gelöst / abgebrochen
---
### Block A: Registrierung, Anmeldung & Schnellstart (Onboarding)
#### Aufgabe A1 – Konto erstellen & anmelden

> *„Stell dir vor, du nutzt die App zum ersten Mal. Registriere dich mit einem Hochschulkürzel (Studierende: 6 Buchstaben + 2 Ziffern, Dozierende: 6 Buchstaben) und melde dich an.“*  

*(Falls `HSE-Live` aktiv ist: `X-Access-Token` bereitstellen bzw. vorher eintragen lassen.)*
- **Status:** `[ ]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:**
  - Ist die Server-Auswahl / das `X-Access-Token`-Feld verständlich oder verwirrend?
  - Versteht die Person das erwartete Format des Hochschulkürzels?
  - Sind Fehlermeldungen bei zu kurzem Passwort / falschem Format / bereits vergebenem Kürzel klar?
 > **Notizen A1:**
>
#### Aufgabe A2 – Schnellstart (Onboarding)

> *„Schau dir den Willkommens-Bildschirm nach der Anmeldung an. Wie würdest du jetzt weitermachen?“*
- **Status:** `[ ]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:** Nutzt die Person die 3 Schritte (*Kursen beitreten*, *Lerngruppe erstellen*, *Kommilitonen einladen*) oder klickt sie direkt auf *„Überspringen“*?

**Fragen an die Testperson (Block A):**
1. *„War beim Registrieren sofort klar, welche Eingaben erwartet werden?“*
> **Notizen:**
>
2. *„Wie fandest du es, dass Rolle und Studiengang direkt aus dem Kürzel erkannt wurden?“*
> **Notizen:**
>
3. *„Hat dir der 3-Schritte-Schnellstart geholfen oder würdest du lieber direkt in den Chats landen?“*
> **Notizen:**
>

> **Notizen Block A:**
>
---
### Block B: Modulkatalog, Filter & Kursbeitritt

#### Aufgabe B1 – Fach finden & beitreten
> *„Wechsle in den Modulkatalog, filtere oder suche nach einem relevanten Fach für dieses Semester und tritt einem Kurs bei.“*

- **Status:** `[ ]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:**
  - Wird der vorselektierte Filter **„Mein Studiengang“** bemerkt und verstanden?
  - Funktionieren **Fakultäts-Filter** und die **Suchleiste** intuitiv?
  - Ist der Unterschied zwischen bereits beigetretenen und offenen Kursen klar erkennbar?
  - *(Bei Studierenden)*: Ist der Hinweis verständlich, dass neue Hauptmodule nur von Dozierenden angelegt werden?
 
 > **Notizen B1:**
>
#### Aufgabe B2 – Neues Modul anlegen *(nur für Dozierende / Admin-Ansicht)*
> *„Lege ein neues Modul für dein Fach an (Name, Kürzel, Fakultät) und prüfe anschließend, ob es in deinen Chats auftaucht.“*

- **Status:** `[ ]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen · `[ ]` Nicht relevant (Studierende)
 
 > **Notizen B2:**
>

**Fragen an die Testperson (Block B):**
1. *„Wie schnell hast du dich im Modulkatalog zurechtgefunden?“*
> **Notizen:**
>
2. *„Ist die Einteilung nach „Mein Studiengang“ und Fakultäten hilfreich?“*
> **Notizen:**
>
3. *„Fehlt dir beim Kursbeitritt irgendeine Info?“*
> **Notizen:**
>

> **Notizen Block B:**
>
---
### Block C: Chat-Übersicht, Baumstruktur & Gruppenorganisation
#### Aufgabe C1 – Übersicht & Kategorien erkunden
> *„Öffne den Tab **Chats**. Erkläre kurz, wie die Chats hier aufgebaut sind (Tabs oben, Module und Unterräume). Klappe ein Modul ein und wieder aus.“*

- **Status:** `[ ]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:**
  - Wird die 3-Wege-Leiste (`WS 26/27` / `Gruppen` / `Archiv`) sofort verstanden?
  - Wird der Button *„Alle einklappen / Alle aufklappen“* wahrgenommen?
  
> **Notizen Block C1:**
>
#### Aufgabe C2 – Untergruppe & Freie Gruppe anlegen
> *„Erstelle in deinem beigetretenen Modul eine neue **Untergruppe** (z. B. Lerngruppe, Übungsblatt oder Projekt). Wechsle danach in den Bereich **Gruppen** und erstelle eine **Freie Gruppe** (z. B. für ein Projektteam).“*

- **Status:** `[ ]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:**
  - Findet die Person den Einstieg für Untergruppen (`+ Untergruppe` / Toolbar-Button) und Freie Gruppen?
  - Ist die Live-Vorschau / Begrenzung auf 30 Zeichen beim Raumnamen verständlich oder störend?
  
 > **Notizen Block C2:**
>
#### Aufgabe C3 – Unterraum stummschalten (Kontext-Sheet)
> *„Stell dir vor, in einem Unterraum wird zu viel geschrieben. Schalte diesen Raum stumm (ohne ihn zu verlassen).“*

- **Status:** `[ ]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:** Findet die Person heraus, dass dies per **Langdruck (Long-Press)** auf den Unterraum in der Chatliste *oder* über das **Drei-Punkte-Menü** im offenen Chat funktioniert?

> **Notizen Block C3:**
>

**Fragen an die Testperson (Block C):**
1. *„Ist der Unterschied zwischen Modul-Hauptkanal, Untergruppe und Freier Gruppe für dich klar?“*
> **Notizen:**
>
2. *„War das Stummschalten leicht zu finden?“*
> **Notizen:**
>
3. *„Findest du die Baumstruktur übersichtlicher als flache Chatlisten wie bei WhatsApp?“*
> **Notizen:**
>
  
> **Notizen Block C:**
>
---
### Block D: Einladungen, Raum-ID & Benachrichtigungen (Live-Zusammenspiel)
#### Aufgabe D1 – Kommiliton:in per Kürzel einladen
> *„Öffne deine neu erstellte Gruppe und lade mich (Kürzel: `________`) in diesen Raum ein.“*

- **Status:** `[ ]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:**
  - Wird das Personen-Icon (`UserPlus`) im Chat-Header sofort als „Mitglieder / Einladen“ erkannt?
  - Nutzt die Person die direkte Kürzel-Eingabe oder die **filterbare Liste registrierter Nutzer**?

> **Notizen Block D1:**
>
#### Aufgabe D2 – Einladung annehmen & Raum-ID / Benachrichtigungen prüfen
*(Moderator:in sendet der Testperson live eine Einladung in einen Raum.)*
> *„Ich habe dich gerade in einen Raum eingeladen. Nimm die Einladung an. Schau danach kurz in den Tab **Benachrichtigungen** (Infos).“*

- **Status:** `[ ]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:**
  - Fällt das rote Badge auf dem Tab `Einladungen` auf?
  - Ist das Feld *„Direkt per Raum-ID beitreten“* verständlich?
  - Springt ein Tipp auf eine Benachrichtigung erwartungsgemäß in den richtigen Raum?

> **Notizen Block D2:**
>

**Fragen an die Testperson (Block D):**
1. *„Wie einfach war es, jemanden über das Hochschulkürzel einzuladen?“*
> **Notizen:**
>
2. *„Ist die Trennung zwischen den Tabs „Einladungen“ und „Infos / Benachrichtigungen“ nachvollziehbar?“*
> **Notizen:**
>

> **Notizen Block D:**
>
---
### Block E: Nachrichten schreiben & Chat-Interaktionen (Live-Chat)
#### Aufgabe E1 – Text senden, „Wichtig“ anpinnen & Entwurf testen
> *„Schreib eine kurze Nachricht in den Chat. Schreib danach eine zweite Nachricht und markiere sie als **Wichtig**, sodass sie oben angepinnt erscheint. Tippe danach einen kurzen Text an, geh zurück in die Chatliste und öffne den Chat wieder.“*

- **Status:** `[ ]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:**
  - Verdeckt die Smartphone-Tastatur das Eingabefeld oder bleibt alles sichtbar?
  - Wird das Pin-Symbol in der Eingabeleiste für „Wichtig“ gefunden?
  - Funktioniert der Sprung zur angepinnten Nachricht über die `Angepinnt`-Leiste oben?
  - Fällt der gespeicherte `[Entwurf]` beim Zurückkehren positiv auf?

> **Notizen Block E1:**
>
#### Aufgabe E2 – Antworten, Reagieren, Weiterleiten & Löschen
*(Moderator:in schickt eine Live-Nachricht in denselben Raum.)*
> 1. *„Antworte gezielt auf meine Nachricht (Zitat-Antwort) und reagiere mit einem Emoji darauf.“*
> 2. *„Leite eine Nachricht in einen anderen Raum weiter.“*
> 3. *„Markiere zwei Nachrichten gleichzeitig (Mehrfachauswahl) zum Kopieren – und lösche danach eine deiner eigenen Nachrichten.“*

- **Status:** `[ ]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:**
  - Entdeckt die Person **Wischen zum Antworten (Swipe-to-Reply)** oder nutzt sie **Long-Press**?
  - Funktioniert der Tipp auf das Antwort-Zitat (Sprung + Hervorhebung der Originalnachricht)?
  - Sind die **Zustellstatus-Symbole** (Warteschlange / Gesendet / Synchronisiert) und **Tages-Trenner** (*Heute / Gestern*) verständlich?
  - Werden lange Wörter / URLs sauber umgebrochen?

> **Notizen Block E2:**
>

**Fragen an die Testperson (Block E):**
1. *„Wie schnell und flüssig fühlte sich das Chatten mit Live-Nachrichten an?“*
> **Notizen:**
>
2. *„Fanden sich Antworten, Emoji-Reaktionen, Weiterleiten und Löschen dort, wo du sie erwartet hast?“*
> **Notizen:**
>
3. *„Hilft die Leiste für angepinnte „Wichtig“-Nachrichten gegen Chaos im Vorlesungschat?“*
> **Notizen:**
>
  
> **Notizen Block E:**
>
---
### Block F: Medien, Kamera, PDFs & Sprachnachrichten
#### Aufgabe F1 – Foto senden (Kamera oder Galerie)
> *„Mach direkt aus dem Chat ein Foto (z. B. vom Tisch/Notizzettel) oder wähle ein Bild aus der Galerie, schau dir die Vorschau an, füge eine kurze Beschreibung hinzu und sende es ab.“*

- **Status:** `[ ]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:**
  - Sind die Anhangs-Optionen (`Kamera`, `Galerie`, `Dokument`) über das Büroklammer-Symbol klar benannt?
  - Wie ist die Wartezeit beim Hochladen / Anzeigen auf dem Live-Server?

> **Notizen Block F1:**
>
#### Aufgabe F2 – PDF-Dokument senden & Vorschau prüfen
> *„Wähle das Test-PDF aus, prüfe die Vorschau vor dem Senden und verschicke es im Chat.“*

- **Status:** `[ ]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:** Wird die PDF-Vorschau korrekt gerendert? Ist klar, wann der Upload abgeschlossen ist?
  
> **Notizen: Block F2**
>
#### Aufgabe F3 – Sprachnachricht aufnehmen & abspielen
> *„Nimm eine kurze Sprachnachricht (ca. 3–5 Sekunden) auf und sende sie ab. Spiele anschließend deine eigene oder meine Sprachnachricht ab.“*

- **Status:** `[ ]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:**
  - Wird das Mikrofon-Symbol (erscheint bei leerem Textfeld) sofort verstanden?
  - Ist die Bedienung während der Aufnahme (Timer, Wellenform, Abbrechen vs. Senden) eindeutig?
  - Klappt das Abspielen auf Anhieb (inkl. Pause / Fortschritt)?

> **Notizen Block F3:**
>
#### Aufgabe F4 – Raum-Medienübersicht & Speichern/Teilen
> *„Finde alle bisher geteilten Fotos und Dokumente dieses Raums in einer Übersicht, öffne eine Datei und probiere das **Speichern** oder **Teilen** aus.“*

- **Status:** `[ ]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:**
  - Wird das Ordner-Icon (`Dateien & Medien`) im Chat-Header gefunden?
  - Bleibt beim Speichern/Teilen der richtige Dateiname erhalten?

> **Notizen Block F4:**
>

**Fragen an die Testperson (Block F):**
1. *„Wie zuverlässig und schnell liefen Fotos, PDFs und Sprachnachrichten?“*
> **Notizen:**
>
2. *„Fandest du die Vorschau vor dem Versenden von Bildern und PDFs hilfreich?“*
> **Notizen:**
>
3. *„Lösen die „Dateien & Medien“-Ansicht und die PDF-Vorschau das Problem, vor Klausuren Unterlagen wiederzufinden?“*
> **Notizen:**
>

> **Notizen Block F:**
>
---
### Block G: Suche & Semester-Archiv (Read-Only)
#### Aufgabe G1 – Globale Suche & In-Chat-Suche
> 1. *„Suche innerhalb des geöffneten Chats nach einem bestimmten Wort (Lupe oben) und springe zwischen den Treffern hin und her.“*
> 2. *„Gehe zurück zur Chat-Übersicht und nutze die globale Suche oben, um eine Nachricht oder einen Raum wiederzufinden und direkt dorthin zu springen.“*

- **Status:** `[ ]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:** Sind Suchtreffer-Markierungen gut lesbar? Klappt der Sprung zur exakten Nachricht?

> **Notizen Block G1:**
>
#### Aufgabe G2 – Semester-Archiv (Nur-Lese-Modus)
*(Falls auf dem Live-Server noch keine vergangenen Semester existieren, kurz über `Einstellungen → Semester-Zeitraum` einen Semesterwechsel demonstrieren.)*
> *„Öffne im Bereich **Archiv** einen älteren Kurs und schau, was dort möglich ist und was nicht.“*

- **Status:** `[ ]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:** Ist die Gruppierung nach Semestern (einklappbare Überschriften) und der Hinweis *„Dieser Kurs ist archiviert (Nur-Lese-Modus)“* sofort verständlich?

> **Notizen Block G2:**
>

**Fragen an die Testperson (Block G):**
1. *„Findest du alte Infos über Suche und Archiv schnell genug wieder?“*
> **Notizen:**
>
2. *„Ist im Archiv klar genug erkennbar, warum man dort nicht mehr schreiben kann?“*
> **Notizen:**
>

> **Notizen Block G:**
>

---
### Block H: Offline-Verhalten, Barrierefreiheit & Einstellungen

#### Aufgabe H1 – Offline-Verhalten & Nachrichten-Warteschleife
> *„Schalte kurz den Flugmodus ein (oder aktiviere in den Einstellungen „Offline-Modus simulieren“). Schau dir an, was die App anzeigt, und sende testweise eine Nachricht ab. Schalte danach die Verbindung wieder ein.“*

- **Status:** `[ ]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:**
  - Wird das Offline-/Verbindungsbanner oben deutlich wahrgenommen?
  - Ist verständlich, dass die Nachricht in der Warteschleife liegt und automatisch nachgesendet wird, sobald wieder Netz da ist?
  - Bleiben alte Chats lesbar und deaktivierte Aktionen (z. B. Raum erstellen, Einladen) nachvollziehbar begründet?

> **Notizen Block H1:**
>
#### Aufgabe H2 – Einstellungen, Barrierefreiheit & Cache
> *„Öffne die **Einstellungen** (über Profil oder Header) und probiere **Schriftgröße** (z. B. 115 % / 130 %) sowie **Hoher Kontrast** aus. Schau dir kurz an, welche weiteren Optionen es gibt.“*

- **Status:** `[ ]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:**
  - Bricht bei `130 %` Schriftgröße irgendwo Text ab oder überlappt etwas?
  - Wirkt der Aufbau (Konto & Usability oben, Medien-Cache, Entwickler-/Simulationsoptionen unten) aufgeräumt?
  - Falls während des Tests die **Kontextsensitive Hilfe** (Hinweis bei wiederholtem Tippen/Wechseln) erschien: *Wurde sie als hilfreich oder störend empfunden?*

> **Notizen Block H2:**
>

**Fragen an die Testperson (Block H):**
1. *„Hast du im Offline-Modus das Gefühl, deine Nachricht ist sicher gespeichert und geht nicht verloren?“*
> **Notizen:**
>
2. *„Wie findest du die Barrierefreiheits-Optionen (Schriftgröße, Hoher Kontrast, Tab-Labels)?“*
> **Notizen:**
>
3. *„Gibt es Einstellungen, die du hier vermisst oder die dich verwirren?“*
> **Notizen:**
>
  
> **Notizen Block H:**
>
---
### Block I: Profil & Abmelden (Datenschutz)
#### Aufgabe I1 – Profil prüfen & abmelden
> *„Öffne dein **Profil**, prüfe die angezeigten Infos (Rolle, Studiengang, Statistiken) und melde dich zum Schluss wieder ab.“*  

*(Hinweis für Moderator:in: „Konto löschen“ in den Einstellungen nur testen, wenn ein reiner Wegwerf-Testaccount genutzt wurde.)*

- **Status:** `[ ]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:** Fällt der Hinweis beim Abmelden (*„Lokaler Cache gelöscht“*) positiv auf?

> **Notizen Block I1:**
>

**Fragen an die Testperson (Block I):**
1. *„Passen die Informationen auf der Profilseite – oder fehlt dir etwas / ist etwas zu viel?“*
> **Notizen:**
>
2. *„Wie wohl fühlst du dich insgesamt beim Thema Datenschutz (Hochschulkürzel statt Handynummer, Cache-Löschung beim Logout)?“*
> **Notizen:**
>
  
> **Notizen Block I:**
>

---
## 4. Kurze Gesamtbewertung (Skala 1–5)

*(Bitte gemeinsam mit der Testperson ausfüllen: **1 = stimme gar nicht zu / sehr schlecht** bis **5 = stimme voll zu / sehr gut**)*

| Aussage / Kriterium                                                                   |  1  |  2  |  3  |  4  |  5  | Kommentar |
| ------------------------------------------------------------------------------------- | :-: | :-: | :-: | :-: | :-: | --------- |
| Ich habe mich in der App sofort zurechtgefunden (Navigation & Struktur).              | [ ] | [ ] | [ ] | [ ] | [ ] |           |
| Die Aufteilung in Module, Untergruppen, Freie Gruppen und Archiv ist logisch.         | [ ] | [ ] | [ ] | [ ] | [ ] |           |
| Das Chatten (Antworten, Reaktionen, Pin, Weiterleiten) fühlt sich intuitiv an.        | [ ] | [ ] | [ ] | [ ] | [ ] |           |
| Medien teilen (Fotos, PDFs, Sprachnachrichten, Dateien-Übersicht) klappt zuverlässig. | [ ] | [ ] | [ ] | [ ] | [ ] |           |
| Geschwindigkeit & Stabilität im Live-Betrieb waren überzeugend.                       | [ ] | [ ] | [ ] | [ ] | [ ] |           |
| Optik, Lesbarkeit und Übersichtlichkeit gefallen mir.                                 | [ ] | [ ] | [ ] | [ ] | [ ] |           |
| Das Konzept „Hochschulkürzel statt Handynummer“ schafft Vertrauen.                    | [ ] | [ ] | [ ] | [ ] | [ ] |           |
| Ich würde **HEy! Chat** im nächsten Semester aktiv für meine Kurse nutzen.            | [ ] | [ ] | [ ] | [ ] | [ ] |           |
|                                                                                       |     |     |     |     |     |           |

- **Gesamtnote für die App (Schulnote 1–6):** `___`
---
## 5. Offenes Abschluss-Interview (Änderungsbedarf nach Feature-Stop)

1. **Highlight:** *„Was hat dir an der App am besten gefallen?“*
   >
2. **Größte Hürde / Frustmoment:** *„An welcher Stelle hast du gezögert, gesucht oder etwas völlig anders erwartet?“*
   >
3. **Live-Daten & Technik:** *„Sind dir Bugs, Verzögerungen, komische Fehlermeldungen oder Darstellungsfehler (z. B. Tastatur, Umbrüche, Medien-Uploads) aufgefallen?“*
   >
4. **Top-Änderungswunsch:** *„Wenn wir vor der finalen Abgabe noch genau **1–2 Dinge verbessern oder vereinfachen** könnten – was wäre dir am wichtigsten?“*
   >
5. **Überflüssiges / Vereinfachung:** *„Gab es Funktionen, Buttons oder Hinweise, die dir zu kompliziert oder unnötig vorkamen?“*
   >
---
## 6. Nachbereitung & Issue-Ableitung (für das Entwicklungsteam)
*(Direkt nach dem Gespräch ausfüllen, um aus den Beobachtungen priorisierte Bugfix-/UX-Issues zu erstellen.)*

| Nr. | Betroffener Screen / Bereich | Beobachtetes Problem / Feedback | Typ | Schweregrad | Geplantes GitHub-Issue |
|---|---|---|---|---|---|
| 1 | | | `Bug` / `UX` / `Text` | `Blocker` / `Hoch` / `Mittel` / `Gering` | `#___` |
| 2 | | | `Bug` / `UX` / `Text` | `Blocker` / `Hoch` / `Mittel` / `Gering` | `#___` |
| 3 | | | `Bug` / `UX` / `Text` | `Blocker` / `Hoch` / `Mittel` / `Gering` | `#___` |
| 4 | | | `Bug` / `UX` / `Text` | `Blocker` / `Hoch` / `Mittel` / `Gering` | `#___` |
| 5 | | | `Bug` / `UX` / `Text` | `Blocker` / `Hoch` / `Mittel` / `Gering` | `#___` |
**Legende Schweregrad:**
- **Blocker:** Kernfunktion nicht nutzbar / Absturz / Datenverlust im Live-Betrieb → *sofort beheben*
- **Hoch:** Testperson kommt nur mit Hilfe weiter oder deutlicher UX-Bruch → *vor Abgabe beheben*
- **Mittel:** Irritationen, unklare Beschriftungen, kleine Layout-Probleme → *nach Möglichkeit beheben*
- **Gering:** Kosmetik / Wunsch für spätere Versionen → *dokumentieren / Backlog*