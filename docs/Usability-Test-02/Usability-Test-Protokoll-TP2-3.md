# Usability-Test-Protokoll – TP3 / TP2-3 (HEy! Chat)

## 1. Test-Metadaten & Datenschutz

| Feld | Angabe |
|---|---|
| **Testperson (anonymisiert)** | `TP3` *(Dateikürzel: `TP2-3` – Studierende:r, Fachbereich Elektrotechnik – anonymisiert)* |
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
>   - WhatsApp für Semester-/Jahrgangsgruppen, Discord für Labor-/Praktikumsgruppen & Projektarbeiten (MATLAB/C/Schaltungen)
>   - Moodle für Skripte, Übungsblätter & Laboranleitungen
>   - Problem: Infos zu Übungsblättern & Laborterminen gehen in großen WhatsApp-Gruppen unter; Bilder von Tafel/Schaltplänen schwer wiederzufinden
> - _Worauf als Erstes bei neuer Chat-App achten:_
>   - Schnelle Reaktionszeit, stabil, kein unnötiger Schnickschnack
>   - Gute Lesbarkeit von Fotos (Formeln, Schaltpläne, Oszilloskop-Bilder) und PDFs
>   - Klare Struktur nach Fächern + am liebsten Dark Mode

---

## 2. Kennzahlen-Zusammenfassung

| Metrik | Ergebnis | Details |
|---|---|---|
| **Aufgaben-Erfolgsrate** | **`100 %`** (`17 / 17` relevante Teilaufgaben; `6 / 6` Szenarien) | `17 / 17` (`100 %`) **ohne Hilfe**, `0` mit Hinweis, `0 %` Abbruch *(B2 nicht relevant – Studierende; Copy-Paste-Kreuz bei C3 korrigiert)* |
| **Median-Zeit** | `n. e.` | *Zeiten wurden in diesem Durchlauf (Leitfaden v1) noch nicht gestoppt.* |
| **Bedienfehler gesamt** | **`0`** *(laut Protokoll)* | Keine Bedienfehler oder Sackgassen dokumentiert. |
| **SUS-Score** | **`92,5 / 100`** | Benchmark: `68` (Rohsumme: `37`; ergänzende Schulnote: `1,5`) |

---

## 3. Szenario-Übersicht & Detailliertes Protokoll (Blöcke A–I)

| Szenario | Zugeordnete Blöcke | Erfolg | Zeit (`s`) | Fehler | Kernbeobachtung |
|---|---|---|---:|---:|---|
| **S1** – Einstieg, Anmeldung & Kursbeitritt | Block A (A1–A2), Block B (B1) | Ohne Hilfe | `n. e.` | `0` | Kürzel-Format & Suche sofort genutzt; Schnellstart bewusst übersprungen; manuelles `X-Access-Token` stört. |
| **S2** – Chat-Übersicht, Gruppen & Stummschalten | Block C (C1–C3) | Ohne Hilfe | `n. e.` | `0` | 3-Wege-Leiste positiv mit Discord verglichen; Stummschalten intuitiv per Long-Press gefunden. |
| **S3** – Einladen & Benachrichtigungen | Block D (D1–D2) | Ohne Hilfe | `n. e.` | `0` | `UserPlus`, Nutzerliste & Raum-ID („ans Whiteboard schreiben“) sehr positiv bewertet. |
| **S4** – Live-Chat, Foto, PDF & Audio | Block E (E1–E2), Block F (F1–F4) | Ohne Hilfe | `n. e.` | `0` | Alle Gesten, Fotos, PDF-Vorschau, Audio & Dateien-Ordner ohne Zögern; Wunsch nach Filter Bilder/PDFs. |
| **S5** – Suche & Semester-Archiv | Block G (G1–G2) | Ohne Hilfe | `n. e.` | `0` | Suche präzise, Read-Only-Archiv eindeutig und hilfreich zum Nachschlagen. |
| **S6** – Offline, Barrierefreiheit & Logout | Block H (H1–H2), Block I (I1) | Ohne Hilfe | `n. e.` | `0` | Offline-Queue sehr geschätzt („Keller-Labor“); `130 %` sauber; Wunsch nach echtem Dark Mode. |

---

### Szenario 1: Einstieg, Anmeldung & Kursbeitritt (Block A & Block B)

#### Block A: Registrierung, Anmeldung & Schnellstart (Onboarding)
##### Aufgabe A1 – Konto erstellen & anmelden
- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Zeit:** `n. e.` · **Fehler:** `0`
- **Notizen A1:**
  - Hochschulkürzel-Format sofort klar, Registrierung & Login zügig durch

