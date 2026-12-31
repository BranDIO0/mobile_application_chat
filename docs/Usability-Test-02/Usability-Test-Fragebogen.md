# Usability-Testskript & Interview-Leitfaden – HEy! Chat (Evaluation der fertigen App)

Dieser Leitfaden dient der strukturierten Usability-Evaluation der fertigen App **HEy! Chat** im Live-Betrieb (Testphase 2). Er baut direkt auf dem Prototyp-Test vom **10.11.** auf, sodass alle Findings und Verbesserungen systematisch überprüft und später im Testbericht gegenübergestellt werden können.

---

## 1. Ziel, Fragestellungen & Bezug zum Prototyp-Test (10.11.)

### 1.1 Evaluationsziel & Leitfragen
Ziel des Tests ist es zu überprüfen, wie intuitiv, effizient und vertrauenswürdig Studierende und Dozierende zentrale Alltagsaufgaben in der fertigen App **HEy! Chat** unter realen Live-Bedingungen erledigen können:

1. **Erstnutzung & Kursbeitritt:** Finden neue Nutzer:innen über Hochschulkürzel, Schnellstart und Modulkatalog ohne Hilfe in ihren ersten Kurs-Hauptkanal?
2. **Übersichtlichkeit & Gruppenstruktur:** Bleibt die Chat-Baumstruktur (Module, Untergruppen mit Typ-Icons, Freie Gruppen, Archiv) auch bei mehreren Kursen übersichtlich?
3. **Kommunikation & Medien (inkl. Foto & PDF):** Funktionieren Live-Chat, „Wichtig“-Anpinnen, Foto-/PDF-Versand, Sprachnachrichten und die zentrale Dateien-Übersicht zuverlässig und intuitiv?
4. **Offline-Fähigkeit & Verlässlichkeit:** Verstehen Nutzer:innen im Offline-Modus sofort, dass Nachrichten in einer Warteschleife gespeichert und nach Reconnect automatisch gesendet werden?
5. **Barrierefreiheit & Datenschutz:** Werden Einstellungen (Schriftgröße, Hoher Kontrast), das Hochschulkürzel-Konzept (ohne Handynummer) und die Cache-Löschung beim Logout positiv und verständlich wahrgenommen?

### 1.2 Gezielte Überprüfung der Findings vom Prototyp-Test (10.11.)
Die folgenden fünf zentralen Findings aus dem ersten Test (N = 3, siehe [Auswertung vom 10.11.](../Usability-Test-01/Auswertung.md)) werden in den Szenarien gezielt erneut geprüft:

| ID (10.11.) | Damaliges Finding (Schweregrad) | Umgesetzte Maßnahme | Geprüft in |
|---|---|---|---|
| **F1** | Visuelle Überladung der Chat-Baumstruktur (SG 4) | 3-Wege-Leiste (`WS 26/27` / `Gruppen` / `Archiv`), Ein-/Ausklappen, kompakter Untergruppen-Einstieg (TICKET-01) | Szenario 2 |
| **F2** | Orientierungsverlust nach Kursbeitritt im Modulkatalog (SG 3) | Direktes Öffnen / klare Status-Rückmeldung & Studiengangs-Vorfilter (TICKET-03 & TICKET-09) | Szenario 1 |
| **F3** | Fehlende visuelle Differenzierung von Hauptkanal & Untergruppen-Typen (SG 3) | Typ-spezifische Icons, Einrückung & Kontrast (TICKET-02) | Szenario 2 |
| **F4** | Uneindeutiges Einladen-Icon (`Users` statt `UserPlus`) & versteckte offene Einladungen (SG 3) | Eindeutiges `UserPlus`-Icon im Chat-Header & Tab `Einladungen` mit rotem Badge (TICKET-04) | Szenario 3 |
| **F5** | Schlechte Auffindbarkeit & fehlende Semester-Gruppierung des Archivs (SG 3) | Eigener `Archiv`-Tab oben in der 3-Wege-Leiste + einklappbare Semester-Gruppen (TICKET-01) | Szenario 5 |

