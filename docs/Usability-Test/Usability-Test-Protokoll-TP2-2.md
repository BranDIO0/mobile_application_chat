# Usability-Test- & Interview-Leitfaden (Feature-Stop / Live-Test)

Dieser Leitfaden dient dazu, **HEy! Chat** nach dem Feature-Stop direkt mit **Live-Daten** gemeinsam mit Studierenden und Dozierenden der Hochschule Esslingen zu testen.  

Er führt die Testperson systematisch durch alle implementierten Kernfunktionen, erfasst Beobachtungen zur Bedienbarkeit und sammelt konkretes Feedback für gezielte Nachbesserungen (Bugfixes & UX-Feinschliff).

---
## 1. Rahmenbedingungen & Vorbereitung (Moderator:in)
- **Methode:** Moderierter Usability-Test mit **Lautem Denken (*Think-Aloud*)** und kurzem Abschluss-Interview
- **Wichtigste Regel für die Moderation:** Erst beobachten, nicht sofort helfen. Wenn die Testperson zögert, nachfragen: *„Was erwartest du, was hier passiert?“* statt den Button zu zeigen.
### Checkliste vor Testbeginn (Live-Betrieb)
- [x] **Testgerät bereit:** Smartphone mit **Expo Go** (`npm start` / `npm run start:tunnel`) oder mobiler Browser (`npm run web`, Smartphone-Breite)
- [x] **Live-Server geprüft:** `HSE-Live` (`www2.hs-esslingen.de/~chkohl/chat`) inkl. gültigem **`X-Access-Token`** *(oder alternativ `Backup-Server`: `api.chat.throin.de`)*
- [x] **Zweitgerät / Moderator-Account eingeloggt:** Für Live-Gegenproben (Nachrichten empfangen, Einladung senden/annehmen, Reaktionen & Antworten in Echtzeit testen)
- [x] **Test-Medien griffbereit:** 1 kleines Test-PDF auf dem Gerät (für Block F)
- [x] **Berechtigungen:** Hinweis geben, dass für Kamera, Galerie und Mikrofon beim ersten Nutzen Systemabfragen erscheinen
- [x] **Protokollierung:** Notizen (oder nach Einverständnis Bildschirm-/Audioaufnahme) gestartet
### Einstiegs-Briefing (laut vorlesen)
> „Wir haben unsere Hochschul-Chat-App **HEy! Chat** jetzt auf einem fertigen Stand mit echten Live-Daten. Heute möchten wir herausfinden, was schon gut funktioniert und wo es noch hakt.  

> **Wichtig:** Wir testen die App, nicht dich – es gibt keine falschen Klicks. Bitte sprich einfach laut aus, was du gerade suchst, denkst oder erwartest.“
---
### Kurzer Einstieg (1–2 Min.)

1. *„Wie tauschst du dich aktuell in deinen Vorlesungen und Lerngruppen aus?“*
2. *„Worauf achtest du bei einer neuen Chat-App als Erstes?“*

> **Notizen:**
- _Aktueller Austausch in Vorlesungen & Lerngruppen:_
    - Hauptkanal: WhatsApp (für fast alles, zig Gruppen pro Semester)
    - Moodle für Folien/Skripte, MS Teams bei Gruppenarbeiten/Referaten
    - Problem: riesiges Gruppen-Chaos, private Chats & Uni vermischt, Dateien gehen im Chatverlauf unter
- _Worauf als Erstes bei neuer Chat-App achten:_
    - Übersichtlichkeit, sofort verständlich ohne langes Suchen
    - Ähnlich schnell wie WhatsApp
    - Dokumente (PDFs/Folien/Excel) leicht findbar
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
- Hochschulkürzel-Format (6 Buchstaben + 2 Ziffern) sofort klar (von Moodle/Hochschul-Login bekannt)
- Passwort-Fehlermeldung (zu kurz) kurz getriggert -> direkt verstanden & korrigiert
#### Aufgabe A2 – Schnellstart (Onboarding)

> *„Schau dir den Willkommens-Bildschirm nach der Anmeldung an. Wie würdest du jetzt weitermachen?“*

