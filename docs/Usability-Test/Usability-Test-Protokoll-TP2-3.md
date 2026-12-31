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
    - WhatsApp für Semester-/Jahrgangsgruppen, Discord für Labor-/Praktikumsgruppen & Projektarbeiten (MATLAB/C/Schaltungen)
    - Moodle für Skripte, Übungsblätter & Laboranleitungen
    - Problem: Infos zu Übungsblättern & Laborterminen gehen in großen WhatsApp-Gruppen unter; Bilder von Tafel/Schaltplänen schwer wiederzufinden
- _Worauf als Erstes bei neuer Chat-App achten:_
    - Schnelle Reaktionszeit, stabil, kein unnötiger Schnickschnack
    - Gute Lesbarkeit von Fotos (Formeln, Schaltpläne, Oszilloskop-Bilder) und PDFs
    - Klare Struktur nach Fächern + am liebsten Dark Mode
---
## 3. Geführter Funktions-Durchlauf (Live-Aufgaben) 

> **Bewertung pro Aufgabe (Moderator:in):**  
> `[X]` Ohne Hilfe gelöst · `[ ]` Mit kleinem Hinweis gelöst · `[ ]` Nicht gelöst / abgebrochen
---
### Block A: Registrierung, Anmeldung & Schnellstart (Onboarding)
#### Aufgabe A1 – Konto erstellen & anmelden

> *„Stell dir vor, du nutzt die App zum ersten Mal. Registriere dich mit einem Hochschulkürzel (Studierende: 6 Buchstaben + 2 Ziffern, Dozierende: 6 Buchstaben) und melde dich an.“*  

*(Falls `HSE-Live` aktiv ist: `X-Access-Token` bereitstellen bzw. vorher eintragen lassen.)*
- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:**
  - Ist die Server-Auswahl / das `X-Access-Token`-Feld verständlich oder verwirrend?
  - Versteht die Person das erwartete Format des Hochschulkürzels?
  - Sind Fehlermeldungen bei zu kurzem Passwort / falschem Format / bereits vergebenem Kürzel klar?
  
 > **Notizen A1:**
- Hochschulkürzel-Format sofort klar, Registrierung & Login zügig durch
#### Aufgabe A2 – Schnellstart (Onboarding)

> *„Schau dir den Willkommens-Bildschirm nach der Anmeldung an. Wie würdest du jetzt weitermachen?“*

- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:** Nutzt die Person die 3 Schritte (*Kursen beitreten*, *Lerngruppe erstellen*, *Kommilitonen einladen*) oder klickt sie direkt auf *„Überspringen“*?

 > **Notizen A2:**
- Überfliegt Schritt 1 kurz, tippt direkt auf „Überspringen“ („ich probier’s lieber direkt aus“)

**Fragen an die Testperson (Block A):**
1. *„War beim Registrieren sofort klar, welche Eingaben erwartet werden?“*
> **Notizen:**
> Jop
2. *„Wie fandest du es, dass Rolle und Studiengang direkt aus dem Kürzel erkannt wurden?“*
> **Notizen:**
> Sehr sauber gelöst, spart unnötige Formularfelder
3. *„Hat dir der 3-Schritte-Schnellstart geholfen oder würdest du lieber direkt in den Chats landen?“*
> **Notizen:**
> Lieber direkt rein; gut dass man sofort überspringen kann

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
- Erkennt „Mein Studiengang“-Filter sofort, nutzt direkt Suchleiste für Fach (z. B. Mathe / Grundlagen ET)
- Testet kurz Fakultäts-Filter -> übersichtlich
- Beitritt klappt mit 1 Tipp; Status „Beigetreten“ klar unterscheidbar
- Hinweis „Hauptmodule nur durch Dozierende“ nachvollziehbar („verhindert doppelte Räume“)
#### Aufgabe B2 – Neues Modul anlegen *(nur für Dozierende / Admin-Ansicht)*
> *„Lege ein neues Modul für dein Fach an (Name, Kürzel, Fakultät) und prüfe anschließend, ob es in deinen Chats auftaucht.“*

