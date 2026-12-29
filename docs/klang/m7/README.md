# M7: Drei Entwürfe für die Titelmelodie

**Gewählt am 29.12.2026: Nummer 1, „Gute Nacht da oben“.** „Lose Planke“ ist vorgemerkt für Steg und Angeln, „Der Pegel sinkt“ für die Tiefe.

Zum Anhören: [`drei-entwuerfe.mp4`](drei-entwuerfe.mp4), die gewählte Melodie kommt gleich als erste. Wie sie im Spiel klingt, zeigt [`../m7-riff/im-spiel.mp4`](../m7-riff/im-spiel.mp4).

`drei-entwuerfe.mp4` spielt alle drei nacheinander, 2:43 Minuten. Jede Melodie kommt zweimal: zuerst fast allein, dann mit Begleitung.

| | Name | Takt | Klang |
|---|---|---|---|
| 1 | Gute Nacht da oben | Dreier, wiegend | verstimmtes Klavier, dann gepfiffen, darunter Harmonium, in den Pausen Glas |
| 2 | Lose Planke | Zweier, keck | gepfiffen, gezupfte Saiten, Holz |
| 3 | Der Pegel sinkt | Vierer, langsam, dunkel | Glas in einem großen Raum, dann übernimmt das Klavier, darunter Harmonium |

Noten, Instrumente und Mischung stehen in `src/audio/music/`. `node src/audio/music/export.mjs <ordner>` rechnet die drei Stücke als WAV und dazu, wann welcher Ton klingt. Das Video ist daraus mit ffmpeg gemacht, alle drei gleich laut (rund −16 LUFS). Das Skript für die Bilder war nur für diese Vorschau und liegt nicht im Repo. Im Spiel sind bisher nur Bruchstücke der ersten Melodie.

Die Stimmen beschreibt `stimmen.md`.
