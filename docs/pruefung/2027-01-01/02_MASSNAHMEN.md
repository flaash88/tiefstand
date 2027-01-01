# Tiefstand: Maßnahmenliste aus der Prüfung (Stand Commit `2010739`, 31.12.2026)

Diese Liste fasst beide Prüfberichte zu umsetzbaren Punkten zusammen. Sie ist **spoilerfrei**. Wo ein Punkt Handlung, Bosse oder Enden berührt, steht nur die Nummer (S-xx, K-x); die konkreten Stellen und Vorschläge stehen in `SPOILER-nur-fuer-agenten/`.

**So ist sie zu lesen**

- **Paket** = Block in empfohlener Reihenfolge (A zuerst). Innerhalb eines Pakets ist die Reihenfolge frei.
- **Ordner** = wo die Arbeit voraussichtlich anfällt. Die Zuteilung an Ferdl, Mira und Kodo folgt `AGENTS.md`, nicht dieser Spalte.
- **Stand**: (a) heute in Code/Daten gebaut · (b) in den Repo-Dokumenten geplant, nicht gebaut · (c) weder gebaut noch geplant.
- **Rang**: Sofort (Fehler/totes Ende) · Muss · Soll · Kür. Der Rang ist das Urteil der Prüfung, keine Vorgabe.
- **Hängt an**: offene Entscheidung aus `03_ENTSCHEIDUNGEN.md` (ENT-xx) oder ein anderer Punkt. Ohne Eintrag ist der Punkt ohne Rückfrage planbar.
- **Beleg**: Dateipfad im Repo oder Befundnummer. UI-xx steht ausführlich in `notizen/runde-2/ui_und_systeme_repo.md`, K-x und die Balance in `notizen/runde-2/kampf_repo.md`, S-xx in `notizen/runde-2/story_nebenaktivitaeten_repo.md`.

**Vor dem Planen gegen `main` prüfen:** Die Befunde gelten für Commit `2010739`. Was seither behoben wurde, fällt weg. Zahlen und Zeilennummern können sich verschoben haben.

**Grenzen der Prüfung:** Kampf und Geschichte wurden aus Code, Daten und Dokumenten gelesen und nachgerechnet, nicht gespielt. Die Oberfläche lief im Browser ohne echte Grafikkarte, ohne Steam Deck und ohne Ton. Abgeleitete Zielwerte (Bildzahlen, Artenzahlen, Minuten) sind Startwerte zum Ausprobieren.

---

## Paket A: Kleine Fehler sofort

