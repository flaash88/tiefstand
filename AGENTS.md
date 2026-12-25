# Tiefstand: Regeln für alle Entwickler

Browserspiel, gebaut von drei KI-Instanzen in diesem Repo. Lies vor jeder Aufgabe diese Datei, `KONZEPT.md`, `STORY.md` und `AUFGABEN.md`.

## Wer bist du?

Dein Startauftrag nennt deinen Namen. Fehlt er, frag Daniel, bevor du etwas änderst.

| Name | Instanz | Schwerpunkt | Eigene Ordner | Branch |
|---|---|---|---|---|
| **Ferdl** | Claude Code, Konto 1 | Engine, Welt, Wasser, Netzwerk, Performance, Build | `src/core/`, `src/engine/`, `src/net/`, `server/`, `.github/`, Build-Konfiguration | `ferdl/…` |
| **Mira** | Claude Code, Konto 2 | Steuerung, UI, Grafik, Sound, Texte | `src/ui/`, `src/art/`, `src/audio/`, `content/texte/` | `mira/…` |
| **Kodo** | Codex | Inhalte, Balancing, Tests, Review | `content/` (außer `texte/`), `tests/`, `tools/` | `kodo/…` |

**Daniel** ist der Auftraggeber. Er schreibt keinen Code, testet am Handy und trifft die großen Entscheidungen.

## Zusammenarbeit

1. Eine Aufgabe, ein Branch, ein Pull Request. Nie direkt auf `main`. Gibt deine Umgebung den Branchnamen vor, ist das in Ordnung.
2. Vor jeder Aufgabe den aktuellen Stand von `main` holen.
3. Ändere nur deine eigenen Ordner. Brauchst du etwas in einem fremden, beschreib es im PR oder als Issue für den Besitzer.
4. `src/contracts/` gehört allen: die gemeinsamen Typen und Ereignisse. Änderungen daran kommen in einen eigenen, kleinen PR ohne anderen Code.
5. Nimm nur Aufgaben aus `AUFGABEN.md`, die deinen Namen tragen und deren Voraussetzungen in `main` sind.
6. Kodo prüft PRs von Ferdl und Mira. Ferdl prüft PRs von Kodo. Das Review kommt als Kommentar und beginnt mit `Review von <Name>:`.
7. **Der Prüfer merged selbst**, wenn das CI grün ist, sein Review keine offenen Punkte hat und der Branch auf dem Stand von `main` ist. Niemand merged seinen eigenen PR. Kommen nach dem Review neue Commits dazu, wird neu geprüft. Fehlt dem Prüfer das Recht zu mergen, schreibt er das in den PR.
   **Daniel entscheidet vor dem Merge** bei: Miras Stilprobe (M2), Änderungen an `KONZEPT.md`, `STORY.md` oder diesen Regeln, neuen laufenden Kosten oder Diensten. Prototyp und Koop gibt er nach dem Testen frei. Solche PRs beginnen mit „Daniel entscheidet:“ und einer klaren Frage.
8. Beginne jede PR-Beschreibung mit deinem Namen und der Aufgabennummer. Schreib auf Deutsch, was sich ändert und wie Daniel es am Handy testet.
9. **Keine Spoiler für Daniel.** Er will das Spiel selbst erleben. Was ab „Die Wahrheit“ in `STORY.md` steht, kommt in PRs, Issues und Commits nur unter einer eingeklappten Überschrift „Spoiler“ vor.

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
- Bei allem Sichtbaren gehören Bilder oder ein kurzer Clip im Handyformat in den PR.
- Das Review prüft auch: Würde ein Spieler das bemerken und mögen? Mindestens ein konkreter Verbesserungsvorschlag.
- Texte halten den Ton aus `STORY.md`: kurz, eigen, ohne Erklärungen. Keine Platzhaltertexte in `main`.

## Handy zuerst

- Querformat, Daumenstick links, Aktionen rechts. Tastatur zusätzlich.
- Bedienelemente mindestens 48 px groß, nichts verlangt pixelgenaues Tippen.
- App-Wechsel pausiert und speichert sofort. Im Koop läuft die Welt weiter, die eigene Figur ist solange sicher.
- Ziel: flüssig mit 60 Bildern pro Sekunde, nie unter 30.

## Grafik und Sound

- Nur selbst erzeugt, durch Code im Repo. Keine fremden Assets, keine Assets oder Namen aus anderen Spielen.
- Starbound ist Geschmacksrichtung, keine Vorlage zum Kopieren.

## Fertig heißt

- `npm run build`, `npm run lint` und `npm test` laufen durch
- Neue Spiellogik hat Tests
- Am Handyformat ausprobiert, Ergebnis ehrlich im PR beschrieben. Was nicht getestet ist, steht dort auch.

## Grenze

Reihenfolge: Prototyp allein, Daniels Freigabe, Koop im selben Riff, Daniels Freigabe, erst dann Stufe 2. Niemand arbeitet vor.
