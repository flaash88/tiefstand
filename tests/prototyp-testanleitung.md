# Tiefstand am PC testen

Öffne das [Spiel](https://flaash88.github.io/tiefstand/) in einem separaten Browserprofil, wenn du deinen bisherigen Stand behalten willst. Spiele am PC mit Maus und Tastatur.

1. **Ankommen.** Wähle einen freien Platz mit „Neues Spiel“ und drücke Enter. Lass die Eröffnung bis zum Ende laufen oder überspringe sie mit Esc. Du startest im Haus. Benutze mit E zuerst das Schachbrett, wähle einen Zug und höre dann am Funkgerät den ersten Spruch ab. Schau im Pausenmenü nach den Aufgaben.
2. **Sammeln und bauen.** Tauche links vom Hafen zur Kiste und hole sechs Stück Treibholz. Kehre an Land zurück. Mit C kommst du zum Craften, mit I in die Tasche. Stelle zwei Leitern aus einem Stück Holz her. Schließe das Fenster, wähle die Leiter über die Zahl in der Schnellleiste und setze sie mit Rechtsklick auf ein freies Feld in Reichweite.
3. **Bündel zurückholen.** Sammle beim nächsten Tauchgang etwas Material, ohne zwischendurch aufzutauchen. Bleib bis zur Ohnmacht unter Wasser. Prüfe, ob du im Hafen erwachst, das Bündel auf der Karte findest und beim Berühren dasselbe Material zurückbekommst. Werkzeug und Bauteile bleiben bei dir.
4. **Das Meer absenken.** Sammle insgesamt zwei Stück Wrackblech und sechs Kalk. Stelle im Hafen zwei Halterungen her und behalte die übrigen vier Kalk für die Reparatur. Für die Spitzhacke brauchst du zusätzlich zwei Kalk und ein Stück Treibholz. Zur Schleuse kommst du über den äußeren Riffhang oder durch den kürzeren Gang, sobald du dort die Kalkrippe mit der Spitzhacke abgebaut hast. Wähle an der Schleuse „Reparieren“, danach „Hebel umlegen“ und „Meer absenken“. Prüfe, ob der Kompass weiterführt und der Pegel sichtbar sinkt.
5. **Nebenquests.** Folge „Herr Direktor“ und „Ein Zug pro Tag“ bis zu ihrem Abschluss im Prototyp. Das Pausenmenü zeigt den Stand. Für den Gegenzug am Schachbrett warte bis 19 Uhr Spielzeit.
6. **Neuladen und zurückkehren.** Warte auf die automatische Speicherung. Lade die Seite bei abgesenktem Meer neu und öffne den ausgewählten Spielstand mit Enter. Notiere, wie lange vom ersten türkisen Bild bis zur sichtbaren Welt vergeht und ob ein Ladezeichen erscheint. Prüfe Pegel, Tasche, Bauten und Aufgaben. Öffne im Pausenmenü „Spielstand“, wähle unter „Bevor das Meer sank“ die Sicherung und bestätige mit „Zurückkehren“. Der Pegel muss wieder hoch und die reparierte Schleuse geschlossen sein.

F3 zeigt die Bildrate. Schreib bei einem Fehler kurz dazu, welches Gerät und welchen Browser du benutzt hast und was du unmittelbar davor getan hast.

## Automatisierter Durchlauf

Für die Browserprüfung braucht es Python mit Playwright und Chromium. Starte den Entwicklungsserver mit `npm run dev` und rufe `python tests/prototyp_browser.py --url http://localhost:5173/` auf. `--browser` gibt den Chromium-Pfad an. Standardmäßig nutzt der PC-Test Software-WebGL. Mit `--canvas` prüfst du den Canvas-Fallback.

Der Test spielt in einem neuen Browserprofil. Er liest den Entwicklungszustand für seine Prüfungen und benutzt für Spielaktionen Maus und Tastatur. Zwischenstände samt verfügbaren Sicherungen landen unter `/tmp/tiefstand-k3`. Mit `--spielstand PFAD --ab ABSCHNITT` lässt sich ein Lauf nach einem Abbruch am zuletzt getesteten Abschnitt fortsetzen.