| ID | Maßnahme | Ordner | Stand | Rang | Beleg | Fertig, wenn | Hängt an |
|---|---|---|---|---|---|---|---|
| A-01 | Funkkasten überdeckt die Materialleiste bei 1280 px Breite | `src/ui/` | (a) Fehler | Sofort | UI-01; `src/ui/hud.ts:85-96, 134-143`; `belege/bilder/s12_radio_message_deck.png` | bei 1280×800 mit 11 und mehr Materialsorten keine Überdeckung | – |
| A-02 | Aktionsschild schneidet „Schlagen“ zu „Schlag…“ ab (Fenster bis 1340 px) | `src/ui/` | (a) Fehler | Sofort | UI-02; `src/ui/pc.css:186, 203-205`; `belege/bilder/crop_kampf_plate_deck.png` | Schildbreite folgt dem Inhalt; kein Abschneider bei 1280×800 und 1280×720 | – |
| A-03 | Anzeigegröße „Klein“ verkleinert alles außer der Pixelschrift | `src/ui/` | (a) Fehler | Sofort | UI-03; `src/ui/size.ts`; `belege/bilder/crop_s22_klein_hud_deckB.png` | bei „Klein“ verdecken Zähler die Symbole nicht, „Abbauen“ bleibt ganz lesbar | – |
| A-04 | Gespräch lässt sich nicht pausieren: Esc wird geschluckt, Menüknopf ausgeblendet, Uhr läuft weiter | `src/ui/` | (a) Schwäche | Sofort | UI-05; `src/ui/dialog.ts:20`, `src/ui/ui.css:448` | Esc im Gespräch öffnet das Pausenmenü, die Welt steht | – |
| A-05 | Schalter „Musik aus“ anbinden (Sollbild zeigt ihn, Klang-Teil bietet ihn an) | `src/ui/` | (a) Lücke | Sofort | UI-08; `docs/bilder/m17-schalter/aus-1366.webp`, `src/audio/volume.ts:48-53`, `src/ui/volume.ts` | Knopf sichtbar und wirksam | – |
| A-06 | Mengenzahlen in der Schnellleiste verdecken das halbe Symbol | `src/ui/` | (a) Schwäche | Soll | UI-04; `src/ui/pc.css:60` | Symbol bei zweistelliger Menge erkennbar | – |
| A-07 | Bildschirmtest in die Testkette: 1280×800, 1366×768, 1920×1080; Tasche, Craften, Truhe, Karte, Pause; prüft Überdeckung und abgeschnittenen Text | `tests/`, `src/ui/` | (c) | Muss | UI-32 (47 von 93 UI-Modulen ohne eigene Testdatei); Vorlagen in `belege/ui-skripte/` | Test schlägt bei A-01 bis A-03 im alten Stand fehl und ist im neuen grün | – |
| A-08 | Uhrzeit: erster Pegeldienst fällt in die zweite Spielminute, vor den ersten Tauchgang (Start 16:30, 30 s je Spielstunde) | `content/`, Spielbuch | (a) Widerspruch | Sofort | S-02; `content/spielwerte.json`, `SPIELBUCH.md:1062-1067` | Reihenfolge entspricht `SPIELBUCH.md`, Abschnitt 20 | – |
| A-09 | Sprachregel: Oberfläche schreibt „Stufe“, obwohl nur der Pegeldienst das Wort benutzen soll | `content/texte/` | (a) Regelverstoß | Sofort | `content/texte/oberflaeche.json:328` (`where.stage`) gegen `SPIELBUCH.md:914` | Wortwahl entspricht der Regel | – |
| A-10 | Eröffnung sagt „fest auf eine Frequenz gestellt“, das Funkgerät hat eine drehbare Skala | `content/texte/` | (a) Widerspruch | Sofort | S-10 | Text und Gerät stimmen überein | ENT-29 (neue Eröffnung) |
| A-11 | Textstelle verspricht Gedächtnis, gespeichert wird nichts; eine Wahl bleibt folgenlos | `content/texte/`, `src/core/` | (a) | Soll | S-18 | Versprechen eingelöst oder Text angepasst | – |
| A-12 | Seite „Steuerung“ nennt rund zehn Tasten nicht; B tut dasselbe wie I; F schaltet Vollbild neben E, R, D | `src/ui/` | (a) | Soll | UI-21, UI-22, UI-31 | Seite vollständig; Vollbild auf F11 oder Alt+Enter | – |
| A-13 | Einheitliche Schließen-Taste in der Anzeige (Tasche „C“, Truhe „Esc“, Karte „M“, obwohl Esc alle schließt); Einheiten „s“ gegen „Sek.“ | `src/ui/`, `content/texte/` | (a) | Kür | UI-29 und Kurzliste in Bericht 2 | einheitliche Anzeige | – |
| A-14 | `CHECKLISTE.md` mit dem Code abgleichen (vorhandene Taschenfunktionen stehen als offen); veraltete Stellen in `KONZEPT.md` (Gegner „nicht drin“, Touch-Steuerung); Testanleitung nennt eine Schaltfläche, die es nicht mehr gibt | Dokumente | (a) Pflege | Sofort | UI-36, S-10 | Dokumente stimmen mit `main` | `KONZEPT.md`: Daniel entscheidet |
| A-15 | Rechtsklick mit Bauteil in der Hand löst auf einem Gegenstand dessen Gespräch aus statt zu bauen | `src/ui/`, `src/engine/` | (a) | Soll | Kurzliste UI, Bericht 2 | Bauen hat Vorrang oder klare Regel | – |

## Paket B: Beute-Schleife schließen (Riff)

Alle Punkte waren schon im ersten Bericht „sofort zu beheben“ und sind bei `2010739` offen.

