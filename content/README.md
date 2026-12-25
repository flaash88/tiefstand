# Inhalte

Alles hier sind Daten. Die verbindlichen Formate stehen mit Erklärung zu jedem Feld in `src/contracts/content.ts`.
Die Werte sind Beispiele aus F1 und werden von Kodo (Inhalte) und Mira (`texte/`) ersetzt.

| Datei | Format | Inhalt | Besitzer |
|---|---|---|---|
| `kacheln.json` | `TileFile` | Woraus die Welt besteht, was sich abbauen lässt | Kodo |
| `gegenstaende.json` | `ItemFile` | Materialien, Werkzeuge, Bauteile | Kodo |
| `rezepte.json` | `RecipeFile` | Was sich herstellen lässt | Kodo |
| `spielwerte.json` | `TuningFile` | Tempo, Sprung, Luft, Dauer des Absenkens | Kodo |
| `karten/riff.json` | `MapFile` | Karte und Objekte des Riffs | Kodo |
| `texte/funk.json` | `RadioFile` | Stimmen und Funksprüche | Mira |

Die Engine lädt genau diese Dateien. Wer Inhalte ändert, überschreibt sie und braucht keinen Code dafür.

## Regeln

- **Kennungen** sind klein, ohne Umlaute, mit Bindestrich. Sie landen im Spielstand: nach der Freigabe nicht mehr umbenennen.
- **Verweise** müssen aufgehen: Kacheln in der Legende, Gegenstände in Kosten und Funden, Stimmen und Schleusen in Texten.
- **Koordinaten** zählen Felder ab links oben, y wächst nach unten. Ein tieferer Meeresspiegel ist also eine **größere** Zahl.
- **Karte:** alle Zeilen gleich lang. `.` und Leerzeichen sind offener Raum, jedes andere Zeichen steht in `legend`.
- **Außerhalb der Karte** ist alles fest. Das Meer kommt vom linken und rechten Rand.
- **Objekte** stehen in einem offenen Feld mit festem Boden darunter. Genau ein `spawn` pro Karte.

## Nass und trocken

`whenDry` in `kacheln.json` macht aus einem Feld beim Absenken ein anderes. So entsteht Material, das es nur
nass oder nur trocken gibt:

- **Nur nass:** abbaubar, `whenDry` zeigt auf eine Kachel ohne `mining` oder mit anderem Fund.
- **Nur trocken:** nicht abbaubar, `whenDry` zeigt auf eine Kachel mit `mining`. Beispiel: `coral` wird zu `dead-coral`.
