# Tiefstand

Browserspiel: Du senkst das Meer Stufe für Stufe ab und kletterst morgen durch das Riff, in dem du gestern getaucht bist.

**Spielen:** https://flaash88.github.io/tiefstand/ (immer der Stand von `main`)

Was das Spiel ist, steht in [KONZEPT.md](KONZEPT.md), wer was baut in [AUFGABEN.md](AUFGABEN.md), wie wir arbeiten in [AGENTS.md](AGENTS.md).

## Entwickeln

Braucht Node 22.12 oder neuer.

| Befehl | Zweck |
|---|---|
| `npm ci` | Abhängigkeiten installieren |
| `npm run dev` | Spiel lokal starten, auch vom Handy im selben WLAN erreichbar |
| `npm run build` | Typen prüfen und nach `dist/` bauen |
| `npm run lint` | Regeln prüfen |
| `npm test` | Tests ausführen |

## Aufbau

| Ordner | Inhalt |
|---|---|
| `src/contracts/` | Gemeinsame Typen und Ereignisse. Alle anderen Teile reden nur darüber miteinander. |
| `src/core/` | Spiellogik ohne Browser |
| `src/engine/` | Darstellung mit Phaser, Laden der Inhalte |
| `src/ui/`, `src/art/`, `src/audio/` | Bedienung, Grafik, Klang |
| `content/` | Alle Inhalte als Daten, Formate in [content/README.md](content/README.md) |

## Wo dockt was an?

`src/main.ts` startet das Spiel und verbindet die Teile. Wer einen Teil baut, ersetzt nur die Datei in seinem Ordner:

| Teil | Datei | Vertrag |
|---|---|---|
| Steuerung, Anzeige, Funkgerät | `src/ui/index.ts` | `MountUi` in `contracts/modules.ts` |
| Klang | `src/audio/index.ts` | `MountAudio` in `contracts/modules.ts` |
| Grafik | `src/art/index.ts` | `ArtProvider` in `contracts/art.ts` |
| Inhalte | `content/` | `contracts/content.ts` |

UI und Klang bekommen einen `GameHandle` (`contracts/game.ts`): Zustand lesen, auf Ereignisse hören, Befehle geben.
Befehle, deren Spiellogik noch fehlt, antworten mit `notImplemented`.