- **Status:** `[ ]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen · `[X ]` Nicht relevant (Studierende)

**Fragen an die Testperson (Block B):**
1. *„Wie schnell hast du dich im Modulkatalog zurechtgefunden?“*
> **Notizen:**
> Sofort, sehr direkt über Suche & Filter
2. *„Ist die Einteilung nach „Mein Studiengang“ und Fakultäten hilfreich?“*
> **Notizen:**
> Ja, v. a. weil man bei Grundlagenfächern (Mathe/Physik/Info) oft auch in andere Fakultäten schauen muss
3. *„Fehlt dir beim Kursbeitritt irgendeine Info?“*
> **Notizen:**
> Evtl. Anzahl der Mitglieder im Modul oder Dozentenname, um sicher zu sein, im richtigen Kurs zu sein
---
### Block C: Chat-Übersicht, Baumstruktur & Gruppenorganisation
#### Aufgabe C1 – Übersicht & Kategorien erkunden
> *„Öffne den Tab **Chats**. Erkläre kurz, wie die Chats hier aufgebaut sind (Tabs oben, Module und Unterräume). Klappe ein Modul ein und wieder aus.“*

- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:**
  - Wird die 3-Wege-Leiste (`WS 26/27` / `Gruppen` / `Archiv`) sofort verstanden?
  - Wird der Button *„Alle einklappen / Alle aufklappen“* wahrgenommen?
  
> **Notizen Block C1:**
- 3-Wege-Leiste (`WS 26/27` / `Gruppen` / `Archiv`) sofort verstanden -> vergleicht es positiv mit Discord-Kategorien
- Modul ein-/ausklappen & „Alle einklappen/aufklappen“-Button sofort erkannt & genutzt
#### Aufgabe C2 – Untergruppe & Freie Gruppe anlegen
> *„Erstelle in deinem beigetretenen Modul eine neue **Untergruppe** (z. B. Lerngruppe, Übungsblatt oder Projekt). Wechsle danach in den Bereich **Gruppen** und erstelle eine **Freie Gruppe** (z. B. für ein Projektteam).“*

- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:**
  - Findet die Person den Einstieg für Untergruppen (`+ Untergruppe` / Toolbar-Button) und Freie Gruppen?
  - Ist die Live-Vorschau / Begrenzung auf 30 Zeichen beim Raumnamen verständlich oder störend?
  
 > **Notizen Block C2:**
- Legt Untergruppe an (Typ „Übungsblatt“ bzw. „Projekt“, z. B. `Labor_V3` / `Uebung_04`)
- Bemerkt 30-Zeichen-Limit -> „vermutlich Server-Limit, mit Live-Vorschau aber völlig ok“
- Wechsel zu `Gruppen` -> Freie Gruppe für Laborteam schnell erstellt
#### Aufgabe C3 – Unterraum stummschalten (Kontext-Sheet)
> *„Stell dir vor, in einem Unterraum wird zu viel geschrieben. Schalte diesen Raum stumm (ohne ihn zu verlassen).“*

- **Status:** `[ ]` Ohne Hilfe · `[X]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:** Findet die Person heraus, dass dies per **Langdruck (Long-Press)** auf den Unterraum in der Chatliste *oder* über das **Drei-Punkte-Menü** im offenen Chat funktioniert?

> **Notizen Block C3:**
- Probiert intuitiv Long-Press auf Unterraum in der Chatliste -> Kontext-Sheet öffnet sich -> sofort stummgeschaltet
- „Genau wie erwartet“

