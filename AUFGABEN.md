# Aufgaben für den Prototyp

Ziel: ein Riff, eine Schleuse, eine Stimme. Zuerst allein, dann zu zweit. Regeln stehen in `AGENTS.md`, Inhalt in `KONZEPT.md`, Geschichte in `STORY.md`.

## Reihenfolge

1. **Ferdl allein:** F1. Bis das in `main` ist, starten Mira und Kodo nicht.
2. **Alle parallel:** F2 bis F3, M1 bis M3, K1 bis K2
3. **Zusammenführen:** F4, M4, K3
4. **Daniel testet am Handy** und gibt frei oder schickt Feedback
5. **Koop:** F5, dann M5 und K4
6. **Daniel testet zu zweit** und gibt frei. Danach wird Stufe 2 geplant.

## Startaufträge

**Ferdl (Claude Code, Konto 1)**

> Du bist Ferdl. Lies AGENTS.md, KONZEPT.md, STORY.md und AUFGABEN.md. Erledige F1 und öffne einen Pull Request. Danach stopp.

**Mira (Claude Code, Konto 2), erst wenn F1 gemerged ist**

> Du bist Mira. Lies AGENTS.md, KONZEPT.md, STORY.md und AUFGABEN.md. Erledige M1 und öffne einen Pull Request. Danach stopp.

**Kodo (Codex), erst wenn F1 gemerged ist**

> Du bist Kodo. Lies AGENTS.md, KONZEPT.md, STORY.md und AUFGABEN.md. Erledige K1 und öffne einen Pull Request. Danach stopp.

Für jede weitere Aufgabe denselben Text mit der nächsten Nummer verwenden. Review: „Du bist Kodo. Prüfe PR #… nach AGENTS.md und schreib das Review als Kommentar.“

## Ferdl

### F1: Grundgerüst
Voraussetzung: keine

- Projekt mit TypeScript, Phaser, Vite, Vitest und Lint, Ordner nach `AGENTS.md`
- CI bei jedem PR: Build, Lint, Tests
- Veröffentlichung von `main` über GitHub Pages (Repo ist öffentlich), damit Daniel über einen Link testen kann
- `src/contracts/`: Typen für Welt und Felder, Pegel, Tageszeit, Spielerliste, Inventar, Befehle mit Spieler-ID, Quests, Dialoge, gemerkte Entscheidungen, Spielstand (mit Versionsnummer) sowie Ereignisse wie „Pegel sinkt“, „Material gesammelt“, „Funkspruch“
- Simulationskern nach „Koop von Anfang an mitdenken“ in `AGENTS.md`. Ein Test bewegt zwei Spieler in einer Welt, ohne Browser. Netzwerkcode kommt noch keiner.
- Formate für die Dateien in `content/` samt je einem Beispiel
- Kleine Testszene: Figur steht auf Kacheln, Tastatur bewegt sie

Fertig, wenn Mira und Kodo nur gegen `src/contracts/` arbeiten können, ohne auf weiteren Code von Ferdl zu warten.

### F2: Welt und Bewegung
Voraussetzung: F1

- Karte aus `content/` laden, nur sichtbare Bereiche zeichnen
- Laufen, Springen, Klettern, Tauchen mit Luftvorrat. Steuerung verzeiht: Sprung kurz nach der Kante und kurz vor der Landung zählt noch.
- Abbauen und Bauen im groben Raster

### F3: Sinkendes Meer
Voraussetzung: F1

- Pegelregel aus `KONZEPT.md` in `src/core/`, mit Restseen, vollständig getestet
- Tageszeit mit festem Zeitpunkt 19 Uhr
- Absenken läuft sichtbar und ohne Ladepause in der laufenden Welt

### F4: Speichern und Leistung
Voraussetzung: F2, F3

- Automatisch speichern, bei App-Wechsel pausieren, Export und Import
- Bildrate am Handy messen und Ergebnis im PR nennen

### F5: Koop
Voraussetzung: Daniels Freigabe des Prototyps

