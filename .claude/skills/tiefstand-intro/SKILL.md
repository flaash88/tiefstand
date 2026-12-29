---
name: tiefstand-intro
description: Entwirf oder prüfe die animierte Eröffnung von Tiefstand, vom Nachlass bis zum spielbaren Hafen.
---

Beachte AGENTS.md samt Pflichtlektüre, Zuständigkeiten und aktuellem Projektabschnitt. Bei einer Konzeptfrage bleibe beim Entwurf. Ändere Dateien nur im Rahmen des Auftrags. Kennzeichne ungetestete Punkte.

Lies STORY.md „Der Anfang“ und prüfe den aktuellen Startfluss in src/main.ts, src/ui/start.ts, src/ui/harbor.ts und src/audio/title.ts. Die Einleitung gibt es schon: vier Textseiten über dem sinkenden Meer in src/ui/intro.ts, der Text steht in content/texte/oberflaeche.json unter „intro“. Sie wird ersetzt oder erweitert, nicht daneben neu gebaut. Trenne bereits Gebautes von späteren Vorgaben wie dem Spiegelbild im Boot. Prüfe, wann die Simulation startet und ob vor dem ersten steuerbaren Bild schon Spielzeit vergeht.

Liefere für das Storyboard eine Tabelle mit Sekunden, Bildausschnitt, einer dominanten Bewegung, Geräusch, sichtbarem Text und Übergang. Markiere freie Regieideen. Als Ausgangspunkt für etwa 30 Sekunden eignen sich Nachlass und Todeszeitpunkt, Funk um 19 Uhr, Nebel vor dem Fenster als Antwort auf den Wetterbericht, Fahrt zur Felsnadel und die Übergabe an die Steuerung. Verrate keine spätere Auflösung. Schlage eine kürzere Fassung vor, falls die Lesedauer leidet.

Umgesetzt wird erst, wenn die Eröffnung als Aufgabe in AUFGABEN.md steht. Bei Umsetzung nutze vorhandene Pixelgrafik aus Code. Prüfe zuerst, ob der Startbildschirm die Szene tragen kann. Für Phaser prüfe die installierte Version, nutze eine gemeinsame lokale Szenenuhr und leite Kameraposition, Nebelebenen und Untertitel daraus ab. Runde beim Zeichnen auf ganze Pixel. Halte die Szene unabhängig von der Dauer einer Sprachdatei abspielbar. Beende bei Überspringen alle laufenden Effekte, Audioquellen und Eingabehandler. Reguläres Ende und Überspringen sollen dieselbe Übergabe genau einmal auslösen.

Prüfe neues Spiel, Fortsetzen, frühes und spätes Überspringen, Fokuswechsel, fehlende Aufnahme, stummen Betrieb und Größenwechsel. Vergleiche Standbilder zu festen Zeitpunkten und prüfe Bewegung im laufenden Browser. Beschreibe, was man beim ersten eigenen Tastendruck sieht und hört.