> **Scope-Hinweis zu den Testaufgaben:** Die in der Vorlesung als Beispiel genannte Aufgabe *„Standort teilen“* ist bewusst **nicht** Bestandteil dieser Evaluation, da HEy! Chat als datensparsame Hochschul-Chat-App gezielt auf private Standort- und Kontaktdaten verzichtet. **Foto** (Szenario 4) und **Offline** (Szenario 6) sind vollständig abgedeckt.

---

## 2. Rahmenbedingungen, Rollen, Material & Ablauf

### 2.1 Methode & Rollenverteilung
- **Methode:** Moderierter Usability-Test mit **Lautem Denken (*Think-Aloud*)**, Aufgaben-Metriken (Erfolg, Zeit, Fehler), standardisiertem **SUS-Fragebogen** und kurzem Abschluss-Interview.
- **Testpersonen:** Mindestens **5 Testpersonen** (gerne auch außerhalb des Kurses), im Bericht anonymisiert als **`TP1` bis `TP5`**.
- **Rollen (möglichst getrennt besetzen):**
  - **Moderation:** Begrüßung, Datenschutz-/Ablaufhinweis, Szenarien vorlesen, zum lauten Denken anregen, erst beobachten und nicht vorschnell helfen (*„Was erwartest du, was hier passiert?“*).
  - **Protokoll & Zeitnahme:** Stoppuhr je Szenario (Sekunden), Bedienfehler/Sackgassen zählen, Beobachtungen und wörtliche Zitate (O-Töne) festhalten.

### 2.2 Grober Zeitplan (ca. 20–30 Minuten)
1. **Begrüßung, Datenschutzhinweis & Einstieg** (ca. 3 Min.)
2. **6 Persona-Szenarien mit Lautem Denken** (ca. 15–20 Min.)
3. **SUS-Fragebogen (10 Aussagen)** (ca. 2 Min.)
4. **Offenes Abschluss-Interview & Verabschiedung** (ca. 3–5 Min.)

### 2.3 Material & vorbereitete Testdaten (Checkliste vor jedem Test)
- [ ] **Testgerät bereit:** Smartphone mit **Expo Go** (`npm start` / `npm run start:tunnel`) oder mobiler Browser (`npm run web`, Smartphone-Breite)
- [ ] **Live-Server geprüft:** `HSE-Live` (`www2.hs-esslingen.de/~chkohl/chat`) inkl. gültigem **`X-Access-Token`** *(oder alternativ Backup-Server `api.chat.throin.de`)*
- [ ] **Vorbereitete Testdaten (einheitlicher Startzustand):**
  - [ ] Aktive Beispiel-Module im Modulkatalog (u. a. mit mindestens 1 bereits bespieltem Kurs-Chat inkl. Beispielnachrichten & Medien für Suche/Dateien-Übersicht)
  - [ ] Mindestens **1 archivierter Kurs** aus einem vergangenen Semester (oder Hinweis zur kurzen Demo über `Einstellungen → Semester-Zeitraum`)
  - [ ] **Test-Medien auf dem Gerät:** 1 kleines Test-PDF (z. B. `Test_Skript.pdf`) sowie Notizzettel/Tisch für das Live-Foto
  - [ ] **Reset vor neuer Testperson:** Vorherigen Test-Account abmelden (Cache wird geleert) und frisches Test-Kürzel bereithalten
- [ ] **Zweitgerät / Moderator-Account eingeloggt:** Für Live-Gegenproben (Einladung senden/annehmen, Live-Nachricht für Antwort/Reaktion, Sprachnachricht abspielen)
- [ ] **Stoppuhr & Protokollbogen bereit** (neue Kopie von `Usability-Test-Protokoll-Vorlage.md`)
- [ ] **Berechtigungen:** Hinweis bereithalten, dass beim ersten Nutzen von Kamera, Galerie und Mikrofon Systemabfragen erscheinen