- **Status:** `[ ]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:** Nutzt die Person die 3 Schritte (*Kursen beitreten*, *Lerngruppe erstellen*, *Kommilitonen einladen*) oder klickt sie direkt auf *„Überspringen“*?

 > **Notizen A2:**
- Klickt sich kurz durch die 3 Schritte, liest Überschriften überfliegend
- Überspringt nicht direkt, schaut kurz was möglich ist („ah ok, Kurse, Lerngruppe, Einladen“)

**Fragen an die Testperson (Block A):**
1. *„War beim Registrieren sofort klar, welche Eingaben erwartet werden?“*
> **Notizen:**
> Kürzel & Passwort ja

2. *„Wie fandest du es, dass Rolle und Studiengang direkt aus dem Kürzel erkannt wurden?“*
> **Notizen:**
> Sehr praktisch, spart Ausfüllarbeit; „cool, dass man nicht erst ewig Studiengang suchen muss“

3. *„Hat dir der 3-Schritte-Schnellstart geholfen oder würdest du lieber direkt in den Chats landen?“*
> **Notizen:**
>Beim allerersten Mal ganz gut für groben Überblick, danach nicht mehr nötig; „Überspringen“-Button gut

> **Notizen Block A:**
>
---
### Block B: Modulkatalog, Filter & Kursbeitritt

#### Aufgabe B1 – Fach finden & beitreten
> *„Wechsle in den Modulkatalog, filtere oder suche nach einem relevanten Fach für dieses Semester und tritt einem Kurs bei.“*

- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:**
  - Wird der vorselektierte Filter **„Mein Studiengang“** bemerkt und verstanden?
  - Funktionieren **Fakultäts-Filter** und die **Suchleiste** intuitiv?
  - Ist der Unterschied zwischen bereits beigetretenen und offenen Kursen klar erkennbar?
  - *(Bei Studierenden)*: Ist der Hinweis verständlich, dass neue Hauptmodule nur von Dozierenden angelegt werden?
 
 > **Notizen B1:**
 
 - Bemerkt Filter „Mein Studiengang“ direkt -> findet passendes Modul über Suchleiste
- Klickt kurz durch Fakultäts-Filter, sucht nach Wirtschaft/BWL-Fächern
- Unterschied beigetreten vs. offen durch Button/Status klar
- Hinweis „Hauptmodule nur durch Dozierende“ kurz gelesen -> nickt („macht Sinn, sonst legt jeder 5x BWL 1 an“)
#### Aufgabe B2 – Neues Modul anlegen *(nur für Dozierende / Admin-Ansicht)*
> *„Lege ein neues Modul für dein Fach an (Name, Kürzel, Fakultät) und prüfe anschließend, ob es in deinen Chats auftaucht.“*

- **Status:** `[ ]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen · `[X ]` Nicht relevant (Studierende)

**Fragen an die Testperson (Block B):**
1. *„Wie schnell hast du dich im Modulkatalog zurechtgefunden?“*
> **Notizen:**
> Sehr schnell, Aufbau logisch wie Vorlesungsverzeichnis
2. *„Ist die Einteilung nach „Mein Studiengang“ und Fakultäten hilfreich?“*
> **Notizen:**
> Ja, v. a. „Mein Studiengang“ spart Scrollen; bei Wahlpflichtfächern anderer Fakultäten Filter gut
3. *„Fehlt dir beim Kursbeitritt irgendeine Info?“*
> **Notizen:**
> Evtl. Name vom Prof/Dozent oder Semester-Zuordnung/Wochentag, falls es parallele Kurse gibt
---
### Block C: Chat-Übersicht, Baumstruktur & Gruppenorganisation
#### Aufgabe C1 – Übersicht & Kategorien erkunden
> *„Öffne den Tab **Chats**. Erkläre kurz, wie die Chats hier aufgebaut sind (Tabs oben, Module und Unterräume). Klappe ein Modul ein und wieder aus.“*

- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:**
  - Wird die 3-Wege-Leiste (`WS 26/27` / `Gruppen` / `Archiv`) sofort verstanden?
  - Wird der Button *„Alle einklappen / Alle aufklappen“* wahrgenommen?
  
