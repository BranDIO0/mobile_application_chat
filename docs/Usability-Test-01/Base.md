# **HEy! — Live Usability Testing Guide & Observation Checklist**

**Goldene Regel beim Live-Testen ("Thinking Aloud"):** Bittet die Testperson vorab, **laut mitzudenken** (_"Sag uns bitte einfach laut, was du gerade suchst, denkst oder erwartest"_), und helft nicht sofort weiter, wenn jemand kurz zögert – genau diese Momente liefern die wertvollsten Erkenntnisse!

---
## **Teil 1: Konkrete Test-Szenarien (Aufgaben für die Tester)**

Gebt den Testern nacheinander diese **5 kurzen, realistischen Aufgaben** (ohne die Klickpfade vorzugeben):

| #          | Aufgabe (Szenario für die Testperson)                                                                                                            | Ziel-Screen / Flow in HEy!                                              |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| **Task 1** | _"Erstelle dir ein neues Konto (oder melde dich mit deinem Hochschulkürzel an) und schau dir die ersten Schritte an."_                           | `Login` / `Register` → `Onboarding`                                     |
| **Task 2** | _"Tritt über den Modulkatalog einem neuen Kurs bei (oder lege ein eigenes Modul an) und öffne den Hauptkanal."_                                  | `Catalog` (`+ Eigenes Modul` / `Beitreten`) → `ChatView`                |
| **Task 3** | _"Erstelle innerhalb von **Mathe 1** eine neue Untergruppe (z. B. für ein Übungsblatt) und schreibe dort eine Nachricht oder teile eine Datei."_ | `Chats` (`+ Untergruppe`) → `SubgroupModal` → `ChatView` + Datei-Upload |
| **Task 4** | _"Lade eine:n Kommiliton:in per Hochschulkürzel in deine Gruppe ein und prüfe deine eigenen offenen Einladungen."_                               | `ChatView` (Nutzer-Plus-Icon oben rechts) → `Invite` & `Invitations`    |
| **Task 5** | _"Finde einen vergangenen Kurs aus dem letzten Semester (Archiv) und passe anschließend in deinem Profil deinen Anzeigenamen an."_               | `Chats` (`Archivierte Kurse`) → `Archive` & `Profile` / `Settings`      |

---
## **Teil 2: Beobachtungs-Checkliste (Worauf ihr während des Tests achten solltet)**
Nutzt diese Checkliste als Beobachter:in im Hintergrund, während die Testperson die App bedient:
### **1. Einstieg, Login & Onboarding**
- **Kürzel-Format verstanden?** Versteht die Person sofort das Hochschulkürzel-Format (`4 Buchstaben + it + 2 Ziffern`, z. B. `jaehit00`), oder tippt sie eine E-Mail-Adresse ein?
- **Onboarding-Nutzung:** Klickt die Person auf die interaktiven Onboarding-Schritte (1–3) oder direkt auf _"Später — direkt zur App"_?
- **Fehlermeldungen:** Falls eine Fehleingabe passiert: Ist die Fehlermeldung verständlich und weiß die Person sofort, wie sie den Fehler behebt?
### **2. Navigation & Orientierung (Chats-Baumstruktur & Tab-Bar)**
- **Modul-Hierarchie (Hauptkanal vs. Untergruppe):** Erkennt die Person auf Anhieb den Unterschied zwischen dem **dunkelblauen Modul-Header** (z. B. _Mathe 1_), dem **Hauptkanal** und den **Untergruppen**?
- **Ein-/Ausklappen:** Nutzt die Person das Auf-/Zuklappen der Module intuitiv?
- **Tab-Wechsel:** Findet die Person über die untere **Tab-Bar** (_Chats_, _Katalog_, _Einladungen_, _Mitteilungen_) ohne Suchen zum gewünschten Bereich?
- **Zurück-Navigation:** Nutzt die Person den Zurück-Pfeil oben links im Header oder versucht sie, über Browser-Zurück / Wischgesten zu navigieren?
### **3. Gruppen- & Modulerstellung**
- **Untergruppe vs. Freie Gruppe vs. Modul:**
    - Sucht die Person für eine **Kurs-Untergruppe** direkt unter dem Kurs (`+ Untergruppe`) oder oben über das `+` Icon im Header?
    - Versteht die Person den Unterschied zwischen **Untergruppe** (innerhalb eines Moduls) und **Freie Gruppe** (modulübergreifend)?