##### Aufgabe A2 – Schnellstart (Onboarding)
- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Zeit:** `n. e.` · **Fehler:** `0`
- **Notizen A2:**
  - Überfliegt Schritt 1 kurz, tippt direkt auf „Überspringen“ („ich probier’s lieber direkt aus“)

**Fragen an die Testperson (Block A):**
1. *„War beim Registrieren sofort klar, welche Eingaben erwartet werden?“*
   > Jop
2. *„Wie fandest du es, dass Rolle und Studiengang direkt aus dem Kürzel erkannt wurden?“*
   > Sehr sauber gelöst, spart unnötige Formularfelder
3. *„Hat dir der 3-Schritte-Schnellstart geholfen oder würdest du lieber direkt in den Chats landen?“*
   > Lieber direkt rein; gut dass man sofort überspringen kann

#### Block B: Modulkatalog, Filter & Kursbeitritt
##### Aufgabe B1 – Fach finden & beitreten
- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Zeit:** `n. e.` · **Fehler:** `0`
- **Notizen B1:**
  - Erkennt „Mein Studiengang“-Filter sofort, nutzt direkt Suchleiste für Fach (z. B. Mathe / Grundlagen ET)
  - Testet kurz Fakultäts-Filter -> übersichtlich
  - Beitritt klappt mit 1 Tipp; Status „Beigetreten“ klar unterscheidbar
  - Hinweis „Hauptmodule nur durch Dozierende“ nachvollziehbar („verhindert doppelte Räume“)