| ID | Maßnahme | Ordner | Stand | Rang | Beleg | Fertig, wenn | Hängt an |
|---|---|---|---|---|---|---|---|
| B-01 | Hangklemme (`ledge-clamp`) und Prallkeil (`deflector-wedge`) als Gegenstand, Rezept und Text ins echte Spiel; sie verbrauchen Tierbeute | `content/`, `content/texte/` | (a) Logik nur im Übungsraum | Sofort | `src/core/clamp.ts`, `src/core/wedge.ts`, `src/engine/practice/raum.json:112-125, 158-159`; `CHECKLISTE.md:58` | beide im normalen Spiel herstellbar; `shell-shard`, `crab-claw`, `venom-sac` stecken in mindestens einem Rezept | – |
| B-02 | Ruderblatt (`oar-blade`) als Fund mit `forEach: true`; Namensabweichung `oar` gegen `oar-blade` bereinigen | `content/` | (a) nur Übungsraum | Sofort | K-13; `src/contracts/content.ts` (Feld `forEach` vorhanden, von keinem Fund genutzt) | zweite Verteidigung neben dem Ausweichsatz im echten Spiel; im Koop bekommt sie jeder | – |
| B-03 | Salzfundstelle auf der Karte, damit die Algensuppe herstellbar ist und es Heilung unterwegs gibt | `content/`, `src/art/` | (a) fehlt | Sofort | `content/README.md:154-155`; `content/karten/riff.json` | Salz im normalen Spiel auffindbar; Materialtest teilt es nicht mehr von Hand zu | – |
| B-04 | `content/beute.json` an den Kern anbinden (F16) oder klar als Plan kennzeichnen; Verweise auf `iron`, `tendon`, `ink` bereinigen | `src/engine/`, `content/` | (a) nicht geladen | Sofort | `src/engine/content.ts:1-14`; nur `tests/content.test.ts` und `src/ui/carried.test.ts` lesen sie | eine einzige Wahrheit für Beute | – |
| B-05 | Inhaltstests: „jede Rezeptzutat hat eine Quelle im Spiel“ und „jedes Material steckt in mindestens einem Rezept“; die Ausnahmen im Kettentest streichen | `tests/` | (c) | Sofort | `tests/crafting-chain.test.ts:17-21`, `tests/content.test.ts` | beide Tests grün ohne Ausnahmeliste | B-01, B-03 |
| B-06 | Nachwachsen einschalten: `regrowDays` für Algen (2 Tage) und Treibgut (3 Tage) | `content/` | (b) Schalter fehlt | Muss | `content/kacheln.json` (in keiner Kachel gesetzt), `src/core/regrowth.ts`, `SPIELBUCH.md:367-372` | Baustoffe im Riff sind nicht mehr endlich | – |
| B-07 | Regel „jeder Stoff mindestens drei Verwendungen“ erfüllen: Korallenbruch 1, Salz 1, Segeltuch 2, Beute 0 | `content/` | (a) verfehlt | Muss | `SPIELBUCH.md:363`, `content/rezepte.json` | Regel per Test erzwungen | B-01 |
| B-08 | Tote Schalter schließen: `upgradeFactor` (Waffenverbesserung als Befehl), `RestPlaceState.isUpgraded`, Kleidung im Kern lesen, leere Ausrüstungsplätze in der Tasche | `src/core/`, `src/ui/`, `content/` | (a) Daten ohne Wirkung | Muss | K-7, K-8; `content/spielwerte.json`, `tests/combat-balance.test.ts:83`, `content/kleidung.json`, `src/core/fighting.ts:378`, `src/contracts/placed.ts:19-23, 49-54`, `src/ui/bagPage.ts:122-152` | jede sichtbare Zahl und jeder Platz hat Wirkung oder ist verborgen | – |

## Paket C: Die ersten 15 Minuten (zugleich die künftige Demo)

Schwerster Befund der ganzen Prüfung: Der Spieler erfährt in den ersten Minuten nicht überzeugend, warum er das Meer senken soll (S-01). Daniel hat das nach seinem Test selbst vermerkt (`KONZEPT.md:119`).

| ID | Maßnahme | Ordner | Stand | Rang | Beleg | Fertig, wenn | Hängt an |
|---|---|---|---|---|---|---|---|
| C-01 | Anlass fürs Absenken vor dem Ende des ersten Tauchgangs **zeigen** (etwas oder jemand, den man sieht, aber nicht erreicht), statt ihn spät am Funk zu nennen | `content/`, `content/texte/`, `src/art/` | (a) teilweise | **Muss, höchste Dringlichkeit** | S-01; `AUFGABEN.md:320-328` (M9) | ein fremder Erstspieler kann nach 10 Minuten in einem Satz sagen, warum, und findet den Grund ausreichend | Änderung an `STORY.md`: Daniel entscheidet, spoilerfrei fragen |
| C-02 | Der Hilfesuchende entwertet den Anlass selbst; die Frage „warum nicht hintauchen?“ bleibt offen | `content/texte/`, `content/karten/` | (a) | Muss | S-01; Details in `SPOILER_story.md` | die naheliegende Gegenfrage ist im Spiel beantwortet | C-01 |
| C-03 | „Eddas Becken“: in Minute 5 bis 8 selbst ein kleines Becken leeren | mehrere | (b) | Muss | `CHECKLISTE.md:61-66`; K13, F18, M24 | gebaut und im Einstieg erreichbar | – |
| C-04 | Künftige Wasserlinie in Welt und Karte | `src/ui/`, `src/engine/` | (b) | Soll | `CHECKLISTE.md:61-66`, `AUFGABEN.md:563-570` | vor dem Absenken sichtbar, was trocken fällt | – |
| C-05 | Quest heißt ab Spielstart „Die Schleuse reparieren“, bevor der Anlass bekannt ist; der Preis des Absenkens steht erst im Bestätigungsfenster | `content/`, `content/texte/` | (a) | Muss | S-01; `sluice.confirmTitle` | Questtitel folgt dem Wissensstand; Preis vorher erfahrbar | C-01 |
| C-06 | Das große Ziel steht nur an zwei freiwillig ansehbaren Gegenständen | `content/` | (a) | Soll | S-01 | liegt auf dem Hauptweg | C-01 |
| C-07 | Eröffnung neu (Daniel wünscht die Animation komplett überarbeitet; im Repo beschreibt M20 noch den Nachbau der alten Vorlage) | `src/art/opening/`, `content/texte/` | (c) im Repo | Muss | M20 in `AUFGABEN.md` | Aufgabe im Repo entspricht dem Wunsch | ENT-29 |
| C-08 | Ohnmacht: Bündel-Regel vor der ersten Ohnmacht erklären; Aufwach-Satz steht nur Sekunden und sagt nicht, was liegen blieb; keine eigene Inszenierung | `src/ui/`, `src/core/` | (a) | Soll | UI-18; `src/core/blackout.ts:10` | Zusammenfassung „was liegt wo“, Kompass zeigt hin | – |
| C-09 | Zielmaß: Anlass, erste Gefahr, erster Bau und erstes Absenken innerhalb der ersten 90 bis 120 Minuten; die erste Viertelstunde trägt eine Demo (mittlere Demo-Sitzung 14 Minuten) | Planung | (c) | Muss | Bericht 2, Abschnitt Spielzeit | Zeitmessung am gebauten Stand | ENT-01 |
| C-10 | Drei freie Orte im Riff ohne eine Zeile Text | `content/texte/` | (a) | Soll | Bericht 2, Abschnitt Welt | jeder besondere Ort hat Text | – |