> **Notizen Block C1:**
- 3-Wege-Leiste (`WS 26/27` / `Gruppen` / `Archiv`) sofort erklärt & richtig gedeutet
- Klappt Modul ein/aus ohne Probleme
- „Alle einklappen / aufklappen“-Button erst auf zweiten Blick gesehen, findet ihn aber sinnvoll bei vielen Modulen
#### Aufgabe C2 – Untergruppe & Freie Gruppe anlegen
> *„Erstelle in deinem beigetretenen Modul eine neue **Untergruppe** (z. B. Lerngruppe, Übungsblatt oder Projekt). Wechsle danach in den Bereich **Gruppen** und erstelle eine **Freie Gruppe** (z. B. für ein Projektteam).“*

- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:**
  - Findet die Person den Einstieg für Untergruppen (`+ Untergruppe` / Toolbar-Button) und Freie Gruppen?
  - Ist die Live-Vorschau / Begrenzung auf 30 Zeichen beim Raumnamen verständlich oder störend?
  
 > **Notizen Block C2:**
- Findet `+ Untergruppe` schnell, legt z. B. „Präsentation Gruppe 3“ an
- Stößt beim Tippen ans 30-Zeichen-Limit -> leicht irritiert („etwas kurz für Referatsthemen“), kürzt dann ab
- Wechsel zu `Gruppen` & Freie Gruppe erstellen problemlos
#### Aufgabe C3 – Unterraum stummschalten (Kontext-Sheet)
> *„Stell dir vor, in einem Unterraum wird zu viel geschrieben. Schalte diesen Raum stumm (ohne ihn zu verlassen).“*