- Server in `server/` mit demselben Kern, als Docker-Container mit Anleitung für Daniels eigenen Server, verschlüsselte Verbindung hinter Reverse Proxy
- Raumcode, Ein- und Aussteigen, Wiederverbinden, Welt auf dem Server speichern
- Eigene Figur reagiert sofort, auch bei 150 ms Verzögerung
- Hebel braucht beide Spieler, Luft teilen

## Mira

### M1: Steuerung und Anzeige
Voraussetzung: F1

- Daumenstick, Aktionstasten, Tastatur, alle über dieselben Eingabetypen
- Anzeige für Luft, Pegel und Inventar, dazu Fenster für Craften und Bauen
- Hinweis zum Drehen ins Querformat

### M2: Aussehen und Klang
Voraussetzung: F1

- Zuerst ein einziges Bild des Riffs als Stilprobe im PR. Erst wenn Daniel zustimmt, folgt der Rest.
- Kacheln, Figur mit Animationen, Hafen und Schleuse aus Code erzeugt
- Licht durchs Wasser, Nebel, Hintergrundebenen, Partikel
- Zwei Paletten für das Riff: nass und trocken, mit Übergang beim Absenken
- Klang für Wasser, Wind und Funkrauschen

### M3: Stimmen und Texte
Voraussetzung: F1

- Funkgerät im Hafen, Text erscheint verrauscht
- Der Anfang und der Pegeldienst um 19 Uhr
- Veits Funksprüche vor, während und nach dem Absenken in `content/texte/`. Der Fundort muss sich daraus erschließen lassen.
- Texte für „Herr Direktor“ und „Ein Zug pro Tag“, Beschreibungen aller Gegenstände

### M4: Der große Moment
Voraussetzung: F3, M2, M3

- Absenken inszenieren: Klang, Licht, Kamera, Reaktion der Stimme
- Erste zwei Minuten so führen, dass man ohne Anleitung versteht, was zu tun ist

### M5: Zu zweit
Voraussetzung: F5

- Raum erstellen und beitreten, Code teilen über die Teilen-Funktion des Handys
- Zweite Figur klar unterscheidbar, Hinweis, wo der andere ist
- Fertige Funksprüche und Gesten, Textvarianten für Geschwister

## Kodo

### K1: Inhalte des Riffs
Voraussetzung: F1

- Karte des Riffs als Daten, nass und trocken interessant, mit Hafen, Schleuse und Fundort der Stimme
- Rund 6 Materialien und 6 Rezepte. Mindestens ein Material gibt es nur nass, eines nur trocken.
- Nebenquests „Herr Direktor“ (erster Umzug) und „Ein Zug pro Tag“ (gültige erste Züge) als Daten
- Eine warme Stelle im trockenen Riff, die niemand erklärt
- Zielzeit 20 bis 25 Minuten, Rechnung im PR

### K2: Prüfungen
Voraussetzung: F1

- Alle Inhaltsdateien werden gegen ihr Format geprüft
- Test: Kein Pflichtmaterial wird durch das Absenken unerreichbar, der Prototyp ist aus jedem Zustand abschließbar
- Test: Keine Quest hängt, wenn man die Schleuse früher öffnet
- Simulation für Luftvorrat, Wege und Materialmengen

### K3: Gesamttest
Voraussetzung: F4, M4, K1, K2

- Automatischer Durchlauf im Browser im Handyformat: starten, sammeln, Schleuse öffnen, neu laden
- Fehlerliste als Issues, je Issue ein Besitzer
- Kurze Testanleitung für Daniel

### K4: Koop-Prüfung
Voraussetzung: F5

- Automatischer Durchlauf mit zwei Browsern: beitreten, gemeinsam absenken, trennen, wiederkommen
- Dasselbe mit 150 ms Verzögerung und Paketverlust
- Test: Beide Spieler sehen denselben Weltzustand, nichts lässt sich verdoppeln
- Balancing für zwei: Persönliche Ausrüstung ist für beide herstellbar, nichts verlangt zwei Spieler