**Fragen an die Testperson (Block C):**
1. *„Ist der Unterschied zwischen Modul-Hauptkanal, Untergruppe und Freier Gruppe für dich klar?“*
> **Notizen:**
> Ja, sehr logisch: Hauptkanal = Vorlesung, Untergruppe = Übungsblatt/Laborversuch, Freie Gruppe = feste Lerngruppe
2. *„War das Stummschalten leicht zu finden?“*
> **Notizen:**
> Ja, per Long-Press direkt gefunden
3. *„Findest du die Baumstruktur übersichtlicher als flache Chatlisten wie bei WhatsApp?“*
> **Notizen:**
> Um Welten besser. Ähnlich aufgeräumt wie Discord-Channels, aber mobiler & einfacher
  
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
- Tippt direkt auf `UserPlus`-Icon im Header
- Tippt Kürzel vom Moderator direkt ins Eingabefeld -> Einladung raus
- Bemerkt Nutzerliste darunter positiv („gut, falls man das Kürzel mal nicht weiß“)
#### Aufgabe D2 – Einladung annehmen & Raum-ID / Benachrichtigungen prüfen
*(Moderator:in sendet der Testperson live eine Einladung in einen Raum.)*
> *„Ich habe dich gerade in einen Raum eingeladen. Nimm die Einladung an. Schau danach kurz in den Tab **Benachrichtigungen** (Infos).“*

- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:**
  - Fällt das rote Badge auf dem Tab `Einladungen` auf?
  - Ist das Feld *„Direkt per Raum-ID beitreten“* verständlich?
  - Springt ein Tipp auf eine Benachrichtigung erwartungsgemäß in den richtigen Raum?

> **Notizen Block D2:**
- Sieht rotes Badge auf `Einladungen`, nimmt direkt an
- Findet „Direkt per Raum-ID beitreten“ richtig gut („kann man im Labor kurz ans Whiteboard schreiben, alle tippen’s ein“)
- Sprung aus Benachrichtigungen in den Raum klappt sauber

**Fragen an die Testperson (Block D):**
1. *„Wie einfach war es, jemanden über das Hochschulkürzel einzuladen?“*
> **Notizen:**
> Sehr einfach & schnell, besonders mit der Kombination aus Kürzel-Feld, Liste und Raum-ID
2. *„Ist die Trennung zwischen den Tabs „Einladungen“ und „Infos / Benachrichtigungen“ nachvollziehbar?“*
> **Notizen:**
> Ja, Einladungen erfordern eine Aktion (Annehmen/Ablehnen), Infos sind nur Meldungen -> Trennung sinnvoll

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
- Tastatur-Verhalten sauber, Eingabefeld bleibt sichtbar
- Pin-Symbol für „Wichtig“ sofort genutzt, Sprung über `Angepinnt`-Leiste getestet -> klappt
- `[Entwurf]` beim Zurückgehen gesehen -> „sehr gutes Detail“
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
- Nutzt Swipe-to-Reply, tippt danach aufs Zitat -> Sprung & Highlight funktionieren
- Reagiert mit Emoji, leitet Nachricht weiter, nutzt Mehrfachauswahl zum Kopieren & löscht eigene Nachricht -> alles ohne Zögern
- Status-Symbole (Warteschlange/Gesendet/Sync) & Tages-Trenner sofort klar

**Fragen an die Testperson (Block E):**
1. *„Wie schnell und flüssig fühlte sich das Chatten mit Live-Nachrichten an?“*
> **Notizen:**
> Sehr direkt, kurze Verzögerung beim Polling minimal spürbar (ca. 2 s), aber für Uni-Chat absolut ok
2. *„Fanden sich Antworten, Emoji-Reaktionen, Weiterleiten und Löschen dort, wo du sie erwartet hast?“*
> **Notizen:**
> Ja, Standard-Gesten (Swipe + Long-Press) funktionieren wie gewohnt
3. *„Hilft die Leiste für angepinnte „Wichtig“-Nachrichten gegen Chaos im Vorlesungschat?“*
> **Notizen:**
> Auf jeden Fall, z. B. für korrigierte Formeln, Labor-Abgabetermine oder Raumwechsel
  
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
- Büroklammer -> Kamera, fotografiert Skizze/Notizzettel, fügt Beschreibung hinzu & sendet
- Fragt kurz nach Bildkompression („bleiben kleine Indizes/Formeln bei Schaltplänen scharf?“), prüft gesendetes Bild -> Schärfe für Notiz ok
#### Aufgabe F2 – PDF-Dokument senden & Vorschau prüfen
> *„Wähle das Test-PDF aus, prüfe die Vorschau vor dem Senden und verschicke es im Chat.“*

- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:** Wird die PDF-Vorschau korrekt gerendert? Ist klar, wann der Upload abgeschlossen ist?
  
> **Notizen: Block F2**
- Wählt Test-PDF aus, prüft Vorschau vor dem Senden -> rendert sauber
- Upload-Status klar erkennbar
#### Aufgabe F3 – Sprachnachricht aufnehmen & abspielen
> *„Nimm eine kurze Sprachnachricht (ca. 3–5 Sekunden) auf und sende sie ab. Spiele anschließend deine eigene oder meine Sprachnachricht ab.“*

- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:**
  - Wird das Mikrofon-Symbol (erscheint bei leerem Textfeld) sofort verstanden?
  - Ist die Bedienung während der Aufnahme (Timer, Wellenform, Abbrechen vs. Senden) eindeutig?
  - Klappt das Abspielen auf Anhieb (inkl. Pause / Fortschritt)?

> **Notizen Block F3:**
- Mikrofon-Icon direkt verstanden, nimmt 4 Sek. auf, sendet & spielt ab
- Timer, Wellenform & Pause/Fortschritt funktionieren reibungslos („nutze selbst selten Sprachnachrichten, aber Bedienung ist top“)
#### Aufgabe F4 – Raum-Medienübersicht & Speichern/Teilen
> *„Finde alle bisher geteilten Fotos und Dokumente dieses Raums in einer Übersicht, öffne eine Datei und probiere das **Speichern** oder **Teilen** aus.“*

- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:**
  - Wird das Ordner-Icon (`Dateien & Medien`) im Chat-Header gefunden?
  - Bleibt beim Speichern/Teilen der richtige Dateiname erhalten?

> **Notizen Block F4:**
- Findet Ordner-Icon (`Dateien & Medien`) im Header sofort
- Öffnet PDF, testet Teilen/Speichern -> Original-Dateiname bleibt erhalten („sehr wichtig bei Übungsblatt_04.pdf etc.“)

**Fragen an die Testperson (Block F):**
1. *„Wie zuverlässig und schnell liefen Fotos, PDFs und Sprachnachrichten?“*
> **Notizen:**
> Lief stabil und ausreichend schnell
2. *„Fandest du die Vorschau vor dem Versenden von Bildern und PDFs hilfreich?“*
> **Notizen:**
> Ja, gerade um bei abfotografierten Tafelbildern/Schaltplänen kurz zu prüfen, ob nichts verwackelt ist
3. *„Lösen die „Dateien & Medien“-Ansicht und die PDF-Vorschau das Problem, vor Klausuren Unterlagen wiederzufinden?“*
> **Notizen:**
> Sehr gut – v. a. wenn man schnell Formelsammlungen, Altklausuren oder Laborprotokolle sucht; Filter nach Dateityp (Bilder vs. PDFs) wäre noch ein Plus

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
- In-Chat-Suche mit Lupe & Treffer-Navigation sofort bedient, Markierungen gut sichtbar
- Globale Suche genutzt -> Sprung direkt zur Nachricht im jeweiligen Raum funktioniert
#### Aufgabe G2 – Semester-Archiv (Nur-Lese-Modus)
*(Falls auf dem Live-Server noch keine vergangenen Semester existieren, kurz über `Einstellungen → Semester-Zeitraum` einen Semesterwechsel demonstrieren.)*
> *„Öffne im Bereich **Archiv** einen älteren Kurs und schau, was dort möglich ist und was nicht.“*

- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:** Ist die Gruppierung nach Semestern (einklappbare Überschriften) und der Hinweis *„Dieser Kurs ist archiviert (Nur-Lese-Modus)“* sofort verständlich?