- **Status:** `[ ]` Ohne Hilfe · `[X]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:** Findet die Person heraus, dass dies per **Langdruck (Long-Press)** auf den Unterraum in der Chatliste *oder* über das **Drei-Punkte-Menü** im offenen Chat funktioniert?

> **Notizen Block C3:**
- Tippt zuerst normal auf den Unterraum -> landet im Chat
- Sucht oben im Header, findet nach kurzem Zögern / leichtem Hinweis das Drei-Punkte-Menü -> stummgeschaltet
- Long-Press in der Chatliste nicht von selbst probiert („wäre ich nicht drauf gekommen, außer vielleicht wie bei WhatsApp“)

**Fragen an die Testperson (Block C):**
1. *„Ist der Unterschied zwischen Modul-Hauptkanal, Untergruppe und Freier Gruppe für dich klar?“*
> **Notizen:**
> Ja: Hauptkanal = ganze Vorlesung/Infos, Untergruppe = z. B. Fallstudie/Übung im Fach, Freie Gruppe = fachübergreifende Lerngruppe/Team
2. *„War das Stummschalten leicht zu finden?“*
> **Notizen:**
> Im Chat über Menü okay, in der Liste per Long-Press nicht offensichtlich -> kleines Glocken-Icon oder klarerer Hinweis wäre netter
3. *„Findest du die Baumstruktur übersichtlicher als flache Chatlisten wie bei WhatsApp?“*
> **Notizen:**
> Deutlich! Kein endloses Scrollen zwischen privaten Chats und 10 Uni-Gruppen
  
> **Notizen Block C:**
>
---
### Block D: Einladungen, Raum-ID & Benachrichtigungen (Live-Zusammenspiel)
#### Aufgabe D1 – Kommiliton:in per Kürzel einladen
> *„Öffne deine neu erstellte Gruppe und lade mich (Kürzel: `________`) in diesen Raum ein.“*

- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:**
  - Wird das Personen-Icon (`UserPlus`) im Chat-Header sofort als „Mitglieder / Einladen“ erkannt?
  - Nutzt die Person die direkte Kürzel-Eingabe oder die **filterbare Liste registrierter Nutzer**?

> **Notizen Block D1:**
- Erkennt `UserPlus`-Icon im Header sofort
- Schaut zuerst kurz irritiert bei Kürzel-Feld („weiß das Kürzel von meinen Leuten oft nicht auswendig“)
- Entdeckt filterbare Nutzerliste darunter -> sehr erleichtert, wählt Moderator direkt aus
#### Aufgabe D2 – Einladung annehmen & Raum-ID / Benachrichtigungen prüfen
*(Moderator:in sendet der Testperson live eine Einladung in einen Raum.)*
> *„Ich habe dich gerade in einen Raum eingeladen. Nimm die Einladung an. Schau danach kurz in den Tab **Benachrichtigungen** (Infos).“*

- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:**
  - Fällt das rote Badge auf dem Tab `Einladungen` auf?
  - Ist das Feld *„Direkt per Raum-ID beitreten“* verständlich?
  - Springt ein Tipp auf eine Benachrichtigung erwartungsgemäß in den richtigen Raum?

> **Notizen Block D2:**
- Rotes Badge auf `Einladungen` fällt sofort auf -> Einladung mit 1 Tipp angenommen
- „Direkt per Raum-ID beitreten“ kurz angeschaut -> „bisschen kryptisch, QR-Code oder Link wäre einfacher“
- Klick auf Benachrichtigung springt direkt in den Raum -> erwartungsgemäß

**Fragen an die Testperson (Block D):**
1. *„Wie einfach war es, jemanden über das Hochschulkürzel einzuladen?“*
> **Notizen:**
> Mit der Suchliste einfach; nur per Kürzel wäre im Alltag schwierig, weil man eher Vor-/Nachnamen kennt
2. *„Ist die Trennung zwischen den Tabs „Einladungen“ und „Infos / Benachrichtigungen“ nachvollziehbar?“*
> **Notizen:**
> Grundsätzlich ok, aber fragt sich, ob man nicht beides in einer Glocke bündeln könnte

> **Notizen Block D:**
>
---
### Block E: Nachrichten schreiben & Chat-Interaktionen (Live-Chat)
#### Aufgabe E1 – Text senden, „Wichtig“ anpinnen & Entwurf testen
> *„Schreib eine kurze Nachricht in den Chat. Schreib danach eine zweite Nachricht und markiere sie als **Wichtig**, sodass sie oben angepinnt erscheint. Tippe danach einen kurzen Text an, geh zurück in die Chatliste und öffne den Chat wieder.“*

- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:**
  - Verdeckt die Smartphone-Tastatur das Eingabefeld oder bleibt alles sichtbar?
  - Wird das Pin-Symbol in der Eingabeleiste für „Wichtig“ gefunden?
  - Funktioniert der Sprung zur angepinnten Nachricht über die `Angepinnt`-Leiste oben?
  - Fällt der gespeicherte `[Entwurf]` beim Zurückkehren positiv auf?

> **Notizen Block E1:**
- Tastatur schiebt Eingabefeld sauber hoch, nichts verdeckt
- Pin-Symbol für „Wichtig“ sofort gefunden & genutzt
- Tipp auf `Angepinnt`-Leiste oben springt direkt zur Nachricht -> „sehr nice“
- `[Entwurf]`-Hinweis in der Chatliste beim Zurückkehren positiv bemerkt („wie bei WhatsApp/Mail, gut“)
#### Aufgabe E2 – Antworten, Reagieren, Weiterleiten & Löschen
*(Moderator:in schickt eine Live-Nachricht in denselben Raum.)*
> 1. *„Antworte gezielt auf meine Nachricht (Zitat-Antwort) und reagiere mit einem Emoji darauf.“*
> 2. *„Leite eine Nachricht in einen anderen Raum weiter.“*
> 3. *„Markiere zwei Nachrichten gleichzeitig (Mehrfachauswahl) zum Kopieren – und lösche danach eine deiner eigenen Nachrichten.“*

- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:**
  - Entdeckt die Person **Wischen zum Antworten (Swipe-to-Reply)** oder nutzt sie **Long-Press**?
  - Funktioniert der Tipp auf das Antwort-Zitat (Sprung + Hervorhebung der Originalnachricht)?
  - Sind die **Zustellstatus-Symbole** (Warteschlange / Gesendet / Synchronisiert) und **Tages-Trenner** (*Heute / Gestern*) verständlich?
  - Werden lange Wörter / URLs sauber umgebrochen?

> **Notizen Block E2:**
- Nutzt intuitiv Swipe-to-Reply zum Antworten; Sprung zur Originalnachricht klappt
- Emoji-Reaktion & Weiterleiten über Long-Press sofort gefunden
- Mehrfachauswahl kurz gesucht, dann im Long-Press-Kontext entdeckt -> Kopieren & eigene Nachricht löschen klappt
- Tages-Trenner & Status-Häkchen/Symbole klar verständlich

**Fragen an die Testperson (Block E):**
1. *„Wie schnell und flüssig fühlte sich das Chatten mit Live-Nachrichten an?“*
> **Notizen:**
> Flüssig, kein spürbares Lag, fühlt sich nach „echtem“ Messenger an
2. *„Fanden sich Antworten, Emoji-Reaktionen, Weiterleiten und Löschen dort, wo du sie erwartet hast?“*
> **Notizen:**
> Ja, sehr nah an bekannten Apps -> keine Umgewöhnung nötig
3. *„Hilft die Leiste für angepinnte „Wichtig“-Nachrichten gegen Chaos im Vorlesungschat?“*
> **Notizen:**
> Extrem hilfreich für Klausurtermine, Raumänderungen, Abgabefristen; geht sonst in Vorlesungsgruppen komplett unter
  
> **Notizen Block E:**
>
---
### Block F: Medien, Kamera, PDFs & Sprachnachrichten
#### Aufgabe F1 – Foto senden (Kamera oder Galerie)
> *„Mach direkt aus dem Chat ein Foto (z. B. vom Tisch/Notizzettel) oder wähle ein Bild aus der Galerie, schau dir die Vorschau an, füge eine kurze Beschreibung hinzu und sende es ab.“*

- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:**
  - Sind die Anhangs-Optionen (`Kamera`, `Galerie`, `Dokument`) über das Büroklammer-Symbol klar benannt?
  - Wie ist die Wartezeit beim Hochladen / Anzeigen auf dem Live-Server?

> **Notizen Block F1:**
- Büroklammer-Symbol sofort erkannt, Optionen klar benannt
- Foto von Notizzettel gemacht, Vorschau + kurze Caption hinzugefügt, abgesendet
- Upload-Dauer kurz (ca. 1–2 Sek.), völlig okay
#### Aufgabe F2 – PDF-Dokument senden & Vorschau prüfen
> *„Wähle das Test-PDF aus, prüfe die Vorschau vor dem Senden und verschicke es im Chat.“*

- **Status:** `[ ]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:** Wird die PDF-Vorschau korrekt gerendert? Ist klar, wann der Upload abgeschlossen ist?
  