## Paket D: Kampf im Riff fertig machen

| ID | Maßnahme | Ordner | Stand | Rang | Beleg | Fertig, wenn | Hängt an |
|---|---|---|---|---|---|---|---|
| D-01 | Boss auf die Karte: Arena, Rastplatz davor, Belohnung, Tipp nach drei Niederlagen (heute nur im Entwickler-Raum `?kampf&arena`, Belohnungslisten leer) | `content/`, `src/engine/` | (b) K9 offen | Muss | K-2; `content/karten/riff.json`, `AUFGABEN.md:533-538` | im normalen Spiel erreichbar, mit Belohnung | – |
| D-02 | Bossdauer: Plan „rund 5 Minuten“, Rechnung 40 bis 70 s. Dazu ein Test „Boss in Zielzeit mit einfachster Ausrüstung“ | `content/`, `tests/` | Widerspruch | Muss | K-3; `SPIELBUCH.md:745` | Planzahl und Daten stimmen überein | ENT-14 |
| D-03 | Eine Angriffskette setzt zwei Treffer (Folgetreffer nach 1,0 s, Schonfrist 0,6 s): 53 von 100 Leben auf Normal, 79 auf Rau | `content/`, `src/core/` | (a) Ausreißer | Muss | K-4; `src/core/fighting.ts:382` | kein Doppeltreffer aus einer Ansage | – |
| D-04 | Zwei der vier Angriffstypen lassen sich mit dem Ausweichsatz nicht verlässlich beantworten; der letzte Abschnitt kippt abrupt | `content/`, `src/art/boss/` | (a) | Muss | K-5, K-6; **nur in `SPOILER_kampf.md`** | jede Ansage hat eine erkennbare, gelernte Antwort | – |
| D-05 | Schwachstellentreffer: eigenes Zeichen und eigener Ton (`weakSpot` wird in der Darstellung nicht ausgewertet) | `src/engine/fight/`, `src/audio/` | (c) | Muss | `src/engine/fight/FightLayer.ts:298` | ohne Zahlen erkennbar, dass es ein Schwachstellentreffer war | – |
| D-06 | Trefferpause nach Wucht staffeln (Startwerte: Haken 3, Hammer 7 bis 8, Schlusstreffer 10 bis 12 Bilder; heute 3 und 6 für alle) | `src/engine/fight/` | (a) | Soll | `src/engine/fight/FightLayer.ts:34-37` | Hammer fühlt sich wuchtiger an als der Haken | – |
| D-07 | Mehr Gegnerplätze im Riff, in Lagen mit Höhe, Enge und zwei Arten zusammen (heute 3 Tiere, alle erst nach der Schleuse) | `content/karten/` | (a) zu wenig | Muss | `content/karten/riff.json`; `SPIELBUCH.md:704` | Gegnerdichte passt zur Entscheidung über das Gewicht des Kampfs | ENT-03 |
| D-08 | Durchhauen ohne Ausweichen gewinnt jede Übungslage: leichte Treffer sollen Kleine kurz stocken lassen, oder das Ausweichen muss sich lohnen | `src/core/`, `content/` | (a) | Muss | `SPIELBUCH.md:689-696`, `tests/k8-bouts.test.ts:91-112` | Test belegt, dass Ausweichen auf Normal besser ist als Durchhauen | – |
| D-09 | Waffenbalance: leichter Haken hat höchsten Schaden bei größter Nahkampf-Reichweite; Hammer lebt nur vom schweren Schlag; Harpune ist Nischenwaffe | `content/` | (a) | Soll | `tests/combat-balance.test.ts:118-158`, `src/core/hunting.ts:15-41, 266-270` | jede der drei Waffen hat eine Lage, in der sie die beste ist | – |
| D-10 | Schalter für Zittern und Blitze im Spiel (heute nur über die Systemeinstellung); „Weiterschlagen durch Halten“ | `src/ui/`, `src/engine/fight/` | (b) Feinschliff offen | Muss | `CHECKLISTE.md:119, 132`; `src/engine/fight/FightLayer.ts:121-122` | in den Einstellungen wählbar | – |
| D-11 | Kampf-Lehrstück im echten Spiel (heute nur Übungsraum) | `content/`, `src/ui/` | (c) | Soll | Bericht 2, Abschnitt Kampf | erster Kampf lehrt Ansage, Ausweichen, Bestrafen | C-01 |
| D-12 | Zweites Angriffsmuster je Art; Tag/Nacht-Unterschied im Verhalten | `content/`, `src/core/` | (c) | Soll | `content/gegner.json`, `src/core/hunting.ts` | Arten wiederholen sich weniger | ENT-03 |
| D-13 | Kleinere Unstimmigkeiten: „neun bis zehn Treffer“ gegen 8 beim Igel; veraltete Eigenwerte im Übungsraum | Dokumente, `src/engine/practice/` | (a) Pflege | Kür | K-13; `SPIELBUCH.md:668` | bereinigt | – |
| D-14 | Schwierigkeit ändert nur erlittenen Schaden, Luft und Bündelregel; keine Einzelregler | `src/core/`, `src/ui/` | (a) | Soll | `src/core/fighter.ts:91-96` | nach Entscheidung | ENT-12 |

