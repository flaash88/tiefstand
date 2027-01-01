# Bildschirmtest K15

Nach `npm ci`, `python -m pip install playwright` und `python -m playwright install chromium` im Projektordner ausführen.

```sh
python tests/bildschirm.py
```

Der Befehl baut das Spiel, startet einen lokalen Server mit freiem Port und prüft das ausgelieferte Spiel mit Chromium. Mit `--gebaut` verwendet er einen vorhandenen Build in `dist/`. Der Spielstand entsteht aus dem aktuellen Kern und liegt nur im frischen Browserprofil. Er enthält alle Gegenstände, die Truhe und den ersten Funk kurz vor 19 Uhr. Die Zeit wird nur im vorbereiteten Spielstand gesetzt.

Der Test misst die tatsächlich sichtbaren Elemente in CSS-Pixeln. Er prüft Wortüberlauf in beschränkten Feldern, Überschneidungen benachbarter Schaltflächen, die Lage der Fenster und den Funk über der Materialleiste. Absichtlich scrollbare Bereiche dürfen länger sein als ihr Fenster. Ein fehlendes Fenster bricht den Test ab. Layoutfehler erscheinen mit Anzeigegröße, Bildschirm, Ansicht und Messwert und führen nach dem Durchlauf zu Exitcode 1.

Für Ferdl (F20) und Mira (M26) bleibt der Aufruf bis zur Korrektur separat. Stand vor M26 bei 1280 × 800 und „Klein“ müssen A-01 (Funk über Material), A-02 (Schlagen) und A-03 (Abbauen) erscheinen. Nach M26 soll derselbe Aufruf ohne Ausnahmen bestehen. Der Test verändert weder Styles noch Spielcode.