> **Notizen: Block F2**
- Test-PDF ausgewählt, Vorschau wird sauber angezeigt
- Upload-Feedback erkennbar, Datei direkt im Chat öffnebar
#### Aufgabe F3 – Sprachnachricht aufnehmen & abspielen
> *„Nimm eine kurze Sprachnachricht (ca. 3–5 Sekunden) auf und sende sie ab. Spiele anschließend deine eigene oder meine Sprachnachricht ab.“*

- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:**
  - Wird das Mikrofon-Symbol (erscheint bei leerem Textfeld) sofort verstanden?
  - Ist die Bedienung während der Aufnahme (Timer, Wellenform, Abbrechen vs. Senden) eindeutig?
  - Klappt das Abspielen auf Anhieb (inkl. Pause / Fortschritt)?

> **Notizen Block F3:**
- Mikrofon-Icon bei leerem Feld sofort verstanden
- Timer & Wellenform klar, Abbrechen vs. Senden eindeutig
- Abspielen & Pausieren funktioniert auf Anhieb
#### Aufgabe F4 – Raum-Medienübersicht & Speichern/Teilen
> *„Finde alle bisher geteilten Fotos und Dokumente dieses Raums in einer Übersicht, öffne eine Datei und probiere das **Speichern** oder **Teilen** aus.“*

- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:**
  - Wird das Ordner-Icon (`Dateien & Medien`) im Chat-Header gefunden?
  - Bleibt beim Speichern/Teilen der richtige Dateiname erhalten?

> **Notizen Block F4:**
- Überlegt kurz (ca. 3 Sek.), tippt dann auf Ordner-Icon im Header -> Treffer
- Findet geteilte PDFs & Fotos gebündelt, Teilen/Speichern klappt, Dateiname bleibt erhalten

