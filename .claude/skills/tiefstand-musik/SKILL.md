---
name: tiefstand-musik
description: Plane oder prüfe adaptive Musik, Funkpausen und Klangübergänge im bestehenden Tiefstand-Audiosystem.
---

Beachte AGENTS.md samt Pflichtlektüre, Zuständigkeiten und aktuellem Projektabschnitt. Bei einer Konzeptfrage bleibe beim Entwurf. Ändere Dateien nur im Rahmen des Auftrags. Kennzeichne ungetestete Punkte.

Lies SPIELBUCH.md Abschnitt 19 und die betroffenen Module in src/audio. Verfolge ein Ereignis von der Spielzeit über music/conductor.ts und music/player.ts bis zur Ausgabe. Prüfe bei Bedarf music/fragments.ts, music/instruments.ts, title.ts, lowering.ts und volume.ts. Unterscheide gerenderte Klänge, musikalische Entscheidungen und die tatsächliche Wiedergabe.

Liefere für den angefragten Ausschnitt eine Tabelle mit Auslöser, Klangquelle, musikalischer Funktion, Vorrang, Ein- und Ausstieg sowie gewünschter Stille. Entscheide zuerst, was der Spieler hören muss. Nutze selbst erzeugte Klänge aus dem Repo. Entwickle Vorschläge aus vorhandenen Instrumenten und Motiven. Halte die Titelmelodie selten und prüfe, ob ein Geräusch den Moment allein tragen kann.

Prüfe für betroffene Übergänge auch die Sekunden davor und danach. Besonders wichtig sind der Wechsel vom Titel ins Spiel, der Pegeldienst um 19 Uhr ohne Musik, Abtauchen bei Warnungen und die mindestens vier deutlich leiseren Sekunden nach dem Absenken. Achte auf nachklingende Töne und doppelte Starts bei Fokuswechsel. Prüfe, ob bei ausgeschalteter Musik alle Hinweise erhalten bleiben.

Bei Umsetzung teste Zeitgrenzen mit kontrollierter Spielzeit und vorhandenen Testwerkzeugen. Miss die Musikdauer für einen repräsentativen Tag als Anteil der Spielzeit. Etwa ein Drittel ist ein Richtwert. Trenne gemessene Zeiten und tatsächlich gehörte Eindrücke von Vermutungen.
