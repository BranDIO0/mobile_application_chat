# Usability-Test-Protokoll – TP2 / TP2-2 (HEy! Chat)

## 1. Test-Metadaten & Datenschutz

| Feld | Angabe |
|---|---|
| **Testperson (anonymisiert)** | `TP2` *(Dateikürzel: `TP2-2` – Studentin, weiblich, Fachbereich Wirtschaft – anonymisiert)* |
| **Kontext** | `[ ]` Im Kurs · `[X]` Außerhalb des Kurses |
| **Datum** | `28.12.2026` |
| **Moderation / Protokoll** | Durchführung & Protokoll: Projektteam |
| **Testgerät / Plattform** | **Android** über **Expo Go** |
| **Modus / Server** | **HSE-Live** (Live-Server mit echten Daten) |
| **Methode** | Moderierter Think-Aloud-Test + Abschluss-Interview + SUS *(SUS kurz nach Test nacherhoben)* |
| **Datenschutz & Einverständnis** | `[X]` Keine personenbezogenen Daten / anonymisierte Auswertung · `[X]` Keine Aufnahme |

### Checkliste vor Testbeginn (Live-Betrieb)
- [x] **Testgerät bereit:** Smartphone mit **Expo Go** (`npm start` / `npm run start:tunnel`) oder mobiler Browser (`npm run web`, Smartphone-Breite)
- [x] **Live-Server geprüft:** `HSE-Live` (`www2.hs-esslingen.de/~chkohl/chat`) inkl. gültigem **`X-Access-Token`** *(oder alternativ `Backup-Server`: `api.chat.throin.de`)*
- [x] **Zweitgerät / Moderator-Account eingeloggt:** Für Live-Gegenproben (Nachrichten empfangen, Einladung senden/annehmen, Reaktionen & Antworten in Echtzeit testen)
- [x] **Test-Medien griffbereit:** 1 kleines Test-PDF auf dem Gerät (für Block F)
- [x] **Berechtigungen:** Hinweis geben, dass für Kamera, Galerie und Mikrofon beim ersten Nutzen Systemabfragen erscheinen
- [x] **Protokollierung:** Notizen (oder nach Einverständnis Bildschirm-/Audioaufnahme) gestartet

### Kurzer Einstieg (1–2 Min.)
1. *„Wie tauschst du dich aktuell in deinen Vorlesungen und Lerngruppen aus?“*
2. *„Worauf achtest du bei einer neuen Chat-App als Erstes?“*

> **Notizen:**
> - _Aktueller Austausch in Vorlesungen & Lerngruppen:_
>   - Hauptkanal: WhatsApp (für fast alles, zig Gruppen pro Semester)
>   - Moodle für Folien/Skripte, MS Teams bei Gruppenarbeiten/Referaten
>   - Problem: riesiges Gruppen-Chaos, private Chats & Uni vermischt, Dateien gehen im Chatverlauf unter
> - _Worauf als Erstes bei neuer Chat-App achten:_
>   - Übersichtlichkeit, sofort verständlich ohne langes Suchen
>   - Ähnlich schnell wie WhatsApp
>   - Dokumente (PDFs/Folien/Excel) leicht findbar

---

## 2. Kennzahlen-Zusammenfassung

| Metrik | Ergebnis | Details |
|---|---|---|
| **Aufgaben-Erfolgsrate** | **`100 %`** (`17 / 17` relevante Teilaufgaben; `6 / 6` Szenarien) | `16 / 17` (`94,1 %`) **ohne Hilfe**, `1 / 17` (`5,9 %`) **mit Hinweis** (C3 – Stummschalten), `0 %` Abbruch *(B2 nicht relevant – Studierende)* |
| **Median-Zeit** | `n. e.` | *Zeiten wurden in diesem Durchlauf (Leitfaden v1) noch nicht gestoppt.* |
| **Bedienfehler gesamt** | **`2`** *(aus Protokoll abgeleitet)* | 1× Passwort-Fehlermeldung zu kurz (A1, selbst korrigiert) · 1× Fehlpfad/Hinweis beim Stummschalten (C3, statt Long-Press in den Chat getippt) |
| **SUS-Score** | **`87,5 / 100`** | Benchmark: `68` (Rohsumme: `35`; ergänzende Schulnote: `1,7`) |