**Fragen an die Testperson (Block F):**
1. *„Wie zuverlässig und schnell liefen Fotos, PDFs und Sprachnachrichten?“*
> **Notizen:**
> Alles ohne Hänger durchgelaufen, Tempo gut
2. *„Fandest du die Vorschau vor dem Versenden von Bildern und PDFs hilfreich?“*
> **Notizen:**
> Ja, v. a. bei PDFs („damit man nicht aus Versehen die falsche Version der Hausarbeit/Folien abschickt“)
3. *„Lösen die „Dateien & Medien“-Ansicht und die PDF-Vorschau das Problem, vor Klausuren Unterlagen wiederzufinden?“*
> **Notizen:**
> Definitiv ja, spart langes Hochscrollen; Wunsch: evtl. noch Filter nach PDF vs. Bilder

> **Notizen Block F:**
>
---
### Block G: Suche & Semester-Archiv (Read-Only)
#### Aufgabe G1 – Globale Suche & In-Chat-Suche
> 1. *„Suche innerhalb des geöffneten Chats nach einem bestimmten Wort (Lupe oben) und springe zwischen den Treffern hin und her.“*
> 2. *„Gehe zurück zur Chat-Übersicht und nutze die globale Suche oben, um eine Nachricht oder einen Raum wiederzufinden und direkt dorthin zu springen.“*

- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:** Sind Suchtreffer-Markierungen gut lesbar? Klappt der Sprung zur exakten Nachricht?

> **Notizen Block G1:**
- Lupe im Chat sofort genutzt, Springen zwischen Treffern klappt, Markierung gut lesbar
- Globale Suche in der Übersicht ebenfalls direkt gefunden, Sprung in Ziel-Chat funktioniert
#### Aufgabe G2 – Semester-Archiv (Nur-Lese-Modus)
*(Falls auf dem Live-Server noch keine vergangenen Semester existieren, kurz über `Einstellungen → Semester-Zeitraum` einen Semesterwechsel demonstrieren.)*
> *„Öffne im Bereich **Archiv** einen älteren Kurs und schau, was dort möglich ist und was nicht.“*

- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:** Ist die Gruppierung nach Semestern (einklappbare Überschriften) und der Hinweis *„Dieser Kurs ist archiviert (Nur-Lese-Modus)“* sofort verständlich?

> **Notizen Block G2:**
- Semester-Überschriften (einklappbar) sofort verstanden
- Hinweis „Nur-Lese-Modus“ direkt gesehen -> „super, alte Skripte/Infos noch da, aber keiner spammt mehr rein“

**Fragen an die Testperson (Block G):**
1. *„Findest du alte Infos über Suche und Archiv schnell genug wieder?“*
> **Notizen:**
> Ja, Suche + Archiv deutlich strukturierter als bei WhatsApp
2. *„Ist im Archiv klar genug erkennbar, warum man dort nicht mehr schreiben kann?“*
> **Notizen:**
> Ja, Hinweis-Banner unten statt Eingabefeld ist unmissverständlich

> **Notizen Block G:**
>

---
### Block H: Offline-Verhalten, Barrierefreiheit & Einstellungen

#### Aufgabe H1 – Offline-Verhalten & Nachrichten-Warteschleife
> *„Schalte kurz den Flugmodus ein (oder aktiviere in den Einstellungen „Offline-Modus simulieren“). Schau dir an, was die App anzeigt, und sende testweise eine Nachricht ab. Schalte danach die Verbindung wieder ein.“*

- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:**
  - Wird das Offline-/Verbindungsbanner oben deutlich wahrgenommen?
  - Ist verständlich, dass die Nachricht in der Warteschleife liegt und automatisch nachgesendet wird, sobald wieder Netz da ist?
  - Bleiben alte Chats lesbar und deaktivierte Aktionen (z. B. Raum erstellen, Einladen) nachvollziehbar begründet?