## Paket E: Roter Faden vorziehen

| ID | Maßnahme | Ordner | Stand | Rang | Beleg | Fertig, wenn | Hängt an |
|---|---|---|---|---|---|---|---|
| E-01 | Hauptgeschichte aller Stufen grob begehbar, mit Zeitmessung, **vor** dem Koop-Schritt (heute Schritt 5, hinter Koop und „Leben im Hafen“) | alle | (b) spät | Muss | `SPIELBUCH.md`, Abschnitt 22 | gemessene Hauptweg-Zeit liegt vor | ENT-05 |
| E-02 | Stundenziel in `KONZEPT.md` ersetzen: „5–10 h“ ist nur noch der Hauptweg | `KONZEPT.md` | (a) überholt | Muss | `SPIELBUCH.md:930-946`, `KONZEPT.md:101` | drei Zielwerte stehen im Konzept | ENT-01 |
| E-03 | Story-Punkte S-03 bis S-09 abarbeiten (Antrieb, Erklärlast, Ton, Wollen der Figur, Folgen von Einwänden, Gewichtung der Enden) | `STORY.md`, Spielbuch, `content/texte/` | (b) Papier | Muss | **nur in `SPOILER_story.md`**, gleiche Nummern | je Punkt Entscheidung: ändern oder begründet lassen | Änderungen an `STORY.md`: Daniel entscheidet, spoilerfrei fragen |
| E-04 | Nebenquests: rund 20 Einmal-Mechaniken für 170 Minuten (S-12); ein Drittel gehört zur selben Rätselfamilie, keine nutzt Kampf oder Tauchen unter Luftdruck (S-13) | Spielbuch | (b) | Muss | `SPIELBUCH.md:818-848` | Plan je Quest: eigene Mechanik oder Familie | ENT-07 |
| E-05 | Die zwei gebauten Nebenquests bestehen aus Hingehen, Benutzen, Warten (S-11) | `content/` | (a) | Soll | `content/quests.json` | jede hat eine eigene Tätigkeit | – |
| E-06 | Nebenaktivitäten: sieben sind nur eine Tabellenzeile (S-15); vorn gehäuft, hinten keine neuen (S-16); 1 von 14 gebaut (S-17) | Spielbuch | (b) | Muss | `SPIELBUCH.md:856-883, 1134-1147` | die ersten vier bis fünf haben einen beschriebenen Ablauf | ENT-08 |
| E-07 | Weltgedächtnis und Vertrauen: nur auf Papier. Billigster Einstieg sind zustandsabhängige Bemerkungen zum letzten Absenken und zu Mitgebrachtem | `src/core/`, `content/texte/` | (b) | Soll | S-18; `SPIELBUCH.md:758-803, 1112-1132` | erste Bewohner reagieren auf den Weltzustand | – |
| E-08 | Füllung zwischen den besonderen Orten (Höhlen und Vorkommen aus dem Startwert der Welt) ist „vorgemerkt, ohne Termin“ | `src/core/`, `content/` | (b) ohne Termin | Muss | `AUFGABEN.md:589-592` | Termin und Umfang festgelegt | – |
| E-09 | Stufe 5 ist die längste Strecke ohne neues freiwilliges Tun (S-20); ungleiche Verteilung der Quests (S-14) | Spielbuch | (b) | Soll | `SPOILER_story.md` | Dichte je Stufe ausgeglichen | ENT-07 |

## Paket F: Eingabeschicht

