# Tiefstand am PC testen

Öffne das [Spiel](https://flaash88.github.io/tiefstand/) in einem separaten Browserprofil, wenn du deinen bisherigen Stand behalten willst. Spiele am PC mit Maus und Tastatur.

1. **Ankommen.** Wähle am Startbildschirm „Neues Spiel“. Lies die Einleitung bis „An Land gehen“. Benutze im Haus das Schachbrett und das Funkgerät. Schau im Pausenmenü nach den Aufgaben.
2. **Sammeln und bauen.** Hole etwas Treibholz aus der Kiste am linken Riffhang. C öffnet die Tasche. Crafte eine Leiter oder einen Steg und setze das Bauteil mit der rechten Maustaste.
3. **Bündel zurückholen.** Sammle beim nächsten Tauchgang etwas Material, ohne zwischendurch aufzutauchen. Bleib bis zur Ohnmacht unter Wasser. Prüfe, ob du im Hafen erwachst, das Bündel auf der Karte findest und beim Berühren dasselbe Material zurückbekommst. Werkzeug und Bauteile bleiben bei dir.
4. **Das Meer absenken.** Folge dem Kompass zuerst zum Funkgerät. Zur Schleuse kommst du über den äußeren Riffhang oder durch den kürzeren Gang, sobald du dort die Kalkrippe mit der Spitzhacke abgebaut hast. Schau an der Schleuse nach den fehlenden Teilen, crafte die Halterungen im Hafen und repariere sie. Prüfe, ob der Kompass weiterführt und der Pegel sichtbar sinkt.
5. **Nebenquests.** Folge „Herr Direktor“ und „Ein Zug pro Tag“ bis zu ihrem Abschluss im Prototyp. Das Pausenmenü zeigt den Stand, und der Pegeldienst kommt um 19 Uhr Spielzeit.
6. **Neuladen und zurückkehren.** Lade die Seite bei abgesenktem Meer neu und öffne den ausgewählten Spielstand mit Enter. Notiere, wie lange vom ersten türkisen Bild bis zur sichtbaren Welt vergeht und ob ein Ladezeichen erscheint. Prüfe Pegel, Tasche, Bauten und Aufgaben. Lade dann im Pausenmenü unter „Bevor das Meer sank“ die Sicherung. Der Pegel muss wieder hoch und die reparierte Schleuse geschlossen sein.

F3 zeigt die Bildrate. Schreib bei einem Fehler kurz dazu, welches Gerät und welchen Browser du benutzt hast und was du unmittelbar davor getan hast.

## Automatisierter Durchlauf

Für die Browserprüfung braucht es Python mit Playwright und Chromium. Starte den Entwicklungsserver mit `npm run dev` und rufe `python tests/prototyp_browser.py --url http://localhost:5173/` auf. `--browser` gibt den Chromium-Pfad an. Standardmäßig nutzt der PC-Test Software-WebGL. Mit `--canvas` prüfst du den Canvas-Fallback.

Der Test spielt in einem neuen Browserprofil. Er liest den Entwicklungszustand für seine Prüfungen und benutzt für Spielaktionen Maus und Tastatur. Zwischenstände samt verfügbaren Sicherungen landen unter `/tmp/tiefstand-k3`. Mit `--spielstand PFAD --ab ABSCHNITT` lässt sich ein Lauf nach einem Abbruch am zuletzt getesteten Abschnitt fortsetzen.