> **Notizen Block H1:**
- Offline-Banner oben fällt sofort ins Auge
- Sendet Testnachricht -> sieht Warteschlangen-Symbol („ah, merkt sich die Nachricht“)
- Alte Chats bleiben lesbar; deaktivierte Buttons nachvollziehbar
- Nach Reconnect wird Nachricht automatisch verschickt -> „praktisch für S-Bahn oder schlechtes WLAN im Hörsaal“
#### Aufgabe H2 – Einstellungen, Barrierefreiheit & Cache
> *„Öffne die **Einstellungen** (über Profil oder Header) und probiere **Schriftgröße** (z. B. 115 % / 130 %) sowie **Hoher Kontrast** aus. Schau dir kurz an, welche weiteren Optionen es gibt.“*

- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:**
  - Bricht bei `130 %` Schriftgröße irgendwo Text ab oder überlappt etwas?
  - Wirkt der Aufbau (Konto & Usability oben, Medien-Cache, Entwickler-/Simulationsoptionen unten) aufgeräumt?
  - Falls während des Tests die **Kontextsensitive Hilfe** (Hinweis bei wiederholtem Tippen/Wechseln) erschien: *Wurde sie als hilfreich oder störend empfunden?*

> **Notizen Block H2:**
- Schriftgröße `115 %` & `130 %` getestet -> gut lesbar, keine offensichtlichen Abschneidungen gesehen
- Hoher Kontrast getestet -> „für mich nicht nötig, aber für Barrierefreiheit gut gelöst“
- Scrollt weiter runter zu Entwickler-/Simulationsoptionen (Rollen-Simulator, Semester-Zeitraum, Server-Endpunkt) -> leicht verwirrt („Warum kann ich mich hier als Dozent einstellen? Gehört das am Ende weg?“)

**Fragen an die Testperson (Block H):**
1. *„Hast du im Offline-Modus das Gefühl, deine Nachricht ist sicher gespeichert und geht nicht verloren?“*
> **Notizen:**
> Ja, klares Symbol + Banner geben Sicherheit, dass man nicht nochmal tippen muss
2. *„Wie findest du die Barrierefreiheits-Optionen (Schriftgröße, Hoher Kontrast, Tab-Labels)?“*
> **Notizen:**
> Sinnvoll und übersichtlich platziert, direkt oben auffindbar
3. *„Gibt es Einstellungen, die du hier vermisst oder die dich verwirren?“*
> **Notizen:**
- Vermisst: Push-/Benachrichtigungs-Feineinstellungen (z. B. Ruhezeiten abends)
- Verwirrend: Entwickler-/Test-Einstellungen unten -> für normale Studis ausblenden
  
> **Notizen Block H:**
>
---
### Block I: Profil & Abmelden (Datenschutz)
#### Aufgabe I1 – Profil prüfen & abmelden
> *„Öffne dein **Profil**, prüfe die angezeigten Infos (Rolle, Studiengang, Statistiken) und melde dich zum Schluss wieder ab.“*  

*(Hinweis für Moderator:in: „Konto löschen“ in den Einstellungen nur testen, wenn ein reiner Wegwerf-Testaccount genutzt wurde.)*

- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:** Fällt der Hinweis beim Abmelden (*„Lokaler Cache gelöscht“*) positiv auf?

> **Notizen Block I1:**
- Öffnet Profil, prüft Rolle, Studiengang, Statistiken -> „kompakt, passt“
- Abmelden klappt sofort, Hinweis „Lokaler Cache gelöscht“ wird kurz gelesen & positiv kommentiert

**Fragen an die Testperson (Block I):**
1. *„Passen die Informationen auf der Profilseite – oder fehlt dir etwas / ist etwas zu viel?“*
> **Notizen:**
> Passt gut, nicht überladen; evtl. Profilbild-Option für später nett, aber kein Muss
2. *„Wie wohl fühlst du dich insgesamt beim Thema Datenschutz (Hochschulkürzel statt Handynummer, Cache-Löschung beim Logout)?“*
> **Notizen:**
> Sehr positiv! Gerade in großen Vorlesungen will man nicht überall seine private Handynummer drin haben; Cache-Löschung beim Logout klingt vertrauenswürdig
  
> **Notizen Block I:**
>

---
## 4. Kurze Gesamtbewertung (Skala 1–5)

*(Bitte gemeinsam mit der Testperson ausfüllen: **1 = stimme gar nicht zu / sehr schlecht** bis **5 = stimme voll zu / sehr gut**)*

