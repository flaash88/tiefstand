# M13: Töne für den Kampf

`kampftoene.mp4`, 2:36 Minuten. Klänge, Mischung und Lautstärken kommen aus dem Spiel, mit den Reglern auf Vorgabe. Alles ist gleich viel angehoben (3 dB), man kann also alle Lautstärken miteinander vergleichen. Die letzten Abschnitte sind Aufnahmen aus dem Übungsraum, dort spielt ein kleines Programm. Jeder Ton sitzt dort, wo ihn das Spiel ausgelöst hat.

| Ab | Abschnitt | Was |
|---|---|---|
| 0:00 | Ankündigungen | Salzkrabbe: Sie klappert, dann schnappt sie zu |
| 0:03 | Ankündigungen | Spuckseestern: Er gluckst, dann spuckt er |
| 0:07 | Ankündigungen | Kalkigel: Er rasselt, dann rollt er los |
| 0:11 | Ankündigungen | dieselben drei unter Wasser |
| 0:16 | Ankündigungen | eine Krabbe kommt näher |
| 0:19 | Bootshaken | daneben |
| 0:22 | Bootshaken | trifft: zweimal weich, zweimal Schale, zweimal Kruste |
| 0:29 | Bootshaken | schwer geschlagen |
| 0:31 | Salzhammer | daneben |
| 0:34 | Salzhammer | trifft: zweimal weich, zweimal Schale, zweimal Kruste |
| 0:42 | Salzhammer | schwer geschlagen |
| 0:44 | Harpune | daneben |
| 0:47 | Harpune | trifft: zweimal weich, zweimal Schale, zweimal Kruste |
| 0:58 | Harpune | schwer geworfen |
| 1:00 | Besondere Treffer | erst normal, dann auf die Schwachstelle |
| 1:03 | Besondere Treffer | erst normal, dann der letzte Treffer |
| 1:06 | Besondere Treffer | gegen Fels: Haken, dann Hammer |
| 1:09 | Kruste und Tiere | Sprung, Bruch, vom Wasser gelöst, nachgewachsen |
| 1:15 | Kruste und Tiere | Igel gegen die Wand, umkippen, Stern fällt herunter, gerettet |
| 1:20 | Du selbst | ausweichen, getroffen, Atem bei wenig Leben |
| 1:26 | Du selbst | Eimer: schütten, füllen, leer |
| 1:30 | Du selbst | Suppe trinken |
| 1:33 | Rhythmus | erst nur das Fass, ab der Hälfte mit Holz |
| 1:49 | Im Spiel | Krabbe, Bootshaken |
| 1:59 | Im Spiel | Krabbe, Salzhammer |
| 2:07 | Im Spiel | Spuckseestern, Harpune |
| 2:15 | Im Spiel | Kalkigel, Bootshaken |
| 2:25 | Im Spiel | Alle drei |

## So ist es gedacht

- **Jeder Treffer besteht aus zwei Klängen:** womit und worauf. Der Haken beißt, der Hammer wuchtet, die Harpune sirrt. Weiches klatscht, Schale klingt hohl, Kruste prallt stumpf ab. Man hört also, wenn man gerade nur die Kruste trifft.
- **Jeder Gegner kündigt sich anders an:** Die Krabbe klappert, der Seestern gluckst, der Igel rasselt immer schneller. Bricht der Angriff ab, etwa durch einen Guss Wasser, bricht auch die Warnung ab.
- **Vorrang:** Warnung, eigenes Leben, eigene Treffer, Gegner, Umgebung. Bei einer Warnung wird alles andere kurz leiser. Unter Wasser bleibt sie klar.
- **Rhythmus:** ein Fass, sobald einen jemand gesehen hat, und Holz dazu, sobald einer angreift oder das Leben knapp wird. Er schweigt beim Funk, um 19 Uhr, beim Absenken und bei knapper Luft. Ohne Musik fehlt kein Hinweis.
- **Wenig Leben** hört man ab einem Viertel am Atem.

## Gemessen

Gerechnet mit der echten Bühne, bewertet wie das Ohr (dBA), im Übungsraum in drei Kämpfen:

| | |
|---|---|
| Warnungen | −23 bis −28 |
| Rhythmus, lautester Schlag | −33 |
| Abstand jeder Warnung zum Rhythmus im selben Augenblick | 15 bis 23 dB |

Woraus jeder Klang besteht, steht in `src/audio/fightSounds.ts`, wann er kommt in `src/audio/fight.ts`, der Vorrang in `src/audio/crowd.ts` und `src/audio/stage.ts`, der Rhythmus in `src/audio/music/rhythm.ts`. Die Skripte für diese Vorschau liegen nicht im Repo.
