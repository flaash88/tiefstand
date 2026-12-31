# M16: Der Kalkrücken zum Anhören

Nur die friedliche Begegnung und der Beginn des Kampfs. Was danach kommt, hört man erst im Spiel.

| Datei | Ab | Was |
|---|---|---|
| `begegnung.mp4` (16 s) | 0:00 | Taucht man im Meer nahe an ihn heran, erklingt einmal sein Motiv: fünf Töne, ruhig, ohne Schlag |
| `kampfbeginn.mp4` (14 s) | 0:00 | Er wacht auf, und die Musik setzt ein: dieselben fünf Töne, nur sinkt der letzte um einen halben |
| | 0:02 | Seine Schritte |
| | 0:03 | Er holt flach aus und schlägt |
| | 0:05 | Mein Haken trifft nur Kruste |
| | 0:06 | Er hebt die Schere, der Boden bebt, drei Steine lösen sich und fallen |
| | 0:09 | Noch ein flacher Hieb |
| | 0:10 | Er schnauft. Jetzt ist er offen |

## So ist es gedacht

- **Jede Ankündigung bewegt sich in eine andere Richtung.** Geht der Klang hinauf, kommt es von oben. Fegt er zur Seite, kommt es flach. Man hört also, wohin man muss, auch wenn eine Säule im Weg ist.
- **Man hört ihn, bevor man ihn sieht.** Solange er schläft, trägt sein Atem weit, sonst ist es still.
- **Schweigen gehört dazu.** Musik gibt es nur, solange er kämpft. In den Atempausen ist es still.
- **Musik aus heißt: Kein Hinweis fehlt.** Alles, was man wissen muss, ist ein Geräusch.

## Gemessen, nicht gehört

Lautstärken im Clip bei Vorgabe der Regler, in dB (Mittel über 0,4 s):

| | Klang | Musik im selben Augenblick |
|---|---|---|
| Ankündigung, flacher Hieb | −17 bis −18 | −30 |
| Ankündigung, Schlag von oben | −15 | −25 |
| Der Schlag selbst | −12 | −20 |
| Schnaufen | −17 bis −19 | −22 bis −35 |

Bild, Klänge, Zeiten und Lautstärken kommen aus dem Spiel, ein kleines Programm hat gespielt. Gemischt ist der Clip außerhalb des Browsers, ohne Wind, Hall und Entfernung. Ob es schön klingt, muss ein Mensch entscheiden.

Die Klänge stehen in `src/audio/bossSounds.ts`, wann sie kommen in `src/audio/bossFight.ts`, die Musik in `src/audio/music/boss.ts`.