### 2.4 Einstiegs-Briefing & Datenschutzhinweis (laut vorlesen)
> „Wir haben unsere Hochschul-Chat-App **HEy! Chat** jetzt auf einem fertigen Stand mit echten Live-Daten. Heute möchten wir herausfinden, was im Studienalltag schon gut funktioniert und wo es noch hakt.
>
> **Wichtig:** Wir testen die App, nicht dich – es gibt keine falschen Klicks. Bitte sprich einfach laut aus, was du gerade suchst, denkst oder erwartest.
>
> **Hinweis zum Datenschutz & Umgang mit deinen Angaben:** Wir erheben in diesem Test **keine personenbezogenen Daten** (kein Klarname, keine E-Mail, keine Handynummer). Deine Rückmeldungen und Messwerte (Erfolg, Bearbeitungszeit, Beobachtungen, Zitate und Fragebogen) werden ausschließlich **anonymisiert** (z. B. als `TP1` bis `TP5`) im Rahmen unserer Lehrveranstaltung *Mobile Applications & User Experience* an der Hochschule Esslingen ausgewertet, um die App zu verbessern. Die Teilnahme ist freiwillig und kann jederzeit abgebrochen werden. **Es werden keine Bild-, Video- oder Audioaufnahmen erstellt** (falls ausnahmsweise eine Aufnahme gewünscht wäre, erfolgt diese nur nach ausdrücklicher schriftlicher Zustimmung). Bist du damit einverstanden?“

---

## 3. Testperson-Metadaten & Kurzer Einstieg

| Feld | Angabe |
|---|---|
| **Testperson (anonymisiert)** | `TP___` *(TP1 bis TP5)* |
| **Rolle / Fachbereich / Kontext** | z. B. Studierende:r (Studiengang, Semester) / Dozierende:r · `[ ]` im Kurs · `[ ]` außerhalb des Kurses |
| **Datum** | `TT.MM.JJJJ` |
| **Moderation / Protokoll** | Moderation: `________` · Protokoll: `________` |
| **Testgerät / Plattform / Server** | z. B. iPhone (iOS) / Android (Expo Go) / Web · Server: `HSE-Live` |
| **Datenschutzhinweis & Einverständnis** | `[ ]` Mündlich erklärt & zugestimmt · `[ ]` Keine Aufnahme *(Standard)* / `[ ]` Schriftliche Aufnahme-Zustimmung liegt vor |

### Kurzer Einstieg (1–2 Min.)
1. *„Wie tauschst du dich aktuell in deinen Vorlesungen und Lerngruppen aus?“*
2. *„Worauf achtest du bei einer neuen Chat-App als Erstes?“*

> **Notizen Einstieg:**
>

---

## 4. Persona-Szenarien (6 Live-Aufgaben mit Metriken)

### Definition der Metriken (für einheitliche Protokollierung)
- **Erfolg je Szenario:**
  - `Ohne Hilfe` = Aufgabe eigenständig gelöst
  - `Mit Hinweis` = Aufgabe nur nach aktivem Tipp der Moderation gelöst
  - `Abgebrochen` = Aufgabe nicht gelöst oder abgebrochen
- **Zeit (`s`):** Gestoppte Sekunden vom Ende des Vorlesens bis zur Lösung des Szenarios (für die **Median-Zeit** im Bericht).
- **Fehler (Usability-Fehler / Fehltritte):** Anzahl beobachteter Bedienfehler – **nicht nur App-Bugs**, sondern jeder falsche Klick (*Dead Tap*), falsche Navigationspfad/Sackgasse, Validierungsfehler bei der Eingabe oder ein benötigter Hinweis. **`0` Fehler ist ein reguläres, wichtiges Ergebnis und wird explizit notiert!**

---

### Szenario 1: Semesterstart – Konto anlegen, anmelden & Kurs beitreten
*Kontext (Persona Lea / Sizar): Neues Semester, du möchtest ohne private Handynummer direkt in deinen ersten Kurs einsteigen.*

> **Aufgabe an die Testperson:**
> *„Stell dir vor, das neue Semester startet und du nutzt **HEy! Chat** zum ersten Mal. Registriere dich mit einem Hochschulkürzel (Studierende: 6 Buchstaben + 2 Ziffern, Dozierende: 6 Buchstaben), melde dich an, schau dir kurz den Willkommens-Bildschirm an und tritt anschließend einem für dich relevanten Kurs dieses Semesters bei.“*
> *(Falls `HSE-Live` aktiv ist: `X-Access-Token` bereitstellen bzw. vorher eintragen lassen. Nur für Dozierende/Admin optional: zusätzlich ein eigenes Modul anlegen.)*

