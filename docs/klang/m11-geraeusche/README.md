# M11: Geräusche, zweite Fassung

`alt-neu.mp4` spielt jedes Geräusch zuerst alt, dann neu, 4:06 Minuten. Klänge, Mischung und Lautstärken kommen aus dem Spiel, mit den Reglern auf Vorgabe. Leises ist für diese Datei angehoben, alt und neu immer gleich viel. Lautstärken lassen sich also innerhalb einer Zeile vergleichen, nicht zwischen den Zeilen.

| Alt ab | Neu ab | Was |
|---|---|---|
| 0:00 | 0:02 | Schritte auf Stein |
| 0:05 | 0:07 | Schritte auf Koralle |
| 0:10 | 0:13 | Schritte auf Holz |
| 0:15 | 0:18 | Schritte auf Pflanzen |
| 0:20 | 0:23 | Schritte im flachen Wasser |
| 0:26 | 0:29 | Stein abbauen |
| 0:32 | 0:35 | Koralle abbauen |
| 0:38 | 0:41 | Holz abbauen |
| 0:44 | 0:47 | Pflanzen abreißen |
| 0:50 | 0:57 | der eigene Atem unter Wasser |
| 1:06 | 1:15 | eintauchen und auftauchen |
| 1:24 | 1:28 | Funk: Schalter, Rauschen, eigener Ton, am Ende ein Klick |
| 1:33 | 1:36 | die Möwe, hier ganz nah, im Spiel leiser und ferner |
| 1:40 | 1:50 | am Hafen: Steg, Seil am Mast, Wasser unter den Brettern |
| 2:08 | 2:16 | trockenes Riff: Es knistert und rieselt |
| 2:34 | 2:37 | finden, Geschenk, und neu: craften |
| 2:42 | 2:46 | dreimal sechs Steine auf einmal |
| 2:49 | 3:27 | das Absenken, vom Schlag bis zum Funk nach der Stille |

Beim Funk steht das Rauschen für die Stimme, Aufnahmen gibt es noch keine.

## Gemessen

Gerechnet mit der echten Bühne, bewertet wie das Ohr (dBA):

| | Alt | Neu |
|---|---|---|
| Hafen, mittlere Lautstärke | −40 | −38 |
| Stillste vier Sekunden rund ums Absenken | −41, nur kurz nach dem Schlag | −69, gleich nach dem Gurgeln |

Die Stille liegt damit rund 31 dB unter dem Hafen, verlangt sind 12. Im laufenden Spiel nachgemessen sind es unbewertet rund 27 dB.

Die Skripte für Ton und Bild waren nur für diese Vorschau und liegen nicht im Repo. Die Bilder sind ältere Aufnahmen aus dem Spiel.

Woraus jeder Klang besteht, steht in `src/audio/sounds.ts`, der Bogen des Absenkens in `src/audio/lowering.ts`, der Vorrang in `src/audio/crowd.ts` und `src/audio/stage.ts`.