---

## 3. Szenario-Übersicht & Detailliertes Protokoll (Blöcke A–I)

| Szenario | Zugeordnete Blöcke | Erfolg | Zeit (`s`) | Fehler | Kernbeobachtung |
|---|---|---|---:|---:|---|
| **S1** – Einstieg, Anmeldung & Kursbeitritt | Block A (A1–A2), Block B (B1) | Ohne Hilfe | `n. e.` | `1` | Kürzel-Format & Filter „Mein Studiengang“ sofort klar; Passwort-Validierung kurz getriggert & direkt korrigiert. |
| **S2** – Chat-Übersicht, Gruppen & Stummschalten | Block C (C1–C3) | **Mit Hinweis** (C3) | `n. e.` | `1` | 3-Wege-Leiste sofort klar; 30-Zeichen-Limit knapp; Stummschalten per Long-Press nicht entdeckt (über Menü mit Hinweis gelöst). |
| **S3** – Einladen & Benachrichtigungen | Block D (D1–D2) | Ohne Hilfe | `n. e.` | `0` | `UserPlus`-Icon & filterbare Nutzerliste sehr hilfreich; Raum-ID eher kryptisch (Wunsch nach QR/Link). |
| **S4** – Live-Chat, Foto, PDF & Audio | Block E (E1–E2), Block F (F1–F4) | Ohne Hilfe | `n. e.` | `0` | Swipe-to-Reply, Pin-Leiste, Foto, PDF-Vorschau, Sprachnachricht & Dateien-Übersicht liefen flüssig. |
| **S5** – Suche & Semester-Archiv | Block G (G1–G2) | Ohne Hilfe | `n. e.` | `0` | In-Chat-/Globale Suche & Read-Only-Archiv sofort verstanden. |
| **S6** – Offline, Barrierefreiheit & Logout | Block H (H1–H2), Block I (I1) | Ohne Hilfe | `n. e.` | `0` | Offline-Warteschleife klar; `130 %` Schriftgröße sauber; Entwickler-/Simulationsoptionen unten verwirrend. |

---

### Szenario 1: Einstieg, Anmeldung & Kursbeitritt (Block A & Block B)

#### Block A: Registrierung, Anmeldung & Schnellstart (Onboarding)
##### Aufgabe A1 – Konto erstellen & anmelden
- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen *(Status gemäß Notizen ergänzt)*
- **Zeit:** `n. e.` · **Fehler:** `1` *(Passwort zunächst zu kurz, direkt selbst korrigiert)*
- **Notizen A1:**
  - Hochschulkürzel-Format (6 Buchstaben + 2 Ziffern) sofort klar (von Moodle/Hochschul-Login bekannt)
  - Passwort-Fehlermeldung (zu kurz) kurz getriggert -> direkt verstanden & korrigiert

##### Aufgabe A2 – Schnellstart (Onboarding)
- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen *(Status gemäß Notizen ergänzt)*
- **Zeit:** `n. e.` · **Fehler:** `0`
- **Notizen A2:**
  - Klickt sich kurz durch die 3 Schritte, liest Überschriften überfliegend
  - Überspringt nicht direkt, schaut kurz was möglich ist („ah ok, Kurse, Lerngruppe, Einladen“)

**Fragen an die Testperson (Block A):**
1. *„War beim Registrieren sofort klar, welche Eingaben erwartet werden?“*
   > Kürzel & Passwort ja
2. *„Wie fandest du es, dass Rolle und Studiengang direkt aus dem Kürzel erkannt wurden?“*
   > Sehr praktisch, spart Ausfüllarbeit; „cool, dass man nicht erst ewig Studiengang suchen muss“