- **Erfolg:** `[ ]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Zeit:** `___ s`
- **Fehleranzahl:** `___` *(Art der Fehler / Sackgassen: _______________________)*
- **Worauf achten (inkl. Vergleich 10.11. – F2 & TICKET-09):**
  - **Teil A (Registrierung & Onboarding):** Ist das Kürzel-Format sofort klar? Wirken Server-Auswahl / `X-Access-Token` verwirrend? Sind Passwort-/Format-Fehlermeldungen verständlich? Werden die 3 Schnellstart-Schritte genutzt oder übersprungen?
  - **Teil B (Modulkatalog & Beitritt):** Wird der automatische Filter **„Mein Studiengang“** bemerkt? Funktionieren Fakultäts-Filter & Suche? Findet die Person nach dem Beitritt ohne Orientierungsverlust in den Kurs-Hauptkanal (**F2**)? Ist der Hinweis „Hauptmodule nur durch Dozierende“ verständlich?
- **Nachfragen (kurz):**
  1. *„Wie fandest du es, dass Rolle und Studiengang direkt aus dem Kürzel erkannt wurden?“*
  2. *„Wie schnell hast du dich im Modulkatalog zurechtgefunden – fehlt dir beim Kursbeitritt eine Info?“*
- **Beobachtungen & O-Töne:**
  >

---

### Szenario 2: Überblick behalten – Baumstruktur, Lerngruppe & Stummschalten
*Kontext (Persona Lea / Sizar): Bei 5–6 Modulen im Semester soll kein WhatsApp-Chaos entstehen; für Referate/Übungen brauchst du eigene Räume und Ruhe vor zu aktiven Chats.*

> **Aufgabe an die Testperson:**
> *„Verschaff dir einen Überblick über deine Chats und erkläre kurz, wie Module, Unterräume und Bereiche oben aufgebaut sind (klappe ein Modul ein und wieder aus). Erstelle anschließend in deinem beigetretenen Kurs eine neue **Untergruppe** (z. B. für ein Übungsblatt oder Referat) sowie eine **Freie Gruppe** für ein kursübergreifendes Projektteam. Stell dir danach vor, in dem Unterraum wird zu viel geschrieben – schalte ihn stumm, ohne ihn zu verlassen.“*

- **Erfolg:** `[ ]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Zeit:** `___ s`
- **Fehleranzahl:** `___` *(Art der Fehler / Sackgassen: _______________________)*
- **Worauf achten (inkl. Vergleich 10.11. – F1 & F3):**
  - Wird die 3-Wege-Leiste (`WS 26/27` / `Gruppen` / `Archiv`) sofort verstanden (**F1**)? Wird „Alle einklappen / aufklappen“ bemerkt?
  - Sind Hauptkanal und Untergruppen-Typen visuell klar unterscheidbar (**F3**)?
  - Ist der Einstieg für Untergruppe & Freie Gruppe intuitiv? Stört das 30-Zeichen-Limit beim Raumnamen?
  - Wie wird **Stummschalten** gefunden (Long-Press in der Liste vs. Drei-Punkte-Menü im Chat)?
- **Nachfragen (kurz):**
  1. *„Ist der Unterschied zwischen Modul-Hauptkanal, Untergruppe und Freier Gruppe klar – und ist das übersichtlicher als WhatsApp?“*
  2. *„War das Stummschalten leicht zu finden?“*
- **Beobachtungen & O-Töne:**
  >

---

### Szenario 3: Team dazuholen – Einladen, Einladung annehmen & Infos prüfen
*Kontext (Persona Lea): Du koordinierst deine Referatsgruppe und holst Kommiliton:innen ins Boot, ohne Nummern auszutauschen.*

> **Aufgabe an die Testperson:**
> *„Öffne deine neu erstellte Gruppe und lade mich (Kürzel: `________`) in diesen Raum ein. Ich sende dir jetzt ebenfalls eine Einladung in einen Raum – nimm diese an und schau danach kurz in deine Benachrichtigungen/Infos.“*

