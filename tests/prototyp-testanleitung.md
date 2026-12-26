# Tiefstand am PC und am Handy testen

Öffne das [Spiel](https://flaash88.github.io/tiefstand/) in einem separaten Browserprofil, wenn du deinen bisherigen Stand behalten willst. Spiele zuerst am PC mit Maus und Tastatur und wiederhole den Ablauf am Handy im Querformat.

1. **Ankommen.** Lies die Einleitung bis „An Land gehen“. Benutze im Haus das Schachbrett und das Funkgerät. Schau im Pausenmenü nach den Aufgaben.
2. **Sammeln und bauen.** Hole etwas Treibholz aus der Kiste am linken Riffhang. C öffnet am PC die Tasche. Crafte eine Leiter oder einen Steg und setze das Bauteil mit der rechten Maustaste. Am Handy tippst du auf die Tasche, wählst das Bauteil unter „Bauen“ und setzt es mit dem Bauknopf.
3. **Bündel zurückholen.** Sammle beim nächsten Tauchgang etwas Material, ohne zwischendurch aufzutauchen. Bleib bis zur Ohnmacht unter Wasser. Prüfe, ob du im Hafen erwachst, das Bündel auf der Karte findest und beim Berühren dasselbe Material zurückbekommst. Werkzeug und Bauteile bleiben bei dir.
4. **Das Meer absenken.** Schau an der Schleuse nach den fehlenden Teilen. Baue Kalk ab, crafte die Halterungen im Hafen, repariere die Schleuse und lies die Rückfrage. Prüfe, ob der Pegel sichtbar sinkt und du denselben Weg danach zu Fuß nehmen kannst.
5. **Nebenquests.** Folge „Herr Direktor“ und „Ein Zug pro Tag“ bis zu ihrem Abschluss im Prototyp. Das Pausenmenü zeigt den Stand, und der Pegeldienst kommt um 19 Uhr Spielzeit.
6. **Neuladen und zurückkehren.** Lade die Seite bei abgesenktem Meer neu. Notiere, wie lange vom ersten türkisen Bild bis zur sichtbaren Welt vergeht und ob ein Ladezeichen erscheint. Prüfe Pegel, Tasche, Bauten und Aufgaben. Lade dann im Pausenmenü unter „Bevor das Meer sank“ die Sicherung. Der Pegel muss wieder hoch und die reparierte Schleuse geschlossen sein.

Am PC zeigt F3 die Bildrate. Am Handy funktioniert derselbe Spiel-Link mit `?bildrate` am Ende. Schreib bei einem Fehler kurz dazu, welches Gerät und welchen Browser du benutzt hast und was du unmittelbar davor getan hast.

## Automatisierter Durchlauf

Für die Browserprüfung braucht es Python mit Playwright und Chromium. Starte den Entwicklungsserver mit `npm run dev` und rufe `python tests/prototyp_browser.py --url http://localhost:5173/` auf. `--format pc` oder `--format handy` prüft nur ein Format. `--browser` gibt den Chromium-Pfad an. Standardmäßig nutzt der Test Software-WebGL, über `--canvas` lässt sich der Canvas-Fallback getrennt prüfen.

Der Test spielt in einem neuen Browserprofil. Er liest den Entwicklungszustand für seine Prüfungen und benutzt für Spielaktionen Maus, Tastatur oder simulierten Touch. Zwischenstände landen unter `/tmp/tiefstand-k3`. Mit `--spielstand PFAD --ab ABSCHNITT` lässt sich ein Lauf nach einem Abbruch am zuletzt getesteten Abschnitt fortsetzen.