##### Aufgabe B2 – Neues Modul anlegen *(nur für Dozierende / Admin-Ansicht)*
- **Status:** `[ ]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen · `[X]` Nicht relevant (Studierende)

**Fragen an die Testperson (Block B):**
1. *„Wie schnell hast du dich im Modulkatalog zurechtgefunden?“*
   > Sofort, sehr direkt über Suche & Filter
2. *„Ist die Einteilung nach „Mein Studiengang“ und Fakultäten hilfreich?“*
   > Ja, v. a. weil man bei Grundlagenfächern (Mathe/Physik/Info) oft auch in andere Fakultäten schauen muss
3. *„Fehlt dir beim Kursbeitritt irgendeine Info?“*
   > Evtl. Anzahl der Mitglieder im Modul oder Dozentenname, um sicher zu sein, im richtigen Kurs zu sein

---

### Szenario 2: Chat-Übersicht, Baumstruktur & Gruppenorganisation (Block C)

##### Aufgabe C1 – Übersicht & Kategorien erkunden
- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Zeit:** `n. e.` · **Fehler:** `0`
- **Notizen Block C1:**
  - 3-Wege-Leiste (`WS 26/27` / `Gruppen` / `Archiv`) sofort verstanden -> vergleicht es positiv mit Discord-Kategorien
  - Modul ein-/ausklappen & „Alle einklappen/aufklappen“-Button sofort erkannt & genutzt

##### Aufgabe C2 – Untergruppe & Freie Gruppe anlegen
- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Zeit:** `n. e.` · **Fehler:** `0`
- **Notizen Block C2:**
  - Legt Untergruppe an (Typ „Übungsblatt“ bzw. „Projekt“, z. B. `Labor_V3` / `Uebung_04`)
  - Bemerkt 30-Zeichen-Limit -> „vermutlich Server-Limit, mit Live-Vorschau aber völlig ok“
  - Wechsel zu `Gruppen` -> Freie Gruppe für Laborteam schnell erstellt

##### Aufgabe C3 – Unterraum stummschalten (Kontext-Sheet)
- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen *(Copy-Paste-Kreuz gemäß Notizen korrigiert)*
- **Zeit:** `n. e.` · **Fehler:** `0`
- **Notizen Block C3:**
  - Probiert intuitiv Long-Press auf Unterraum in der Chatliste -> Kontext-Sheet öffnet sich -> sofort stummgeschaltet
  - „Genau wie erwartet“

**Fragen an die Testperson (Block C):**
1. *„Ist der Unterschied zwischen Modul-Hauptkanal, Untergruppe und Freier Gruppe für dich klar?“*
   > Ja, sehr logisch: Hauptkanal = Vorlesung, Untergruppe = Übungsblatt/Laborversuch, Freie Gruppe = feste Lerngruppe
2. *„War das Stummschalten leicht zu finden?“*
   > Ja, per Long-Press direkt gefunden
3. *„Findest du die Baumstruktur übersichtlicher als flache Chatlisten wie bei WhatsApp?“*
   > Um Welten besser. Ähnlich aufgeräumt wie Discord-Channels, aber mobiler & einfacher

---

### Szenario 3: Einladungen, Raum-ID & Benachrichtigungen (Block D)

##### Aufgabe D1 – Kommiliton:in per Kürzel einladen
- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Zeit:** `n. e.` · **Fehler:** `0`
- **Notizen Block D1:**
  - Tippt direkt auf `UserPlus`-Icon im Header
  - Tippt Kürzel vom Moderator direkt ins Eingabefeld -> Einladung raus
  - Bemerkt Nutzerliste darunter positiv („gut, falls man das Kürzel mal nicht weiß“)

##### Aufgabe D2 – Einladung annehmen & Raum-ID / Benachrichtigungen prüfen
- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Zeit:** `n. e.` · **Fehler:** `0`
- **Notizen Block D2:**
  - Sieht rotes Badge auf `Einladungen`, nimmt direkt an
  - Findet „Direkt per Raum-ID beitreten“ richtig gut („kann man im Labor kurz ans Whiteboard schreiben, alle tippen’s ein“)
  - Sprung aus Benachrichtigungen in den Raum klappt sauber

**Fragen an die Testperson (Block D):**
1. *„Wie einfach war es, jemanden über das Hochschulkürzel einzuladen?“*
   > Sehr einfach & schnell, besonders mit der Kombination aus Kürzel-Feld, Liste und Raum-ID
2. *„Ist die Trennung zwischen den Tabs „Einladungen“ und „Infos / Benachrichtigungen“ nachvollziehbar?“*
   > Ja, Einladungen erfordern eine Aktion (Annehmen/Ablehnen), Infos sind nur Meldungen -> Trennung sinnvoll

---

### Szenario 4: Live-Chat, Foto, PDF & Sprachnachrichten (Block E & Block F)

#### Block E: Nachrichten schreiben & Chat-Interaktionen (Live-Chat)
##### Aufgabe E1 – Text senden, „Wichtig“ anpinnen & Entwurf testen
- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Zeit:** `n. e.` · **Fehler:** `0`
- **Notizen Block E1:**
  - Tastatur-Verhalten sauber, Eingabefeld bleibt sichtbar
  - Pin-Symbol für „Wichtig“ sofort genutzt, Sprung über `Angepinnt`-Leiste getestet -> klappt
  - `[Entwurf]` beim Zurückgehen gesehen -> „sehr gutes Detail“

##### Aufgabe E2 – Antworten, Reagieren, Weiterleiten & Löschen
- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Zeit:** `n. e.` · **Fehler:** `0`
- **Notizen Block E2:**
  - Nutzt Swipe-to-Reply, tippt danach aufs Zitat -> Sprung & Highlight funktionieren
  - Reagiert mit Emoji, leitet Nachricht weiter, nutzt Mehrfachauswahl zum Kopieren & löscht eigene Nachricht -> alles ohne Zögern
  - Status-Symbole (Warteschlange/Gesendet/Sync) & Tages-Trenner sofort klar

**Fragen an die Testperson (Block E):**
1. *„Wie schnell und flüssig fühlte sich das Chatten mit Live-Nachrichten an?“*
   > Sehr direkt, kurze Verzögerung beim Polling minimal spürbar (ca. 2 s), aber für Uni-Chat absolut ok
2. *„Fanden sich Antworten, Emoji-Reaktionen, Weiterleiten und Löschen dort, wo du sie erwartet hast?“*
   > Ja, Standard-Gesten (Swipe + Long-Press) funktionieren wie gewohnt
3. *„Hilft die Leiste für angepinnte „Wichtig“-Nachrichten gegen Chaos im Vorlesungschat?“*
   > Auf jeden Fall, z. B. für korrigierte Formeln, Labor-Abgabetermine oder Raumwechsel

#### Block F: Medien, Kamera, PDFs & Sprachnachrichten
##### Aufgabe F1 – Foto senden (Kamera oder Galerie)
- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Zeit:** `n. e.` · **Fehler:** `0`
- **Notizen Block F1:**
  - Büroklammer -> Kamera, fotografiert Skizze/Notizzettel, fügt Beschreibung hinzu & sendet
  - Fragt kurz nach Bildkompression („bleiben kleine Indizes/Formeln bei Schaltplänen scharf?“), prüft gesendetes Bild -> Schärfe für Notiz ok

##### Aufgabe F2 – PDF-Dokument senden & Vorschau prüfen
- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Zeit:** `n. e.` · **Fehler:** `0`
- **Notizen Block F2:**
  - Wählt Test-PDF aus, prüft Vorschau vor dem Senden -> rendert sauber
  - Upload-Status klar erkennbar

##### Aufgabe F3 – Sprachnachricht aufnehmen & abspielen
- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Zeit:** `n. e.` · **Fehler:** `0`
- **Notizen Block F3:**
  - Mikrofon-Icon direkt verstanden, nimmt 4 Sek. auf, sendet & spielt ab
  - Timer, Wellenform & Pause/Fortschritt funktionieren reibungslos („nutze selbst selten Sprachnachrichten, aber Bedienung ist top“)

##### Aufgabe F4 – Raum-Medienübersicht & Speichern/Teilen
- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Zeit:** `n. e.` · **Fehler:** `0`
- **Notizen Block F4:**
  - Findet Ordner-Icon (`Dateien & Medien`) im Header sofort
  - Öffnet PDF, testet Teilen/Speichern -> Original-Dateiname bleibt erhalten („sehr wichtig bei Übungsblatt_04.pdf etc.“)

**Fragen an die Testperson (Block F):**
1. *„Wie zuverlässig und schnell liefen Fotos, PDFs und Sprachnachrichten?“*
   > Lief stabil und ausreichend schnell
2. *„Fandest du die Vorschau vor dem Versenden von Bildern und PDFs hilfreich?“*
   > Ja, gerade um bei abfotografierten Tafelbildern/Schaltplänen kurz zu prüfen, ob nichts verwackelt ist
3. *„Lösen die „Dateien & Medien“-Ansicht und die PDF-Vorschau das Problem, vor Klausuren Unterlagen wiederzufinden?“*
   > Sehr gut – v. a. wenn man schnell Formelsammlungen, Altklausuren oder Laborprotokolle sucht; Filter nach Dateityp (Bilder vs. PDFs) wäre noch ein Plus

---

### Szenario 5: Suche & Semester-Archiv (Block G)

##### Aufgabe G1 – Globale Suche & In-Chat-Suche
- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Zeit:** `n. e.` · **Fehler:** `0`
- **Notizen Block G1:**
  - In-Chat-Suche mit Lupe & Treffer-Navigation sofort bedient, Markierungen gut sichtbar
  - Globale Suche genutzt -> Sprung direkt zur Nachricht im jeweiligen Raum funktioniert

##### Aufgabe G2 – Semester-Archiv (Nur-Lese-Modus)
- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Zeit:** `n. e.` · **Fehler:** `0`
- **Notizen Block G2:**
  - Semester-Gruppierung (einklappbar) & Read-Only-Banner direkt klar
  - „Perfekt, wenn man in höheren Semestern nochmal alte Mathe-/ET-Grundlagen nachschlagen will“

**Fragen an die Testperson (Block G):**
1. *„Findest du alte Infos über Suche und Archiv schnell genug wieder?“*
   > Ja, Suche ist schnell und präzise
2. *„Ist im Archiv klar genug erkennbar, warum man dort nicht mehr schreiben kann?“*
   > Eindeutig, Banner erklärt es direkt

---

### Szenario 6: Offline-Verhalten, Barrierefreiheit & Datenschutz-Logout (Block H & Block I)

#### Block H: Offline-Verhalten, Barrierefreiheit & Einstellungen
##### Aufgabe H1 – Offline-Verhalten & Nachrichten-Warteschleife
- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Zeit:** `n. e.` · **Fehler:** `0`
- **Notizen Block H1:**
  - Offline-Banner oben direkt bemerkt
  - Sendet Nachricht -> sieht Queue-Status („queued“), alte Nachrichten & gecachte Inhalte bleiben lesbar
  - Nach Reconnect wird Nachricht automatisch in Reihenfolge nachgesendet -> „mega nützlich im Keller-Labor, da hat man eh nie Netz“

##### Aufgabe H2 – Einstellungen, Barrierefreiheit & Cache
- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Zeit:** `n. e.` · **Fehler:** `0`
- **Notizen Block H2:**
  - Testet `115 %` / `130 %` Schriftgröße -> kein Überlappen entdeckt
  - Testet „Hoher Kontrast“ -> fragt direkt: „Gibt’s auch einen richtigen Dark Mode?“
  - Findet Medien-Cache-Anzeige & Aufteilung (Konto/Usability oben, Dev/Sim unten) sinnvoll aufgebaut; erkennt Entwickler-Optionen als Demo-/Test-Tools

**Fragen an die Testperson (Block H):**
1. *„Hast du im Offline-Modus das Gefühl, deine Nachricht ist sicher gespeichert und geht nicht verloren?“*
   > Ja, durch Banner + Status-Symbol sehr transparent
2. *„Wie findest du die Barrierefreiheits-Optionen (Schriftgröße, Hoher Kontrast, Tab-Labels)?“*
   > Gut gelöst, aber echter Dark Mode wäre für längeres Lernen abends wichtig
3. *„Gibt es Einstellungen, die du hier vermisst oder die dich verwirren?“*
   > - Vermisst: Dark Mode, ggf. Code-/Formel-Formatierung (Monospace) im Chat
   > - Dev-Optionen im Live-Betrieb für Studis ausblenden

#### Block I: Profil & Abmelden (Datenschutz)
##### Aufgabe I1 – Profil prüfen & abmelden
- **Status:** `[X]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Zeit:** `n. e.` · **Fehler:** `0`
- **Notizen Block I1:**
  - Prüft Profil (Rolle, Studiengang, Statistiken) -> übersichtlich
  - Meldet sich ab, bemerkt Toast/Hinweis „Lokaler Cache gelöscht“ -> „sauber, hinterlässt keinen Datenmüll“