> **Notizen Block G2:**
- Semester-Gruppierung (einklappbar) & Read-Only-Banner direkt klar
- „Perfekt, wenn man in höheren Semestern nochmal alte Mathe-/ET-Grundlagen nachschlagen will“

**Fragen an die Testperson (Block G):**
1. *„Findest du alte Infos über Suche und Archiv schnell genug wieder?“*
> **Notizen:**
> Ja, Suche ist schnell und präzise
2. *„Ist im Archiv klar genug erkennbar, warum man dort nicht mehr schreiben kann?“*
> **Notizen:**
> Eindeutig, Banner erklärt es direkt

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
- Offline-Banner oben direkt bemerkt
- Sendet Nachricht -> sieht Queue-Status („queued“), alte Nachrichten & gecachte Inhalte bleiben lesbar
- Nach Reconnect wird Nachricht automatisch in Reihenfolge nachgesendet -> „mega nützlich im Keller-Labor, da hat man eh nie Netz“
#### Aufgabe H2 – Einstellungen, Barrierefreiheit & Cache
> *„Öffne die **Einstellungen** (über Profil oder Header) und probiere **Schriftgröße** (z. B. 115 % / 130 %) sowie **Hoher Kontrast** aus. Schau dir kurz an, welche weiteren Optionen es gibt.“*

- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Worauf achten:**
  - Bricht bei `130 %` Schriftgröße irgendwo Text ab oder überlappt etwas?
  - Wirkt der Aufbau (Konto & Usability oben, Medien-Cache, Entwickler-/Simulationsoptionen unten) aufgeräumt?
  - Falls während des Tests die **Kontextsensitive Hilfe** (Hinweis bei wiederholtem Tippen/Wechseln) erschien: *Wurde sie als hilfreich oder störend empfunden?*

> **Notizen Block H2:**
- Testet `115 %` / `130 %` Schriftgröße -> kein Überlappen entdeckt
- Testet „Hoher Kontrast“ -> fragt direkt: „Gibt’s auch einen richtigen Dark Mode?“
- Findet Medien-Cache-Anzeige & Aufteilung (Konto/Usability oben, Dev/Sim unten) sinnvoll aufgebaut; erkennt Entwickler-Optionen als Demo-/Test-Tools

**Fragen an die Testperson (Block H):**
1. *„Hast du im Offline-Modus das Gefühl, deine Nachricht ist sicher gespeichert und geht nicht verloren?“*
> **Notizen:**
> Ja, durch Banner + Status-Symbol sehr transparent
2. *„Wie findest du die Barrierefreiheits-Optionen (Schriftgröße, Hoher Kontrast, Tab-Labels)?“*
> **Notizen:**
> Gut gelöst, aber echter Dark Mode wäre für längeres Lernen abends wichtig
3. *„Gibt es Einstellungen, die du hier vermisst oder die dich verwirren?“*
> **Notizen:**
- Vermisst: Dark Mode, ggf. Code-/Formel-Formatierung (Monospace) im Chat
- Dev-Optionen im Live-Betrieb für Studis ausblenden
  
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
- Prüft Profil (Rolle, Studiengang, Statistiken) -> übersichtlich
- Meldet sich ab, bemerkt Toast/Hinweis „Lokaler Cache gelöscht“ -> „sauber, hinterlässt keinen Datenmüll“

**Fragen an die Testperson (Block I):**
1. *„Passen die Informationen auf der Profilseite – oder fehlt dir etwas / ist etwas zu viel?“*
> **Notizen:**
> Alles Wichtige da, nicht überladen
2. *„Wie wohl fühlst du dich insgesamt beim Thema Datenschutz (Hochschulkürzel statt Handynummer, Cache-Löschung beim Logout)?“*
> **Notizen:**
> Sehr gut: keine Telefonnummer, klare Trennung, sauberer Cache-Wipe beim Logout
  
> **Notizen Block I:**
>

