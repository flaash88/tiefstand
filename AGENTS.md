# Tiefstand: Regeln für alle Entwickler

Browserspiel, gebaut von drei KI-Instanzen in diesem Repo. Lies vor jeder Aufgabe diese Datei, `KONZEPT.md` und `AUFGABEN.md`.

## Wer bist du?

Dein Startauftrag nennt deinen Namen. Fehlt er, frag Daniel, bevor du etwas änderst.

| Name | Instanz | Schwerpunkt | Eigene Ordner | Branch |
|---|---|---|---|---|
| **Ferdl** | Claude Code, Konto 1 | Engine, Welt, Wasser, Performance, Build | `src/core/`, `src/engine/`, `.github/`, Build-Konfiguration | `ferdl/…` |
| **Mira** | Claude Code, Konto 2 | Steuerung, UI, Grafik, Sound, Texte | `src/ui/`, `src/art/`, `src/audio/`, `content/texte/` | `mira/…` |
| **Kodo** | Codex | Inhalte, Balancing, Tests, Review | `content/` (außer `texte/`), `tests/`, `tools/` | `kodo/…` |

**Daniel** ist der Auftraggeber. Er schreibt keinen Code, testet am Handy, merged und entscheidet.

## Zusammenarbeit

1. Eine Aufgabe, ein Branch, ein Pull Request. Nie direkt auf `main`.
2. Vor jeder Aufgabe den aktuellen Stand von `main` holen.
3. Ändere nur deine eigenen Ordner. Brauchst du etwas in einem fremden, beschreib es im PR oder als Issue für den Besitzer.
4. `src/contracts/` gehört allen: die gemeinsamen Typen und Ereignisse. Änderungen daran kommen in einen eigenen, kleinen PR ohne anderen Code.
5. Nimm nur Aufgaben aus `AUFGABEN.md`, die deinen Namen tragen und deren Voraussetzungen in `main` sind.
6. Kodo prüft PRs von Ferdl und Mira. Ferdl prüft PRs von Kodo. Das Review kommt als Kommentar und beginnt mit `Review von <Name>:`.
7. Gemerged wird erst mit grünem CI und erledigtem Review. Das macht Daniel.
8. Beginne jede PR-Beschreibung mit deinem Namen und der Aufgabennummer. Schreib auf Deutsch, was sich ändert und wie Daniel es am Handy testet.

Die Instanzen kennen die Chats der anderen nicht. Was nicht im Repo, in einem Issue oder einem PR steht, wissen die anderen nicht.

## Technik

- TypeScript (strict), Phaser, Vite, Vitest. Jeweils die aktuelle stabile Version, Versionen fix im Lockfile.
- `src/core/` importiert **nie** Phaser oder Browser-APIs. Die Spiellogik muss ohne Browser testbar sein.
- Inhalte sind Daten in `content/`, keine Zahlen oder Texte im Code.
- Neue Abhängigkeiten nur mit Begründung im PR.
- Kein Server, kein Login, kein Tracking. Spielstand liegt lokal im Browser und lässt sich exportieren.
- Spieltexte und Doku auf Deutsch, Bezeichner im Code auf Englisch.

## Handy zuerst

- Querformat, Daumenstick links, Aktionen rechts. Tastatur zusätzlich.
- Bedienelemente mindestens 48 px groß, nichts verlangt pixelgenaues Tippen.
- App-Wechsel pausiert und speichert sofort.
- Ziel: flüssig mit 60 Bildern pro Sekunde, nie unter 30.

## Grafik und Sound

- Nur selbst erzeugt, durch Code im Repo. Keine fremden Assets, keine Assets oder Namen aus anderen Spielen.
- Starbound ist Geschmacksrichtung, keine Vorlage zum Kopieren.

## Fertig heißt

- `npm run build`, `npm run lint` und `npm test` laufen durch
- Neue Spiellogik hat Tests
- Am Handyformat ausprobiert, Ergebnis ehrlich im PR beschrieben. Was nicht getestet ist, steht dort auch.

## Grenze

Vor Daniels Freigabe des Prototyps baut niemand Inhalte für Stufe 2 oder weitere Funktionen.