**Fragen an die Testperson (Block I):**
1. *„Passen die Informationen auf der Profilseite – oder fehlt dir etwas / ist etwas zu viel?“*
   > Alles Wichtige da, nicht überladen
2. *„Wie wohl fühlst du dich insgesamt beim Thema Datenschutz (Hochschulkürzel statt Handynummer, Cache-Löschung beim Logout)?“*
   > Sehr gut: keine Telefonnummer, klare Trennung, sauberer Cache-Wipe beim Logout

---

## 4. Bewertung (SUS & Ergänzende Gesamtbewertung)

### 4a. SUS-Auswertung (System Usability Scale)
*(Nacherhoben am 31.12.2026; Skala: **1 = Stimme überhaupt nicht zu** bis **5 = Stimme voll zu**)*

| # | Aussage | Bewertung (1–5) | SUS-Punkte |
|---|---|---:|---:|
| 1 | Ich denke, dass ich dieses System gerne regelmäßig nutzen würde. | 3 | 2 |
| 2 | Ich fand das System unnötig komplex. | 1 | 4 |
| 3 | Ich denke, das System war leicht zu benutzen. | 5 | 4 |
| 4 | Ich denke, ich würde die Unterstützung einer technischen Person benötigen, um das System nutzen zu können. | 1 | 4 |
| 5 | Ich fand, die verschiedenen Funktionen in diesem System waren gut integriert. | 5 | 4 |
| 6 | Ich fand, es gab zu viele Inkonsistenzen in diesem System. | 1 | 4 |
| 7 | Ich kann mir vorstellen, dass die meisten Menschen sehr schnell lernen, das System zu nutzen. | 5 | 4 |
| 8 | Ich fand das System sehr umständlich zu bedienen. | 1 | 4 |
| 9 | Ich fühlte mich bei der Nutzung des Systems sehr sicher. | 4 | 3 |
| 10 | Ich musste eine Menge Dinge lernen, bevor ich mit dem System loslegen konnte. | 1 | 4 |
| | **Summe / Ergebnis** | **Rohsumme: 37** | **`37 × 2,5 = 92,5 / 100`** |