- **Erfolg:** `[ ]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Zeit:** `___ s`
- **Fehleranzahl:** `___` *(Art der Fehler / Sackgassen: _______________________)*
- **Worauf achten (inkl. Vergleich 10.11. – F4):**
  - Wird das `UserPlus`-Icon im Chat-Header sofort als „Mitglieder / Einladen“ erkannt (**F4**)?
  - Nutzt die Person die direkte Kürzel-Eingabe oder die filterbare Nutzerliste?
  - Fällt das rote Badge auf dem Tab `Einladungen` direkt auf (**F4**)? Ist „Direkt per Raum-ID beitreten“ verständlich? Springt ein Tipp auf eine Benachrichtigung in den richtigen Raum?
- **Nachfragen (kurz):**
  1. *„Wie einfach war das Einladen über Kürzel bzw. Nutzerliste?“*
  2. *„Ist die Trennung zwischen ‚Einladungen‘ und ‚Infos / Benachrichtigungen‘ nachvollziehbar?“*
- **Beobachtungen & O-Töne:**
  >

---

### Szenario 4: Live-Austausch – Chat-Interaktionen, Foto, PDF & Sprachnachricht *(Pflicht: Foto)*
*Kontext (Persona Lea / Sizar): In der Vorlesung werden wichtige Fristen, abfotografierte Tafelbilder/Notizen und Übungs-PDFs geteilt.*

> **Aufgabe an die Testperson:**
> *„Schreib eine Nachricht in den Chat und markiere eine zweite Nachricht als **Wichtig**, sodass sie oben angepinnt erscheint. Tippe kurz einen Entwurf an, geh zurück in die Übersicht und öffne den Chat wieder. Antworte danach auf meine Live-Nachricht (Zitat), reagiere mit einem Emoji, leite eine Nachricht weiter und lösche eine deiner eigenen Nachrichten.*
> *Mach anschließend direkt aus dem Chat ein **Foto** (z. B. vom Tisch/Notizzettel) mit kurzer Beschreibung, sende das vorbereitete **Test-PDF** (inkl. Vorschau), nimm eine kurze **Sprachnachricht** (3–5 Sek.) auf und spiele sie ab. Finde zum Schluss alle geteilten Fotos und Dateien dieses Raums in einer Übersicht und probiere Speichern/Teilen aus.“*

- **Erfolg:** `[ ]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Zeit:** `___ s` *(optional getrennt notieren: Text/Interaktionen `___ s` · Medien/Foto/PDF/Audio `___ s`)*
- **Fehleranzahl:** `___` *(Art der Fehler / Sackgassen: _______________________)*
- **Worauf achten (inkl. TICKET-07):**
  - Tastatur-Verhalten, Pin-Symbol („Wichtig“) & Sprung über `Angepinnt`-Leiste, `[Entwurf]`-Hinweis.
  - Swipe-to-Reply vs. Long-Press, Emoji-Reaktion, Weiterleiten, Mehrfachauswahl/Löschen, Zustellstatus-Symbole.
  - **Foto & PDF:** Anhangs-Optionen (`Kamera`, `Galerie`, `Dokument`) über Büroklammer-Symbol klar? Bild-/PDF-Vorschau & Upload-Dauer überzeugend?
  - **Sprachnachricht:** Mikrofon-Icon bei leerem Feld erkannt? Timer, Wellenform, Abspielen/Pause intuitiv?
  - **Dateien & Medien:** Ordner-Icon im Chat-Header gefunden? Bleibt Original-Dateiname beim Speichern/Teilen erhalten?
- **Nachfragen (kurz):**
  1. *„Fanden sich Antworten, Reaktionen, Pin und Medien dort, wo du sie erwartet hast?“*
  2. *„Helfen die angepinnten ‚Wichtig‘-Nachrichten sowie ‚Dateien & Medien‘ gegen Chat-Chaos vor Klausuren?“*
- **Beobachtungen & O-Töne:**
  >

---