| ID | Maßnahme | Ordner | Stand | Rang | Beleg | Fertig, wenn | Hängt an |
|---|---|---|---|---|---|---|---|
| F-01 | Eine zentrale Tabelle Aktion → Taste → Anzeigename (Abfragen heute über rund zehn Dateien verstreut) | `src/ui/` | (a) verstreut | Muss | UI-24; `src/ui/keyboard.ts:6-17`, `desk.ts`, `chart.ts` u. a. | keine `code ===`-Abfrage mehr außerhalb der Tabelle | – |
| F-02 | Tasten umbelegen (Spielbuch verspricht „jede Taste ist umlegbar“; als M5 am Koop-Schritt geplant) | `src/ui/` | (b) | Muss | `SPIELBUCH.md:49`, `CHECKLISTE.md:94` | im Menü umstellbar, gespeichert, Anzeigen folgen | F-01 |
| F-03 | Gamepad: Eingabe als weitere Quelle des `InputFrame`, Fokus-Navigation in Tasche/Craften/Truhe/Karte, Tastenschilder je Gerät, Bildschirmtastatur für Textfelder, Zielen mit dem rechten Stick | `src/engine/`, `src/ui/`, `src/contracts/` | (b) ohne Termin | Muss fürs Deck | UI-25; `src/engine/engine.ts:41-42`, `src/contracts/input.ts` | ganzes Spiel ohne Maus und Tastatur bedienbar | ENT-22 |
| F-04 | Tastenschilder auf 12 px (heute 10 px); kleine Klickziele (18×18 px und ähnlich) | `src/ui/` | (a) | Soll | UI-13, UI-14 | kleinste Schrift bei 1280×800 mindestens 12 px | – |
| F-05 | Zwei im Spielbuch genannte Tasten fehlen: L (Tauchlicht) und X außerhalb des Fensters (zweites Hilfsmittel) | `src/ui/` | (b) | Soll | UI-23 | vorhanden oder Spielbuch angepasst | Paket I |

## Paket G: Grundausstattung für Steam

Der Weg zu Steam (Hülle, Steamworks, Fristen, Wunschlisten) steht ausführlich in Bericht 1. Daniel hat Steam am 31.12.2026 als Ziel festgelegt; im Repo kommt das Wort noch nicht vor.

| ID | Maßnahme | Ordner | Stand | Rang | Beleg | Fertig, wenn | Hängt an |
|---|---|---|---|---|---|---|---|
| G-01 | Steam als Ziel in `KONZEPT.md` und `AGENTS.md` festschreiben, samt Folgen für Gamepad, Dateispeicherung, Sprache, 1280×800 als Prüfgröße | Dokumente | (c) | Muss | `AGENTS.md:69-71`, `KONZEPT.md:5` | steht im Repo | PR „Daniel entscheidet:“ |
| G-02 | Startbildschirm: Einstellungen, Credits, Versionsnummer, „Beenden“ | `src/ui/` | (c) | Muss | UI-07; `src/ui/start.ts:49` | Lautstärke vor Spielstart einstellbar | – |
| G-03 | Fenstermodus, Bildratenbegrenzung, Mindestgröße (unter 1080×610 bricht das Layout) | `src/ui/`, Hülle | (c) | Muss | UI-16; `src/ui/fullscreen.ts` | Mindestgröße 1280×720 erzwungen | G-06 |
| G-04 | Globaler Fehlerfänger, Absturzbildschirm mit „Spielstand mitnehmen“ und „Neu laden“, Behandlung eines verlorenen Grafikkontexts | `src/main.ts`, `src/engine/` | (c) | Muss | UI-26 | provozierter Fehler zeigt den Hinweisbildschirm | – |
| G-05 | Fließtext-Schrift mitliefern (heute je Betriebssystem eine andere, Auslöser für Abschneider) | `src/ui/` | (a) | Soll | UI-12; `src/ui/ui.css:17, 28, 37` | gleiche Laufweite auf jedem System | ENT-28 |
| G-06 | Technischer Vorversuch von wenigen Tagen: Desktop-Hülle, eine Steamworks-Anbindung, Overlay, Spielstand als Datei, Gamepad als Eingabequelle, Schriftprüfung bei 1280×800 | neu | (c) | Muss | Bericht 1, Abschnitt Steam | Ergebnis dokumentiert; erst danach Koop-Transport festlegen | – |
| G-07 | Dateischicht für Spielstände (Steam Cloud gleicht Dateien ab, nicht Browser-Speicher) | `src/engine/` | (c) | Muss | `src/engine/saveStore.ts`; Bericht 1 | Spielstand liegt als Datei | G-06 |
| G-08 | Sprachschicht: eine Datei je Sprache, Gebietsschema an einer Stelle (heute fest `de-AT`), keine zusammengesetzten Sätze | `content/texte/`, `src/ui/` | (c) | Muss | UI-28, UI-30; `src/ui/saves.ts:21` | zweite Sprache ohne Codeänderung zuschaltbar | ENT-19 |
| G-09 | Materialleiste zeigt dauerhaft jede besessene Sorte und wächst mit jeder Stufe | `src/ui/` | (a) | Muss | UI-20; `src/ui/hud.ts:85-96` | nur zuletzt Verändertes oder Angeheftetes | – |
| G-10 | Untertitel: Längenprüfung in der Textkette (Richtwert 38 bis 40 Zeichen je Zeile, zwei Zeilen; heute bis 155 Zeichen), Optionen für Größe und Hintergrund | `tools/`, `src/ui/` | (c) | Muss / Soll | Bericht 2, Prüfliste | Prüfung läuft im CI | – |
| G-11 | Funk-Regie: Warteschlange mit Vorrang, nie zwei Stimmen zugleich, nie in Gefahr; 7 von 30 Funksprüchen hängen an erneutem Benutzen des Geräts | `src/audio/`, `src/ui/` | (c) | Soll | `SPIELBUCH.md:1160-1165`, `CHECKLISTE.md:55` | Regeln im Spielbuch und gebaut | – |
| G-12 | Ton: Lautheit einmal messen; Klänge für Überfahren, Klick, Fenster, „geht nicht“; fünfter Regler (Spielbuch nennt fünf, gebaut sind vier) | `src/audio/`, `src/ui/` | (a)/(c) | Muss / Soll | `src/audio/index.ts`, `src/contracts/modules.ts:111-133` | Messwert dokumentiert | – |
| G-13 | Barrierefreiheit: Halten statt Klicken, Lebenszahl zuschaltbar (heute nur per Maus-Überfahren), Steam-Etiketten prüfen | `src/ui/` | (a) teilweise | Soll | UI-19; `src/ui/size.ts:7-13` | belegbare Etiketten dokumentiert | ENT-10 |
| G-14 | Erfolge und Statistik | `src/core/`, `src/ui/` | (b) | Soll | `SPIELBUCH.md:1167-1172` | nach Entscheidung | ENT-20 |
| G-15 | Touch-Code wird mitgebaut, obwohl die Checkliste Handysteuerung ausschließt | `src/ui/` | (a) | Kür | UI-33 | entfernt oder begründet behalten | ENT-15 |
| G-16 | Gegenstände: Kategoriezeile (Art · Stufe · nass/trocken · Stufenwort), zweites Textfeld `lore`, Längenbudgets in `content/README.md` | `src/contracts/`, `content/texte/`, `src/ui/` | (c) | Soll | Bericht 1, Textvorlage | Schema erweitert | ENT-24, ENT-25 |
| G-17 | Inventar-Komfort: Stern zum Schützen, „in alle nahen Truhen“, drei bis sechs angeheftete Rezepte, Kettencraften fehlender Zwischenteile | `src/ui/`, `src/core/` | (b)/(c) | Soll | Bericht 1, priorisierte Liste | in dieser Reihenfolge | – |
| G-18 | Spielstand-Export ist unverschlüsseltes, unsigniertes JSON | `src/engine/` | (a) | Kür | UI-34 | für Koop und Erfolge bewertet | ENT-20 |
| G-19 | Nach Rückkehr des Fokus läuft das Spiel ohne Zutun weiter | `src/ui/` | (a) | Soll | UI-17 | bleibt im Pausenmenü | – |
| G-20 | Pixelschrift fehlen Zeichen, die man in Truhennamen tippen kann | `src/ui/`, `src/art/` | (a) | Kür | UI-11 | fehlende Zeichen ergänzt oder Eingabe begrenzt | – |