> **Interpretation:** Sehr hoher SUS-Score (`92,5 / 100`, deutlich über Benchmark `68`). Sämtliche negativ gepolten Aussagen wurden mit Bestwert (`1`) bewertet; der Hauptabzug liegt bei der regelmäßigen Nutzung (Item 1: `3`), was sich direkt mit dem Kommentar deckt, dass eine aktive Nutzung davon abhängt, ob Dozierende und Kurs mitziehen.

### 4b. Kurze Gesamtbewertung (Skala 1–5 – im Interview erhoben)
*(**1 = stimme gar nicht zu / sehr schlecht** bis **5 = stimme voll zu / sehr gut**)*

| Aussage / Kriterium | 1 | 2 | 3 | 4 | 5 | Kommentar |
|---|:-:|:-:|:-:|:-:|:-:|---|
| Ich habe mich in der App sofort zurechtgefunden (Navigation & Struktur). | [ ] | [ ] | [ ] | [ ] | [X] | |
| Die Aufteilung in Module, Untergruppen, Freie Gruppen und Archiv ist logisch. | [ ] | [ ] | [ ] | [ ] | [X] | |
| Das Chatten (Antworten, Reaktionen, Pin, Weiterleiten) fühlt sich intuitiv an. | [ ] | [ ] | [ ] | [ ] | [X] | |
| Medien teilen (Fotos, PDFs, Sprachnachrichten, Dateien-Übersicht) klappt zuverlässig. | [ ] | [ ] | [ ] | [X] | [ ] | Klappt gut; Filter Bilder/PDFs wäre nice |
| Geschwindigkeit & Stabilität im Live-Betrieb waren überzeugend. | [ ] | [ ] | [ ] | [X] | [ ] | |
| Optik, Lesbarkeit und Übersichtlichkeit gefallen mir. | [ ] | [ ] | [ ] | [X] | [ ] | Aufgeräumt, aber Dark Mode fehlt |
| Das Konzept „Hochschulkürzel statt Handynummer“ schafft Vertrauen. | [ ] | [ ] | [ ] | [ ] | [X] | |
| Ich würde **HEy! Chat** im nächsten Semester aktiv für meine Kurse nutzen. | [ ] | [ ] | [ ] | [X] | [ ] | Ja, wenn Dozenten & Kurs mitziehen |

