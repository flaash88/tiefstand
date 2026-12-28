# Tiefstand: Regeln für alle Entwickler

Browserspiel, gebaut von drei KI-Instanzen in diesem Repo. Lies vor jeder Aufgabe diese Datei, `KONZEPT.md`, `STORY.md` und `AUFGABEN.md`. Dazu aus `SPIELBUCH.md` und `SPIELBUCH-GEHEIM.md` die Abschnitte zu deiner Aufgabe. **Das Spielbuch ist verbindlich:** Weichst du ab, ändere es im selben PR und nenne den Grund.

**Es beschreibt das fertige Spiel, nicht jeden Zwischenstand.** Was im aktuellen Schritt (`SPIELBUCH.md`, Abschnitt 22) noch fehlt, blockiert keinen Merge, wenn der PR es unter „Noch nicht drin“ nennt. Blockieren darf nur, was kaputt ist, dem Spielbuch widerspricht oder in der Aufgabe ausdrücklich verlangt wird. Liegt das Fehlende im Ordner des Prüfers, ergänzt er es selbst in einem eigenen PR.

## Wer bist du?

Dein Startauftrag nennt deinen Namen. Fehlt er, frag Daniel, bevor du etwas änderst.

| Name | Instanz | Schwerpunkt | Eigene Ordner | Branch |
|---|---|---|---|---|
| **Ferdl** | Claude Code, Konto 1 | Engine, Welt, Wasser, Netzwerk, Performance, Build | `src/core/`, `src/engine/`, `src/net/`, `server/`, `.github/`, Build-Konfiguration | `ferdl/…` |
| **Mira** | Claude Code, Konto 2 | Steuerung, UI, Grafik, Sound, Texte | `src/ui/`, `src/art/`, `src/audio/`, `content/texte/` | `mira/…` |
| **Kodo** | Codex | Inhalte, Balancing, Tests, Review | `content/` (außer `texte/`), `tests/`, `tools/` | `kodo/…` |

**Daniel** ist der Auftraggeber. Er schreibt keinen Code, testet und trifft die großen Entscheidungen.

## Zusammenarbeit

1. Eine Aufgabe, ein Branch, ein Pull Request. Nie direkt auf `main`. Gibt deine Umgebung den Branchnamen vor, ist das in Ordnung.
2. Vor jeder Aufgabe den aktuellen Stand von `main` holen.
3. Ändere nur deine eigenen Ordner. Brauchst du etwas in einem fremden, beschreib es im PR oder als Issue für den Besitzer.
4. `src/contracts/` gehört allen: die gemeinsamen Typen und Ereignisse.
   - **Ergänzungen** (neue Typen, neue Ereignisse, freiwillige Felder) dürfen in denselben PR wie die Funktion, die sie braucht. Muss deshalb in einem fremden Ordner eine Zeile dazu, damit Build und Tests grün bleiben, ist das erlaubt. Mehr als das macht der Besitzer.
   - **Änderungen an Bestehendem** (umbenennen, entfernen, Bedeutung oder Pflichtfelder ändern) kommen weiter in einen eigenen, kleinen PR.
   - Beides steht in der PR-Beschreibung unter „Verträge“, damit es die anderen sehen.
5. Nimm nur Aufgaben aus `AUFGABEN.md`, die deinen Namen tragen und deren Voraussetzungen in `main` sind.
6. Kodo prüft PRs von Ferdl und Mira. Ferdl prüft PRs von Kodo. Das Review kommt als Kommentar und beginnt mit `Review von <Name>:`.
7. **Der Prüfer merged selbst**, wenn das CI grün ist, sein Review keine offenen Punkte hat und der Branch auf dem Stand von `main` ist. **Ausnahme:** Kamen in `main` seit dem letzten Abgleich nur Dokumente dazu (`.md`-Dateien und `docs/`) und gibt es keinen Konflikt, darf er ohne neuen Abgleich mergen. Niemand merged seinen eigenen PR. Kommen nach dem Review neue Commits dazu, wird neu geprüft. Fehlt dem Prüfer das Recht zu mergen, schreibt er das in den PR.
   **Daniel entscheidet vor dem Merge** bei: Miras Stilprobe (M2), Änderungen an `KONZEPT.md`, `STORY.md` oder diesen Regeln, größere Änderungen am Spielbuch (Zahlen abstimmen darf Kodo selbst), neuen laufenden Kosten oder Diensten. Prototyp und Koop gibt er nach dem Testen frei. Solche PRs beginnen mit „Daniel entscheidet:“ und einer klaren Frage.
8. Beginne jede PR-Beschreibung mit deinem Namen und der Aufgabennummer. Schreib auf Deutsch, was sich ändert und wie Daniel es am PC testet. Er hat nicht immer einen zur Hand, darum steht auch dabei, was sich am Handy ansehen lässt.
9. **Keine Spoiler für Daniel.** Er will das Spiel selbst erleben. Was ab „Die Wahrheit“ in `STORY.md` oder in `SPIELBUCH-GEHEIM.md` steht, kommt in PRs, Issues und Commits nur unter einer eingeklappten Überschrift „Spoiler“ vor.