## Paket H: Textkette

| ID | Maßnahme | Ordner | Stand | Rang | Beleg | Fertig, wenn | Hängt an |
|---|---|---|---|---|---|---|---|
| H-01 | Stilblatt mit Glossar und erlaubten Regionalismen (Texte sind österreichisch gefärbt, Sprechvorgabe ist Hochdeutsch) | `content/README.md` | (c) | Muss | S-19 | Blatt im Repo, Review prüft dagegen | ENT-09 |
| H-02 | Automatische Prüfung auf Zeilenlänge und Sprachregeln (`tools/` ist leer, obwohl das Spielbuch dort eine Prüfung nennt) | `tools/` | (b) | Muss | S-19 | läuft im CI | – |
| H-03 | 24 von 36 Dialogknoten sind sprecherloser Erzähltext, obwohl es laut Beschluss keinen Erzähler gibt | `content/texte/` | (a) Widerspruch | Muss | `SPIELBUCH.md:1040-1054` | in Figurenrede umgeschrieben oder ausdrücklich stumm | ENT-09 |
| H-04 | Menschlicher Leser für jede ausgelieferte Zeile vor einer Veröffentlichung | Ablauf | (c) | Muss | Bericht 2, Abschnitt KI-Texte | Ablauf steht in `AGENTS.md` | ENT-06 |

## Paket I: Unter Wasser

| ID | Maßnahme | Ordner | Stand | Rang | Beleg | Fertig, wenn | Hängt an |
|---|---|---|---|---|---|---|---|
| I-01 | Teil 4b vorziehen: Vertreiben mit der Harpune, Licht, Jagen, die sechs Unterwasser-Gefahren, die Luft statt Leben kosten; dazu Ausweichen im Wasser. Heute bedroht im Wasser außer der Luft nichts | `src/core/`, `content/`, `src/art/` | (b) spät | Muss | K-11; `SPIELBUCH.md:75-85, 629`; `src/core/fighting.ts:243` | Tauchen hat eigene Gefahren mit lesbarer Antwort | ENT-04 |
| I-02 | Wasser ist im Landkampf eine vollständige Schutzzone (Gegner greifen niemanden an, dessen Brust unter Wasser ist, und gehen nie hinein) | `src/core/` | (a) | Muss | K-12; `src/core/hunting.ts:61-66`, `src/core/paths.ts:43` | Becken sind kein risikofreier Ausweg mehr | ENT-04 |