---
## 4. Kurze Gesamtbewertung (Skala 1–5)

*(Bitte gemeinsam mit der Testperson ausfüllen: **1 = stimme gar nicht zu / sehr schlecht** bis **5 = stimme voll zu / sehr gut**)*

| Aussage / Kriterium                                                                   |  1  |  2  |  3  |  4  |  5  | Kommentar                                |
| ------------------------------------------------------------------------------------- | :-: | :-: | :-: | :-: | :-: | ---------------------------------------- |
| Ich habe mich in der App sofort zurechtgefunden (Navigation & Struktur).              | [ ] | [ ] | [ ] | [ ] | [X] |                                          |
| Die Aufteilung in Module, Untergruppen, Freie Gruppen und Archiv ist logisch.         | [ ] | [ ] | [ ] | [ ] | [X] |                                          |
| Das Chatten (Antworten, Reaktionen, Pin, Weiterleiten) fühlt sich intuitiv an.        | [ ] | [ ] | [ ] | [ ] | [X] |                                          |
| Medien teilen (Fotos, PDFs, Sprachnachrichten, Dateien-Übersicht) klappt zuverlässig. | [ ] | [ ] | [ ] | [X] | [ ] | Klappt gut; Filter Bilder/PDFs wäre nice |
| Geschwindigkeit & Stabilität im Live-Betrieb waren überzeugend.                       | [ ] | [ ] | [ ] | [X] | [ ] |                                          |
| Optik, Lesbarkeit und Übersichtlichkeit gefallen mir.                                 | [ ] | [ ] | [ ] | [X] | [ ] | Aufgeräumt, aber Dark Mode fehlt         |
| Das Konzept „Hochschulkürzel statt Handynummer“ schafft Vertrauen.                    | [ ] | [ ] | [ ] | [ ] | [X] |                                          |
| Ich würde **HEy! Chat** im nächsten Semester aktiv für meine Kurse nutzen.            | [ ] | [ ] | [ ] | [X] | [ ] | Ja, wenn Dozenten & Kurs mitziehen       |
|                                                                                       |     |     |     |     |     |                                          |

- **Gesamtnote für die App (Schulnote 1–6):** `1,5`
---
## 5. Offenes Abschluss-Interview (Änderungsbedarf nach Feature-Stop)

1. **Highlight:** *„Was hat dir an der App am besten gefallen?“*
	  - Offline-Warteschleife (super für Laborgebäude ohne Empfang), Baumstruktur inkl. Raum-ID zum schnellen Beitreten, Read-Only-Semesterarchiv
2. **Größte Hürde / Frustmoment:** *„An welcher Stelle hast du gezögert, gesucht oder etwas völlig anders erwartet?“*
	  - Eigentlich keine echte Hürde; lediglich das manuelle `X-Access-Token` beim Login & fehlender Dark Mode
3. **Live-Daten & Technik:** *„Sind dir Bugs, Verzögerungen, komische Fehlermeldungen oder Darstellungsfehler (z. B. Tastatur, Umbrüche, Medien-Uploads) aufgefallen?“*
	  - Keine Bugs oder Abstürze; kleines Polling-Delay (ca. 2 s) bemerkbar, aber unkritisch; Layout bei 130 % sauber
4. **Top-Änderungswunsch:** *„Wenn wir vor der finalen Abgabe noch genau **1–2 Dinge verbessern oder vereinfachen** könnten – was wäre dir am wichtigsten?“*
	  - Echter **Dark Mode** in den Einstellungen
	  - Filter in „Dateien & Medien“ (z. B. Tabs/Chips für `Bilder` vs. `PDFs/Dokumente`) + ggf. Zoom-Check für detaillierte Schaltplan-Fotos
5. **Überflüssiges / Vereinfachung:** *„Gab es Funktionen, Buttons oder Hinweise, die dir zu kompliziert oder unnötig vorkamen?“*
	  - Server-Auswahl & Entwickler-Simulatoren im produktiven Release verstecken
---
