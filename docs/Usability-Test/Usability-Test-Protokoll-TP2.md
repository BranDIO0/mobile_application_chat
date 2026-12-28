# Usability-Test-Protokoll – TP2 (HEy! Chat)

## 1. Test-Metadaten

| Feld | Angabe |
|---|---|
| **Testperson** | `TP2` (Student, 23 Jahre, Studiengang: Softwaretechnik – anonymisiert) |
| **Datum** | `28.12.2026` |
| **Moderatorin** | Asinas (`AsinasEsber`) |
| **Testgerät / Plattform** | iPhone (`iOS`) über **Expo Go** |
| **Modus / Server** | **HSE-Live** (Live-Server mit echten Daten) |
| **Methode** | Moderierter Think-Aloud-Test + Abschlussinterview + SUS |

---

## 2. Kennzahlen-Zusammenfassung (M6 Teil 2)

| Metrik | Ergebnis | Details |
|---|---|---|
| **Aufgaben-Erfolgsrate (`Erfolgsrate`)** | **`100 %`** (`10 / 10`) | `9 / 10` (`90 %`) **ohne Hilfe**, `1 / 10` (`10 %`) **mit Hinweis** (Modulkatalog-Filter), `0 %` Abbruch |
| **Median-Zeit (`Median-Zeit`)** | **`42,5 s`** | über alle 10 gestoppten Aufgaben (Mittelwert: `55,2 s`, Min: `20 s`, Max: `140 s`) |
| **SUS-Score** | **`92,5 / 100`** | 

---

## 3. Aufgaben-Auswertung & Zeiten

| Nr. | Funktionsbereich / Aufgabe | Zeit (`s`) | Ergebnis | Beobachtungen & Kommentare |
|---|---|---:|---|---|
| 1 | **Signup / Login** | `60 s` | Ohne Hilfe | Verständlicher Ablauf; Account-Erstellung & Anmeldung liefen reibungslos. |
| 2 | **Modulkatalog** | `90 s` | **Mit Hinweis** | Einzige Aufgabe mit Hinweis (zum Verständnis des Filters). Module und Untergruppen bräuchten eine kurze Erklärung/Info für Erstnutzer, um sofort zu verstehen, was sie überhaupt sind. Zudem fehlte in der Fakultäts-Filterleiste eine direkte „Alle“-Option, und bereits beigetretene Module standen nicht oben bzw. fehlte ein Hinweis auf das Profil. |
| 3 | **Chats-Übersicht** | `45 s` | Ohne Hilfe | Deutlich strukturiert und schnell gefunden. |
| 4 | **Raum-ID** | `40 s` | Ohne Hilfe | Gut verständlich – insbesondere war klar, dass man Personen gezielt über die `Raum-ID` einladen bzw. einbinden kann. |
| 5 | **Stummschaltung & Header-Layout** | `30 s` | Ohne Hilfe | Stummschaltung gut und schnell gefunden. Visueller Verbesserungswunsch: App-Logo im Header fix **links** statt rechts platzieren, damit es bei wechselndem Header-Namen nicht springt. |
| 6 | **Einladungen** | `30 s` | Ohne Hilfe | Schnell und intuitiv erledigt. |
| 7 | **Direkter Chat, „Wichtig“ & Medien/Anhänge** | `ca. 140 s` | Ohne Hilfe | Flüssige Bedienung im Live-Chat inkl. „Wichtig“-Funktion, direktem Fotografieren per Kamera, Fotoauswahl aus der Galerie, PDF-Vorschau inkl. Zoom, Senden und Weiterleiten (gesamter Chat- & Medien-Durchlauf ca. `2 min 20 s`). |
| 8 | **Suche & Archiv (Read-Only)** | `37 s` | Ohne Hilfe | Besonders positiv hervorgehoben: klar erkennbar, dass Archiv-Chats nur lesbar sind und kein Schreiben möglich ist. |
| 9 | **Offline-Modus** | `20 s` | Ohne Hilfe | Sehr klares Status-Feedback: man erkennt sofort, dass die Nachricht noch nicht gesendet wurde (schnellste Aufgabe). |
| 10 | **Einstellungen, Profil & Logout** | `60 s` | Ohne Hilfe | Alle Optionen komplett durchgetestet; klar und übersichtlich aufgebaut. |

---

## 4. SUS-Auswertung (System Usability Scale)