## Paket J: Koop

| ID | Maßnahme | Ordner | Stand | Rang | Beleg | Fertig, wenn | Hängt an |
|---|---|---|---|---|---|---|---|
| J-01 | Transport festlegen (Steam-Lobbys mit Gastgeber oder eigener Server mit Raumcode) erst nach dem Vorversuch | `src/net/`, `server/` | (c) | Muss | Bericht 1, Abschnitt Koop | Entscheidung dokumentiert | G-06, ENT-21 |
| J-02 | „Höchstens drei Angreifer“ zählt weltweit statt je Spieler | `src/core/` | (a) Koop-Falle | Muss | K-9; `src/core/hunting.ts:111-115` | Grenze je Spieler | – |
| J-03 | Aufhelfen (geplant 15 s; Ohnmacht dauert fest 1 s), Skalierung kleiner Gegner (+60 % geplant), Boss-Skalierung nach Spielern in der Nähe mit flacherer Kurve (Startwert ×1,35 für den zweiten Spieler; heute ×1,6) | `src/core/`, `content/` | (b) | Muss | K-10; `SPIELBUCH.md:955, 983`, `src/core/blackout.ts:10` | gebaut und getestet | ENT-13 |
| J-04 | Regeln für Dinge: Zuwerfen, Truhe „in Benutzung“, Schützen, kein Verdoppeln; geschützte Truhen vom Lager-Craften ausnehmen | `src/core/`, `src/ui/` | (b) | Muss | Bericht 1; F5/K4 | zwei Spieler an einer Truhe ohne Fehler | – |
| J-05 | Koop-Oberfläche: Namensschild, Partner auf Karte und Kompass, Aufhelfen mit Zeit und Richtung, sauberes Trennen, acht Rufe und Fingerzeig | `src/ui/` | (b) | Muss | `CHECKLISTE.md:83-94` | zum Koop-Start vorhanden | – |
| J-06 | Vertrag erlaubt 4 Spieler, Spielbuch nennt 2 | `src/contracts/`, Spielbuch | Widerspruch | Muss | `src/contracts/player.ts:12`, `SPIELBUCH.md:950` | eine Zahl | ENT-13 |

## Paket K: Inhalt der Stufen 2 bis 5

Kein Einzelpunkt, sondern die Hauptarbeit nach dem roten Faden. Maßstab aus Bericht 1: rund 150 bis 180 Gegenstände insgesamt (heute 29), je Absenkung etwa 30 neue Dinge, Ketten nie länger als zwei Schritte; jede Zutat mit Quelle und jedes Material mit Zweck, per Test erzwungen (B-05). Kampf: Plan 12 Landarten plus 6 Unterwasser-Gefahren liegt am unteren Rand des abgeleiteten Richtwerts. Welt: sieben besondere Orte je Stufe sind ohne Füllung (E-08) dünn.

## Paket L: Spieltests

| ID | Maßnahme | Rang | Beleg | Hängt an |
|---|---|---|---|---|
| L-01 | Runden mit je etwa fünf fremden Erstspielern, stumm beobachtet, die ersten 30 Minuten; spätestens vor einer öffentlichen Demo | Muss | Bericht 2, Prüfliste | Daniel organisiert |
| L-02 | Nicht getestet und nachzuholen: echte Grafikkarte, Steam-Deck-Hardware, Firefox und Safari, Ton, die öffentliche Fassung auf GitHub Pages | Muss | Bericht 2, Abschnitt Oberfläche | – |

---

## Was ausdrücklich gut ist und so bleiben soll

- Speichern und Laden (drei Plätze, doppelte Ablage, alter, beschädigter und verweigerter Speicher sauber behandelt).
- Bedienung komplett per Tastatur mit sichtbarem Fokus; der Weg zum Gamepad ist dadurch kurz.
- Treffergefühl (Bildstillstand, Zittern, Rückstoß, 26 Kampf-Klangereignisse, Ton je Ansage).
- Taschen- und Craften-Oberfläche (Suche, Sortieren, „Gebraucht für“, Fundort, Craften aus Hafen-Truhen).
- Karte und Kompass.
- Textqualität der vorhandenen Zeilen: kurz, eigener Ton, kein Tippfehler.
- 3.284 Tests in 213 Dateien ohne Fehlschlag; kein JavaScript-Fehler in über 25 Sitzungen.

## Bewusste Projektentscheidungen, die die Prüfung stützt (nicht als Lücke behandeln)

Keine Haltbarkeit, unbegrenzte Tasche, kein Gewicht, keine Zufallsbeute, Bündel statt Totalverlust, Hunger nur als Bonus, kein Set-Bonus, keine Schadenszahlen, kein Kampf unter Wasser (aber siehe Paket I), kein Zoom, kein Textchat.