Die Instanzen kennen die Chats der anderen nicht. Was nicht im Repo, in einem Issue oder einem PR steht, wissen die anderen nicht.

## Technik

- TypeScript (strict), Phaser, Vite, Vitest. Jeweils die aktuelle stabile Version, Versionen fix im Lockfile.
- `src/core/` importiert **nie** Phaser oder Browser-APIs. Die Spiellogik muss ohne Browser testbar sein.
- Inhalte sind Daten in `content/`, keine Zahlen oder Texte im Code.
- Neue Abhängigkeiten nur mit Begründung im PR.
- Allein läuft alles im Browser, ohne Server. Der Spielstand liegt lokal und lässt sich exportieren.
- Kein Login, kein Tracking, auch nicht im Koop.
- Spieltexte und Doku auf Deutsch, Bezeichner im Code auf Englisch.

## Koop von Anfang an mitdenken

- `src/core/` ist eine Simulation in festen Schritten: Befehle mit Spieler-ID hinein, neuer Zustand und Ereignisse heraus. Oberfläche und Engine ändern den Zustand nie direkt.
- Spieler sind immer eine Liste. Code, der von „dem Spieler“ ausgeht, ist ein Fehler. Figur, Luft und Inventar gehören einem Spieler, Welt, Quests und Entscheidungen allen.
- Allein läuft `src/core/` im Browser. Im Koop läuft derselbe Code in `server/` unter Node, und der Server entscheidet.
- Zufall kommt nur aus dem Startwert der Welt, Zeit nur aus der Simulation.
- Der Server vertraut keinem Client: Eingaben prüfen, Größe und Häufigkeit begrenzen, Raumcodes nicht erratbar.

## Anspruch

- Messlatte sind die fünf Punkte unter „Anspruch“ in `KONZEPT.md`. „Funktioniert“ reicht nicht, es muss sich gut anfühlen.
- Bei allem Sichtbaren gehören Bilder oder ein kurzer Clip im PC-Format in den PR. Ändert sich etwas an der Handybedienung, auch davon eines.
- Das Review prüft auch: Würde ein Spieler das bemerken und mögen? Mindestens ein konkreter Verbesserungsvorschlag.
- Texte halten den Ton aus `STORY.md`: kurz, eigen, ohne Erklärungen. Keine Platzhaltertexte in `main`.

## PC zuerst, Handy spielbar

**Tiefstand ist ein PC-Spiel im Browser.** Am Handy ist dasselbe Spiel vollständig spielbar, aber im Zweifel gewinnt der PC.

- Gestaltet wird für Tastatur und Maus im Vollbild, Richtgröße 1920 × 1080. Muss auch bei 1366 × 768 und auf breiten Bildschirmen gut aussehen.
- **Mehr Bildschirm heißt mehr Welt im Bild**, nicht größere Pixel. Pixel bleiben immer scharf.
- Mit der Maus zielt man frei in Reichweite. Alles geht auch nur mit Tastatur.
- Fenster nutzen den Platz: Hinweise beim Überfahren, mehrere Spalten, Rechtsklick. Das Handy bekommt seine eigene, einfachere Anordnung.
- Am Handy: Querformat, Daumenstick, automatisches Zielen, Bedienelemente mindestens 48 px. Keine Aufgabe im Spiel darf dort unlösbar sein.
- Verliert das Fenster den Fokus oder wechselt man die App, pausiert und speichert das Spiel. Im Koop läuft die Welt weiter, die eigene Figur ist solange sicher.
- Ziel: 60 Bilder pro Sekunde auf einem normalen Laptop in 1920 × 1080, am Handy nie unter 30.

## Grafik und Sound

- Nur selbst erzeugt, durch Code im Repo. Keine fremden Assets, keine Assets oder Namen aus anderen Spielen. **Einzige Ausnahme:** Sprachaufnahmen mit KI-Stimmen nach `SPIELBUCH.md`, Abschnitt 19. Dienst, Kosten und Stimmen entscheidet Daniel, vorher nimmt niemand etwas auf.
- Starbound ist Geschmacksrichtung, keine Vorlage zum Kopieren.

## Fertig heißt

- `npm run build`, `npm run lint` und `npm test` laufen durch
- Neue Spiellogik hat Tests
- Im PC-Format mit Tastatur und Maus ausprobiert und kurz im Handyformat, Ergebnis ehrlich im PR beschrieben. Was nicht getestet ist, steht dort auch.

## Grenze

Die Reihenfolge steht in `SPIELBUCH.md`, Abschnitt 22: Prototyp, Kampf im Riff, Koop, Leben im Hafen, der rote Faden bis zum Ende (nur fürs Team), Stufe 2 bis 5, zweite Welle. Nach jedem Schritt gibt Daniel frei. Niemand arbeitet vor.