| # | Aussage | Bewertung (1–5) | SUS-Punkte |
|---|---|---:|---:|
| 1 | Ich denke, dass ich dieses System gerne regelmäßig nutzen würde. | 5 | 4 |
| 2 | Ich fand das System unnötig komplex. | 1 | 4 |
| 3 | Ich denke, das System war leicht zu benutzen. | 5 | 4 |
| 4 | Ich denke, ich würde die Unterstützung einer technischen Person benötigen. | 1 | 4 |
| 5 | Ich fand, die verschiedenen Funktionen waren gut integriert. | 5 | 4 |
| 6 | Ich fand, es gab zu viele Inkonsistenzen in diesem System. | 1 | 4 |
| 7 | Ich kann mir vorstellen, dass die meisten Menschen sehr schnell lernen, das System zu nutzen. | 3 | 2 |
| 8 | Ich fand das System sehr umständlich zu bedienen. | 1 | 4 |
| 9 | Ich fühlte mich bei der Nutzung des Systems sehr sicher. | 5 | 4 |
| 10 | Ich musste eine Menge Dinge lernen, bevor ich mit dem System loslegen konnte. | 2 | 3 |
| | **Summe / Ergebnis** | **Rohsumme: 37** | **`37 × 2,5 = 92,5 / 100`** |

> **Interpretation:** Sehr hohe Gesamtzufriedenheit und Bediensicherheit (`92,5 / 100`). Die einzigen beiden leichten Abzüge betreffen exakt die **Erstnutzer-Erlernbarkeit** (Item 7: `3`, Item 10: `2`) — passend zum einzigen benötigten Hinweis im Modulkatalog (`90 s`).

---

## 5. Qualitatives Abschlussinterview & O-Töne

- **Highlight (Was gefiel am besten?):**
  > *„Am besten gefällt mir: Jedes Modul hat seinen eigenen Chat.“*
- **Weitere positive Rückmeldungen:**
  - Archiv-Modus: *„Besonders gut, dass es nur lesbar ist und verdeutlicht wird, dass kein Schreiben möglich ist.“*
  - Offline-Status: *„Man erkennt, dass die Nachricht noch nicht gesendet wurde, which is good.“*
- **Größte Hürde / Verwirrung:**
  > *„In der Fakultäts-Filterleiste fehlt eine Option ‚Alle‘ zum Auswählen, und im Modulkatalog erscheinen die bereits beigetretenen Module nicht ganz oben bzw. fehlt ein Hinweis, dass sie im Profil stehen.“*
- **Wichtigster Verbesserungswunsch vor Abgabe:**
  > *„Als neuer User zum ersten Mal eine kleine Erklärung für jeden Schritt zeigen, um zu verstehen, was jede Sache macht.“*

---

## 6. Abgeleitete Findings (für M6 Teil 2 & Fix-PRs)

| ID | Bereich / Screen | Beschreibung des Findings | Typ | Schweregrad (1–4) | Maßnahme / Issue |
|---|---|---|---|---|---|
| **TP2-F1** | Onboarding / Modulkatalog / Untergruppen | Erstnutzer vermissen eine kurze Einführung/Erklärung zu den Konzepten **Modul**, **Untergruppe** und den jeweiligen Bereichen/Funktionen (`90 s` im Modulkatalog; einziger SUS-Abzug bei Erlernbarkeit). | `UX` | **3 – Hoch** | Kurze Erstnutzer-Hinweise / Kontext-Erklärungen im Onboarding & Modulkatalog ergänzen (`#___`) |
| **TP2-F2** | Modulkatalog | In der Fakultäts-Filterleiste fehlt eine explizite „Alle“-Option zur direkten Auswahl (einzige Aufgabe mit Hinweis). Zudem werden bereits beigetretene Module im Modulkatalog nicht ganz oben angezeigt bzw. fehlt ein klarer Hinweis, dass sie im Profil zu finden sind. | `UX` | **1 – Gering** | Explizite „Alle“-Option in der Fakultäts-Filterleiste ergänzen und bereits beigetretene Module oben bzw. mit klarem Profil-Hinweis anzeigen (`#___`) |
| **TP2-F3** | Header (Navigation) | Das App-Logo sitzt rechts bzw. verschiebt sich je nach Länge des Header-Titels; gewünscht ist eine feste Position **links**, damit das Layout bei Seitenwechseln ruhig und konsistent bleibt. | `UI/UX` | **2 – Mittel** | Logo fix links im Header verankern (`#___`) |