3. *„Hat dir der 3-Schritte-Schnellstart geholfen oder würdest du lieber direkt in den Chats landen?“*
   > Beim allerersten Mal ganz gut für groben Überblick, danach nicht mehr nötig; „Überspringen“-Button gut

#### Block B: Modulkatalog, Filter & Kursbeitritt
##### Aufgabe B1 – Fach finden & beitreten
- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Zeit:** `n. e.` · **Fehler:** `0`
- **Notizen B1:**
  - Bemerkt Filter „Mein Studiengang“ direkt -> findet passendes Modul über Suchleiste
  - Klickt kurz durch Fakultäts-Filter, sucht nach Wirtschaft/BWL-Fächern
  - Unterschied beigetreten vs. offen durch Button/Status klar
  - Hinweis „Hauptmodule nur durch Dozierende“ kurz gelesen -> nickt („macht Sinn, sonst legt jeder 5x BWL 1 an“)

##### Aufgabe B2 – Neues Modul anlegen *(nur für Dozierende / Admin-Ansicht)*
- **Status:** `[ ]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen · `[X]` Nicht relevant (Studierende)

**Fragen an die Testperson (Block B):**
1. *„Wie schnell hast du dich im Modulkatalog zurechtgefunden?“*
   > Sehr schnell, Aufbau logisch wie Vorlesungsverzeichnis
2. *„Ist die Einteilung nach „Mein Studiengang“ und Fakultäten hilfreich?“*
   > Ja, v. a. „Mein Studiengang“ spart Scrollen; bei Wahlpflichtfächern anderer Fakultäten Filter gut
3. *„Fehlt dir beim Kursbeitritt irgendeine Info?“*
   > Evtl. Name vom Prof/Dozent oder Semester-Zuordnung/Wochentag, falls es parallele Kurse gibt

---

### Szenario 2: Chat-Übersicht, Baumstruktur & Gruppenorganisation (Block C)

##### Aufgabe C1 – Übersicht & Kategorien erkunden
- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Zeit:** `n. e.` · **Fehler:** `0`
- **Notizen Block C1:**
  - 3-Wege-Leiste (`WS 26/27` / `Gruppen` / `Archiv`) sofort erklärt & richtig gedeutet
  - Klappt Modul ein/aus ohne Probleme
  - „Alle einklappen / aufklappen“-Button erst auf zweiten Blick gesehen, findet ihn aber sinnvoll bei vielen Modulen

##### Aufgabe C2 – Untergruppe & Freie Gruppe anlegen
- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Zeit:** `n. e.` · **Fehler:** `0`
- **Notizen Block C2:**
  - Findet `+ Untergruppe` schnell, legt z. B. „Präsentation Gruppe 3“ an
  - Stößt beim Tippen ans 30-Zeichen-Limit -> leicht irritiert („etwas kurz für Referatsthemen“), kürzt dann ab
  - Wechsel zu `Gruppen` & Freie Gruppe erstellen problemlos

##### Aufgabe C3 – Unterraum stummschalten (Kontext-Sheet)
- **Status:** `[ ]` Ohne Hilfe · `[X]` Mit Hinweis · `[ ]` Abgebrochen
- **Zeit:** `n. e.` · **Fehler:** `1` *(zuerst normal in den Chat getippt; Hinweis fürs Drei-Punkte-Menü nötig; Long-Press nicht entdeckt)*
- **Notizen Block C3:**
  - Tippt zuerst normal auf den Unterraum -> landet im Chat
  - Sucht oben im Header, findet nach kurzem Zögern / leichtem Hinweis das Drei-Punkte-Menü -> stummgeschaltet
  - Long-Press in der Chatliste nicht von selbst probiert („wäre ich nicht drauf gekommen, außer vielleicht wie bei WhatsApp“)

**Fragen an die Testperson (Block C):**
1. *„Ist der Unterschied zwischen Modul-Hauptkanal, Untergruppe und Freier Gruppe für dich klar?“*
   > Ja: Hauptkanal = ganze Vorlesung/Infos, Untergruppe = z. B. Fallstudie/Übung im Fach, Freie Gruppe = fachübergreifende Lerngruppe/Team
2. *„War das Stummschalten leicht zu finden?“*
   > Im Chat über Menü okay, in der Liste per Long-Press nicht offensichtlich -> kleines Glocken-Icon oder klarerer Hinweis wäre netter
3. *„Findest du die Baumstruktur übersichtlicher als flache Chatlisten wie bei WhatsApp?“*
   > Deutlich! Kein endloses Scrollen zwischen privaten Chats und 10 Uni-Gruppen

---

### Szenario 3: Einladungen, Raum-ID & Benachrichtigungen (Block D)

##### Aufgabe D1 – Kommiliton:in per Kürzel einladen
- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Zeit:** `n. e.` · **Fehler:** `0`
- **Notizen Block D1:**
  - Erkennt `UserPlus`-Icon im Header sofort
  - Schaut zuerst kurz irritiert bei Kürzel-Feld („weiß das Kürzel von meinen Leuten oft nicht auswendig“)
  - Entdeckt filterbare Nutzerliste darunter -> sehr erleichtert, wählt Moderator direkt aus

##### Aufgabe D2 – Einladung annehmen & Raum-ID / Benachrichtigungen prüfen
- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Zeit:** `n. e.` · **Fehler:** `0`
- **Notizen Block D2:**
  - Rotes Badge auf `Einladungen` fällt sofort auf -> Einladung mit 1 Tipp angenommen
  - „Direkt per Raum-ID beitreten“ kurz angeschaut -> „bisschen kryptisch, QR-Code oder Link wäre einfacher“
  - Klick auf Benachrichtigung springt direkt in den Raum -> erwartungsgemäß

**Fragen an die Testperson (Block D):**
1. *„Wie einfach war es, jemanden über das Hochschulkürzel einzuladen?“*
   > Mit der Suchliste einfach; nur per Kürzel wäre im Alltag schwierig, weil man eher Vor-/Nachnamen kennt
2. *„Ist die Trennung zwischen den Tabs „Einladungen“ und „Infos / Benachrichtigungen“ nachvollziehbar?“*
   > Grundsätzlich ok, aber fragt sich, ob man nicht beides in einer Glocke bündeln könnte

---

### Szenario 4: Live-Chat, Foto, PDF & Sprachnachrichten (Block E & Block F)

#### Block E: Nachrichten schreiben & Chat-Interaktionen (Live-Chat)
##### Aufgabe E1 – Text senden, „Wichtig“ anpinnen & Entwurf testen
- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Zeit:** `n. e.` · **Fehler:** `0`
- **Notizen Block E1:**
  - Tastatur schiebt Eingabefeld sauber hoch, nichts verdeckt
  - Pin-Symbol für „Wichtig“ sofort gefunden & genutzt
  - Tipp auf `Angepinnt`-Leiste oben springt direkt zur Nachricht -> „sehr nice“
  - `[Entwurf]`-Hinweis in der Chatliste beim Zurückkehren positiv bemerkt („wie bei WhatsApp/Mail, gut“)

##### Aufgabe E2 – Antworten, Reagieren, Weiterleiten & Löschen
- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Zeit:** `n. e.` · **Fehler:** `0`
- **Notizen Block E2:**
  - Nutzt intuitiv Swipe-to-Reply zum Antworten; Sprung zur Originalnachricht klappt
  - Emoji-Reaktion & Weiterleiten über Long-Press sofort gefunden
  - Mehrfachauswahl kurz gesucht, dann im Long-Press-Kontext entdeckt -> Kopieren & eigene Nachricht löschen klappt
  - Tages-Trenner & Status-Häkchen/Symbole klar verständlich

**Fragen an die Testperson (Block E):**
1. *„Wie schnell und flüssig fühlte sich das Chatten mit Live-Nachrichten an?“*
   > Flüssig, kein spürbares Lag, fühlt sich nach „echtem“ Messenger an
2. *„Fanden sich Antworten, Emoji-Reaktionen, Weiterleiten und Löschen dort, wo du sie erwartet hast?“*
   > Ja, sehr nah an bekannten Apps -> keine Umgewöhnung nötig
3. *„Hilft die Leiste für angepinnte „Wichtig“-Nachrichten gegen Chaos im Vorlesungschat?“*
   > Extrem hilfreich für Klausurtermine, Raumänderungen, Abgabefristen; geht sonst in Vorlesungsgruppen komplett unter

#### Block F: Medien, Kamera, PDFs & Sprachnachrichten
##### Aufgabe F1 – Foto senden (Kamera oder Galerie)
- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Zeit:** `n. e.` · **Fehler:** `0`
- **Notizen Block F1:**
  - Büroklammer-Symbol sofort erkannt, Optionen klar benannt
  - Foto von Notizzettel gemacht, Vorschau + kurze Caption hinzugefügt, abgesendet
  - Upload-Dauer kurz (ca. 1–2 Sek.), völlig okay

##### Aufgabe F2 – PDF-Dokument senden & Vorschau prüfen
- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen *(Status gemäß Notizen ergänzt)*
- **Zeit:** `n. e.` · **Fehler:** `0`
- **Notizen Block F2:**
  - Test-PDF ausgewählt, Vorschau wird sauber angezeigt
  - Upload-Feedback erkennbar, Datei direkt im Chat öffnebar

##### Aufgabe F3 – Sprachnachricht aufnehmen & abspielen
- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Zeit:** `n. e.` · **Fehler:** `0`
- **Notizen Block F3:**
  - Mikrofon-Icon bei leerem Feld sofort verstanden
  - Timer & Wellenform klar, Abbrechen vs. Senden eindeutig
  - Abspielen & Pausieren funktioniert auf Anhieb

##### Aufgabe F4 – Raum-Medienübersicht & Speichern/Teilen
- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Zeit:** `n. e.` · **Fehler:** `0`
- **Notizen Block F4:**
  - Überlegt kurz (ca. 3 Sek.), tippt dann auf Ordner-Icon im Header -> Treffer
  - Findet geteilte PDFs & Fotos gebündelt, Teilen/Speichern klappt, Dateiname bleibt erhalten

**Fragen an die Testperson (Block F):**
1. *„Wie zuverlässig und schnell liefen Fotos, PDFs und Sprachnachrichten?“*
   > Alles ohne Hänger durchgelaufen, Tempo gut
2. *„Fandest du die Vorschau vor dem Versenden von Bildern und PDFs hilfreich?“*
   > Ja, v. a. bei PDFs („damit man nicht aus Versehen die falsche Version der Hausarbeit/Folien abschickt“)
3. *„Lösen die „Dateien & Medien“-Ansicht und die PDF-Vorschau das Problem, vor Klausuren Unterlagen wiederzufinden?“*
   > Definitiv ja, spart langes Hochscrollen; Wunsch: evtl. noch Filter nach PDF vs. Bilder

---

### Szenario 5: Suche & Semester-Archiv (Block G)

##### Aufgabe G1 – Globale Suche & In-Chat-Suche
- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Zeit:** `n. e.` · **Fehler:** `0`
- **Notizen Block G1:**
  - Lupe im Chat sofort genutzt, Springen zwischen Treffern klappt, Markierung gut lesbar
  - Globale Suche in der Übersicht ebenfalls direkt gefunden, Sprung in Ziel-Chat funktioniert

##### Aufgabe G2 – Semester-Archiv (Nur-Lese-Modus)
- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Zeit:** `n. e.` · **Fehler:** `0`
- **Notizen Block G2:**
  - Semester-Überschriften (einklappbar) sofort verstanden
  - Hinweis „Nur-Lese-Modus“ direkt gesehen -> „super, alte Skripte/Infos noch da, aber keiner spammt mehr rein“

**Fragen an die Testperson (Block G):**
1. *„Findest du alte Infos über Suche und Archiv schnell genug wieder?“*
   > Ja, Suche + Archiv deutlich strukturierter als bei WhatsApp
2. *„Ist im Archiv klar genug erkennbar, warum man dort nicht mehr schreiben kann?“*
   > Ja, Hinweis-Banner unten statt Eingabefeld ist unmissverständlich

---

### Szenario 6: Offline-Verhalten, Barrierefreiheit & Datenschutz-Logout (Block H & Block I)

#### Block H: Offline-Verhalten, Barrierefreiheit & Einstellungen
##### Aufgabe H1 – Offline-Verhalten & Nachrichten-Warteschleife
- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Zeit:** `n. e.` · **Fehler:** `0`
- **Notizen Block H1:**
  - Offline-Banner oben fällt sofort ins Auge
  - Sendet Testnachricht -> sieht Warteschlangen-Symbol („ah, merkt sich die Nachricht“)
  - Alte Chats bleiben lesbar; deaktivierte Buttons nachvollziehbar
  - Nach Reconnect wird Nachricht automatisch verschickt -> „praktisch für S-Bahn oder schlechtes WLAN im Hörsaal“

##### Aufgabe H2 – Einstellungen, Barrierefreiheit & Cache
- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Zeit:** `n. e.` · **Fehler:** `0`
- **Notizen Block H2:**
  - Schriftgröße `115 %` & `130 %` getestet -> gut lesbar, keine offensichtlichen Abschneidungen gesehen
  - Hoher Kontrast getestet -> „für mich nicht nötig, aber für Barrierefreiheit gut gelöst“
  - Scrollt weiter runter zu Entwickler-/Simulationsoptionen (Rollen-Simulator, Semester-Zeitraum, Server-Endpunkt) -> leicht verwirrt („Warum kann ich mich hier als Dozent einstellen? Gehört das am Ende weg?“)

**Fragen an die Testperson (Block H):**
1. *„Hast du im Offline-Modus das Gefühl, deine Nachricht ist sicher gespeichert und geht nicht verloren?“*
   > Ja, klares Symbol + Banner geben Sicherheit, dass man nicht nochmal tippen muss
2. *„Wie findest du die Barrierefreiheits-Optionen (Schriftgröße, Hoher Kontrast, Tab-Labels)?“*
   > Sinnvoll und übersichtlich platziert, direkt oben auffindbar
3. *„Gibt es Einstellungen, die du hier vermisst oder die dich verwirren?“*
   > - Vermisst: Push-/Benachrichtigungs-Feineinstellungen (z. B. Ruhezeiten abends)
   > - Verwirrend: Entwickler-/Test-Einstellungen unten -> für normale Studis ausblenden

#### Block I: Profil & Abmelden (Datenschutz)
##### Aufgabe I1 – Profil prüfen & abmelden
- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Zeit:** `n. e.` · **Fehler:** `0`
- **Notizen Block I1:**
  - Öffnet Profil, prüft Rolle, Studiengang, Statistiken -> „kompakt, passt“
  - Abmelden klappt sofort, Hinweis „Lokaler Cache gelöscht“ wird kurz gelesen & positiv kommentiert

**Fragen an die Testperson (Block I):**
1. *„Passen die Informationen auf der Profilseite – oder fehlt dir etwas / ist etwas zu viel?“*
   > Passt gut, nicht überladen; evtl. Profilbild-Option für später nett, aber kein Muss
2. *„Wie wohl fühlst du dich insgesamt beim Thema Datenschutz (Hochschulkürzel statt Handynummer, Cache-Löschung beim Logout)?“*
   > Sehr positiv! Gerade in großen Vorlesungen will man nicht überall seine private Handynummer drin haben; Cache-Löschung beim Logout klingt vertrauenswürdig

---

## 4. Bewertung (SUS & Ergänzende Gesamtbewertung)

### 4a. SUS-Auswertung (System Usability Scale)
*(Nacherhoben am 31.12.2026; Skala: **1 = Stimme überhaupt nicht zu** bis **5 = Stimme voll zu**)*

| # | Aussage | Bewertung (1–5) | SUS-Punkte |
|---|---|---:|---:|
| 1 | Ich denke, dass ich dieses System gerne regelmäßig nutzen würde. | 3 | 2 |
| 2 | Ich fand das System unnötig komplex. | 1 | 4 |
| 3 | Ich denke, das System war leicht zu benutzen. | 5 | 4 |
| 4 | Ich denke, ich würde die Unterstützung einer technischen Person benötigen, um das System nutzen zu können. | 2 | 3 |
| 5 | Ich fand, die verschiedenen Funktionen in diesem System waren gut integriert. | 5 | 4 |
| 6 | Ich fand, es gab zu viele Inkonsistenzen in diesem System. | 2 | 3 |
| 7 | Ich kann mir vorstellen, dass die meisten Menschen sehr schnell lernen, das System zu nutzen. | 5 | 4 |
| 8 | Ich fand das System sehr umständlich zu bedienen. | 1 | 4 |
| 9 | Ich fühlte mich bei der Nutzung des Systems sehr sicher. | 4 | 3 |
| 10 | Ich musste eine Menge Dinge lernen, bevor ich mit dem System loslegen konnte. | 1 | 4 |
| | **Summe / Ergebnis** | **Rohsumme: 35** | **`35 × 2,5 = 87,5 / 100`** |

> **Interpretation:** Sehr hoher SUS-Score (`87,5 / 100`, deutlich über Benchmark `68`). Die leichten Abzüge bei regelmäßiger Nutzung (Item 1: `3`), technischer Unterstützung (Item 4: `2`) und Inkonsistenzen (Item 6: `2`) passen stimmig zu den Beobachtungen (Abhängigkeit von der Verbreitung im Kurs, technische Entwickler-/Token-Optionen sowie nicht offensichtliches Long-Press-Stummschalten).

### 4b. Kurze Gesamtbewertung (Skala 1–5 – im Interview erhoben)
*(**1 = stimme gar nicht zu / sehr schlecht** bis **5 = stimme voll zu / sehr gut**)*

| Aussage / Kriterium | 1 | 2 | 3 | 4 | 5 | Kommentar |
|---|:-:|:-:|:-:|:-:|:-:|---|
| Ich habe mich in der App sofort zurechtgefunden (Navigation & Struktur). | [ ] | [ ] | [ ] | [X] | [ ] | Sehr klar, nur Long-Press/Token kurz gestockt |
| Die Aufteilung in Module, Untergruppen, Freie Gruppen und Archiv ist logisch. | [ ] | [ ] | [ ] | [ ] | [X] | |
| Das Chatten (Antworten, Reaktionen, Pin, Weiterleiten) fühlt sich intuitiv an. | [ ] | [ ] | [ ] | [ ] | [X] | Gewohnte Bedienung, Pin-Leiste top |
| Medien teilen (Fotos, PDFs, Sprachnachrichten, Dateien-Übersicht) klappt zuverlässig. | [ ] | [ ] | [ ] | [ ] | [X] | PDF-Vorschau & Medien-Ordner sehr gut |
| Geschwindigkeit & Stabilität im Live-Betrieb waren überzeugend. | [ ] | [ ] | [ ] | [X] | [ ] | |
| Optik, Lesbarkeit und Übersichtlichkeit gefallen mir. | [ ] | [ ] | [ ] | [X] | [ ] | Aufgeräumt, seriöser Uni-Look |
| Das Konzept „Hochschulkürzel statt Handynummer“ schafft Vertrauen. | [ ] | [ ] | [ ] | [ ] | [X] | |
| Ich würde **HEy! Chat** im nächsten Semester aktiv für meine Kurse nutzen. | [ ] | [ ] | [ ] | [X] | [ ] | Wenn die meisten Kommilitonen & Profs mitmachen |

- **Gesamtnote für die App (Schulnote 1–6):** `1,7`

---

## 5. Offenes Abschluss-Interview (Änderungsbedarf nach Feature-Stop)

1. **Highlight:** *„Was hat dir an der App am besten gefallen?“*
   > - Baumstruktur (Module + Untergruppen) + angepinnte „Wichtig“-Nachrichten + zentrale „Dateien & Medien“-Ansicht für Klausurunterlagen
   > - Trennung von Privatleben (WhatsApp) und Studium ohne Handynummer preiszugeben
2. **Größte Hürde / Frustmoment:** *„An welcher Stelle hast du gezögert, gesucht oder etwas völlig anders erwartet?“*
   > - Stummschalten in der Chatliste nicht direkt gefunden (Long-Press nicht offensichtlich)
   > - 30-Zeichen-Limit bei Gruppen-/Untergruppennamen etwas knapp
3. **Live-Daten & Technik:** *„Sind dir Bugs, Verzögerungen, komische Fehlermeldungen oder Darstellungsfehler (z. B. Tastatur, Umbrüche, Medien-Uploads) aufgefallen?“*
   > - Keine Bugs oder Abstürze aufgefallen; Tastatur, Umbrüche, PDF/Foto-Upload liefen sauber
4. **Top-Änderungswunsch:** *„Wenn wir vor der finalen Abgabe noch genau **1–2 Dinge verbessern oder vereinfachen** könnten – was wäre dir am wichtigsten?“*
   > - Technischen Kram (Token, Server-Auswahl, Entwickler-/Simulationsoptionen in Einstellungen) für normale Studis verstecken bzw. vereinfachen
   > - Einladen einfacher machen (nach Klarnamen suchen oder Einladungs-Link/QR-Code statt Raum-ID)
5. **Überflüssiges / Vereinfachung:** *„Gab es Funktionen, Buttons oder Hinweise, die dir zu kompliziert oder unnötig vorkamen?“*
   > - Rollen-Simulator / Semester-Simulator / Server-Endpunkt in den Einstellungen für normale Nutzer unnötig & verwirrend
   > - Raum-ID zum Beitreten eher technisch

---

## 6. Abgeleitete Findings (aus den Protokollnotizen)

| ID | Bereich / Screen | Beschreibung des Findings | Typ | Schweregrad (1–4) | Maßnahme / Issue |
|---|---|---|---|---|---|
| **TP2-2-F1** | Chat-Übersicht (Stummschalten) | Stummschalten per Long-Press in der Chatliste wurde nicht selbstständig entdeckt; Lösung erst mit Hinweis über das Drei-Punkte-Menü im offenen Chat (Aufgabe C3). | `UX` | **3 – Hoch** | Sichtbares Glocken-/Kontext-Icon oder klareren Hinweis ergänzen (`#___`) |
| **TP2-2-F2** | Einstellungen & Login | Entwickler-/Simulationsoptionen (Rollen-Simulator, Semester-Simulator, Server-Endpunkt) sowie technisches Token/Server-Feld verwirren normale Studierende. | `UX` | **2 – Mittel** | Entwickler-/Simulationsoptionen für Endnutzer einklappen/verstecken (`#___`) |
| **TP2-2-F3** | Untergruppen-Erstellung | 30-Zeichen-Limit bei Gruppen-/Untergruppennamen wirkt bei Referatsthemen knapp. | `UX` | **1 – Gering** | Hinweis auf Zeichenlimit optimieren / Limit prüfen (`#___`) |
| **TP2-2-F4** | Einladungen & Medien-Übersicht | Raum-ID zum Beitreten wirkt technisch (Wunsch nach QR-Code/Link/Klarnamen-Suche); Wunsch nach Dateityp-Filter (PDF vs. Bilder) in „Dateien & Medien“. | `UX` | **1 – Gering** | Backlog / Dokumentation (`#___`) |
