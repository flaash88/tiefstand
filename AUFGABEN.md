# Aufgaben für den Prototyp

Ziel: ein Riff, eine Schleuse, eine Stimme. Zuerst allein, dann zu zweit. Regeln stehen in `AGENTS.md`, Inhalt in `KONZEPT.md`, Geschichte in `STORY.md`.

## Reihenfolge

1. **Ferdl allein:** F1, dann F1b. Bis beides in `main` ist, starten Mira und Kodo nicht.
2. **Alle parallel:** F2 bis F3, M1 bis M3, K1 bis K2
3. **Zusammenführen:** F4, M4, K3
4. **Daniel testet am PC** und gibt frei oder schickt Feedback
5. **Nachbessern:** F8, M8, M9, K5. Dann gleichzeitig **Sehen und Hören:** M7 (vorgezogen), M10, M11, M12, K6 und **Fundament:** F9, F10. Danach **Kampf im Riff** mit der Karte, in zwei Hälften:
   - **5a Die drei kleinen Gegner:** F11, dann gleichzeitig F12, K7, M13, M14, danach K8 und M18, nebenbei M20 (die Eröffnung). **Daniel testet die sechs Lagen.** Der Boss beginnt erst, wenn sich der Kampf gut anfühlt.
   - **5b Der Kalkrücken, die Karte und was noch fehlt:** F13, F14, F15, F16, F17, F18, F19, M15, M16, M17, M19, M21, M22, M23, M24, M25, K9, K10, K11, K12, K13, K14.
   - **5c Aus der Prüfung vom 1.1.2027, Teil 1:** zuerst F20, M26, M27, M28, K15, K16, K18 (kleine Fehler und Beute), dann F21, F22, M31, K17 (Kampf fertig). **Daniel testet das ganze Riff.** Nebenbei die Reste aus den Reviews: F26, M36, M37, K22. Darauf wartet der Test nicht.
   - **5d Craften, Tasche und ein Riff, das wächst.** Warum und wie: `docs/entwurf/craften/README.md`, von Daniel am 1.1.2027 freigegeben.
     - **Vorab:** M38 (Karte und Eröffnung)
     - **Runde 1, das Probestück:** gleichzeitig F27, M39 (Daniel entscheidet), K23. Dann F28, K24, M41, M40, F29. Zum Schluss K26. **Daniel spielt rund 45 Minuten.** Ist etwas nicht gut, wird es zuerst hier besser.
     - **Runde 2, der Rest des Riffs:** Die Aufgaben schreibt der Planer nach Daniels Test. Niemand arbeitet vor.
     - **Runde 3:** K25, dann spielt Daniel das ganze Riff.
   - **5e Aus der Prüfung, Teil 2:** M29, M30, K20 (die ersten 15 Minuten), M32 (Tasten), F23, M33, M34, K19 (Grundausstattung), F24 (Vorversuch für Steam). Daniel testet die erste Viertelstunde mit jemandem, der das Spiel nicht kennt.
   - **5f Gefahren unter Wasser:** F25, K21, M35. Daniel testet.
6. **Der rote Faden** bis zum Ende, nur fürs Team. Die Aufgaben schreibt der Planer, sobald Daniel das Riff freigegeben hat.
7. **Koop:** F5, dann M6, M5 und K4
8. **Daniel testet zu zweit** und gibt frei. Danach geht es nach `SPIELBUCH.md`, Abschnitt 22, weiter.

## Startaufträge

**Ferdl (Claude Code, Konto 1)**

> Du bist Ferdl. Lies AGENTS.md, KONZEPT.md, STORY.md und AUFGABEN.md. Erledige F1b und öffne einen Pull Request. Danach stopp.

**Mira (Claude Code, Konto 2), erst wenn F1b gemerged ist**

> Du bist Mira. Lies AGENTS.md, KONZEPT.md, STORY.md und AUFGABEN.md. Erledige M1 und öffne einen Pull Request. Danach stopp.

**Kodo (Codex), erst wenn F1b gemerged ist**

> Du bist Kodo. Lies AGENTS.md, KONZEPT.md, STORY.md und AUFGABEN.md. Erledige K1 und öffne einen Pull Request. Danach stopp.

Für jede weitere Aufgabe denselben Text mit der nächsten Nummer verwenden. Review: „Du bist Kodo. Prüfe PR #… nach AGENTS.md und schreib das Review als Kommentar. Passt alles, merge nach Regel 7.“

## Aus der Prüfung vom 1.1.2027

Eine unabhängige Prüfung liegt in `docs/pruefung/2027-01-01/`. **Was davon heute noch gilt, steht in `docs/pruefung/2027-01-01-abgleich.md`,** Punkt für Punkt. Die Nummern A-01 bis L-02 und UI-01 bis UI-36 in den Aufgaben führen dorthin. `SPOILER-nur-fuer-agenten/` lesen nur die Entwickler und der Planer.

- Zeilennummern in der Prüfung gelten für einen älteren Stand. Vor jeder Änderung selbst nachsehen.
- Zahlen darin sind Startwerte zum Ausprobieren, keine Vorgaben.
- Stimmt ein Befund nicht, schreib das in den PR und lass die Stelle, wie sie ist.
- **Was gut ist, bleibt:** Speichern und Laden, Tastaturbedienung, Treffergefühl, Tasche und Craften, Karte und Kompass.

### Blockiert, bis Daniel entscheidet

Nichts davon beginnen. Die Fragen stehen in `docs/pruefung/2027-01-01/03_ENTSCHEIDUNGEN.md`, P1 bis P3 kamen vom Planer.

| Frage | Worum es geht | Wartet darauf |
|---|---|---|
| ENT-02, ENT-26 | Zweite Welle zum Start oder später, Bossstücke zu zweit | Inhalt der Stufen |
| ENT-03, nach dem Test des Riffs | Wie viel Gewicht hat der Kampf? | mehr Gegner im Riff, zweites Angriffsmuster (D-07, D-12) |
| ENT-07, ENT-08 | Nebenquests bündeln, Nebenaktivitäten ausbauen | E-04, E-06, E-09 |
| ENT-09 | Österreichische Wörter in den Texten | Stilblatt, H-01 |
| ENT-12 | Schwierigkeit mit einzelnen Reglern | D-14 |
| ENT-15 | Touch-Code entfernen | G-15 |
| ENT-16 bis ENT-20, ENT-23, ENT-27 | Steam: Stimmen, Shop, Englisch, Erfolge, Zeitplan | G-08, G-14, G-18 |
| ENT-21 | Koop über Steam oder eigenen Server | J-01, erst nach F24 |
| ENT-22 | Gamepad zum Start | F-03 |
| ENT-24, ENT-25, ENT-28 | Stufenwort, zweiter Text je Gegenstand, mitgelieferte Schrift | G-16, G-05 |
| ENT-10, ENT-11 | Von Hand speichern, Fenster halten die Welt an | G-13 |

**Daniel hat am 1.1.2027 entschieden:**

- **P1, ja:** Den Grund fürs Absenken sieht man schon beim ersten Tauchgang (M29).
- **P2, ja:** In der Eröffnung heißt es künftig „Es stand immer auf derselben Frequenz.“ (M28).
- **P3:** „Wackeln und Blitze aus“ wird vorgezogen (F22, M27). „Weiterschlagen durch Halten“ bleibt im Feinschliff.
- **ENT-04, ja:** Die Gefahren unter Wasser kommen nach seinem Test des Riffs (F25, K21, M35). „Kein Kampf unter Wasser“ bleibt, und der erste Tauchgang bleibt ruhig.
- **ENT-05, ja:** Der rote Faden kommt vor dem Koop.
- **ENT-01, ja:** Hauptweg 7 bis 10 Stunden, üblicher Durchgang 15 bis 20, alles 25 bis 30 (`KONZEPT.md`).
- **ENT-06:** Kurz vor der Veröffentlichung liest ein bezahlter Mensch alle Texte, auch die geheimen. Er antwortet nur dem Team. Die Kosten entscheidet Daniel dann.
- **Craften und Tasche:** Feste Fächer, die wachsen. Im Riff rund zwei Stunden, bis man alles hat. Rezepte lernt man durch Werkplätze, neues Material, Baupläne und Gegner. Werkplätze stellt man hin, wo man will. Kleidung zieht man selbst an. Aufwerten kommt vorgezogen ins Riff (Schritt 5d).
- **ENT-03, später:** Daniel entscheidet nach seinem Test des Riffs.

**Schon vorher beantwortet:** ENT-29 (Eröffnung, freigegeben am 30.12.2026), ENT-13 (versprochen sind zwei Spieler, `KONZEPT.md`), der erste Teil von ENT-09 (Erzähltext bleibt stumm, `SPIELBUCH.md`, Abschnitt 19). ENT-14 entscheidet Daniel, wenn er den Kalkrücken gespielt hat: Die fünf Minuten sind inzwischen eingebaut.

## Ferdl

### F1: Grundgerüst
Voraussetzung: keine

- Projekt mit TypeScript, Phaser, Vite, Vitest und Lint, Ordner nach `AGENTS.md`
- CI bei jedem PR: Build, Lint, Tests
- Veröffentlichung von `main` über GitHub Pages (Repo ist öffentlich), damit Daniel über einen Link testen kann
- `src/contracts/`: Typen für Welt und Felder, Pegel, Spielfigur, Inventar, Eingaben, Spielstand (mit Versionsnummer) sowie Ereignisse wie „Pegel sinkt“, „Material gesammelt“, „Funkspruch“
- Formate für die Dateien in `content/` samt je einem Beispiel
- Kleine Testszene: Figur steht auf Kacheln, Tastatur bewegt sie

Fertig, wenn Mira und Kodo nur gegen `src/contracts/` arbeiten können, ohne auf weiteren Code von Ferdl zu warten.

### F1b: Verträge für Koop und Geschichte
Voraussetzung: F1. Kam nach F1 dazu, darum ein eigener Schritt vor allem anderen.

- `GameState` mit Spielerliste statt einer Figur. Jeder Spieler hat Figur, Luft, Inventar und `focus` für sich.
- Eingaben, Befehle und Ereignisse, die einen Spieler betreffen, tragen seine ID. Oberfläche, Grafik und Ton wissen, welcher der eigene ist.
- Pause gilt nur allein. Für den Koop gibt es „abwesend“ pro Spieler.
- Öffnen der Schleuse als Zustimmung pro Spieler. Allein reicht die eigene.
- Formate mit je einem Beispiel: Quests (Schritte, Bedingungen, Folgen), Dialoge mit Auswahl, gemerkte Entscheidungen, Tageszeit samt Auslöser „um 19 Uhr“
- Test: Zwei Spieler bewegen sich in einer Welt, ohne Browser. Gleicher Startzustand und gleiche Eingaben ergeben denselben Endzustand.
- Kein Netzwerkcode, das kommt mit F5

Hier ändert Ferdl `src/contracts/` und `src/core/` ausnahmsweise im selben PR.

### F2: Welt und Bewegung
Voraussetzung: F1b

- Karte aus `content/` laden, nur sichtbare Bereiche zeichnen. Ausgelegt auf eine große, zusammenhängende Welt nach „Offene Welt“ in `KONZEPT.md`: Weitere Stufen erweitern dieselbe Welt, es wird nie zwischen Karten gewechselt.
- Laufen, Springen, Klettern, Tauchen mit Luftvorrat. Steuerung verzeiht: Sprung kurz nach der Kante und kurz vor der Landung zählt noch.
- Abbauen und Bauen im groben Raster
- Spiellogik für Aufheben, Herstellen und Reparieren der Schleuse
- Spiellogik für Quests, Dialoge und Entscheidungen aus `content/`

### F2b: Zielen mit der Maus, großes Bild
Voraussetzung: F2. Kam dazu, als der PC zur Hauptplattform wurde. Zuerst ein kleiner PR nur für `src/contracts/`.

- Eingaben kennen einen freien Zielpunkt in der Welt. Ohne ihn zielt das Spiel wie bisher automatisch.
- Abbauen, Bauen und Benutzen am Zielpunkt, innerhalb von Reichweite und Sicht
- Bildausschnitt nach „PC zuerst“ in `AGENTS.md`: ganzzahlig vergrößern, mehr Welt auf größeren Bildschirmen. Obergrenze, damit breite Bildschirme nicht zu viel verraten.