- **Katalog & Suche:** Nutzt die Person im Modulkatalog die **Suchleiste** oder die **Semester-/Pflicht-Filter-Chips**, oder scrollt sie durch die Liste?
### **4. Chat-Interaktion, Rollen & Dateien**
- **Dozenten-Badge (`[Dozent]`):** Fällt der Person die farbliche Hervorhebung von Dozenten-Nachrichten positiv auf?
- **Datei-Interaktion:** Tippt die Person auf angehängte Dateien (z. B. _Tafelanschrieb_VL3.jpg_), um die Datei-Vorschau (`FileView`) zu öffnen? Findet sie den Büroklammer-Button (`📎`) zum Hochladen eigener Dateien?
- **Mitglieder einladen:** Findet die Person im Chat oben rechts das **Personen-Plus-Icon**, um Kommiliton:innen einzuladen?
- **Archiv-Status (Read-Only):** Merkt die Person im Archiv-Chat sofort, dass der Kurs im **Nur-Lese-Modus** ist und keine Nachrichten mehr gesendet werden können?
### **5. Allgemeine UX-Warnsignale (Allgemeine Metriken)**
- **Zögern (> 5 Sekunden):** An welcher Stelle hält die Person inne und sucht auf dem Bildschirm?
- **Fehlklicks ("Dead Taps"):** Tippt die Person auf Elemente, die gar nicht klickbar sind (oder übersieht sie klickbare Buttons)?
- **Unerwartete Wege:** Nimmt die Person einen anderen Pfad zum Ziel als von euch geplant (z. B. über _Mitteilungen_ statt über den _Einladungen_-Tab)?
---
## **Teil 3: Fragen an die Tester NACH dem Test (Interview-Leitfaden)**
### **A. Direkte Fragen nach jeder einzelnen Aufgabe (Kurz & konkret)**
1. **SEQ-Frage (Single Ease Question):** _"Auf einer Skala von **1 (sehr schwierig)** bis **7 (sehr einfach)**: Wie leicht fiel dir diese Aufgabe gerade?"_
2. _"Gab es in diesem Schritt einen Moment, in dem du kurz überlegen musstest, wo du hinklicken sollst?"_
### **B. Fragen zur Struktur & Verständlichkeit (Spezifisch für HEy!)**
3. **Modul-Baumstruktur:** _"Wie übersichtlich fandest du die Aufteilung in **Module (Kurse) → Hauptkanal → Untergruppen**? Würdest du dich damit bei 5–6 Kursen im Semester gut zurechtfinden?"_
4. **Abgrenzung der Gruppenarten:** _"War für dich klar, wann man eine **Untergruppe im Modul** und wann man eine **Freie Gruppe** erstellt?"_
5. **Katalog & Einladungen:** _"Wie verständlich war der Ablauf beim Beitreten von Kursen im **Katalog** und beim Annehmen/Ablehnen von **Einladungen**?"_
6. **Visuelle Hierarchie & Rollen:** _"Ist dir der Unterschied zwischen normalen Studierenden-Nachrichten und **`[Dozent]`-Nachrichten** aufgefallen? Hilft das im Hochschulalltag?"_
7. **Archiv-Funktion:** _"War für dich beim archivierten Kurs sofort erkennbar, warum man dort nichts mehr schreiben kann?"_
### **C. Abschlussfragen (Gesamteindruck & Verbesserungspotenzial)**
8. **Erster Eindruck:** _"Welche **3 Wörter** beschreiben deinen Eindruck von der App am besten?"_
9. **Größte Hürde:** _"Wenn du **eine einzige Sache** an der App sofort ändern oder umbauen dürftest – was wäre das?"_
10. **Fehlendes Feature:** _"Hat dir für deinen echten Studienalltag an der Hochschule Esslingen noch eine Funktion gefehlt?"_
11. **Alltagstauglichkeit (1–10):** _"Wie wahrscheinlich würdest du HEy! anstelle von WhatsApp/Discord für deine Vorlesungsgruppen nutzen (1 = gar nicht, 10 = sofort)?"_
---
## **Teil 4: Kurz-Protokollbogen pro Testperson (Kopiervorlage)**

### Testperson 

| Aufgabe | Geschafft? (Ja / Mit Hilfe / Nein) | Schwierigkeit (1-7) | Beobachtungen (Zögern, Fehlklicks, Zitate) |
| :--- | :---: | :---: | :--- |
| 1. Login / Onboarding | | / 7 | |
| 2. Modul beitreten / anlegen | | / 7 | |
| 3. Untergruppe & Nachricht/Datei | | / 7 | |
| 4. Einladung senden & verwalten | | / 7 | |
| 5. Archiv & Profil bearbeiten | | / 7 | |

**Wichtigste Erkenntnisse / Zitate:**
- Positiv (+): 
- Negativ / Verwirrend (-): 
- Ideen (!):