| Aussage / Kriterium                                                                   |  1  |  2  |  3  |  4  |  5  | Kommentar                                       |
| ------------------------------------------------------------------------------------- | :-: | :-: | :-: | :-: | :-: | ----------------------------------------------- |
| Ich habe mich in der App sofort zurechtgefunden (Navigation & Struktur).              | [ ] | [ ] | [ ] | [X] | [ ] | Sehr klar, nur Long-Press/Token kurz gestock\|  |
| Die Aufteilung in Module, Untergruppen, Freie Gruppen und Archiv ist logisch.         | [ ] | [ ] | [ ] | [ ] | [X] |                                                 |
| Das Chatten (Antworten, Reaktionen, Pin, Weiterleiten) fühlt sich intuitiv an.        | [ ] | [ ] | [ ] | [ ] | [X] | Gewohnte Bedienung, Pin-Leiste top              |
| Medien teilen (Fotos, PDFs, Sprachnachrichten, Dateien-Übersicht) klappt zuverlässig. | [ ] | [ ] | [ ] | [ ] | [X] | PDF-Vorschau & Medien-Ordner sehr gut           |
| Geschwindigkeit & Stabilität im Live-Betrieb waren überzeugend.                       | [ ] | [ ] | [ ] | [X] | [ ] |                                                 |
| Optik, Lesbarkeit und Übersichtlichkeit gefallen mir.                                 | [ ] | [ ] | [ ] | [X] | [ ] | Aufgeräumt, seriöser Uni-Look                   |
| Das Konzept „Hochschulkürzel statt Handynummer“ schafft Vertrauen.                    | [ ] | [ ] | [ ] | [ ] | [X] |                                                 |
| Ich würde **HEy! Chat** im nächsten Semester aktiv für meine Kurse nutzen.            | [ ] | [ ] | [ ] | [X] | [ ] | Wenn die meisten Kommilitonen & Profs mitmachen |
|                                                                                       |     |     |     |     |     |                                                 |

- **Gesamtnote für die App (Schulnote 1–6):** `1,7`
---
## 5. Offenes Abschluss-Interview (Änderungsbedarf nach Feature-Stop)

1. **Highlight:** *„Was hat dir an der App am besten gefallen?“*
	  - Baumstruktur (Module + Untergruppen) + angepinnte „Wichtig“-Nachrichten + zentrale „Dateien & Medien“-Ansicht für Klausurunterlagen
	- Trennung von Privatleben (WhatsApp) und Studium ohne Handynummer preiszugeben
2. **Größte Hürde / Frustmoment:** *„An welcher Stelle hast du gezögert, gesucht oder etwas völlig anders erwartet?“*
	  - Stummschalten in der Chatliste nicht direkt gefunden (Long-Press nicht offensichtlich)
	  - 30-Zeichen-Limit bei Gruppen-/Untergruppennamen etwas knapp
3. **Live-Daten & Technik:** *„Sind dir Bugs, Verzögerungen, komische Fehlermeldungen oder Darstellungsfehler (z. B. Tastatur, Umbrüche, Medien-Uploads) aufgefallen?“*
	  - Keine Bugs oder Abstürze aufgefallen; Tastatur, Umbrüche, PDF/Foto-Upload liefen sauber
4. **Top-Änderungswunsch:** *„Wenn wir vor der finalen Abgabe noch genau **1–2 Dinge verbessern oder vereinfachen** könnten – was wäre dir am wichtigsten?“*
	  - Technischen Kram (Token, Server-Auswahl, Entwickler-/Simulationsoptionen in Einstellungen) für normale Studis verstecken bzw. vereinfachen
	  - Einladen einfacher machen (nach Klarnamen suchen oder Einladungs-Link/QR-Code statt Raum-ID)
5. **Überflüssiges / Vereinfachung:** *„Gab es Funktionen, Buttons oder Hinweise, die dir zu kompliziert oder unnötig vorkamen?“*
	  - Rollen-Simulator / Semester-Simulator / Server-Endpunkt in den Einstellungen für normale Nutzer unnötig & verwirrend
	  - Raum-ID zum Beitreten eher technisch
---