### F3: Sinkendes Meer
Voraussetzung: F1b

- Pegelregel aus `KONZEPT.md` in `src/core/`, mit Restseen, vollständig getestet
- Tageszeit mit festem Zeitpunkt 19 Uhr
- Absenken läuft sichtbar und ohne Ladepause in der laufenden Welt

### F4: Speichern und Leistung
Voraussetzung: F2, F3

- Automatisch speichern, bei App-Wechsel pausieren, Export und Import
- Bildrate in 1920 × 1080 und im Handyformat messen und Ergebnis im PR nennen

### F6: Engine für den Stil
Voraussetzung: Stilprobe in `main`. Kommt vor F5.

- Was der Stil braucht, steht in der Beschreibung von PR #19: Gelände in größeren Blöcken, Hintergrundebenen, Wasser hinter der Figur, Lichtbahnen und Partikel, Kulissen, Schwimmhaltung
- Vorbereitung in Teilen, damit nichts ruckelt
- Zielrahmen in Messing statt Weiß, ausgeblendet, wenn die Hand ein Objekt trifft (Hinweis aus PR #18)
- Eine einblendbare Anzeige der Bildrate, damit Daniel auf seinem PC messen kann

### F7: Ohnmacht und Bündel
Voraussetzung: F4. Regeln in `SPIELBUCH.md`, Abschnitt 3 und 4.

- Sicherer Moment je Spieler, Bündel am Unglücksort, Aufheben, mehrere gleichzeitig, sinkt beim Absenken mit
- Ereignisse für Warnung, Ohnmacht, Aufwachen, Bündel abgelegt und geholt
- Alte Spielstände laden weiter. Test: Nichts geht verloren, nichts verdoppelt sich, auch nicht im Koop.
- Sicherung vor jeder Schleusenöffnung als eigener, nie überschriebener Spielstand
- Tageslänge zum Testen einstellbar über die Adresse: `?tag=9`, `?tag=12`, `?tag=15`. Ohne Angabe gilt `content/spielwerte.json`.

### F8: Drei Spielstände
Voraussetzung: keine. Regeln in `SPIELBUCH.md`, Abschnitt 15, „Speichern“.

- Drei Plätze, jeder mit eigenen Sicherungen. Der bisherige Stand samt Sicherungen wird Platz 1, nichts geht verloren.
- Je Platz abrufbar: geöffnete Schleusen („Schleusen offen: 2 von 5“), Tag, Spielzeit, Zeitpunkt und ein kleines Bild vom Hafen. Das Bild darf fehlen, wenn der Platz im Browser knapp ist.
- Platz wählen, neu beginnen, löschen. Zwei offene Reiter überschreiben sich nicht.
- Den Browser bitten, die Daten dauerhaft zu behalten
- **Gespeichert wird in IndexedDB, gepackt,** mit einem kleinen Kopf je Stand für die Liste. Nur der aktive Stand liegt zusätzlich in `localStorage`, weil das beim Schließen sofort schreibt. Grund: Mit eigenen Bauten in der großen Welt wird `localStorage` zu klein, und er gilt für alle Seiten unter derselben Adresse.
- **Erst sichern, dann absenken:** Ohne gelungene Sicherung öffnet keine Schleuse.
- Die Verträge dafür kommen zuerst, als Ergänzung in einem kleinen PR, damit Mira parallel an M8 arbeiten kann. Darin auch, was M9 braucht: ein freiwilliges Ziel je Questschritt (Objekt oder Gegend).

### F9: Fundament für die große Welt
Voraussetzung: F8. Gemessen am 28.12.2026: Die Simulation schafft 1200 × 300 Felder leicht, die Grafik stockt dabei.

- **Feste Koordinaten für immer:** Das Riff behält seine, links und oben kommen negative dazu, mindestens 30 Reihen Himmel. Alte Spielstände bleiben gültig.
- Karte aus Abschnitten. Kulissen und Leben zählen ab ihrem Abschnitt statt mit festen Feldern im Code.
- Gelände und Licht nur im sichtbaren Ausschnitt rechnen. Der Zustand nach dem Absenken wird einmal vorbereitet, nicht je Pegelreihe.
- Kamera in Höhlen nach Miras Vorgabe aus M10: mehr Raum, weniger Fels
- Zufallshöhlen bekommen eine Versionsnummer im Spielstand.
- Test mit einer großen Testkarte: Abbauen ohne Ruckler, Absenken in 20 Sekunden bei 60 Bildern.

### F10: Verträge für Kampf, Bauten und Gedächtnis
Voraussetzung: F8. Nur Typen, einfache Regeln und Tests, noch keine Inhalte.

- `actors` (Gegner und Bewohner) und `placed` (Pumpe, Lager, Rastplatz und alles mit eigenem Zustand)
- „Hält Wasser“ getrennt von „sperrt die Figur“, damit Luken, Türen und Glocken möglich sind. Regeln: `SPIELBUCH.md`, Abschnitt 7, „Die Wasserregeln, genau“
- Schwall beim Öffnen eines Beckens, Nachfüllen durch Regen
- Frische Luft nur mit Spieler im Raum, „dicht“ und „frisch“ getrennt. Arbeitsfläche und fester Kern bei geschützten Orten. Salzschicht unter jeder Stufe (`SPIELBUCH.md`, Abschnitt 3).
- Nachwachsen mit Tag. Entscheidungen merken sich Tag, Pegel, Ort und Spieler, ab sofort.
- Eigene Reichweite fürs Bauen. Eine einzige Zufallsfunktion aus Startwert, Schritt und Zweck.

### F11: Verträge für den Kampf
Voraussetzung: F9, F10. Regeln für F11 bis F13 in `SPIELBUCH.md`, Abschnitt 4 und 11. **Zuerst, als kleiner PR nur mit Typen und leeren Vorgaben,** damit Mira und Kodo gleichzeitig anfangen können.

- Leben je Spieler, Ausweichen, Angriff mit Ausholen, Treffer und Nachschwingen, leicht und schwer
- Drei Plätze: Nahkampf, Fernwaffe, Hilfsmittel
- Format für Waffen, Gegnerarten und Beute als Inhalte, Geschosse, Ereignisse für Treffer, Kruste, Nässe, Rettung
- Freiwillige Felder, alte Spielstände laufen weiter

### F12: Kämpfen
Voraussetzung: F11

- **Zuerst die Figur:** Ausweichen, Bootshaken, Salzhammer, Harpune, Schöpfeimer, Leben, Ohnmacht durch Treffer. Fühlt sich das ohne Gegner nicht gut an, geht es nicht weiter.
- **Die Figur schaut zur Maus** (`SPIELBUCH.md`, Abschnitt 2), als eigener kleiner PR. Das Rückwärtsgehen malt Mira mit M13.
- **Dann die drei Gestrandeten** mit Verhalten, Kruste, Nässe, Schwäche und Reaktion. Höchstens drei greifen zugleich an. Wer nicht heran kann, sucht Deckung.
- Wasser wirkt überall gleich: Guss, Schwall, Restsee, Regen
- Retten statt besiegen, mit derselben Beute. Wiederkommen nach 3 Tagen, nie nahe am Hafen oder Rastplatz.
- Einfacher Rastplatz zum Aufwachen und Heilen. Schwierigkeit: Gemütlich, Normal, Rau.
- `?kampf` öffnet einen Übungsraum mit den sechs Lagen aus `SPIELBUCH.md`, Abschnitt 22, jede mit Alt und einer Ziffer wählbar (die Ziffern allein gehören der Schnellleiste) und mit R sofort wiederholbar. Er misst Dauer, eigene Treffer und Fehlschläge, Schaden mit und ohne Kruste, eingesteckte Treffer, benutzte Waffen und Essen und zeigt das am Ende. Beim Wechsel der Lage verschwindet das Ergebnis. Der eigene Spielstand bleibt unberührt.
- Alles im Kern, für mehrere Spieler gedacht, mit Tests. Ein Treffer reagiert im nächsten Bild.
- Kein Kampf unter Wasser. „Wehren und jagen“ kommt mit Schritt 4b.

### F13: Der Kalkrücken
Voraussetzung: **Daniels Freigabe der sechs Lagen.** Ablauf in `SPIELBUCH-GEHEIM.md`, Abschnitt über die Bosse.

- Arena, drei Abschnitte, Neubeginn beim erreichten Abschnitt, die Uhr steht still
- Friedlich sichtbar, solange das Meer noch da ist
- Die Wahl am Ende, beide Wege vollständig, mit Arbeitsfläche zum Bauen
- Bündel liegt vor dem Eingang. Ablauf so anlegen, dass die nächsten Bosse ihn wiederverwenden.

### F14: Karte und Schlafen
Voraussetzung: F9. Regeln in `SPIELBUCH.md`, Abschnitt 6.

- Gesehene Felder je Welt, sparsam gespeichert. Eigene Zeichen setzen und löschen.
- **Schlafen** nach `SPIELBUCH.md`, Abschnitt 5: Bett im Pegelhaus, dösen am Rastplatz
- Bündel, Rastplätze, Gegend der Aufgaben, frühere Wasserstände mit ihrem Tag

### F15: Ruderblatt und Grundfunktionen
Voraussetzung: **Daniels Freigabe der sechs Lagen.** Zwei PRs. Regeln in `SPIELBUCH.md`, Abschnitt 2, 7, 11 und 15.

- **Stege:** von unten hindurch, mit S und Leertaste hinunter. Was ein Steg bisher abdichtet, bleibt gleich.
- **Bauvorschau:** Der Kern sagt vor dem Setzen, ob es geht, und nennt den Grund. Halten baut weiter.
- „Ich stecke fest“ im Kern, ohne Abkürzung und ohne Gewinn
- **Ruderblatt:** Abfangen und Gegenschlag. So bauen, dass das Bullauge es später mitbenutzt. Fund als Objekt, das jeder Spieler einmal bekommt.

### F16: Dinge aus Beute
Voraussetzung: **Daniels Freigabe der sechs Lagen.** Regeln in `SPIELBUCH.md`, Abschnitt 8, 9 und 11.

- Beute nach der Tabelle: ein sicheres Stück, das zweite für Schwäche **oder** Rettung, je Begegnung höchstens eines. Der Bonus bleibt beim Laden erhalten.
- Hangklemme und Prallkeil im Kern, mit Vorschau. Der Spuckbalg kommt erst nach Daniels Test.
- Zu zweit: Wer ein Rezept als Zweiter zum ersten Mal baut, zahlt keine Tierbeute.
- Geschenk an geretteten Stellen: nach drei Tagen ein Stück, das nächste erst nach dem Abholen

### F17: Mehr zum Bauen im Riff
Voraussetzung: F16. Regeln in `SPIELBUCH.md`, Abschnitt 7, 8 und 9. **Vorgezogen aus Schritt 4, weil Daniel Craften und Tasche zu wenig boten (31.12.2026).**

- **Nähtisch** als zweiter Werkplatz, der sich wie die Küche im Hafen aufbauen lässt. Die Lufttasche wandert dorthin. Wer sie schon hat, behält sie.
- **Neue Bauteile im Kern:** Kalkwand, Holzwand, Tür, Geländer, Laterne mit echtem Licht, Wegzeichen. Eine Tür lässt sich öffnen und hält Gegner draußen.
- **Truhe, erste Fassung für einen allein:** hineinlegen, herausnehmen, „Gleiches einräumen“, Name und Farbe. Im Hafen zählt der Inhalt beim Craften mit. Schützen, Zuwerfen und gleichzeitiges Greifen bleiben bei F5.
- Für Miras Fenster (M22): Werte jedes Dings und der Unterschied zum getragenen an einer Stelle abrufbar, ohne dass die Oberfläche rechnet
- **Noch nicht dabei:** Haus erkennen, Zimmer, Einzug, Rückwände. Das bleibt in Schritt 4.

### F18: Vor dem großen Absenken
Voraussetzung: F17. Regeln in `SPIELBUCH.md`, Abschnitt 6 und 20. Von Daniel am 31.12.2026 beschlossen, nach Recherche und Gegenprüfung durch zwei andere KIs.

- **Eddas Becken:** ein Becken am Hafen mit Handrad, das sich leeren und wieder füllen lässt. Es nutzt die Wasserregeln aus Abschnitt 7. Wer im Becken steht oder schwimmt, kommt immer heraus, voll wie leer.
- **Künftige Wasserlinie** als Abfrage im Kern: welche entdeckten Felder nach der nächsten Schleuse trocken liegen. Unentdecktes bleibt weg.
- **Wiedersehen am Tümpel:** Jedes gestrandete Tier bekommt aus dem Startwert der Welt ein festes Merkmal. Gerettet zieht es in das nächste passende Wasser und bleibt dort, auch nach dem Laden. Je Tümpel höchstens fünf.
- Zu zweit sehen beide dasselbe Rad, dieselbe Linie und dieselben Tiere
- Alte Spielstände laufen weiter

### F19: Kleidung mit sechs Plätzen
Voraussetzung: F18. Regeln in `SPIELBUCH.md`, Abschnitt 8 und 9.

- Plätze für Kopf, Brust, Beine, Füße, Luft und Licht im Kern, je Spieler. Anziehen und Ablegen als Befehl.
- Schutz je Teil und die eigenen Wirkungen des Segeltuchzeugs. Die Werte kommen aus `content/`.
- Stiefel und Flossen wechseln an der Wasseroberfläche von selbst. Die Flossen selbst kommen erst mit Stufe 2.
- Werte und Unterschied zum getragenen Teil sind so abrufbar wie bei Waffen (F17)
- Alte Spielstände laufen weiter, die Lufttasche liegt dort gleich im Platz für Luft

### F20: Die Uhr am ersten Abend
Voraussetzung: K13 in `main`. Prüfung A-08. Regeln in `SPIELBUCH.md`, Abschnitt 20.

- Heute kommt der erste Pegeldienst nach 75 Sekunden. Geplant ist er nach dem ersten Tauchgang und dem geleerten Becken.
- **Nur bis zum ersten Pegeldienst läuft die Uhr langsamer,** sodass 19 Uhr nach rund 8 Minuten kommt. Danach gilt der Tag mit 12 Minuten. Beginn bleibt 16:30 Uhr, daran hängt das Ende der Eröffnung.
- Die Zahl steht in `content/spielwerte.json`. Schlafen, `?tag=` und alte Spielstände gehen wie bisher.
- Nebenbei: Der Bildschirmtest aus K15 läuft im CI mit.

Fertig, wenn ein Test zeigt: Wer in gewöhnlichem Tempo spielt, hört den Pegeldienst nach dem Becken. Wer trödelt, hört ihn trotzdem.
**Daniel testet:** Neues Spiel, Schachbrett, Becken leeren. Erst danach spricht der Funk.

### F21: Belohnung nach dem Kalkrücken
Voraussetzung: K9 in `main`. Prüfung D-01. Ablauf in `SPIELBUCH-GEHEIM.md`, Abschnitt über die Bosse.

- `content/kalkruecken-belohnungen.json` an den Kern anschließen: Stück, Rezept und Andenken für beide Wege. Gleich viel wert, und das jeweils andere bleibt später erreichbar.
- Nach drei Niederlagen kommt ein Tipp (`SPIELBUCH.md`, Abschnitt 11). Er hilft und verrät nichts über das Ende.
- Zu zweit bekommt keiner weniger als allein.

Fertig, wenn beide Wege im normalen Spiel etwas bringen, das man danach benutzt, auch nach dem Laden.
**Daniel testet:** den Kampf im östlichen Riff. Mehr steht im PR nur unter „Spoiler“.

### F22: Treffer, die man unterscheidet
Voraussetzung: #181 in `main`. Prüfung D-03, D-05, D-06, J-02.

- **Schwachstelle im Bild:** Der Ton dafür ist da, das Zeichen fehlt. Bild von Mira aus M31.
- **Wucht abstufen:** Haken kurz, Hammer länger, Schlusstreffer am längsten. Startwerte in der Prüfung. Das Gefühl beim Haken bleibt, wie Daniel es kennt.
- **Nie zwei Treffer aus einer Ansage.** Wie, steht in `SPOILER_kampf.md`, Punkt 4, die Zahl stimmt Kodo mit K17 ab.
- „Höchstens drei greifen zugleich an“ gilt je Spieler statt für die ganze Welt.
- **Wackeln und Blitze lassen sich abschalten,** auch ohne die Einstellung des Betriebssystems. Den Schalter macht Mira mit M27. Warnungen vor Angriffen bleiben dabei gleich gut sichtbar.

Fertig, wenn Tests jeden der fünf Punkte belegen.
**Daniel testet:** `?kampf`, die Krabbe einmal von vorn und einmal an der Schwachstelle treffen, mit Haken und mit Hammer. Man merkt den Unterschied ohne Zahlen.

### F23: Wenn etwas abstürzt
Voraussetzung: keine. Prüfung G-04.

- Ein Fänger für alle Fehler, dazu der Fall, dass der Browser die Grafik verliert
- Daraufhin ein ruhiger Bildschirm von Mira (M33) mit „Spielstand mitnehmen“ und „Neu laden“. Vorher wird gespeichert, wenn es noch geht, aber nie ein kaputter Stand über einen guten.
- Auslösen lässt er sich zum Testen nur im Entwicklungsserver.

Fertig, wenn ein ausgelöster Fehler den Bildschirm zeigt und der Spielstand danach lädt.
**Daniel testet:** nichts, Bild im PR.

### F24: Vorversuch für Steam
Voraussetzung: Daniels Freigabe des Riffs, „Steam als Ziel“ steht in `KONZEPT.md`. Prüfung G-06, Bericht 1. **Ein Versuch von wenigen Tagen, sein Code kommt nicht ins Spiel.**

- Das gebaute Spiel in einer Hülle für Windows starten: Bildrate, Vollbild, Mindestgröße 1280 × 720, Spielstand als Datei
- Steam mit der öffentlichen Test-Kennung ansprechen, dazu das Overlay. Nichts kaufen, kein Konto anlegen. Was Geld kostet, entscheidet Daniel.
- Ein Gamepad als weitere Eingabe für Laufen und Springen
- Schriften und Fenster bei 1280 × 800

Fertig, wenn `docs/steam/vorversuch.md` sagt, was ging, was nicht, und welche Hülle Ferdl empfiehlt. Danach erst fällt die Entscheidung zum Koop (ENT-21) und die Aufgabe für Spielstände als Datei (G-03, G-07).
**Daniel testet:** ein Programm zum Doppelklicken auf seinem PC.

### F26: Reste aus den Reviews, Ferdl
Voraussetzung: keine. Ein kleiner PR.

- **E nimmt das Nächste:** Liegen ein Ort zum Ansehen, ein Fund und eine selbst hingestellte Truhe (oder ein Wegzeichen) nebeneinander, kann E heute das Falsche nehmen. Erst entscheiden, was am nächsten ist, dann den Ort gegen den Fund tauschen. Beispiel mit Zahlen im Review zu #207.

Fertig, wenn ein Test die drei Dinge in jeder Reihenfolge nebeneinander stellt.
**Daniel testet:** nichts Eigenes.

### F27: Die Tasche mit Fächern, Kern
Voraussetzung: keine. Regeln in `SPIELBUCH.md`, Abschnitt 8, „Tasche, Schnellleiste und Truhen“.

- **Zuerst die Verträge,** in einem eigenen, kleinen PR, damit Mira und Kodo weiterarbeiten können: Fächer mit Platz und Stapel, Größe der Tasche, Stapelgrenze je Ding, was keinen Platz braucht. Dazu die Verträge für F28 und F29: aufgestellte Werkplätze mit Stufe, gelernte Rezepte und ihre vier Auslöser, das Handwerk als Befehle und Zustand, aufgewertete und gut gelungene Stücke.
- Befehle: verschieben, stapeln, tauschen, teilen, sortieren, zwischen Tasche, Figur, Schnellleiste und Truhe schicken, wegwerfen. Jeder Befehl ist geprüft und wirkt zu zweit nicht doppelt.
- Volle Tasche: Aufheben, Abbauen, Craften, Bündel und Belohnungen verlieren nie etwas.
- **Bis M40 da ist,** muss das Spiel mit der heutigen Oberfläche weiter funktionieren. Im PR steht, wie.
- Kleidung zieht sich nicht mehr von selbst an. Waffen und Kleidung dürfen in Truhen.
- Alte Spielstände laden ohne Verlust, Überzähliges steht in einer Truhe im Hafen.

Fertig, wenn ein Test tausend zufällige Befehle ausführt und danach kein Ding fehlt und keines doppelt ist, auch zu zweit und nach dem Laden.
**Daniel testet:** mit M40.

### F28: Werkplätze zum Hinstellen und Rezepte lernen
Voraussetzung: F27. Regeln in `SPIELBUCH.md`, Abschnitt 9.

- **Werkbank und Esse** lassen sich craften, tragen, aufstellen, abbauen und ausbauen, mit Vorschau und Grund wie bei der Truhe. Der Kern kann es gleich für alle Werkplätze. Nähtisch und Küche bleiben in Runde 1 fest im Haus.
- Craften fragt, welche Werkplätze im Umkreis stehen und welche Stufe sie haben. Truhen in der Nähe zählen mit.
- Rezepte lernen auf vier Wegen, als Daten in `content/`. Gelerntes gehört der Welt.
- **Abbaubarer Fels** nur dort, wo die Karte ihn vorsieht
- Alte Spielstände: Was steht, bleibt. Wer ein Ding hat, kennt sein Rezept. Wer schon weiter ist, findet eine Werkbank vor.

Fertig, wenn man sich im Test eine Werkstatt außerhalb des Hafens baut, dort craftet und nach dem Laden alles noch steht.
**Daniel testet:** mit dem Probestück.

### F29: Schmieden und Aufwerten
Voraussetzung: F28. Regeln in `SPIELBUCH.md`, Abschnitt 9, „Handwerk“, und Abschnitt 11, „Verbessern“.

- **Schmieden im Kern:** Glut, Schläge, abkühlen, noch einmal erhitzen. Ob ein Schlag sitzt, entscheidet der Kern nach fester Zeit. Abbrechen geht jederzeit, das Material bleibt.
- Gut gelungen, nachbessern, „einmal gemacht, für immer gekonnt“, und der Schalter, der alles per Knopf erlaubt
- **Aufwerten, erste Stufe,** für Haken, Hammer, Harpune und Spitzhacke. Man spürt jede sofort. Die zweite Stufe bleibt bei den Bossen.
- Das Treffergefühl, das Daniel mag, bleibt.

Fertig, wenn Kodos Kampfprobe mit und ohne Aufwertung stimmt: Ohne bleibt der Kalkrücken zu schaffen, mit wird er nicht zum Spaziergang. Dazu ein Test, dass kein Ablauf beim Schmieden Material kostet, ohne etwas zu geben.
**Daniel testet:** den Haken schmieden und gleich ausprobieren.

### F25: Gefahren unter Wasser
Voraussetzung: Daniels Test des Riffs. Prüfung I-01, I-02. Regeln in `SPIELBUCH.md`, Abschnitt 3.

- Gefahren im Riff kosten Luft, nicht Leben, und jede kündigt sich an. Was im Abschnitt 3 erst für spätere Stufen gedacht ist, bleibt dort.
- Ausweichen im Wasser, Vertreiben mit der Harpune. **Kein Kampf unter Wasser.**
- **Der erste Tauchgang bleibt ruhig,** ebenso Eddas Becken und der kürzeste Weg zur Schleuse.
- Wer an Land vor einem Tier ins Wasser springt, ist dort nicht mehr unbegrenzt sicher. Wie, klärt Ferdl mit Kodo und schlägt es im PR vor. Wasser bleibt die beste Waffe gegen die Kruste.

Fertig, wenn ein Test zeigt: Unter 8 Sekunden Restluft nimmt keine Gefahr mehr als 3 Sekunden, und nach einer Berührung ist man 2 Sekunden sicher.
**Daniel testet:** im Riff abseits des Wegs tauchen. Man sieht die Gefahr, bevor sie trifft.

### F5: Koop
Voraussetzung: Daniels Freigabe des Prototyps

- Server in `server/` mit demselben Kern, als Docker-Container mit Anleitung für Daniels eigenen Server, verschlüsselte Verbindung hinter Reverse Proxy
- Raumcode, Ein- und Aussteigen, Wiederverbinden, Welt auf dem Server speichern
- Spielstand mit kurzem Code auf ein anderes Gerät mitnehmen: nicht erratbar, einmal gültig, läuft nach kurzer Zeit ab
- Eigene Figur reagiert sofort, auch bei 150 ms Verzögerung
- Zuerst im Kern: Beitreten und Aussteigen, Spielstand für mehrere Figuren, Abstimmungen warten auf alle Mitglieder. Dann erst das Netz, das nur Änderungen schickt.
- In Schritten: zwei Figuren in einem Browser, dann Heimnetz, dann Bauen, dann Abstimmen, dann Trennen und Wiederkommen, dann Seil und Retten
- Hebel braucht beide Spieler, Luft teilen
- Zustand des anderen, Rufe, Reisen zu seinem Rastplatz, Leben der Gegner je Kampf festgelegt (`SPIELBUCH.md`, Abschnitt 16)
- Truhen zum Aufstellen (`SPIELBUCH.md`, Abschnitt 8) und das gemeinsame Lager im Hafen, aus denen Craften und Schleuse mitversorgt werden
- Alles Unumkehrbare braucht beide, auch wenn einer lange fort ist. Dafür gibt es „eigene Kopie der Welt“ (`SPIELBUCH.md`, Abschnitt 16).
- Ein Klang wird nur leiser, wenn man ihn selbst gehört hat, nicht durch andere weit weg (Mira, `src/audio/spoils.ts`, Review zu #210)
- Bewusstlose an die Oberfläche ziehen, Seil, Zuwerfen, gemeinsame Kartenzeichen
- Speichern alle 5 Sekunden und bei allem Wichtigen. Beide Geräte halten den letzten Stand.
- Aussehen und Name je Spieler (`SPIELBUCH.md`, Abschnitt 26): liegt beim Spieler statt in der Welt, steckt im Export, der Server prüft jedes Teil. Zwei gleiche Schalfarben lässt er nicht zu. `PlayerLook` wird dafür nur um freiwillige Felder ergänzt.

## Mira

### M1: Steuerung und Anzeige
Voraussetzung: F1b, für das Dialogfenster F2

- Daumenstick, Aktionstasten, Tastatur, alle über dieselben Eingabetypen
- Anzeige für Luft, Pegel und Inventar, dazu Fenster für Craften und Bauen
- Hinweis zum Drehen ins Querformat
- Dialogfenster mit Auswahl, die Figur steht solange still. Kodo prüft: Schachbrett öffnen, Zug wählen, Dialog beenden, danach wieder normal benutzen.

### M1b: Bedienung am PC
Voraussetzung: M1, F2b

- Maus: links abbauen, rechts bauen oder benutzen, Mausrad wählt das Bauteil. Mauszeiger und Zielrahmen passend zum Spiel.
- Schnellleiste mit Tasten 1 bis 9
- Fenster in der PC-Anordnung, mit Hinweisen beim Überfahren. Touch-Knöpfe erscheinen nur bei Berührung.
- Vollbild und Pausenmenü

### M2: Aussehen und Klang
Voraussetzung: F1b

- Stil aus PR #19: von Daniel am 25.12.2026 freigegeben. Dazu bekommt die Figur eine feine Lichtkante, damit man sie vor dunklem Fels sieht.
- Zweite Stilprobe: derselbe Ausschnitt nach dem Absenken, trocken. Wieder mit „Daniel entscheidet:“.
- Mit F6 zuerst nur einen kleinen Ausschnitt am Hafen ins Spiel bringen. Daniel prüft Aussehen und Bildrate, dann folgt der Rest.
- Kacheln, Figur mit Animationen, Hafen und Schleuse aus Code erzeugt
- Licht durchs Wasser, Nebel, Hintergrundebenen, Partikel
- Zwei Paletten für das Riff: nass und trocken, mit Übergang beim Absenken
- Klang für Wasser, Wind und Funkrauschen
- Tag und Nacht nach `SPIELBUCH.md`, Abschnitt 5: Um 23 Uhr scheint keine Sonne. Nacht ist eigenes Licht, kein dunkler Filter.

### M3: Stimmen und Texte
Voraussetzung: F1b, für Schleusenfenster und Questanzeige F2

- Funkgerät im Hafen, Text erscheint verrauscht
- Der Anfang und der Pegeldienst um 19 Uhr
- Veits Funksprüche vor, während und nach dem Absenken in `content/texte/`. Der Fundort muss sich daraus erschließen lassen.
- Texte für „Herr Direktor“ und „Ein Zug pro Tag“, Beschreibungen aller Gegenstände
- Schleusenfenster: zeigt, was zum Reparieren fehlt, und fragt vor dem unumkehrbaren Öffnen nach
- Questanzeige: laufende Quests mit dem Hinweis zum aktuellen Schritt

### M2b: Luft, die man spürt
Voraussetzung: M2 (Klang), für das Bündel F7. Regeln in `SPIELBUCH.md`, Abschnitt 3 und 4.

- Immer zehn Blasen neben der Figur statt oben am Rand, bei jedem Vorrat, am Handy größer. Vier Hüllen je nach Ausrüstung, im Prototyp zwei. Herzschlag, Bildrand und Haltung unter 8 Sekunden.
- Ohnmacht: abdunkeln, aufwachen, ein kurzer Satz, rund 20 verschiedene
- Aussehen und Leuchten des Bündels
- Eintrag „Bevor das Meer sank“ im Pausenmenü für die Sicherung aus F7
- Knopf und Reiter heißen „Craften“ statt „Machen“ und „Herstellen“, überall

### M3b: Versteckter Sender
Voraussetzung: M3

- Am Funkgerät lässt sich die Frequenz drehen: Rauschen, Fetzen, und irgendwo dazwischen genau ein Sender
- Eine kleine, eigenständige Geschichte oder Melodie, bei jedem Einschalten ein Stück weiter. Nichts davon ist für Quests nötig, und nichts verrät die Wahrheit aus `STORY.md`.
- Niemand weist darauf hin. Wer ihn findet, merkt am nächsten Tag eine winzige Veränderung im Pegelhaus.

### M4: Der große Moment
Voraussetzung: F3, M2, M3

- Absenken inszenieren: Klang, Licht, Kamera, Reaktion der Stimme
- Erste zwei Minuten so führen, dass man ohne Anleitung versteht, was zu tun ist

### M5: Zu zweit
Voraussetzung: F5

- Raum erstellen und beitreten, Code teilen über die Zwischenablage oder einen Link
- Zweite Figur klar unterscheidbar, Hinweis, wo der andere ist. Name, Hinweis und Fingerzeig in der Schalfarbe des Spielers.
- Beim Beitreten eine andere Schalfarbe wählen, wenn die eigene vergeben ist
- Fertige Funksprüche und Gesten, Textvarianten für Geschwister. Dazu die acht Rufe, der Zustand des anderen und die Verbindung (`SPIELBUCH.md`, Abschnitt 16).
- Truhenfenster: Umschalt-Klick, Hälfte nehmen, schützen, einräumen, und wer gerade hineingreift
- Tasten selbst belegen ist nach M32 vorgezogen

### M6: Die eigene Figur, erste Fassung
Voraussetzung: F5. Gehört zum Schritt Koop, nicht zum Prototyp. Regeln in `SPIELBUCH.md`, Abschnitt 26.

- Figur aus Teilen: Körper, Kopf, Kleidung, Schal. Jedes Teil macht alle Bewegungen mit.
- Spiegelbild im Boot und Spiegel im Pegelhaus, dieselbe Auswahl: Name, zwölf Köpfe, acht Jacken, Schal mit Farbe, Muster und Art zu wehen
- „So bleiben“ und „Überrasch mich“
- Bilder im PR: alle Köpfe und Jacken nebeneinander in Spielgröße, dazu zwei Figuren zusammen, nass, trocken und nachts. Mit „Daniel entscheidet:“.

### M8: Startbildschirm und Spielstände
Voraussetzung: Verträge aus F8. Regeln in `SPIELBUCH.md`, Abschnitt 15, „Speichern“.

- Startbildschirm mit Titel, drei Spielständen und „Neues Spiel“. Er soll so gut aussehen wie das Spiel. Wer schon spielt, ist mit einem Druck wieder drin.
- Im Pausenmenü verschwinden „Sichern“ und „Laden“. Stattdessen „Zum Startbildschirm“, und klein darunter „Umziehen“ mit der Datei.
- Kurzes, leises Zeichen beim Speichern. Eine klare Meldung, wenn es nicht klappt.

### M9: Kompass und der Grund fürs Absenken
Voraussetzung: Verträge aus F8, Ziele aus K5. Regeln in `SPIELBUCH.md`, Abschnitt 6 und 20.

- Kompassleiste oben, Aufgabe im Pausenmenü auswählen, abschaltbar. Sie darf nichts verdecken.
- Veits erste Funksprüche: Er sitzt fest und bittet klar um Hilfe, in seinem Ton. Der Text der Aufgabe nennt den Grund.
- Dazu die erste Seite aus dem Pegelbuch und Veits Dosen, Fakten in `STORY.md` und `SPIELBUCH-GEHEIM.md`, Abschnitt 1. Beide wurden am 28.12.2026 überarbeitet, bitte neu lesen.
- Veits Gespräch am warmen Stein: der Handschuh und die nächste Seite
- Hebel mit fünf Kerben und Peilnadel im Pegelhaus, beide zum Ansehen. Fehlt dafür ein Objekt in der Karte, beschreibt Mira es für Kodo.
- Probe: Jemand liest nur die Texte der ersten zehn Minuten und sagt in einem Satz, warum man das Meer senkt.

### M7: Titelmelodie und Stimmprobe
Voraussetzung: keine. Daniel hat M7 am 29.12.2026 vorgezogen, es wartet nicht mehr auf M9. Regeln in `SPIELBUCH.md`, Abschnitt 19.

- Drei Entwürfe für die Titelmelodie, aus Code, zum Anhören in einer Datei. Daniel hat am 29.12.2026 „Gute Nacht da oben“ gewählt.
- Die gewählte Melodie in Bruchstücken im Riff, in einem eigenen PR. Daniel hat sie am 29.12.2026 freigegeben.
- Für jede Stimme des Prototyps eine Beschreibung in drei Sätzen: Alter, Klang, Eigenheit. Dazu drei Zeilen aus dem Prototyp als Probe, ohne Spoiler.
- Aufgenommen wird noch nichts.

### M10: Lesbar bei Nacht
Voraussetzung: keine, kann sofort beginnen. **Muss vor dem ersten Kampftest in `main` sein.** Regeln in `SPIELBUCH.md`, Abschnitt 18.

- Figur, Veit, Tiere, Geschosse und begehbare Kanten heben sich bei jedem Licht ab, Umriss zu Hintergrund mindestens 3 zu 1. Ein Test misst das an Bildern: Tag, Nacht, nass, trocken, Höhle, Lampenlicht.
- Die Nacht unter Wasser wird dunkler, die Figur nicht.
- Fels unter dem Boden mit Schichten, Adern und Hohlräumen, kein Fossil zweimal im Bild. In Höhlen zeigt das Bild mehr Raum als Fels. Braucht das die Kamera, beschreibt Mira es für Ferdl.
- Frisch trocken und lange trocken sehen verschieden aus.
- Zum Prüfen eine Attrappe: eine dunkle Krabbe am Boden und ein kleines Geschoss, nachts. Bilder vorher und nachher, mit „Daniel entscheidet:“.

### M11: Geräusche, zweite Fassung
Voraussetzung: M7. Regeln in `SPIELBUCH.md`, Abschnitt 19.

- Zuerst, was man ständig hört: Schritte, Abbauen je Material, Blasen, Atem. Dann Funk, Möwe, Hafen, trockenes Riff.
- Das Absenken nach dem neuen Bogen. Heute bleiben danach rund ein Fünftel von Wind und Wellen und alle Tropfen hörbar. Die Stille wird gemessen: vier Sekunden lang mindestens 12 dB unter dem Hafen.
- Vorrang und Bündeln vieler Töne. Eigener Kanal für Stimmen, der Regler dazu folgt mit der ersten Aufnahme.
- Eine Datei zum Anhören, je Geräusch zuerst alt, dann neu. Mit „Daniel entscheidet:“.

### M12: Die Oberfläche gehört zur Welt
Voraussetzung: M8, M9. Regeln in `SPIELBUCH.md`, Abschnitt 18.

- Zuerst ein Bild von Craften, Pause und Gespräch im neuen Stil, mit „Daniel entscheidet:“. Dann erst der Rest.
- Craften: Gruppen, „Geht jetzt“, Lieblinge und Suche von Anfang an (`SPIELBUCH.md`, Abschnitt 9). Mit 60 erfundenen Rezepten geprüft, nur mit Tastatur bedienbar. Solange man im Suchfeld tippt, bewegt sich die Figur nicht.
- Craften: gewähltes Rezept groß, Fehlendes mit Menge, größere Symbole, mehr Luft dazwischen
- Pause in Bereichen: Weiterspielen, Aufgabe, Einstellungen, Steuerung, Spielstand
- Gespräch: Figuren stehen auseinander und schauen sich an, kleines Bild der Person, größere Schrift
- Jeder Text in der Welt auf dunkler Fläche, auch der Satz beim ersten Tauchgang. Hinweise verdecken weder Luft noch Figur noch Haus.

### M13: Kampf, den man sieht und hört
Voraussetzung: F11, M11. Grafik-Chat. Regeln in `SPIELBUCH.md`, Abschnitt 11, 18 und 19.

- Salzkrabbe, Spuckseestern, Kalkigel: Ruhe, Bewegung, Ankündigung, Angriff, offen, getroffen, gerettet. Je verkrustet, rissig, nass, trocken.
- **Zuerst die Ankündigungen.** Man erkennt jede allein an der Haltung, auch nachts und ohne Ton. Gefahr ist kaltes, helles Weiß.
- Figur mit den drei Waffen, dem Eimer und dem Ausweichen. Jede Waffe hat eine eigene Haltung beim Ausholen.
- Wucht: kurzes Anhalten, Splitter, Rückstoß, Staub. Nichts davon verdeckt den nächsten Angriff.
- Töne für Ausholen, Schwung, Fehlschlag, Treffer je Material, dazu ein Ton je Ankündigung
- Bei kleinen Gegnern nur ein Rhythmus zur Musik
- Zuerst ein kurzer Clip mit einer Krabbe und dem Bootshaken, mit „Daniel entscheidet:“. Dann der Rest.

### M20: Die Eröffnung
Voraussetzung: die Bilder aus M13, die sind in `main`. Grafik-Chat. **Der Kampftest wartet nicht darauf,** und die Kampftöne gehen vor, sobald sie möglich sind. Regeln in `SPIELBUCH.md`, Abschnitt 19 und 20, Vorgehen in `.claude/skills/tiefstand-intro/`.

- Vorlage ist der Film in `docs/entwurf/eroeffnung/`, den Daniel ausgewählt hat. Ablauf, Bildaufbau, Farben und Zeiten gelten. Zimmer, Boot und Meer sollen mindestens so fein werden wie dort.
- Ersetzt die vier Textseiten in `src/ui/intro.ts`. Der Text bleibt wörtlich, wo er steht.
- Läuft im Spiel, nicht als Videodatei: Bildpunkte so groß wie im Spiel, scharf in jeder Fenstergröße, 60 Bilder in 1920 × 1080
- Der letzte Augenblick ist die echte Spielansicht um 16:30 Uhr, ohne Schnitt und ohne Blende. Das Boot im Hafen passt in Größe und Lage dazu. Fertigschauen und Überspringen führen genau einmal dorthin.
- Die Funkstimme bekommt ihren Platz. Bis es eine Aufnahme gibt, läuft das Funkgeräusch.
- Clip im PR, mit „Daniel entscheidet:“

### M14: Bedienung im Kampf
Voraussetzung: F11, M12. Fenster-Chat. Regeln in `SPIELBUCH.md`, Abschnitt 2, 4 und 11.

- Kerze fürs Leben, nur sichtbar, wenn man sie braucht
- Drei Plätze für Nahkampf, Fernwaffe und Hilfsmittel. Man sieht immer, was die linke und was die rechte Maustaste gerade tut.
- Zielen mit der Maus und nur mit Tastatur. Feine Linie für die Flugbahn von Eimer und Harpune.
- Hinweise treten im Kampf zurück. Schwierigkeit in den Einstellungen.
- Texte: neue Dinge, Sätze beim Aufwachen, Veits Bemerkungen zu den ersten Gestrandeten

### M17: Musik über den Tag
Voraussetzung: M13. Grafik-Chat. Regeln in `SPIELBUCH.md`, Abschnitt 19.

- Ein ruhiges Stück für den Morgen und eines für den Abend im Hafen, dazu je eines fürs Riff nass und trocken
- „Lose Planke“ für Steg und Angeln, „Der Pegel sinkt“ für die Tiefe
- Zusammen klingt ungefähr ein Drittel der Zeit Musik, nie zwei Stücke zugleich, nie um 19 Uhr
- Schalter „Musik aus“ neben dem Regler. Test: Ohne Musik fehlt kein Hinweis.
- Datei zum Anhören, mit „Daniel entscheidet:“

### M18: Tasche, Schnellleiste und Daniels Funde
Voraussetzung: M14. Fenster-Chat. **Zwei PRs.** Regeln in `SPIELBUCH.md`, Abschnitt 2, 8 und 11.

**Zuerst, was Daniel am 29.12.2026 beim Spielen aufgefallen ist:**

- „Nicht hier.“ und „Dafür fehlt dir etwas.“ stehen links unten, obwohl man rechts craftet. Beim Craften gehören sie unter den Knopf, in der Welt über die Figur. Statt „Nicht hier.“ steht dort der Grund, etwa „Geht nur im Haus.“
- Der Hinweis „E Schleuse“ steht unter der Figur. Er gehört über das Ding, über die Luftblasen.
- Fährt man in der Rezeptliste über die Nachbarzeile, schneidet sie den hellen Rahmen des gewählten Rezepts ab.
- Wörter: „Geht jetzt“ wird „Sofort craftbar“, „Hast du“ wird „Schon in der Tasche“, „Hast du gerade nicht.“ wird „Keiner in der Tasche.“ Bei Dingen, die man schon hat und nur einmal braucht, steht nicht mehr, was fehlt.
- Lebensbalken über Gegnern nach dem ersten Treffer, ohne Schalter

**Dann die Tasche:** zweiter Reiter neben Craften, Schnellleiste durch Ziehen oder mit Zahlen selbst füllen. Alles auch nur mit Tastatur. Die Belegung gehört zum Spielstand, das Feld dafür kommt nach Regel 4 in den PR.

### M19: Was in der Oberfläche noch fehlt
Voraussetzung: M18, für Bauvorschau und Ruderblatt F15. Regeln in `SPIELBUCH.md`, Abschnitt 7 bis 11, 15 und 17.

- **Fenster-Chat:** Grund neben der Bauvorschau, Rezept anheften, Punkt an Neuem, Wirkung vom Essen mit ablaufendem Ring, Füllstand am Hilfsmittel, Gespräche nachlesen, „Ich stecke fest“
- **Grafik-Chat:** durchscheinendes Bauteil, Zeichen am Rand für Geschosse von außen, Ruderblatt in der Hand mit Haltung, Bild und Ton. Der Moment, in dem es einen Angriff abfängt, muss sich großartig anfühlen.
- Der große Balken für den Boss kommt mit M16.

### M15: Die Karte
Voraussetzung: F14. Fenster-Chat. Regeln in `SPIELBUCH.md`, Abschnitt 6.

- Taste M. Sie zeichnet sich wie mit der Hand, Unbekanntes bleibt weißes Papier.
- Eigene Zeichen, Bündel, Rastplätze, Aufgabe für den Kompass wählen, frühere Wasserstände einblenden
- Versteckte Orte verrät sie nie

### M16: Der Kalkrücken, Bild und Klang
Voraussetzung: F13, M13. Grafik-Chat. Ablauf in `SPIELBUCH-GEHEIM.md`.

- Friedlich unter Wasser und gestrandet an Land: Man soll ihn mögen, bevor man vor ihm steht
- Großer Balken mit Namen und drei Abschnitten
- Drei Abschnitte mit eigener Haltung, eigene Ankündigungen, Bossmusik. Man hört ihn, bevor man ihn sieht.
- Bilder und Clips für Daniel nur vom Beginn des Kampfes, nie von der Wahl am Ende

### M21: Dinge aus Beute, Bild und Bedienung
Voraussetzung: F16

- **Grafik-Chat:** Hangklemme und Prallkeil in der Welt und in der Hand, Abseilen, das Umklappen beim Aufprall, eigene Töne. Man soll ohne Text verstehen, was sie tun.
- **Fenster-Chat:** Am Zeichen der Beute sieht man, ob es ein Stück war oder beide. Die Tasche nennt bei neuer Beute zuerst das Ding, das man daraus gleich bauen kann.

### M22: Tasche und Craften mit mehr Tiefe
Voraussetzung: keine für die Bilder, F17 für den Einbau. Fenster-Chat. Regeln in `SPIELBUCH.md`, Abschnitt 8 und 9.

- **Zuerst nur Bilder, als PR mit „Daniel entscheidet:“.** Tasche und Craften, je einmal am ersten Tag und einmal weit im Spiel, in 1920 × 1080 und 1366 × 768. Das Bild vom späten Spiel zeigt nur Dinge aus dem Riff und Platzhalter ohne Namen, denn Daniel will nicht gespoilert werden.
- Nach Daniels Ja einbauen, dazu Namen und Beschreibungen der neuen Dinge
- **Keine leere Fläche:** Rechts steht immer etwas, das bei einer Entscheidung hilft. Das Fenster wird dafür nicht wieder größer als nötig, Daniel war es schon einmal zu groß.
- Stil bleibt: Pixelschrift, Pegellatte, Bernstein nur für Wichtiges
- Alles geht auch nur mit Tastatur

### M23: Bilder für die neuen Dinge
Voraussetzung: F17. Grafik-Chat.

- Nähtisch, Wände, Tür (offen und zu), Geländer, Laterne, Wegzeichen und Truhe, nass und trocken, bei Tag und Nacht. Dazu Symbole für die Tasche.
- Die Laterne wirft warmes Licht, die Tür hat Gewicht und einen eigenen Ton, die Truhe zeigt ihre Farbe.
- Die eigene Figur groß für die Tasche, mit allem, was sie trägt

### M24: Vor dem großen Absenken, Bild und Klang
Voraussetzung: F18. Regeln in `SPIELBUCH.md`, Abschnitt 6 und 20.

- **Grafik-Chat:** Handrad und Becken in jedem Wasserstand, mit eigenem Geräusch beim Ablaufen, klein und nah statt groß wie an der Schleuse. Der weite Ausblick bleibt der ersten Schleuse vorbehalten.
- **Grafik-Chat:** Merkmale der Tiere, die man schon vor der Entscheidung sieht: eine Kerbe im Panzer, ein heller Arm, ein fehlender Stachel. Am Tümpel erkennt man sie wieder.
- **Fenster-Chat:** Künftige Wasserlinie auf der Karte und in der Welt, dazu ein Schalter
- Bilder für den PR: dasselbe Becken voll und leer, dieselbe Stelle mit Linie und nach dem Absenken

### M25: Kleidung, Bild und Tasche
Voraussetzung: keine für die Bilder, F19 für den Einbau

- **Grafik-Chat:** Mütze, Jacke, Hose und Stiefel aus Segeltuch an der Figur, einzeln und zusammen, in jeder Haltung, nass und trocken. Dazu groß für die Tasche und als Symbole. Jedes Teil muss man in Spielgröße erkennen. Umriss, Lichtkante und Schal bleiben.
- **Fenster-Chat:** Sechs Plätze um die Figur, drei links, drei rechts. „Schultern“ heißt künftig „Brust“. Ein Klick auf einen Platz zeigt, was hineinpasst, auch was man noch craften könnte.
- Namen und Beschreibungen im Ton aus `STORY.md`

### M26: Anzeige im kleinen Fenster
Voraussetzung: keine. Fenster-Chat. Prüfung A-01, A-02, A-03, A-06, F-04, G-09. Alles bei 1280 × 800 nachgestellt.

- **Materialleiste:** höchstens zwei Reihen, zuletzt Verändertes zuerst, der Rest steht in der Tasche. Damit liegt auch der Funkkasten nie mehr darüber.
- „Schlagen“ und „Abbauen“ stehen immer ganz da. Das Schild richtet sich nach dem Wort.
- Bei „Klein“ wird auch die Pixelschrift kleiner oder die Zahl bekommt die glatte Schrift.
- In der Schnellleiste erkennt man das Ding auch bei zweistelliger Menge.
- Tastenschilder mindestens 12 Bildpunkte, Klickflächen größer

Fertig, wenn K15 in allen drei Größen grün ist. Bilder vorher und nachher.
**Daniel testet:** das Fenster auf etwa 1280 × 800 ziehen, viel sammeln, das Funkgerät benutzen.

### M27: Kleine Dinge bei der Bedienung
Voraussetzung: keine. Fenster-Chat. Prüfung A-04, A-05, A-12, A-13, A-15, G-19, G-20.

- **Esc im Gespräch** öffnet die Pause, allein steht dann die Welt. Danach geht das Gespräch an derselben Stelle weiter.
- **„Musik aus“** neben dem Regler anschließen (`switchMusic` gibt es schon), wie im Bild von M17
- **Seite „Steuerung“** nennt jede Taste. Vollbild liegt auf Alt+Enter statt auf F, B tut nichts mehr doppelt.
- **Mit einem Bauteil in der Hand baut der Rechtsklick,** wenn die Vorschau es erlaubt. Benutzen geht dann weiter mit E.
- **Schalter „Wackeln und Blitze aus“** in den Einstellungen, gehört zum Gerät. Die Wirkung macht Ferdl mit F22.
- Nach einem Wechsel des Fensters bleibt das Pausenmenü offen, bis man weiterspielt.
- Überall dieselbe Taste am Knopf zum Schließen, überall dieselbe Schreibweise für Sekunden. Fehlende Zeichen der Pixelschrift ergänzen.

Fertig, wenn jeder Punkt einen Test hat. Spielbuch, Abschnitt 2, im selben PR anpassen.
**Daniel testet:** mitten im Gespräch Esc drücken, Musik ausschalten, neben dem Schachbrett einen Steg bauen.

### M28: Kleine Texte
Voraussetzung: keine. Fenster-Chat. Prüfung A-09, A-10, A-11, C-10.

- „Stufe“ sagt nur der Pegeldienst. In der Oberfläche steht an der Stelle etwas anderes.
- **Eröffnung, von Daniel freigegeben:** statt „fest auf eine Frequenz gestellt“ heißt es „Es stand immer auf derselben Frequenz.“ Sonst ändert sich an der Eröffnung nichts.
- Eine Zeile verspricht, dass sich jemand etwas merkt. Kodo speichert es mit K18, hier kommt die eine Zeile, die darauf antwortet.
- Die drei freien Orte im Riff bekommen je einen kurzen Satz beim Ansehen, nass und trocken verschieden. Kein Hinweis auf die Geschichte.

Fertig, wenn ein Test „Stufe“ in der Oberfläche findet und meldet.
**Daniel testet:** die drei Orte selbst finden.

### M29: Der Grund, den man sieht
Voraussetzung: K13 in `main`. Beide Chats. Prüfung C-01, C-02, C-05, C-06. Vorschläge in `SPOILER_story.md`, S-01.

- Vor dem Ende des ersten Tauchgangs **sieht** man, warum das Meer sinken soll, und kommt nicht hin. Bild vom Grafik-Chat.
- Die naheliegende Frage „Warum tauche ich nicht einfach hin?“ ist im Spiel beantwortet.
- Das große Ziel liegt am Hauptweg statt auf zwei Dingen, die man übersehen kann.
- Was dabei verloren geht, ahnt man, bevor das Fenster zum Bestätigen kommt.

Fertig, wenn jemand, der das Spiel nicht kennt, nach zehn Minuten in einem Satz sagt, warum er das Meer senkt.
**Daniel testet:** den Anfang noch einmal von vorn. Bilder im PR zeigen nichts, was er erst finden soll.

### M30: Ohnmacht, die man versteht
Voraussetzung: keine. Fenster-Chat. Prüfung C-08.

- Vor der ersten Ohnmacht weiß man, dass Funde als Bündel liegen bleiben. Ein kurzer Satz bei der ersten Warnung genügt.
- Nach dem Aufwachen steht, was wo liegt, bis man sich bewegt. Danach findet man es unter „Nachlesen“.
- Das Einschlafen und Aufwachen bekommt ein eigenes Bild statt nur Schwarz, höchstens zwei Sekunden länger als heute.

Fertig, wenn man ohne Nachdenken zum Bündel zurückfindet.
**Daniel testet:** unter Wasser bleiben, bis die Luft ausgeht.

### M31: Bilder und Namen für Kampf und Belohnung
Voraussetzung: keine für die Bilder. Gehört zu F21 und F22.

- **Grafik-Chat:** Zeichen für den Treffer an der Schwachstelle, auch nachts lesbar. Die Stücke und Geräte aus F21 in der Welt, in der Hand und als Symbole. Die Ansagen, die K17 als unklar meldet.
- **Grafik-Chat, Klang:** Eines der neuen Dinge klingt bei Berührung, leise und kurz, auch nass gut zu hören und nie lästig, wenn man öfter daran vorbeigeht. Welches, steht in #198 unter „Spoiler“, Abschnitt „Ton“. F21 schließt es an.
- **Fenster-Chat:** Namen und Beschreibungen dazu, der Tipp nach drei Niederlagen
- Bilder der Belohnung stehen im PR nur unter „Spoiler“.

Fertig, wenn F21 und F22 keine Ersatzbilder mehr brauchen.
**Daniel testet:** mit F21 und F22.

### M36: Reste aus den Reviews, Grafik-Chat
Voraussetzung: keine. Zwei kleine PRs.

- **Töne für die übrigen neuen Dinge aus F21.** Welche und mit welchem Ereignis, steht in #206 unter „Spoiler“, „Für Mira“. Zuerst der dort als am wichtigsten genannte. Man hört, was passiert ist, auch wenn man gerade nicht hinsieht. Den Anschluss in `src/audio/` macht Mira gleich selbst.
- **Zwei Dinge sind noch einfarbige Kisten.** Sie bekommen richtige Bilder, nass und trocken, bei Tag und Nacht. Welche, steht in #206 unter „Spoiler“.
- **Die Ansagen, die Kodo mit K22 als unklar meldet,** sobald die Liste da ist
- Kommentar in `src/audio/music/conductor.ts` richtigstellen: Der erste Pegeldienst kommt nach rund acht Minuten.

Fertig, wenn kein Ereignis aus F21 mehr stumm ist, oder im PR steht, warum es stumm bleiben soll.
**Daniel testet:** nach dem Kampf im östlichen Riff alles Neue ausprobieren und hinhören.

### M37: Reste aus den Reviews, Fenster-Chat
Voraussetzung: keine. Ein kleiner PR.

- **„Wackeln und Blitze aus“ gilt überall:** auch für Peilung, Funk, Kompass und Karte. Stellt man es im Betriebssystem während des Spiels um, wirkt es sofort und nicht erst nach dem Neuladen.
- Am Kielbogen sieht der Rechtsklick auch dann etwas an, wenn man auf das Bild neben seinem Feld zeigt und Treibholz daneben liegt.
- Das Selbstbild in der Tasche zeigt auch, was an der Waffe befestigt ist (`PlayerLook.fitted`, aus #198).
- **Der Tipp nach drei Niederlagen:** Die Antwort, die zum letzten Versuch passt, steht oben.

Fertig, wenn jeder Punkt einen Test hat.
**Daniel testet:** den Schalter in den Einstellungen umlegen und Kompass und Funkgerät ansehen.

### M38: Zeichen auf der Karte, dunkel bis zur Eröffnung
Voraussetzung: #216 in `main`. Fenster-Chat. Ein kleiner PR, zuerst. Regeln in `SPIELBUCH.md`, Abschnitt 2 und 6.

- **Die Maus ist auf der Karte eine Hand.** Ziehen und Klicken ohne gewähltes Zeichen setzt nie etwas, und an der Maus klebt kein Bild.
- Erst wer ein Zeichen wählt, sieht es blass an der Maus. Der nächste Klick setzt es, danach ist die Hand leer. Umschalt behält es.
- Wer mit gewähltem Zeichen zieht, verschiebt die Karte. Gesetzte Zeichen lassen sich verschieben.
- Die Hinweise am unteren Rand sagen, was die Maus gerade tut.
- **Neues Spiel:** Vor der Eröffnung sieht man kurz den Hafen. Die Welt ist fertig gemalt, bevor das erste Bild des Films da ist, und der wartende Film ist durchsichtig, solange noch geladen wird (`src/ui/intro.ts`, `story.css`, `.intro.waiting`). Es bleibt durchgehend dunkel, bis der Film läuft. Auch der helle Ladebildschirm davor wird dunkel, wenn danach die Eröffnung kommt. Beim Laden eines Spielstands bleibt alles, wie es ist.

Fertig, wenn ein Test hundertmal kurz und lang zieht und dabei kein Zeichen entsteht, und ein Mitschnitt vom Start kein Bild vom Hafen vor dem Film zeigt, auch auf einem langsamen Rechner.
**Daniel testet:** Karte auf, hin und her ziehen, ein Zeichen setzen und umsetzen. Dann ein neues Spiel beginnen.

### M39: Tasche, Werkplatz und Schmieden, zuerst als Bild
Voraussetzung: keine. Beide Chats, je ein PR. **Nur Bilder, mit „Daniel entscheidet:“.** Regeln in `SPIELBUCH.md`, Abschnitt 8 und 9. Vergleiche in `docs/pruefung/2027-01-01/notizen/runde-1/inventar_crafting_itemtexte.md`.

- **Vorher selbst nachsehen,** wie Hytale, Vintage Story, Starbound, Terraria und Core Keeper das zeigen. Die ersten beiden hat Daniel selbst genannt. Im PR steht kurz, was wir übernehmen und was nicht. Nichts nachzeichnen.
- **Fenster-Chat,** in 1920 × 1080, zwei davon auch in 1280 × 800: **Tasche** mit Fächern, Figur und Schnellleiste beim Ziehen, **Craften an der Werkbank** mit Stufe und Ausbau, **Truhe neben der Tasche**. Von der Tasche zwei Fassungen zur Wahl, die sich wirklich unterscheiden.
- **Groß genug:** Das Fenster darf die Mitte einnehmen. Es soll sich nach einem richtigen Inventar anfühlen, nicht nach einer Liste am Rand.
- **Grafik-Chat:** das **Schmieden** als Bildfolge oder kurzer Clip, von der Glut bis zum letzten Schlag, in der Welt und nicht in einem Fenster, wenn das gut zu lesen ist. Dazu Werkbank und Esse in ihren Stufen und ein Stimmungsbild der Kalkhöhlen, nass und trocken.

**Daniel testet:** Bilder ansehen und eine Fassung wählen.

### M40: Tasche, Werkplätze und Schmieden, Einbau
Voraussetzung: Daniels Ja zu M39. Für die Tasche F27, für die Werkplätze F28, für das Schmieden F29. Fenster-Chat, drei PRs in dieser Reihenfolge.

- **Tasche und Truhe:** ziehen, stapeln, tauschen, teilen, Umschalt-Klick, Doppelklick, Sortieren, Stern. Alles geht auch nur mit Tastatur. Man spürt das Ablegen: kurzer Ton, das Fach gibt leicht nach. Ein Platz an der Figur leuchtet, wenn etwas passt.
- **Craften und Werkplätze:** E am Werkplatz öffnet sein Craften. Ausbau mit Preis und dem, was er öffnet. Hinweis beim Lernen eines Rezepts, Schattenriss mit dem Weg dorthin.
- **Schmieden:** Bedienung mit Maus oder nur mit Tastatur, der Schalter in den Einstellungen
- Namen und Beschreibungen der neuen Dinge aus K24

Fertig, wenn der Bildschirmtest grün ist und man ohne Erklärung eine Mütze anzieht.
**Daniel testet:** Tasche umräumen, Kleidung anziehen, eine Werkbank woanders hinstellen.

### M41: Werkplätze, Kalkhöhlen und neue Dinge, Bild und Ton
Voraussetzung: Daniels Ja zu M39, die Verträge aus F27, K23. Grafik-Chat, zwei bis drei PRs.

- **Werkbank und Esse** zum Hinstellen, je Stufe ein eigenes Aussehen, in Benutzung bewegt, jeder mit eigenem Ton
- **Schmieden:** Glut, Funken, der Klang eines guten und eines schlechten Schlags. Das soll man gern noch einmal machen.
- **Kalkhöhlen:** eigener Fels, Adern, Licht, Echo. Nass und trocken. Man erkennt auf einen Blick, was sich abbauen lässt.
- Bilder für die neuen Dinge aus Runde 1, in der Welt, in der Hand, an der Figur und als Symbol. Seesack und Gürtellaterne sieht man an der Figur, aufgewertete und gut gelungene Stücke an einer Kleinigkeit.

**Daniel testet:** mit dem Probestück.

### M32: Tasten selbst belegen
Voraussetzung: M27. Fenster-Chat. **Vorgezogen aus M5.** Prüfung F-01, F-02. Zwei PRs.

- **Zuerst** eine einzige Tabelle: Aktion, Taste, angezeigter Name. Alle Abfragen und alle Schilder lesen daraus. Am Spiel ändert sich dabei nichts.
- **Dann** eine Seite im Pausenmenü zum Umlegen, mit Warnung bei doppelter Belegung und „Zurücksetzen“. Gehört zum Gerät, nicht zum Spielstand.
- So bauen, dass ein Gamepad später nur eine weitere Spalte ist

Fertig, wenn außerhalb der Tabelle keine Taste mehr fest im Code steht.
**Daniel testet:** Springen auf eine andere Taste legen, die Schilder ziehen mit.

### M33: Startbildschirm und Fehlerbild
Voraussetzung: für das Fehlerbild F23. Fenster-Chat. Prüfung G-02, G-04, G-13.

- Am Startbildschirm: Einstellungen (dieselben wie in der Pause), Mitwirkende, Versionsnummer. „Beenden“ kommt erst mit der Hülle für Steam.
- Der Bildschirm zu F23, im Ton des Spiels
- Lebenszahl an der Kerze, in den Einstellungen zuschaltbar

Fertig, wenn man die Lautstärke ändern kann, bevor das Spiel beginnt.
**Daniel testet:** Musik am Startbildschirm leiser stellen.

### M35: Bilder und Klang der Gefahren unter Wasser
Voraussetzung: Daniels Test des Riffs. Grafik-Chat, Texte vom Fenster-Chat. Gehört zu F25.

- Jede Gefahr hat eine eigene Form, Bewegung und einen eigenen Ton als Ankündigung, lesbar auch nachts.
- Verlorene Luft sieht man an den Blasen neben der Figur.

Fertig, wenn man jede Gefahr im Standbild erkennt.
**Daniel testet:** mit F25.

### M34: Klang der Oberfläche
Voraussetzung: M17 in `main`. Grafik-Chat. Prüfung G-11, G-12.

- Leise Töne für Auswählen, Öffnen, Schließen und „geht nicht“. Holz, Papier und Messing, kein Piepsen.
- Lautheit aller Szenen einmal messen und im PR nennen
- **Funk:** nie zwei Sprüche zugleich, nie mitten in der Gefahr, der wichtigere zuerst. Die Regel kommt ins Spielbuch, Abschnitt 19.
- Datei zum Anhören, mit „Daniel entscheidet:“

Fertig, wenn kein Fenster mehr stumm aufgeht und ein Test zeigt, dass nie zwei Funksprüche zugleich laufen.
**Daniel testet:** die Datei anhören, dann Tasche und Craften einmal durchklicken.

## Kodo

### K1: Inhalte des Riffs
Voraussetzung: F1b

- Karte des Riffs als Daten, nass und trocken interessant, mit Hafen, Schleuse und Fundort der Stimme
- Frei erkundbar nach „Offene Welt“ in `KONZEPT.md`: zu beiden Seiten des Hafens, zwei Wege zur Schleuse, mindestens drei Orte, die niemand ankündigt. Im Prototyp noch ganz von Hand gebaut.
- Rund 6 Materialien und 6 Rezepte. Mindestens ein Material gibt es nur nass, eines nur trocken.
- Nebenquests „Herr Direktor“ (erster Umzug) und „Ein Zug pro Tag“ (gültige erste Züge) als Daten
- Eine warme Stelle im trockenen Riff, die niemand erklärt
- Zielzeit 20 bis 25 Minuten, Rechnung im PR

### K2: Prüfungen
Voraussetzung: F1b

- Alle Inhaltsdateien werden gegen ihr Format geprüft
- Test: Kein Pflichtmaterial wird durch das Absenken unerreichbar, der Prototyp ist aus jedem Zustand abschließbar
- Test: Keine Quest hängt, wenn man die Schleuse früher öffnet
- Simulation für Luftvorrat, Wege und Materialmengen

### K3: Gesamttest
Voraussetzung: F4, M4, K1, K2

- Automatischer Durchlauf im Browser, im PC-Format mit Maus und im Handyformat: starten, sammeln, Schleuse öffnen, neu laden
- Fehlerliste als Issues, je Issue ein Besitzer
- Kurze Testanleitung für Daniel

### K5: Nachbesserungen aus Daniels Test
Voraussetzung: für die Ziele die Verträge aus F8

- Ein Tag dauert 12 Minuten, in `content/spielwerte.json`. Luft, Quests und der Pegeldienst passen weiter dazu.
- Ziel für jeden Questschritt, der einen Ort hat. Verstecktes bekommt nur eine Gegend.
- Hebel und Peilnadel als Objekte im Pegelhaus
- Test: Jeder Questschritt hat ein Ziel oder einen Grund zu warten. Kein Ziel verrät einen versteckten Ort.
- Browserdurchlauf aus K3 an Startbildschirm und Spielstände anpassen, sobald M8 in `main` ist

### K6: Kleine Lücken im Riff
Voraussetzung: K5, M9

- Eine brüchige Kalkrippe am kürzeren Weg zur Schleuse, die nur die Spitzhacke bricht. Das Aussehen macht Mira mit M10. Zwei Kalk liegen lose davor, der andere Weg bleibt frei.
- Prüfen, dass Veit nach dem Absenken neben dem warmen Stein steht und seine Seite dort hergibt

### K7: Kampf in Zahlen
Voraussetzung: F11. **Ohne Grafik, gleich zu Beginn.**

- Waffen, Schöpfeimer, drei Gegner, Beute, Salz, Küche und Algensuppe als Daten, Startwerte aus `SPIELBUCH.md`, Abschnitt 8 bis 11
- **Probe:** jede Waffe gegen jeden Gegner, auch voll verbessert und mit Essen. Kleine dauern 3 bis 7 Sekunden. Keine Waffe ist überall die beste, keine ist nutzlos. Ist Wasser dabei, geht es schneller als mit dem Hammer. Muss man es holen, ist der Hammer schneller.
- **Test für die Materialkette:** Jedes Rezept ist baubar, bevor man es braucht. Jede Beute hat einen Zweck. Was es im Riff noch nicht gibt, steht als Ausnahme mit Grund dabei.

### K8: Gestrandete im Kalkgebirge
Voraussetzung: K7, F12

- Die sechs Lagen für den Übungsraum
- Gegner auf der Karte des trockenen Riffs. **Der erste verkrustete steht neben einem Restsee mit losem Randstein,** und niemand erklärt es. Wasser höchstens 40 Felder entfernt. Neben Veit und am Hafen bleibt es ruhig.
- Man kommt auch ohne einen einzigen Kampf bis zu Veit und zur nächsten Schleuse.
- Automatischer Durchlauf durch alle sechs Lagen, danach Zahlen abstimmen. Kurze Testanleitung für Daniel.

### K9: Arena und Abschluss
Voraussetzung: F13

- Arena auf der Karte, Rastplatz davor, Beute und Rezepte für beide Wege, gleich viel wert
- Test: Der Boss ist mit der einfachsten Ausrüstung schaffbar, beide Wahlen lassen sich abschließen, keine sperrt den Weg. Neu laden in jedem Abschnitt.
- Testanleitung für Daniel ohne Spoiler

### K10: Ruderblatt und Checkliste
Voraussetzung: F15 für das Ruderblatt, die Checkliste sofort

- Ruderblatt mit Zahlen, Fundort im Kielbogen, nass und trocken erreichbar. In der Probe hat es mindestens eine Lage, in der es die beste Wahl ist.
- Test für Funde: Jede Waffe, die man findet, bleibt nach jeder Schleuse erreichbar.
- Test für Strecken: Es bleiben immer mindestens 8 Sekunden Luft übrig.
- `CHECKLISTE.md` durchgehen und den Stand eintragen. Danach vor jeder Freigabe durch Daniel.

### K11: Beute in Zahlen
Voraussetzung: F16 für die Dinge, die Daten sofort nach Daniels Freigabe der sechs Lagen

- Beute, Bonus und Preise nach `SPIELBUCH.md`, Abschnitt 8 und 9, als Daten
- Tests, je einmal allein und zu zweit, mit leerem Lager: Nach der ersten Begegnung lässt sich etwas Neues bauen. Kein Gegenstand verlangt mehr als drei Begegnungen. Wer nur rettet, bekommt alles, was man durch Kämpfen bekommt.
- Eine siebte Lage im Übungsraum: Krabbe mit Hangklemme am Hang, Igel mit Prallkeil auf offenem Boden

### K12: Mehr Rezepte im Riff
Voraussetzung: keine für die Daten, F17 für die Prüfung im Spiel. Regeln in `SPIELBUCH.md`, Abschnitt 8 und 9.

- Rezepte für die Dinge aus F17 und den Nähtisch, Preise nach dem Spielbuch. Rund 21 Rezepte sind dann im Riff craftbar.
- **Jedes neue Ding braucht einen Grund im Riff:** eine Stelle, an der es hilft, und wer es baut, soll das merken. Was keinen hat, meldet Kodo im PR, statt es trotzdem einzubauen.
- Mengen im Riff nachrechnen, damit der Hauptweg zur Schleuse nicht knapper wird. Allein und zu zweit.
- Der Test für die Materialkette gilt auch für die neuen Rezepte

### K13: Vor dem großen Absenken, Inhalt
Voraussetzung: K9 in `main`, F18

- Platz für Eddas Becken am Hafen, dazu was darin auftaucht. **In Minute 5 bis 8 soll es leer sein,** ohne dass jemand gedrängt wird.
- Zuerst schwimmt man hindurch, danach geht man denselben Weg zu Fuß
- Darin strandet ein kleines, harmloses Tier. Es ist noch kein Gegner. Den ersten Gegner trifft man weiter erst nach dem großen Absenken.
- Im Riff mindestens drei Stellen, an denen Vorbereitung unter Wasser danach spürbar hilft: ein Steg, eine Leiter, eine Mulde. Wer nichts vorbereitet hat, kommt trotzdem überall hin, nur umständlicher.
- **Frage an Daniels Test:** Dreht man anders am Rad, wenn man die Linie gesehen hat? Kann man danach zeigen, was die Vorbereitung gebracht hat?

### K14: Kleidung in Zahlen
Voraussetzung: keine für die Daten, F19 für die Prüfung im Spiel

- Schutz, Wirkung und Preis für die vier Teile des Segeltuchzeugs, dazu die Stoffmengen im Riff nachrechnen, allein und zu zweit
- Probe: Der Kampf im Riff bleibt mit vollem Segeltuchzeug spannend. Die Zeitfenster der Übungslagen gelten weiter ohne Kleidung.
- Zu jedem Teil eine Stelle oder Lage im Riff, an der man seine Wirkung merkt. Findet sich keine, schlägt Kodo eine andere Wirkung vor.

### K15: Der Test, der hinschaut
Voraussetzung: keine. Prüfung A-07. Vorlagen in `docs/pruefung/2027-01-01/belege/ui-skripte/`.

- Startet das gebaute Spiel in einem Browser bei 1280 × 800, 1366 × 768 und 1920 × 1080, in allen drei Größen der Anzeige. Öffnet Tasche, Craften, Truhe, Karte, Pause und Gespräch, mit voller Tasche.
- Meldet abgeschnittene Wörter und Kästen, die übereinanderliegen
- Läuft auch auf dem eigenen Rechner mit einem Befehl. Den Schritt im CI macht Ferdl mit F20.

Fertig, wenn er am Stand vor M26 die Fehler A-01 bis A-03 findet und danach grün ist.
**Daniel testet:** nichts.

### K16: Jeder Stoff hat eine Quelle und einen Zweck
Voraussetzung: keine. Prüfung B-05, B-06, B-07. Regeln in `SPIELBUCH.md`, Abschnitt 8.

- **Nachwachsen einschalten:** Pflanzen nach 2 Tagen, Treibgut und Vorkommen nach 3. Der Kern kann es schon, in den Kacheln fehlt die Zahl. Lose Funde, die man nur aufhebt, mit Ferdl klären, falls dafür etwas fehlt.
- **Zwei Tests:** Jede Zutat hat eine Quelle im Spiel. Jeder Stoff steckt in mindestens einem Rezept. Eine Ausnahme braucht einen Grund und die Nummer der Aufgabe, mit der sie wegfällt.
- **Korallenbruch und Salz** haben je nur eine Verwendung. Mindestens eine weitere im Riff vorschlagen, die einen Grund hat. Kein Rezept nur für die Zahl.

Fertig, wenn die Mengen im Riff allein und zu zweit auch nach fünf Tagen stimmen und der Weg zur Schleuse nicht leichter wird als geplant.
**Daniel testet:** Algen ernten, zweimal schlafen, nachsehen.

### K17: Den Kampf nachrechnen
Voraussetzung: K9 und K10 in `main`. Prüfung D-02, D-03, D-04, D-08, D-09, D-13. Einzelheiten in `SPOILER_kampf.md`.

- **Erst messen, dann ändern.** Die Prüfung hat nicht gespielt, und Daniel hat sich der Kampf gut angefühlt. Geändert wird nur, was ein Test belegt.
- Ist Ausweichen auf „Normal“ besser als Durchhauen? Hat jede der drei Waffen eine Lage, in der sie die beste ist?
- **Kalkrücken:** Jede Ansage hat eine Antwort, die man lernen kann. Nach den höheren Leben aus K9 neu rechnen, auch ob ein Abschnitt zur Geduldsprobe wird. Fünf Minuten sollen aus dem Ablauf kommen und nicht aus der Lebenszahl.
- Kein Doppeltreffer aus einer Ansage, die Zahl dazu für F22
- Veraltete Werte im Übungsraum bereinigen

Fertig, wenn zu jeder der vier Fragen ein Test steht und im PR, was geändert wurde und was nicht.
**Daniel testet:** mit F21 und F22 das ganze Riff.

### K22: Reste aus K17
Voraussetzung: keine. Ein kleiner PR.

- **Welche Ansagen sind unklar?** M31 wartet auf diese Liste, in #201 steht dazu nichts. Je Ansage von Gestrandeten und Kalkrücken: wie lange man sie sieht, wie lange die Antwort braucht, ob sie sich ohne Ton und bei Nacht von den anderen unterscheidet. Ist alles klar, steht genau das im PR. Alles zum Boss nur unter „Spoiler“.
- **Lage 4 und Lage 1** (Hinweis von Ferdl in #201): In Lage 4 kostet Ausweichen gleich viel wie Durchhauen, in Lage 1 noch zwei Treffer. Liegt das an der Spielweise der Probe, oder lässt der Gegner aus der Nähe zu wenig Zeit? Geändert wird nur, was ein Test belegt.

Fertig, wenn die Liste im PR steht und zu beiden Lagen eine Antwort.
**Daniel testet:** nichts Eigenes, das gehört zum Test des Riffs.

### K23: Der Fahrplan, in Zahlen
Voraussetzung: keine. **Zuerst nur der Plan, als PR.** Regeln in `SPIELBUCH.md`, Abschnitt 6, 8 und 9.

- **Runde 1 genau:** die zwölf bis fünfzehn neuen Dinge, je mit Zweck in einem Satz, Werkplatz und Stufe, Zutaten, Weg zum Rezept und ungefährer Spielminute. Dazu die neuen Preise der heutigen Dinge, was die Kisten künftig geben, Fächer und Stapel.
- **Skizze der Kalkhöhlen:** Lage, Eingänge, nass und trocken, Adern, Bauplan, und was einen dort hinzieht
- **Der Rest grob:** die übrigen Orte und die Liste bis rund 80 Dinge, als Vorschlag für Runde 2
- So geschrieben, dass Daniel es am Handy lesen kann. Was Geschichte oder Boss verrät, nur unter „Spoiler“.

Fertig, wenn ein Skript in `tools/` ausrechnet, was man nach 10, 20, 30 und 45 Minuten haben kann, nie mehr als sechs Rezepte auf einmal dazukommen und die Schleuse auch ohne Höhle, Bauplan und Esse zu schaffen ist.
**Daniel testet:** nichts, er liest die Liste im PR.

### K24: Kalkhöhlen und neue Dinge, Runde 1
Voraussetzung: K23 geprüft, die Verträge aus F27, für Rezepte und Werkplätze F28. Zwei PRs: erst die Karte, dann Dinge und Preise.

- **Kalkhöhlen** als eigener Kartenteil unter der Mitte des Riffs. Bestehendes verrutscht nicht, `joinSections` kann Teile nach unten anfügen.
- Dinge, Rezepte, Werkplatzstufen, Bauplan und Fundstellen nach K23. Die heutigen Kisten geben weniger.
- Der Test für die Materialkette rechnet die neuen Wege mit, auch mit alten Spielständen.

**Daniel testet:** mit dem Probestück.

### K25: Das ganze Riff nachgespielt
Voraussetzung: Runde 2

- Ein Testspieler spielt das Riff von vorne auf der echten Karte, einmal zügig und einmal gemütlich. Er schreibt mit, wann was dazukommt, wie oft die Tasche voll ist und wie lange man sammelt statt zu entdecken.
- Ziel: rund zwei Stunden, nie länger als zehn Minuten ohne etwas Neues, nie mehr als sechs Rezepte auf einmal
- Nachgebessert wird nur in Zahlen und Fundstellen.

**Daniel testet:** das ganze Riff von vorne, mit neuem Spielstand.

### K26: Das Probestück nachgespielt
Voraussetzung: F29, K24, M40, M41.

- Ein Testspieler spielt von einem neuen Spiel an rund 45 Minuten, bis er geschmiedet und die Kalkhöhlen gesehen hat. Er schreibt mit wie in K25.
- Ziel: Die Tasche ist nach rund 20 Minuten draußen voll. Alle paar Minuten kommt etwas Neues. Nach zehn Minuten hat man weder alle Waffen noch die ganze Kleidung.
- Einmal von Hand im Browser, mit Maus und Tastatur, in 1920 × 1080 und 1280 × 800
- Eine kurze Testanleitung für Daniel in `tests/`, ohne Spoiler

**Daniel testet:** das Probestück, mit neuem Spielstand. Die Fragen an ihn stehen im Entwurf.

### K18: Kleine Daten und Dokumente
Voraussetzung: K10 in `main`. Prüfung A-11, A-14.

- Die Entscheidung speichern, von der eine Zeile behauptet, dass sie gemerkt wird. Den Satz dazu schreibt Mira mit M28.
- `tests/prototyp-testanleitung.md` auf den heutigen Anfang bringen, den Knopf „An Land gehen“ gibt es nicht mehr
- `CHECKLISTE.md` mit dem Spiel vergleichen, soweit K10 es nicht schon getan hat

Fertig, wenn die Anleitung von Anfang bis Ende so abläuft, wie sie dasteht.
**Daniel testet:** nichts.

### K19: Texte prüfen lassen
Voraussetzung: keine. Prüfung G-10, H-02.

- Eine Prüfung in `tools/`, die im CI läuft: höchstens 40 Zeichen je Zeile und zwei Zeilen zugleich beim Funk, „Stufe“ nur beim Pegeldienst, keine unbekannten Platzhalter
- Längere Sprüche werden zuerst nur gemeldet. Mira teilt sie auf, erst dann wird der Test streng.
- Wörterliste und Ton kommen später dazu, das hängt an ENT-09.

Fertig, wenn eine absichtlich zu lange Zeile den Test rot macht.
**Daniel testet:** nichts.

### K20: Die erste Viertelstunde messen
Voraussetzung: K13, F20, für den Aufgabentitel M29. Prüfung C-05, C-09.

- Ein automatischer Durchlauf nennt, wann was geschieht: erster Tauchgang, Becken, Pegeldienst, Grund, erster Bau, Absenken. Der Bericht steht im PR.
- **Zielmaß:** alles davon in den ersten 90 bis 120 Minuten, die erste Viertelstunde trägt für sich allein
- Mit M29: Die Aufgabe heißt erst „Die Schleuse reparieren“, wenn man weiß, warum
- Ein Bogen mit fünf Fragen für Menschen, die das Spiel nicht kennen (L-01). Daniel sucht sie aus.

Fertig, wenn die Zeiten gemessen sind und im Spielbuch, Abschnitt 20, stehen.
**Daniel testet:** mit jemandem, der das Spiel nicht kennt. Zuschauen und nichts sagen.

### K21: Gefahren unter Wasser verteilen
Voraussetzung: Daniels Test des Riffs. Gehört zu F25.

- Werte und Orte im Riff. Jede Gefahr steht an einem Umweg, hinter dem etwas liegt, nie am Hauptweg.
- Die Luft reicht mit Fehler noch immer zurück, wie in `SPIELBUCH.md`, Abschnitt 3, verlangt.

Fertig, wenn der Streckentest mit Gefahren grün ist.
**Daniel testet:** mit F25.

### K4: Koop-Prüfung
Voraussetzung: F5

- Automatischer Durchlauf mit zwei Browsern: beitreten, gemeinsam absenken, trennen, wiederkommen
- Dasselbe mit 150 ms Verzögerung und Paketverlust
- Test: Beide Spieler sehen denselben Weltzustand, nichts lässt sich verdoppeln
- Verbindung an 20 heiklen Stellen kappen, beim Werfen, Ziehen, Abstimmen und Absenken. Danach fehlt nichts, und nichts ist doppelt.
- Test: Jede erlaubte Zusammenstellung lässt sich zeichnen, speichern und laden. Unbekannte Teile werden zur Vorgabe. Gleiche Schalfarben kommen nie vor, auch nicht bei gleichzeitigem Beitritt.
- Balancing für zwei: Persönliche Ausrüstung ist für beide herstellbar, nichts verlangt zwei Spieler

## Vorgemerkt, noch ohne Termin

- Gamepad (Mira, Ferdl), baut auf M32 auf, wartet auf ENT-22
- Höhlen und Vorkommen aus dem Startwert der Welt (Ferdl, Kodo). Termin: vor Stufe 2, nach dem Leben im Hafen
- Dateischicht für Spielstände und Mindestgröße des Fensters (Ferdl), nach F24
- Mit Schritt 4: Waffen verbessern, zweite Stufe (`SPIELBUCH.md`, Abschnitt 11). Die erste ist mit F29 vorgezogen. Spätestens mit Stufe 2 das Fenster, in dem man nachlernt, was ein Boss sonst gebracht hätte. Der Kern dafür ist seit F21 da (Ferdl, Mira).
- Aus der Prüfung mit Schritt 4: eigene Tätigkeiten der zwei gebauten Nebenquests (E-05), fehlende Zwischenteile gleich mitcraften (G-17)