### Szenario 5: Vor der Klausur – Suche & Semester-Archiv (Read-Only)
*Kontext (Persona Sizar / Lea): Kurz vor der Prüfung suchst du eine bestimmte Info aus dem laufenden Chat sowie alte Unterlagen aus dem letzten Semester.*

> **Aufgabe an die Testperson:**
> *„Suche zuerst innerhalb des geöffneten Chats nach einem bestimmten Wort und springe zwischen den Treffern. Nutze danach die globale Suche in der Chat-Übersicht, um eine Nachricht oder einen Raum wiederzufinden. Öffne anschließend im **Archiv** einen älteren Kurs aus einem vergangenen Semester und schau, was dort möglich ist und was nicht.“*
> *(Falls noch keine vergangenen Semester auf dem Server liegen: kurz über `Einstellungen → Semester-Zeitraum` demonstrieren.)*

- **Erfolg:** `[ ]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Zeit:** `___ s`
- **Fehleranzahl:** `___` *(Art der Fehler / Sackgassen: _______________________)*
- **Worauf achten (inkl. Vergleich 10.11. – F5):**
  - Sind In-Chat-Lupe, Treffermarkierung und globale Suche mit Direktsprung intuitiv?
  - Wird das **Archiv** sofort oben in der 3-Wege-Leiste gefunden (**F5** – früher ganz unten versteckt)?
  - Sind Semester-Gruppierung und der Hinweis *„Dieser Kurs ist archiviert (Nur-Lese-Modus)“* unmissverständlich?
- **Nachfragen (kurz):**
  1. *„Findest du alte Infos über Suche und Archiv schnell genug wieder – und ist im Archiv klar, warum man nicht mehr schreiben kann?“*
- **Beobachtungen & O-Töne:**
  >

---

### Szenario 6: Unterwegs ohne Netz, Barrierefreiheit & Datenschutz-Logout *(Pflicht: Offline)*
*Kontext (Persona Lea): In der S-Bahn oder im Keller-Labor bricht das Netz ab; außerdem möchtest du die App auf deine Lesbarkeit anpassen und dich am Ende sauber abmelden.*

> **Aufgabe an die Testperson:**
> *„Schalte kurz den Flugmodus ein (oder aktiviere in den Einstellungen ‚Offline-Modus simulieren‘), schau dir an, was die App anzeigt, sende testweise eine Nachricht ab und stelle die Verbindung danach wieder her.*
> *Probiere in den Einstellungen außerdem **Schriftgröße** (z. B. 115 % / 130 %) sowie **Hoher Kontrast** aus. Prüfe zum Schluss dein **Profil** (Rolle, Studiengang, Statistiken) und melde dich wieder ab.“*

- **Erfolg:** `[ ]` Ohne Hilfe · `[ ]` Mit Hinweis · `[ ]` Abgebrochen
- **Zeit:** `___ s` *(optional getrennt notieren: Offline `___ s` · Einstellungen/Profil/Logout `___ s`)*
- **Fehleranzahl:** `___` *(Art der Fehler / Sackgassen: _______________________)*
- **Worauf achten (inkl. TICKET-06 & TICKET-08):**
  - **Offline:** Wird das Offline-Banner sofort wahrgenommen? Ist klar, dass die Nachricht in der Warteschleife liegt und nach Reconnect automatisch gesendet wird? Bleiben alte Chats lesbar?
  - **Einstellungen & Barrierefreiheit:** Gibt es bei `130 %` Schriftgröße Überlappungen/Abschneidungen? Verwirren Entwickler-/Simulationsoptionen unten? *(Falls kontextsensitive Hilfe erschien: hilfreich oder störend?)*
  - **Profil & Logout:** Passen die Profilinfos? Fällt der Hinweis *„Lokaler Cache gelöscht“* beim Abmelden positiv auf?
- **Nachfragen (kurz):**
  1. *„Hast du im Offline-Modus das Gefühl, deine Nachricht ist sicher gespeichert?“*
  2. *„Wie findest du die Barrierefreiheits-Optionen und das Datenschutz-Konzept (Kürzel statt Nummer, Cache-Löschung beim Logout)?“*
- **Beobachtungen & O-Töne:**
  >

---

## 5. SUS-Fragebogen (System Usability Scale – Pflicht nach dem Test)

*(Bitte direkt nach den Szenarien von der Testperson ausfüllen lassen: **1 = Stimme überhaupt nicht zu** bis **5 = Stimme voll zu**)*

| # | Aussage | 1 | 2 | 3 | 4 | 5 | SUS-Punkte |
|---|---|:-:|:-:|:-:|:-:|:-:|---:|
| 1 | Ich denke, dass ich dieses System gerne regelmäßig nutzen würde. | [ ] | [ ] | [ ] | [ ] | [ ] | *(Wert − 1)* |
| 2 | Ich fand das System unnötig komplex. | [ ] | [ ] | [ ] | [ ] | [ ] | *(5 − Wert)* |
| 3 | Ich denke, das System war leicht zu benutzen. | [ ] | [ ] | [ ] | [ ] | [ ] | *(Wert − 1)* |
| 4 | Ich denke, ich würde die Unterstützung einer technischen Person benötigen, um das System nutzen zu können. | [ ] | [ ] | [ ] | [ ] | [ ] | *(5 − Wert)* |
| 5 | Ich fand, die verschiedenen Funktionen in diesem System waren gut integriert. | [ ] | [ ] | [ ] | [ ] | [ ] | *(Wert − 1)* |
| 6 | Ich fand, es gab zu viele Inkonsistenzen in diesem System. | [ ] | [ ] | [ ] | [ ] | [ ] | *(5 − Wert)* |
| 7 | Ich kann mir vorstellen, dass die meisten Menschen sehr schnell lernen, das System zu nutzen. | [ ] | [ ] | [ ] | [ ] | [ ] | *(Wert − 1)* |
| 8 | Ich fand das System sehr umständlich zu bedienen. | [ ] | [ ] | [ ] | [ ] | [ ] | *(5 − Wert)* |
| 9 | Ich fühlte mich bei der Nutzung des Systems sehr sicher. | [ ] | [ ] | [ ] | [ ] | [ ] | *(Wert − 1)* |
| 10 | Ich musste eine Menge Dinge lernen, bevor ich mit dem System loslegen konnte. | [ ] | [ ] | [ ] | [ ] | [ ] | *(5 − Wert)* |
| | **Ergebnis** | | | | | **Rohsumme:** `___` | **SUS = Rohsumme × 2,5 = `___ / 100`** |

> **Einordnung (Referenzwert):** Der branchenübliche Durchschnitt liegt bei **ca. 68 / 100** (`< 50` mangelhaft, `68` durchschnittlich, `> 80` sehr gut / exzellent).

---

## 6. Offenes Abschluss-Interview (Nachbefragung)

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

## 7. Nachbereitung & Findings-Ableitung (für Testbericht & Issues)

*(Direkt nach dem Test durch Moderation & Protokoll ausfüllen.)*

| ID | Bereich / Screen | Beobachtetes Problem / Feedback | Typ | Schweregrad (1–4) | Bezug 10.11. / Issue |
|---|---|---|---|---|---|
| `TP_-F1` | | | `Bug` / `UX` / `UI` / `Text` | `4` / `3` / `2` / `1` | `#___` |
| `TP_-F2` | | | `Bug` / `UX` / `UI` / `Text` | `4` / `3` / `2` / `1` | `#___` |
| `TP_-F3` | | | `Bug` / `UX` / `UI` / `Text` | `4` / `3` / `2` / `1` | `#___` |

**Legende Schweregrad (angelehnt an Jakob Nielsen, wie am 10.11.):**
- **4 – Kritisch / Blocker:** Kernfunktion nicht nutzbar, Absturz oder massiver Orientierungsverlust → *zwingend beheben*
- **3 – Schwerwiegend / Hoch:** Testperson kommt nur mit Hinweis weiter, starkes Zögern oder deutlicher UX-Bruch → *vor Abgabe beheben*
- **2 – Mittel:** Irritationen, unklare Beschriftungen, kleinere Layout-Probleme → *nach Möglichkeit beheben*
- **1 – Gering:** Kosmetik oder Wunsch für spätere Versionen → *dokumentieren / Backlog*