- **Gesamtnote für die App (Schulnote 1–6):** `1,5`

---

## 5. Offenes Abschluss-Interview (Änderungsbedarf nach Feature-Stop)

1. **Highlight:** *„Was hat dir an der App am besten gefallen?“*
   > - Offline-Warteschleife (super für Laborgebäude ohne Empfang), Baumstruktur inkl. Raum-ID zum schnellen Beitreten, Read-Only-Semesterarchiv
2. **Größte Hürde / Frustmoment:** *„An welcher Stelle hast du gezögert, gesucht oder etwas völlig anders erwartet?“*
   > - Eigentlich keine echte Hürde; lediglich das manuelle `X-Access-Token` beim Login & fehlender Dark Mode
3. **Live-Daten & Technik:** *„Sind dir Bugs, Verzögerungen, komische Fehlermeldungen oder Darstellungsfehler (z. B. Tastatur, Umbrüche, Medien-Uploads) aufgefallen?“*
   > - Keine Bugs oder Abstürze; kleines Polling-Delay (ca. 2 s) bemerkbar, aber unkritisch; Layout bei 130 % sauber
4. **Top-Änderungswunsch:** *„Wenn wir vor der finalen Abgabe noch genau **1–2 Dinge verbessern oder vereinfachen** könnten – was wäre dir am wichtigsten?“*
   > - Echter **Dark Mode** in den Einstellungen
   > - Filter in „Dateien & Medien“ (z. B. Tabs/Chips für `Bilder` vs. `PDFs/Dokumente`) + ggf. Zoom-Check für detaillierte Schaltplan-Fotos
5. **Überflüssiges / Vereinfachung:** *„Gab es Funktionen, Buttons oder Hinweise, die dir zu kompliziert oder unnötig vorkamen?“*
   > - Server-Auswahl & Entwickler-Simulatoren im produktiven Release verstecken

---

## 6. Abgeleitete Findings (aus den Protokollnotizen)

| ID | Bereich / Screen | Beschreibung des Findings | Typ | Schweregrad (1–4) | Maßnahme / Issue |
|---|---|---|---|---|---|
| **TP2-3-F1** | Login & Einstellungen | Manuelles `X-Access-Token` beim Login sowie Server-Auswahl & Entwickler-Simulatoren in den Einstellungen sollten im produktiven Release versteckt werden. | `UX` | **2 – Mittel** | Entwickler-/Server-Optionen für normale Nutzer ausblenden/kapseln (`#___`) |
| **TP2-3-F2** | Einstellungen / Darstellung | Wunsch nach einem echten **Dark Mode** (zusätzlich zu „Hoher Kontrast“) für abendliches Lernen. | `UI/UX` | **1 – Gering** | Backlog / ggf. umsetzen oder dokumentieren (`#___`) |
| **TP2-3-F3** | Dateien & Medien | Wunsch nach Dateityp-Filter (`Bilder` vs. `PDFs/Dokumente`) in der Raum-Medienübersicht. | `UX` | **1 – Gering** | Backlog / ggf. umsetzen (`#___`) |
