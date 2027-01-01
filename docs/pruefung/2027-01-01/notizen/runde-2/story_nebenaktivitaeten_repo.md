# Tiefstand: Geschichte, Quests, Nebenaktivitäten, NPCs und Spielzeit (Repo-Prüfung, spoilerfrei)

Stand: `Repo-Wurzel`, Commit 2010739 (main, 31.12.2026 abends). Nur lokale Dateien gelesen, kein Code ausgeführt, kein Web. Der Klon ist flach (1 Commit), eine Commit-Historie gibt es darin nicht.

**Spoilerregel:** Diese Datei enthält keine Wendungen, Auflösungen, Enden, Bossnamen späterer Stufen, Questlösungen und nichts, was nur in `SPIELBUCH-GEHEIM.md` oder im Spoilerteil von `STORY.md` (ab Zeile 75) steht. Konkrete Kritik mit Namen und Handlungspunkten steht unter denselben Nummern (S-01 bis S-20) in `SPOILER-nur-fuer-agenten/SPOILER_story.md` (nur für die Entwickler-Agenten).

**Lesehilfe:** (a) = im Code/in den Daten gebaut, (b) = in den Dokumenten geplant, nicht gebaut, (c) = weder noch. Zählungen stammen aus Skripten in `(Prüfumgebung)/story/` (`counts.py`, `inv.py`, `map.py`). „Einschätzung“ steht nur unter „Inferences“.

---

## 1. Hauptgeschichte: Aufbau, Prämisse, Motivation, Konflikt, Tempo, Konsistenz

### Takeaway
Die Geschichte ist auf dem Papier ungewöhnlich sorgfältig gebaut (fünf Stufen, je eine Fährte auf dem Hauptweg, zwei gleichwertige Enden, niemand ist böse) und im Ton eigenständig; ihre Schwächen liegen in flach eskalierenden Motiven in Stufe 1 bis 3, einer sehr hohen Erklärlast in Stufe 4 und 5, einer Hauptfigur ohne eigenes Wollen und einer Spannung zwischen Märchenlogik und Aktenrealismus. Gebaut ist davon nur der erste von fünf Akten in einer Kurzfassung (4 Hauptschritte).

### Cited Findings
- (b) Fünf Akte, einer je Pegelstufe: Riff, Algenwald, Wrackfeld, Versunkener Ort, Tiefer Graben, jeweils nass und trocken — `KONZEPT.md:89-95`, `SPIELBUCH.md:198-206`.
- (b) Je Stufe eine Hauptfigur mit Haltung zum Absenken: Veit (dafür), Rosa (dagegen), Ilja (dafür, „bis er es begreift“), Marta (dagegen), in Stufe 5 „die Stimme“ — `STORY.md:38-46`. „Niemand ist böse. Jeder hat aus seiner Sicht recht.“ — `STORY.md:46`.
- (b) Vier Leitfragen ziehen durch das Spiel (wer spricht, warum hat Edda geschwiegen, warum liegt hier ein Meer, warum werden die Steine wärmer) — `STORY.md:29-34`.
- (b) Antrieb je Akt: Edda hat „für jede Schleuse eine Seite“ hinterlassen; die Seite für die nächste Schleuse verwahrt jeweils der zuletzt getroffene Bewohner — `STORY.md:29`, `STORY.md:134` (Struktur; Wortlaut der späteren Seiten nur im Spoilerteil).
- (b) Jede Schleuse verlangt eine andere Tätigkeit (reparieren, freischneiden, unter Strom setzen, nach Akten einstellen) — `SPIELBUCH.md:900`; Kosten je Schleuse — `SPIELBUCH.md:903-909`.
- (b) Je Stufe ein „Moment, den man nicht vergisst“ — `SPIELBUCH.md:200-206`; `KONZEPT.md:17`.
- (b) Zwei Enden an der letzten Schleuse, „beide gleich viel wert“, dazu ein kurzer Epilog je Bewohner — `KONZEPT.md:48`; laut Plan je rund 15 Minuten lang (Struktur) — `SPIELBUCH-GEHEIM.md:237-238`. Im Koop brauchen beide Entscheidungen zwei Stimmen — `STORY.md:184`.
- (b) Vor dem letzten Gespräch müssen sechs Dinge geschehen sein; fehlt eines, führt der Kompass hin — `STORY.md:164` (Inhalt der sechs nur im Spoilerteil).
- (b) Fährtenregel: Alles für die Auflösung Nötige liegt auf dem Hauptweg, Nebenquests „vertiefen es, sie ersetzen nichts“ — `STORY.md:186-188`; „Die Hauptgeschichte versteht man ohne eine einzige Nebenquest.“ — `SPIELBUCH.md:824`.
- (b) Kein Zeitdruck in der Hauptgeschichte — `SPIELBUCH.md:1072`; „Wann abgesenkt wird, entscheidet der Spieler. Niemand drängt, nichts läuft ab.“ — `KONZEPT.md:57`.
- (b) Verzweigung: Entscheidungen ändern Dialoge, Einzüge, Epiloge und Einzelheiten, nie Schleusen, Hauptwege oder Rezepte — `KONZEPT.md:46`. „Regel der drei Echos“ (sofort, Tage später, mindestens eine Stufe später) — `SPIELBUCH.md:1116-1126`. Der geheime Teil führt dazu 15 Pflichtzeilen, also 45 geplante Folgemomente — `SPIELBUCH-GEHEIM.md:252-268` (nur gezählt).
- (a) Gebaut: 4 Quests mit 9 Schritten, davon 2 Hauptquests mit 4 Schritten (Funkgerät benutzen, Schleuse reparieren, absenken, Veit finden) — `content/quests.json`, `content/texte/quests.json`.
- (a) Entscheidungen im Spiel: 3 Einträge — `content/entscheidungen.json`: `erster-zug` (2 Optionen), `direktor-geborgen` (1 Option, technische Marke), `limeback` (2 Optionen). Folgen: `erster-zug` ändert genau einen Funksatz und einen Bretttext (`content/texte/funk.json` `gegenzug-auf-bauer`/`gegenzug-auf-springer`; `content/texte/dialoge.json` `schachbrett-e5`/`schachbrett-d5`). Für `limeback` stehen bei beiden Ausgängen leere Folgenlisten (`"effects": []`) — `content/bosse.json` (`fates`); kein Dialog und kein Funkspruch fragt diese Entscheidung ab (grep über `content/texte/*.json`).
- (a) 19 Antwortmöglichkeiten in Dialogen; nur 2 setzen eine Entscheidung, 1 startet einen Folgedialog, der Rest ist Ton oder Navigation — `content/texte/dialoge.json` (Zählung `counts.py`).
- (a) Ein Dialogtext verspricht Gedächtnis („Er merkt sich das. Man sieht es ihm an.“), die zugehörige Wahl hat aber keine `effects` — `content/texte/dialoge.json`, Dialog `direktor-nass`, Wahl `beleidigen`. Die Oberfläche merkt sich gehörte Gesprächsstellen nur zum Nachlesen: „Für die Spiellogik ist nichts davon wichtig.“ — `src/ui/memory.ts` (Kommentar zu `Memories`).
- (a) Eine Wahl im wichtigsten Gespräch der Stufe 1 (zwei Antworten auf Veits Übergabe) führt in beiden Fällen zum selben Knoten und wird nicht gemerkt — `content/texte/dialoge.json`, Dialog `veit-handschuh`, Knoten `seite`.
- (b) Dokumentstatus: `STORY.md` „Freigegeben von Daniel am 25.12.2026. Überarbeitet am 28.12.2026 nach mehreren unabhängigen Prüfungen.“ — `STORY.md:5`. Bei Widersprüchen gilt `STORY.md` vor dem geheimen Spielbuch — `SPIELBUCH-GEHEIM.md:5`.
- Widersprüche und Unstimmigkeiten zwischen öffentlichen Quellen (spoilerfrei benennbar):
  - **W1** Der Anfang laut Plan: erst erster Tauchgang, dann Becken in Minute 5 bis 8, dann „Um 19 Uhr der Pegeldienst“ — `SPIELBUCH.md:1062-1067`. Laut Daten beginnt das Spiel um 16:30 (`startMinuteOfDay: 990`) bei 720 Sekunden je Tag — `content/spielwerte.json` (`time`); eine Spielstunde dauert also 30 Sekunden, 19 Uhr kommt rund 70 bis 75 Sekunden nach Spielbeginn (Rechnung; die Uhr läuft schon in den letzten 4,9 Sekunden des Films, `src/ui/intro.ts:10-14`).
  - **W2** Die Eröffnung sagt, das Funkgerät sei „fest auf eine Frequenz gestellt“ — `content/texte/oberflaeche.json` `intro.lines[1]`; die Vorlage nennt Klebeband — `docs/entwurf/eroeffnung/README.md` („Wichtig beim Nachbauen“). Am Funkgerät im Spiel dreht man die Frequenz von 500 bis 1700 kHz — `content/texte/skala.json`, `oberflaeche.json` `radio.dial`.
  - **W3** Sprachregel: „Stufe“ sagt nur der Pegeldienst, Oberfläche und Bewohner sagen „Schleuse“ — `STORY.md:144`, `SPIELBUCH.md:914`. Die Oberfläche hat den Text `"stage": "Stufe {stage}"` — `content/texte/oberflaeche.json:328` (`where.stage`).
  - **W4** `KONZEPT.md:117` führt für den Prototyp „Nicht drin: Gegner“; im Stand gibt es 3 Arten und 3 Begegnungen auf der Karte — `content/gegner.json`, `content/karten/riff.json` (`kind: "stranded"`). `KONZEPT.md:115` nennt außerdem Touch-Steuerung, obwohl das Handy kein Ziel mehr ist (`KONZEPT.md:5`).
  - **W5** `tests/prototyp-testanleitung.md:5` verlangt „Lies die Einleitung bis ‚An Land gehen‘“; eine solche Schaltfläche gibt es im Film nicht mehr (nur `intro.skip`: „Überspringen“).
  - **W6** „Acht Menschen gehören am Ende zum Hafen“ — `SPIELBUCH.md:758`; eine der Wahlmöglichkeiten in Stufe 3 ist ein Paar (`SPIELBUCH.md:789`), dann wären es neun.
  - **W7** `KONZEPT.md:66-72` nennt 7 Nebenaktivitäten, `SPIELBUCH.md:856-871` führt 14. Kein Widerspruch im engen Sinn, aber das spoilerfreie Dokument für den Auftraggeber unterschlägt die Hälfte des Plans.
  - **W8** Eine auffällige Zahl kommt im versteckten Sender und bei einer Hauptfigur identisch vor — `content/texte/funk.json` `schwimmkurs-hoererpost` und `content/texte/dialoge.json` `veit-gefunden`/`lange`. Ob Absicht, steht nirgends (Details S-10).
  - Weitere Unstimmigkeiten betreffen die Auflösung und stehen nur in der Spoilerdatei (S-10).

### Inferences
- **S-03 (Eskalation):** Der spielerseitige Grund, weiterzumachen, ist in Stufe 1, 2 und 3 im Kern derselbe Typ (jemand braucht es, Eddas nächste Seite schickt weiter). Der Einsatz wächst laut Plan erst in Stufe 4 sprunghaft. Weil zugleich Zeitdruck ausdrücklich verboten ist, wird die Dringlichkeit nur behauptet, nie gespürt. Das ist die wahrscheinlichste Stelle für ein Durchhängen in der Spielmitte.
- **S-04 (Erratbarkeit):** Die zentrale Identitätsfrage dürfte für aufmerksame Spieler schon am Ende von Stufe 1, spätestens in Stufe 2 erratbar sein, weil der Hauptweg dort mehrere deutliche Hinweise auf einmal legt. Der Plan rechnet teilweise damit. Riskant wird es nur, wenn Stufe 4 die Antwort als Überraschung inszeniert; die zweite, größere Enthüllung ist dagegen gut gestaffelt (je Stufe genau eine Fährte).
- **S-05 (Erklärlast):** Stufe 4 und 5 müssen sehr viel Information transportieren, und der Plan enthält eine lange Liste von Begründungen, warum naheliegende Abkürzungen nicht gehen. Dazu die Sechs-Punkte-Bedingung vor dem Schlussgespräch. Das ist der klassische Ort für Erklärblöcke und „Lore erzählt statt gezeigt“; die Dokumente bemühen sich erkennbar um Zeigen, aber die Menge ist hoch für 85 geplante Minuten.
- **S-06 (Tonlage):** Der Alltagston ist trocken-komisch und märchenhaft (ein beleidigter Fisch mit Messingschild, ein Mann, der seit Jahren in einer Luftblase sitzt und mit einer Möwe redet), die Hintergrundgeschichte dagegen akten- und technikgenau. Beides für sich ist gut; zusammen muss der Text entscheiden, wie wörtlich die Welt genommen werden will, sonst stellen Spieler Plausibilitätsfragen, die die Fabel nicht aushält.
- **S-07 (Hauptfigur):** Die Spielfigur arbeitet bis kurz vor Schluss die Liste einer anderen Person ab und spricht laut Plan sehr spät zum ersten Mal selbst. Ein eigenes Wollen oder ein eigener Verlust liegt nicht auf dem Hauptweg; der persönlichste Bezug der Figur zur Welt steckt in einer Nebenquest.
- **S-08 (Widerspruch ohne Folge):** Zwei der vier Bewohner sind gegen das Absenken, aber das Spiel kennt bis zur letzten Schleuse kein „Nein“ und keinen Mittelweg. Die Einwände lösen laut Plan bis dahin keine spielerische Weiche aus. Das ist als Thema gewollt, kann sich in Stufe 2 aber wie eine Scheinwahl anfühlen.
- **S-09 (Enden):** Zwei Enden, in der Länge symmetrisch geplant, aber im Arbeitsaufwand davor und in dem, was danach vom Kernspiel übrig bleibt, ungleich. Das Team kennt das Risiko (es gibt eine geplante „Gegenprobe“), gelöst ist es auf dem Papier nicht.
- **S-10 (Konsistenz):** Die öffentlichen Dokumente sind untereinander weitgehend stimmig; die oben genannten W1 bis W8 sind Kleinigkeiten, W1 (Uhr) und W2 (Frequenz) fallen aber in die ersten zwei Spielminuten. Im geheimen Material gibt es zusätzlich einige Stellen, an denen mehrere Zufälle dieselbe erzählerische Aufgabe erledigen.
- Stärken, klar benannt: die Prämisse (dieselbe Gegend erst tauchend, dann zu Fuß) ist mit der Geschichte verzahnt statt aufgesetzt; die Fährtenregel verhindert, dass Wichtiges in Nebenquests verschwindet; „kein Bösewicht“ ist konsequent durchgezogen; beide Enden haben einen sichtbaren Preis; die vorhandenen Texte sind handwerklich gut (kurz, eigener Witz, keine Füllsätze).
- Themen (aus dem öffentlichen Teil ablesbar): Verantwortung für Unumkehrbares, Fragen vor dem Entscheiden, Erben eines unfertigen Plans, Verlust als Preis von Hilfe.

### Gaps
- Ob Tempo und Logik halten, ist ungemessen: Der „rote Faden bis zum Ende“ (grob begehbare Hauptgeschichte aller Stufen, nur fürs Team) ist erst Schritt 5 des Bauplans — `SPIELBUCH.md:1084`. Bis dahin sind alle Aussagen zu Stufe 2 bis 5 Papierbewertungen.
- Wie die sechs Vorbedingungen vor dem Schlussgespräch im Spiel präsentiert werden, ist nicht entworfen (nur „als Tätigkeit und nicht als Liste“, `STORY.md:164`).
- Die Commit-Historie fehlt im flachen Klon; wann welche Storytexte zuletzt geändert wurden, lässt sich nur aus Datumsangaben in den Dokumenten ablesen.

---

## 2. Die ersten 15 Minuten: Wie und wann erfährt man, warum das Meer gesenkt wird?

### Takeaway
Im aktuellen Stand wird der Grund für die erste Schleuse genannt, aber erst am Funkgerät und nur als Rettung eines einzelnen Mannes, der im selben Atemzug scherzt, er könnte auch schwimmen; die Eröffnung selbst sagt kein Wort über Schleusen oder das Absenken, und der größere Zusammenhang (fünf Schleusen, Stimme von unten) hängt an zwei freiwillig ansehbaren Gegenständen. Daniels Eindruck „nicht klar, warum“ ist nachgebessert, aber nicht vollständig behoben.

### Cited Findings
- Daniels Befund ist im Repo vermerkt: Prototyp freigegeben am 28.12.2026 „mit Nachbesserungen bei Speichern, Orientierung und dem Grund fürs Absenken“ — `KONZEPT.md:119`; Aufgabe dazu: M9 „Kompass und der Grund fürs Absenken“ mit der Probe „Jemand liest nur die Texte der ersten zehn Minuten und sagt in einem Satz, warum man das Meer senkt.“ — `AUFGABEN.md:320-328`.
- Soll laut Plan: „Nach zehn Minuten weiß man auch, warum man das Meer senkt: Eddas Stimme kommt von ganz unten, und Veit sitzt unten fest. […] Der Hebel im Pegelhaus hat fünf Kerben, die Peilnadel am Funkgerät zeigt hinunter. Und man ahnt, dass dabei etwas verloren geht.“ — `SPIELBUCH.md:1060`.
- (a) Reihenfolge im gebauten Spiel, mit Textschlüsseln:
  1. **Eröffnung** (10 Untertitelkarten, 12 Zeilen, 79 Wörter, rund 48 Sekunden, überspringbar): Tod der Großmutter, geerbtes Funkgerät, Pegeldienst-Durchsage, „Das war Eddas Stimme.“, Bootsfahrt, Haus mit zwei Tassen und Schachpartie — `content/texte/oberflaeche.json` `intro.lines[0..9]`; Zeitplan `docs/entwurf/eroeffnung/README.md`. Kein Hinweis auf Schleusen, Pegelsenken oder einen Auftrag.
  2. **Questanzeige ab Spielstart:** Die Quest heißt bereits „Die Schleuse reparieren“ (`content/texte/quests.json` → `riffschleuse-reparieren.title`), ihr erster Schritt lautet „Auf dem Tisch im Pegelhaus steht ein Funkgerät. Vielleicht hörst du hier draußen noch jemanden.“ (`…steps.funkgeraet`). Die Quest startet, sobald die Schleuse nicht repariert ist, also sofort — `content/quests.json` (`start.when`).
  3. **Erster Pegeldienst** rund 70 bis 75 Sekunden nach Spielbeginn (siehe W1): „Pegeldienst. Stufe fünf. Unverändert.“ / „Gute Nacht da oben.“ — `content/texte/funk.json` `pegeldienst-stufe-fuenf`.
  4. **Funkgerät benutzen** löst zweierlei aus: den Fund von Eddas erster Seite („Falls ich es nicht mehr schaffe: von oben nach unten, eine nach der anderen. Zuerst das Riff. Da sitzt einer fest, der redet. Seine Luft wird schlechter.“ — `content/texte/dialoge.json` Dialog `eddas-erste-seite`) und Veits ersten Ruf („Ich sitz im Riff fest, in einer Luftblase. Hilf mir bitte.“ — `funk.json` `veit-erster-ruf`), direkt danach `veit-schleuse`: „Links unter dir im Riff steht die alte Schleuse. Reparier sie, dann lässt sie das Meer ein Stück hinunter.“ / „Dann geh ich zu Fuß. Schwimmen? Könnt ich. Aber bei dem Wetter.“
  5. **Questtext danach:** „Im Riff sitzt einer fest. Sinkt das Meer, kann er gehen. Die Schleuse steht links unter dem Hafen, am Schott siehst du, was ihr fehlt.“ — `content/texte/quests.json` `riffschleuse-reparieren.steps.reparieren`.
  6. **Freiwillig ansehbar:** Hebel („Ein Hebel mit fünf Kerben, für jede Schleuse eine. Zur fünften ist es weit. In der klebt Siegellack.“ — Dialog `hebel`) und Peilnadel („Sie zeigt in den Boden. Klopfen hilft nicht.“ — Dialog `peilnadel`). Kein Questschritt führt dorthin (`content/quests.json` hat dafür kein Ziel).
  7. **Weitere Funksprüche bei erneutem Benutzen** (jeweils nur, wenn man wieder funkt): `veit-keine-moewe`, `veit-leiter` („Geht das Meer, gehen die mit. Schade.“), `veit-wartet` („Die Luft war schon besser.“) — `content/texte/funk.json`.
  8. **Vor dem Umlegen:** „Das Meer kommt nicht zurück.“ / „Hier wird es trocken, nur Mulden halten Wasser. Was herumliegt, bleibt.“ sowie Hinweise, was vertrocknet — `content/texte/oberflaeche.json` `sluice.confirmTitle`, `sluice.confirm`, `sluice.after`.
- (a) Veit ist vor dem Absenken kein Ort in der Welt: Sein Fundort erscheint erst, wenn die Schleuse offen ist — `content/karten/riff.json`, Objekt `fundort-veit` (`when: sluiceOpened`).
- (b, nicht gebaut) „Eddas Becken“ (in Minute 5 bis 8 selbst ein kleines Becken leeren und wieder füllen) als Vorgeschmack — `SPIELBUCH.md:1064-1066`, `AUFGABEN.md:563-570` (K13), `CHECKLISTE.md:61-66` (alle vier Punkte offen); in `content/karten/riff.json` gibt es kein Handrad-Objekt.
- Eröffnung: gebaut als im Spiel gemalter Film (`src/ui/intro.ts`, `src/ui/opening/film.ts`, 14 Dateien unter `src/art/opening/`), Text „bleibt wörtlich“ aus der alten Textfassung — `AUFGABEN.md:376-385` (M20). Offen laut Vorlage: „Übergabe an die Steuerung, Überspringen, zu zweit (zwei im Boot), Fokuswechsel“ — `docs/entwurf/eroeffnung/README.md`.

### Inferences
- **S-01 (was fehlt):**
  1. Die Eröffnung (die laut Auftraggeber ohnehin neu gemacht werden soll) baut nur das Rätsel auf, nicht den Auftrag. Wer das Funkgerät nicht gleich benutzt, hat minutenlang eine Quest namens „Die Schleuse reparieren“, ohne zu wissen, was eine Schleuse hier tut. Der Questtitel nimmt die Begründung vorweg, statt ihr zu folgen.
  2. Der genannte Grund ist klein und wird vom Hilfesuchenden selbst entwertet („Schwimmen? Könnt ich.“). Für die Figur ist der Satz stimmig, für die Verständlichkeit ist er schädlich: Ein neuer Spieler hört, dass ein ganzes Meer unumkehrbar gesenkt werden soll, damit jemand nicht nass wird.
  3. Die naheliegende Frage „Warum tauche ich nicht einfach zu ihm?“ wird in den ersten 15 Minuten nirgends beantwortet; der Mann ist vor dem Absenken nicht einmal auffindbar.
  4. Das große Ziel (fünf Schleusen, die Stimme kommt von unten) steht nur auf zwei freiwilligen Gegenständen im Haus. Der Plan zählt beides zu dem, was man „nach zehn Minuten weiß“; im Spiel ist es überlesbar.
  5. Der Preis wird erst im Bestätigungsfenster genannt, also nach dem Sammeln und Reparieren. Dass „dabei etwas verloren geht“, ahnt man vorher nur, wenn man mehrfach funkt.
  6. Die Spielfigur reagiert nie selbst auf die Seite ihrer Großmutter; „weil Edda es wollte“ bleibt unausgesprochen.
- **S-02 (Uhr):** Der erste Pegeldienst fällt in die zweite Spielminute, also in die Zeit, in der man noch das Haus ansieht, und vor den ersten Tauchgang. Das widerspricht der geplanten Dramaturgie (erst handeln, dann die Stimme) und kann mit dem ersten Funkgebrauch zusammenfallen. Der zweite Pegeldienst kommt erst rund 12 Minuten später.
- Die M9-Probe („ein Satz, warum“) würde der Stand vermutlich bestehen („damit Veit herauskommt“). Bestanden ist damit das Verstehen der Aufgabe, nicht das Einverständnis mit ihr; Daniels Frage zielte erkennbar auf Letzteres.

### Gaps
- Ob Dialog (`eddas-erste-seite`) und Funkspruch (`veit-erster-ruf`) beim ersten Benutzen in sinnvoller Reihenfolge erscheinen oder sich überlagern, wurde nicht im laufenden Spiel geprüft (kein Code ausgeführt).
- Ob die M9-Probe je durchgeführt und dokumentiert wurde, ist im Repo nicht zu finden.
- Ein Entwurf für die überarbeitete Eröffnung liegt nicht vor; `docs/entwurf/eroeffnung/` enthält nur die bisherige Vorlage.

---

## 3. Vermittlung: Funk, Dialoge, Umgebung, Notizen, Eröffnung, Stimmen, Orientierung

### Takeaway
Die vorhandene Textmenge ist klein (rund 1.500 Wörter Geschichte), sehr kurzzeilig und frei von Textwänden; zwei Drittel der Dialogknoten sind allerdings Erzähltext ohne Sprecher, der nach dem Stimmenplan unvertont bleibt. Orientierung (Kompass, Karte, Aufgabenliste, Nachlesen) ist gebaut und durchdacht.

### Cited Findings
- (a) Zählung `counts.py`: 17 Dialoge, 36 Knoten, 62 Zeilen, 626 Wörter, 19 Antworten (71 Wörter) — `content/texte/dialoge.json`. 30 Funksprüche, 59 Zeilen, 588 Wörter (Veit 17, versteckter Sender 8, Pegeldienst 5) — `content/texte/funk.json`. Eröffnung 79 Wörter. 9 Questschritt-Texte, 118 Wörter. Summe Geschichte: 1.482 Wörter. Oberfläche: 629 Texte, 2.098 Wörter — `content/texte/oberflaeche.json`.
- (a) Zeilenlänge Dialog: Mittel 56,9 Zeichen (10,1 Wörter), Median 50, Maximum 155 Zeichen (Eddas erste Seite); höchstens 3 Zeilen je Knoten. Funk: Mittel 56 Zeichen, Maximum 106.
- (a) Sprecher: 24 von 36 Dialogknoten haben `speaker: null` (Erzähltext in der Du-Form), 12 gehören Veit — `content/texte/dialoge.json`. Stimmen im Spiel: 3 (`pegeldienst`, `veit`, `schwimmkurs`) — `content/texte/stimmen.json`.
- (b) Stimmenplan: „Es sprechen nur die Figuren, einen Erzähler gibt es nicht“ (29.12.2026); vertont werden Pegeldienst, alle Funksprüche, versteckte Sender und alles, was Hauptfiguren und Bewohner sagen; Hochdeutsch ohne Dialekt, eine österreichische Probe wurde abgelehnt; Text steht immer dabei; Aufnahmen erst, wenn der Text feststeht — `SPIELBUCH.md:1040-1054`. Im Stand: „Stimmen noch Text mit Funkgeräusch“ — `KONZEPT.md:109`.
- (b) Textmengen-Ziel: Hauptfiguren rund 120 Zeilen, Gerufene rund 50, rund 40 belauschbare Szenen — `SPIELBUCH.md:765-768`; mindestens 40 geschriebene Pegeldienst-Abende — `SPIELBUCH-GEHEIM.md:71` (nur Zahl). Hochrechnung: 4 × 120 + 8 × 50 = 880 Figurenzeilen.
- (a) Umgebungserzählen im Stand: benutzbare Gegenstände mit Zweizeilern (Schachbrett, Hebel, Peilnadel, zwei Becken, warmer Stein) — `content/karten/riff.json` (12 `prop`-Objekte, davon 3 mit `usable: false`), Texte in `dialoge.json`. Notizen/Logbücher als eigenes System gibt es nicht; die „Seite aus dem Pegelbuch“ ist ein Dialog.
- (a) Orientierung: Kompassleiste (Richtung, Schritte, hinauf/hinunter, „Hier irgendwo“, „Erst um {hour} Uhr“, abschaltbar) — `content/texte/oberflaeche.json` `compass`, `src/ui/compass.ts`, `src/ui/bearing.ts`; jeder Questschritt hat ein Ziel (`target`, bei Verstecktem nur `area`, mit `entrance`) oder `waitsFor` — `content/quests.json`, Regel in `content/README.md:88-90`; Aufgabenliste „Angefangen“ im Pausenmenü — `oberflaeche.json` `quests`, `pause.sections`; Karte mit eigenen Zeichen (`CHECKLISTE.md:57`, abgehakt); Gespräche und Funk nachlesen (`oberflaeche.json` `readback`, `CHECKLISTE.md:55`, abgehakt). Regeln dazu — `SPIELBUCH.md:164-180`.
- (b) Tonband zum Nachhören verpasster Sendungen — `SPIELBUCH.md:1160-1165`; nicht gebaut (kein Treffer für „Tonband“ in der Spiellogik unter `src/core`).
- (a) Auslöser der Funksprüche: 7 zur vollen Stunde, 7 beim Benutzen des Geräts, 7 beim Einstellen einer Frequenz, 4 nach Begegnungen mit gestrandeten Tieren, 3 an Schleusen- und Absenk-Ereignissen, 2 als Folge einer anderen Nachricht (Summe 30) — `content/texte/funk.json` (Zählung).

### Inferences
- Textwände sind derzeit kein Risiko; das Risiko liegt umgekehrt in der Dichte: Stufe 1 besteht erzählerisch aus einer einzigen sprechenden Figur und einem Pegeldienst mit drei Varianten.
- Der „kein Erzähler“-Beschluss trifft den heutigen Stand deutlich: Die wichtigsten Sätze der Prämisse (Eröffnung, Eddas Seite, alle Gegenstandsbeschreibungen) sind sprecherloser Text. Entweder werden sie stumm bleiben, oder sie müssen in Figurenrede umgeschrieben werden. Für die neue Eröffnung ist das die wichtigste Stilentscheidung.
- Die Texte sind deutlich österreichisch gefärbt („Es rinnt heraus“, „in die Früh“, „schaust aus“, „Kübel“, „Jetzt hab ich den Salat“), die Stimmen sollen Hochdeutsch ohne Dialekt sprechen. Das kann funktionieren (Hochlautung mit österreichischem Wortschatz), ist aber eine bewusste Regieentscheidung, die nirgends festgehalten ist (**S-19**).
- Funksprüche, die an „Gerät benutzen“ hängen (7 Stück, darunter der einzige Hinweis auf den Preis), erreichen nur Spieler, die von sich aus wiederholt funken.

### Gaps
- Wie viele Zeichen die Dialogbox bei 1366 × 768 fasst, wurde nicht gemessen; es gibt keinen automatischen Test auf Zeilenlänge (`tests/content-format.ts` prüft nur „Text nicht leer“).
- Die in `SPIELBUCH.md:1052` genannte Prüfung in `tools/` (Text passt nicht mehr zur Aufnahme) existiert nicht; `tools/` ist leer.

---

## 4. Nebenquests

### Takeaway
Geplant sind 21 Nebenquests (17 je Durchgang erreichbar) mit einer harten Regel gegen Sammelaufträge und für je eine eigene Tätigkeit; gebaut sind 2, beide nur als erster Schritt und beide im Kern „hingehen und E drücken“. Der Wunsch nach vielen individuellen Missionen ist im Plan stark verankert, im Spiel noch nicht sichtbar, und der Plan ist in der Herstellung teuer.

### Cited Findings
- (b) „21 Quests, 17 davon in einem Durchgang“; 13 feste und 8 kurze der „Gerufenen“, von denen je Durchgang 4 zugänglich sind — `SPIELBUCH.md:818`, Tabelle `SPIELBUCH.md:826-848` (21 Zeilen gezählt). Die 4 Quests von Dr. Anselm, Lumi, Frau Habicht und Juri kommen erst mit der „zweiten Welle“ — `SPIELBUCH.md:818`, `SPIELBUCH.md:1095`.
- (b) Regeln: „Jede hat einen Menschen, einen Gedanken und eine sichtbare Folge im Hafen. Verboten sind ‚Bring mir zehn‘ und Quests, die nur aus Hin und Zurück bestehen.“ — `SPIELBUCH.md:818`. „Jede Quest hat etwas Eigenes zum Tun, das in keiner anderen vorkommt. […] Reden, Hingehen und Aufheben zählen nicht.“ — `SPIELBUCH.md:820`. „Keine Falle“: Verluste werden angekündigt; „Wer eine Quest verpasst, bekommt ein Nachspiel statt einer Lücke.“ — `SPIELBUCH.md:822`.
- (b) Geplante Dauer laut Tabelle: 11 feste Quests zusammen 112 Minuten, die 8 kurzen zusammen 66 Minuten (je Durchgang rund 33), 2 laufen „ganzes Spiel“; Gesamtansatz 170 Minuten — `SPIELBUCH.md:826-848`, `SPIELBUCH.md:942` (Summen nachgerechnet).
- (b) Verteilung nach Auftraggeber (Spalte „Von“): Veit 1, Rosa 2, Ilja 3, Marta 3, ohne Person 4, Gerufene 8 — `SPIELBUCH.md:826-848`.
- (b) Verteilung nach Stufe (aus Zuordnung der Auftraggeber und öffentlichen Ortsangaben, Minuten aus der Tabelle): Stufe 1 rund 5 bis 6 Quests (zwei davon spielbegleitend), Stufe 2 rund 3 bis 4 (26 bis 34 min), Stufe 3 rund 3 bis 4 (35 bis 43 min), Stufe 4 rund 3 bis 4 (33 bis 41 min), Stufe 5 keine neue.
- (b) Öffentlich beschriebene Tätigkeiten (spoilerfrei, `STORY.md:52-59`, `SPIELBUCH.md:820`): einen Fisch nach jedem Absenken weitertragen; täglich einen Schachzug machen, die Antwort kommt abends per Funk; Behauptungen eines Tauchers nachprüfen; ein Beet retten, bevor man es selbst zerstört; ein Schiff abstützen, bevor das Wasser geht (Ausgang gelungen/misslungen, beides bewohnbar); fünf Klavierteile finden; Post zustellen, deren Adressen erst trocken lesbar sind; Fundstücke ihren Besitzern zuordnen.
- (b) Typenzählung aller 21 nach dem geheimen Ablaufkapitel (nur Kategorien, keine Lösungen; `SPIELBUCH-GEHEIM.md:168-214`): Abgleich-/Einstellrätsel 7, Handwerk/Experiment 4, Bauen/Konstruieren 3, Untersuchen/Schlussfolgern 3, Geschicklichkeits- oder Bewegungsabschnitt 3, Tragen mit Geschick 1. Reine Sammel- oder Botenquests: 0. Quests mit Sammel- oder Zustell-Gerüst plus eigener Mechanik: 4 von 21 (19 %). Quests, die ausdrücklich beide Zustände (nass und trocken) oder alte Wasserstände brauchen: 10 bis 11 von 21. Quests mit bewusster Wahl des Spielers: mindestens 4. Quests mit sichtbar verschiedenem Ausgang je nach Gelingen: mindestens 2. Quests mit Zeitlimit: 0 (entspricht `SPIELBUCH.md:1072`). Quests, die den Kampf nutzen: 0.
- (b) Fehlschlag und Folgen: Drei Dinge werden je Quest getrennt gemerkt (Fortschritt, Ergebnis, ausstehende Reaktionen) — `SPIELBUCH-GEHEIM.md:170` (Struktur). Jeder Wasser-Schritt hat eine trockene Fassung oder einen Restsee, per Test geprüft — `SPIELBUCH-GEHEIM.md:172`.
- (b) Belohnungen: durchgehend eine sichtbare Veränderung im Hafen (Regel `SPIELBUCH.md:818`), dazu Vertrauen (`SPIELBUCH.md:766`) und Schleusengroschen (`SPIELBUCH.md:814`). Kraftzuwachs durch Quests ist nicht vorgesehen („Keine Erfahrungspunkte“, `SPIELBUCH.md:899`).
- (a) Gebaut: „Herr Direktor“ mit 3 Schritten (warten, bis die Schleuse offen ist; Objekt benutzen; anderes Objekt benutzen) und „Ein Zug pro Tag“ mit 2 Schritten (einen von zwei Zügen im Dialog wählen; bis 19 Uhr warten) — `content/quests.json`. Texte: 5 Schrittzeilen — `content/texte/quests.json`; 9 zugehörige Dialoge — `content/texte/dialoge.json`. Der Fisch „belegt keinen Platz im Inventar“ — `content/README.md:115-118`; eine Trage- oder Schwapp-Mechanik gibt es in `src/core` nicht (grep nach Kübel/bucket/carry ohne passenden Treffer).
- (a) Scheitern kann im Stand keine Quest; der Text `quests.missed` („Dafür ist es jetzt zu spät.“) ist vorhanden, wird aber von keiner der 4 Quests genutzt (kein `missed` in `content/quests.json`).

### Inferences
- **S-11 (Ist-Stand):** Gemessen am Wunsch „wo man wirklich etwas tut“ ist der gebaute Stand bei null: Beide Nebenquests bestehen aus Hingehen, Benutzen, Warten. Sie tragen durch Text und Idee, nicht durch Tätigkeit. Das ist für einen Prototyp vertretbar, sollte aber nicht mit „Nebenquests sind drin“ verwechselt werden.
- **S-12 (Plan):** Die Regel „je Quest eine eigene Tätigkeit“ ist die größte Stärke und das größte Risiko zugleich. 21 Quests bedeuten rund 20 einmalige Mini-Mechaniken für zusammen 170 Minuten Spielzeit, im Schnitt 8 Minuten Nutzung je Sondersystem. Jedes davon braucht eigene Steuerung, Rückmeldung, Koop-Fassung, Nass/Trocken-Fassung und Tests.
- **S-13 (Eigenständigkeit):** Sieben der 21 gehören zur selben Familie „etwas so lange einstellen oder ausrichten, bis es zu einer Vorlage passt“. Die Verkleidungen sind verschieden, das Gefühl in der Hand kann sich wiederholen. Umgekehrt fehlen ganze Arten von Tätigkeit: keine Nebenquest fordert Kampf, Verteidigung, Jagd oder eine Erkundung unter Luftdruck, obwohl Kampf und Tauchen die Kernsysteme sind.
- **S-14 (Verteilung):** Die erste und am längsten präsente Hauptfigur hat nur eine eigene Quest, die beiden späten je drei. Stufe 5 hat keine einzige neue Nebenquest. 4 der 21 Quests hängen an Personen, die es erst mit der „zweiten Welle“ gibt; bis dahin sind je Durchgang 15 erreichbar.
- Die Bindung an die Prämisse ist gut: Etwa die Hälfte der Quests nutzt den Wechsel nass/trocken, und die Regel „angekündigter Verlust, Nachspiel statt Lücke“ passt zum Thema des Spiels. Rund 9 der 21 liefern laut geheimem Kapitel zusätzlich Wissen zur Hauptfrage, ohne dafür nötig zu sein.
- Belohnungen sind fast nur kosmetisch und sozial. Das passt zum Ton, gibt mechanisch orientierten Spielern aber wenig Grund, eine 15-Minuten-Quest einer Bossbeute vorzuziehen.

### Gaps
- Für keine der 19 ungebauten Quests gibt es Dialogtexte, Schrittlisten oder Prototypen der Sondermechanik; bewertet wurde je ein Absatz Konzept.
- Ob die eigenen Tätigkeiten mit Tastatur und Maus Spaß machen, ist offen; `SPIELBUCH.md:820` sieht für den Fall, dass „nichts Eigenes“ einfällt, nur den Umbau vor, kein Streichen.

---

## 5. Nebenaktivitäten

### Takeaway
Der Plan nennt 14 Nebenaktivitäten plus 36 handgeschriebene „Begebenheiten“, 6 seltene Ereignisse, Erinnerungswand, Tonband und Statistik; gebaut ist davon genau ein versteckter Funksender. Etwa die Hälfte der Aktivitäten hat einen beschriebenen Ablauf, die andere Hälfte ist bisher eine Zeile in einer Tabelle.

### Cited Findings
- (b) 14 Aktivitäten mit „Ab Stufe“, Ablauf und Ertrag: Angeln, Funk durchdrehen, Skizzenbuch, Schnapsen, Garten, Kochen, Hafenstube, Hafen einrichten, Musik, Tauchrekorde, Bergungen, Museum, Knoten, Kirtag — `SPIELBUCH.md:856-871`. Dosierung: „nie zwei am selben Tag, und eine neue erst, wenn man die vorige ausprobiert oder bewusst liegen gelassen hat“ — `SPIELBUCH.md:854`.
- (b) Zweite Welle (später, nicht gestrichen): Schnapsen, Garten, Musik, Museum, Tauchrekorde, Bergungen, Rinne und Rohr, Knoten, „der Tisch von damals“, die Hälfte der Begebenheiten — `SPIELBUCH.md:1091-1106`.
- (b) Mit beschriebenem Ablauf: Angeln (auswerfen, Schwimmer, im Takt ziehen; 24 Arten nach Pegel, Zeit, Wetter, Ort) — `SPIELBUCH.md:858`; Funk durchdrehen (8 Sender, teils nur nachts oder bei Gewitter) — `:859`; Schnapsen (echte Regeln, Runden bis sieben, jeder Gegner spielt anders) — `:861`; Hafenstube (bis zu drei Gerichte, Sitzordnung, zuhören; kein Umsatz, keine Uhr) — `:885-895`; Tauchrekorde (Strecke zwischen zwei Felsringen, einmal getaucht, später geklettert) — `:867`; Kochen (12 Gerichte mit Zutaten und Wirkung, „Alles-Eintopf“) — `SPIELBUCH.md:557-582`; Kirtag (einmal je Stufe) — `:871`.
- (b) Nur knapp umrissen: Skizzenbuch („Stillhalten und hinsehen“, 60 Einträge) — `:860`; Garten (8 Pflanzen, wächst in Spieltagen, verdorrt nie) — `:862`; Hafen einrichten — `:865`; Musik — `:866`; Bergungen — `:868`; Museum — `:869`; Knoten — `:870`.
- (b) Begebenheiten: „etwa jeden zweiten Tag“, handgeschrieben, 12 in Stufe 1 und 6 in jeder weiteren (zusammen 36, die Hälfte in der zweiten Welle), je 2 bis 5 Minuten, mindestens zwei Ausgänge, nie Pflicht, kein Kartenzeichen — `SPIELBUCH.md:873-883`. Ausformuliert sind bisher 4 „erste Ideen“ — `SPIELBUCH-GEHEIM.md:294-301` (nur gezählt).
- (b) Seltene Ereignisse: 6 Arten, „im Schnitt eines je Spielstunde“ — `SPIELBUCH.md:1134-1147`. Erinnerungswand: rund 60 Stücke, etwa 30 je Durchgang — `:1153-1158`. Vorher/Nachher: 12 Doppelseiten — `:1151`. Statistik und kleine Erfolge — `:1167-1172`.
- (b) Bauen als Dauerbeschäftigung: Zimmer für Einzüge (mindestens 6 × 4 Felder, Tür, Licht, Bett, persönliches Stück) — `SPIELBUCH.md:246-252`; Haus unterwegs und Unterwasserbasis — `SPIELBUCH.md:254-281`; eigene Figur — `SPIELBUCH.md:1186ff`.
- (b) Rückwirkung auf die Hauptschleife: Angeln liefert Essen (Kampf-, Luft- und Tempovorteile, `SPIELBUCH.md:557-582`); Garten liefert Kochzutaten; Schnapsen Schleusengroschen; Hafenstube „Geschichten, Gerüchte, Aufgaben“; Bergungen „große Stücke für Hafen und Museum“. Grundsatz: „keine Pflicht, keine Prozentanzeige, nichts Wichtiges dahinter versteckt“ — `KONZEPT.md:64`.
- (a) Gebaut: ein versteckter Sender mit 8 Nachrichten (7 Folgen beim Einstellen von 1284 kHz, 1 Morgengruß) und 10 Rauschfetzen auf der Skala — `content/texte/funk.json` (`schwimmkurs-*`), `content/texte/skala.json`; als sichtbare Folge erscheint ein Hocker im Haus — `content/karten/riff.json` Objekt `hocker`. Dazu aus dem Grundspiel: Schlafen, Bauen (19 Rezepte, 4 Kleidungsstücke), Truhe, Kartenzeichen, gestrandete Tiere retten statt bekämpfen mit späteren Gaben (`src/core/gifts.ts`, `src/core/reunion.ts`).
- (a) Nicht gebaut: In `src` gibt es keinen Code für Angeln, Hafenstube, Begebenheiten, Kochen als Aktivität, Skizzenbuch, Schnapsen, Tonband, Wetter als System oder Vertrauen (Stichwortsuche über `src/**/*.ts` ohne Tests: je 0 fachliche Treffer). Die Küche steht nur als Werkplatz in `content/rezepte.json` (`stations`).
- (b) Zeitplan: Angeln und Tonband mit Teil 4a, Hafenstube, erste sechs Begebenheiten, erster Kirtag, Skizzenbuch mit Teil 4c — `SPIELBUCH.md:1080-1083`; davor liegen noch Kampf im Riff und Koop — `SPIELBUCH.md:1078-1079`.

### Inferences
- **S-15 (leere Namen):** Musik, Museum, Knoten, Bergungen, Garten, Skizzenbuch und „Hafen einrichten“ sind derzeit Überschriften mit einem Satz. Ob daraus Beschäftigung oder nur ein Menüpunkt wird, ist offen. Die Hafenstube ist die originellste Idee, aber eine reine Inhaltsmaschine: Sie lebt davon, dass acht bis zwölf Figuren viele verschiedene Tischgespräche haben, und jede Wiederholung entwertet sie.
- **S-16 (Front- und Hecklast):** Sechs der 14 Aktivitäten starten laut Tabelle in Stufe 1, in Stufe 4 kommt eine dazu, in Stufe 5 keine. Die Dosierregel („nie zwei am selben Tag“) mildert den Anfang, ändert aber nichts daran, dass das letzte Drittel des Spiels kaum Neues zum Tun bringt und fast nur von der Geschichte lebt.
- **S-17 (Wünsche des Auftraggebers):** Angeln, Hafenstube, Kochen, versteckte Sender, Begebenheiten, Museum, Tauchrekorde, Bergungen, Garten, Basisbau, Figur und Musik stehen alle im Plan; gebaut ist nur der Sender. Sechs dieser Punkte liegen in der „zweiten Welle“, also nach dem Durchspielbar-Werden des ganzen Spiels.
- Die Begebenheiten sind für das Gefühl „es passiert etwas“ entscheidend und bei 12 Minuten je Tag knapp bemessen: Bei 40 bis 50 Spieltagen fielen 20 bis 25 an, vorhanden wären in der ersten Welle 18.
- Fast alle Erträge sind Stimmung, Gespräche und Dekoration. Das ist konsequent („nichts Wichtiges dahinter versteckt“), heißt aber: Wer nur vorankommen will, hat keinen Grund, eine Nebenaktivität zu berühren, und die geplante Spielzeit des Hauptwegs wächst dadurch nicht.

### Gaps
- Für keine Aktivität außer dem Sender gibt es Daten, Texte oder Bedienentwürfe im Repo.
- Die Regeln der Gegner beim Schnapsen und die 24 Fischarten sind nicht aufgelistet.

---

## 6. NPCs, Bewohner, Gedächtnis, Hafenwachstum

### Takeaway
Geplant sind 4 Hauptfiguren und 8 „Gerufene“ (4 je Durchgang) mit Tagesablauf, fünfstufigem Vertrauen, je einem eigenen Geheimnis und einer eigenen Quest sowie einem „Weltgedächtnis“; im Spiel existiert eine einzige Figur, die an einer Stelle steht, und kein Vertrauens-, Tagesablauf- oder Gedächtnissystem.

### Cited Findings
- (b) „Zwölf Plätze“, „Acht Menschen gehören am Ende zum Hafen“: vier Hauptfiguren und vier Gerufene; die übrigen kommen als Gäste — `SPIELBUCH.md:758`. Je Stufe hört man zwei Menschen am Funk und kann nur einen rufen; „Die Wahl entscheidet, mit wem du lebst, nie, was du kannst.“ — `SPIELBUCH.md:781-801`. Ein Test soll alle 16 Kombinationen prüfen — `SPIELBUCH.md:803`.
- (b) Tagesablauf mit vier Orten je nach Uhrzeit und Wetter, um 19 Uhr alle am Haus; Reaktionen auf Taten, Ausrüstung, Wetter, Bosse, Bauten; rund 40 belauschbare Szenen; Vertrauen in fünf Schritten (fremd bis Familie), wächst durch Quests, Zuhören und ein Geschenk pro Tag, sinkt nie; die letzten zwei Schritte nur durch Gemeinsames — `SPIELBUCH.md:760-768`.
- (b) Jede der 12 Figuren hat im geheimen Teil ein Geheimnis und eine Szene für die höchste Vertrauensstufe — `SPIELBUCH-GEHEIM.md:149-166` (12 Zeilen gezählt, Inhalte nicht wiedergegeben). Jede der 12 hat mindestens eine eigene Quest — `SPIELBUCH.md:826-848`.
- (b) Tiere im Hafen: ein Fisch, ein Otter, gerettete Tiere, Möwen, eine Katze — `SPIELBUCH.md:805-810`.
- (b) Hafenwachstum: Einzug als Ereignis (Kiste über den Steg, abends Licht), Zimmer selbst bauen, Bewohner richten sich weiter ein, Werkplätze wachsen — `SPIELBUCH.md:246-252`, `SPIELBUCH.md:1081`. Jeder Bewohner bringt ein Handwerk mit — `STORY.md:38-44`, `SPIELBUCH.md:772-777`.
- (b) Weltgedächtnis („was, wo, an welchem Tag, bei welchem Pegel, mit wem“) als gemeinsame Quelle für Gespräche, Erinnerungswand, Skizzenbuch, Wiedersehen, Epiloge — `SPIELBUCH.md:1112-1126`; „Die Welt altert mit“ — `SPIELBUCH.md:1128-1132`.
- (a) Im Spiel: 1 Figur als Kartenobjekt `fundort-veit` (`kind: "voice"`), erst nach dem Absenken vorhanden, mit 3 Dialogen (12 Sprechknoten) und 17 Funksprüchen — `content/karten/riff.json`, `content/texte/dialoge.json`, `content/texte/funk.json`. Kein Einzug („Nicht drin: … Einzug von Bewohnern“, `KONZEPT.md:117`).
- (a) Kein Code für Vertrauen, Tagesablauf, Geschenke an Menschen oder Weltgedächtnis (Stichwortsuche in `src`, Treffer für „gift“ betreffen Gaben geretteter Tiere, `src/core/gifts.ts`). Vorhanden und thematisch verwandt: Gerettete Tiere tragen ein Merkmal und ziehen in Tümpel um (`src/core/reunion.ts`), der Bossausgang wird als Entscheidung `limeback` gespeichert (`content/entscheidungen.json`).
- (b) Benennung: Figuren- und Ortsnamen sind über `STORY.md`, `SPIELBUCH.md` und die Spieltexte hinweg einheitlich geschrieben (Edda, Veit, Rosa, Ilja, Marta, Pegelhaus, Pegeldienst, Herr Direktor); Stichprobe über alle gelesenen Dateien ohne abweichende Schreibweise.

### Inferences
- **S-18:** Das Versprechen „Welt mit Erinnerungen und Langzeitfolgen“ ist bisher ausschließlich Dokument. Der einzige gebaute Ansatz (wiedererkennbare gerettete Tiere) zeigt, dass die Technik dafür angelegt ist; für Menschen fehlt alles. Im Stand gibt es sogar eine Textstelle, die Gedächtnis behauptet, ohne dass etwas gespeichert wird (siehe Abschnitt 1).
- Zwölf Figuren mit je Geheimnis, Vertrauensszene, Quest, 50 bis 120 Zeilen, Tagesablauf und Kommentaren zu Bauten sind für 7 bis 10 Stunden viel Personal. Da je Durchgang nur 8 einziehen und 4 davon erst mit der zweiten Welle kommen, lebt der Hafen im durchspielbaren Kernspiel von 6 Menschen (4 Hauptfiguren, 2 Gerufene).
- Die Hauptfiguren sind als Gegensätze angelegt (redselig, trocken, stur, ausweichend) und haben jeweils eine Haltung zum Kernkonflikt; das ist eine gute Grundlage. Ob die Gerufenen mehr sind als Dienstleister mit Marotte, entscheidet sich an Texten, die es noch nicht gibt.

### Gaps
- Tagesabläufe, Geschenkvorlieben im Einzelnen und die 40 Szenen sind nicht ausgeschrieben.
- Wie Vertrauen im Koop zwischen zwei Spielern geteilt wird, ist nur angedeutet (`STORY.md:24`).

---

## 7. Welt und Erkundung

### Takeaway
Geplant ist eine zusammenhängende Welt von rund 1200 × 300 Feldern mit 35 handgebauten besonderen Orten; gebaut ist ein Riff von 104 × 39 Feldern (gut 1 % der Fläche) mit 6 der 7 geplanten Riff-Orten, von denen drei reine Kulisse mit einem Materialfund sind.

### Cited Findings
- (b) „Eine zusammenhängende Welt, rund 1200 Felder breit und 300 tief. Von Rand zu Rand läuft man etwa dreieinhalb Minuten.“ — `SPIELBUCH.md:155`. Testkarte in voller Größe: 1248 × 330 Felder — `README.md:93`.
- (b) „Sieben [besondere Orte] je Stufe, davon höchstens drei für die Hauptgeschichte. Mindestens einer ist nur nass erreichbar, einer nur trocken, einer nur nachts lesbar.“ — `SPIELBUCH.md:222`; namentlich für Stufe 1 bis 4 (28 Orte) — `SPIELBUCH.md:226-229`; Stufe 5 ebenfalls sieben (Liste geheim, nur Zahl) — `SPIELBUCH-GEHEIM.md:138`. Je Stufe mindestens drei Stellen, die erst späteres Werkzeug öffnet — `SPIELBUCH.md:224`.
- (b) Jede Stufe bringt eine neue Bewegungsart nass und trocken — `SPIELBUCH.md:208-218`. Zwischen den handgebauten Orten sollen Höhlen und Vorkommen aus dem Startwert der Welt kommen — `SPIELBUCH.md:157-158`; das ist „vorgemerkt, noch ohne Termin“ — `AUFGABEN.md:589-592`.
- (b) Sammelbares laut Plan: 60 Skizzenbuch-Einträge, 24 Fischarten, 8 Sender, rund 60 Erinnerungsstücke (30 je Durchgang), 12 Vorher/Nachher-Seiten, 6 seltene Ereignisse — `SPIELBUCH.md:858-860`, `:1151-1155`, `:1138-1145`.
- (a) Karte: `content/karten/riff.json`, 104 × 39 Felder, 7 Kachelarten in der Legende, 31 Objekte: 12 `prop`, 10 `pickup`, 3 `stranded`, je 1 `spawn`, `harbor`, `radio`, `bed`, `sluice`, `voice` (Zählung `map.py`). 104 × 39 = 4.056 Felder gegenüber 360.000 geplanten.
- (a) Besondere Orte im Riff: Kielbogen, Lotnische, Salzfenster (alle `usable: false`, je mit einem Materialfund daneben bzw. abbaubarem Material), Riffbecken des Herrn Direktor, warmer Stein, Veits Fundort — `content/karten/riff.json`, `content/README.md:107-111`. Von der Plan-Liste für das Riff (`SPIELBUCH.md:226`) fehlt die Möwenkolonie.
- (a) Bossarena: `content/karten/riff.json` enthält kein Objekt der Art `boss`; die Aufgabe „Arena auf der Karte“ ist K9 — `AUFGABEN.md:533-538`. Boss-Daten und -Logik sind vorhanden (`content/bosse.json`, `src/core/limeback.ts`).
- (a) Laufgeschwindigkeit 6 Felder/s, Schwimmen 4, Luft 30 s — `content/spielwerte.json`. Daraus: Riff von Rand zu Rand rund 17 Sekunden zu Fuß.
- (b) Was jedes Absenken freilegt: je Stufe das trockene Gegenstück des Gebiets mit anderen Wegen, Materialien und Gefahren — `KONZEPT.md:31`, `SPIELBUCH.md:200-218`; Schnellreise per Lift mit einer Haltestelle je Schleuse und Rastplätze — `SPIELBUCH.md:160`.

### Inferences
- Die drei „Orte, die niemand ankündigt“ sind im Stand Kulissen ohne eine einzige Zeile Text. Für das Ziel „Neugier zahlt sich aus“ (`KONZEPT.md:58`) ist das zu wenig; ein Zweizeiler je Ort würde reichen.
- Bei 1200 × 300 Feldern und fünf Stufen entfallen grob 1200 × 60 Felder auf eine Stufe, also etwa das 18-Fache des heutigen Riffs. Sieben Orte auf dieser Fläche sind dünn, wenn die Füllung dazwischen (Höhlen, Vorkommen aus dem Startwert) nicht kommt; genau dieser Teil hat noch keinen Termin.
- Die Regel „mindestens drei Stellen je Stufe, die erst späteres Werkzeug öffnet“ ist der einzige geplante Grund, alte Gebiete wieder zu besuchen, außer den Nebenquests. Für eine offene Welt ist das knapp.

### Gaps
- Die Größe der einzelnen Stufen in Feldern ist nirgends festgelegt.
- Wie viele Fundstellen und Geheimnisse es zwischen den besonderen Orten geben soll, ist nicht beziffert.

---

## 8. Spielzeit: Rechnung von unten, heute und geplant; passt „5 bis 10 Stunden“?

### Takeaway
Heute sind rund 20 bis 25 Minuten Hauptweg und typisch 40 bis 45 Minuten Gesamtinhalt spielbar (alles: rund 85 Minuten). Der volle Plan ergibt nach eigener Rechnung des Projekts 7 Stunden Hauptweg und 10,4 Stunden mit Quests und Bossen, ausdrücklich ohne Nebenaktivitäten; mit diesen komme ich auf etwa 12 bis 15 Stunden für einen normalen Durchgang und über 20 für Komplettisten. „5 bis 10 Stunden“ trifft also nur den Hauptweg, nicht das Geplante.

### Cited Findings
- Projekt-eigene Schätzung: Stufe 1 bis 5 mit 60, 75, 75, 90, 85 Minuten, Kampf unterwegs 30, zusammen 415 Minuten („rund 7 Stunden“); Bosse 40, Nebenquests 170, zusammen 625 („rund 10 Stunden“); „Nebenaktivitäten: so lange man mag“ — `SPIELBUCH.md:930-944`. „Das ist eine Schätzung. Gemessen wird im roten Faden […]. Reicht der Inhalt einer Stufe nicht, wird die Zeit kürzer und nicht der Weg länger.“ — `SPIELBUCH.md:946`. Gleichlautend `KONZEPT.md:99-101`.
- Einzige Zielgröße mit Bezug zu Gebautem: Prototyp (ein Riff, eine Schleuse) „20 bis 25 Minuten“ — `KONZEPT.md:113`, `AUFGABEN.md:486` (K1, „Rechnung im PR“, die im Repo nicht liegt).
- Taktgeber: 12 Minuten je Spieltag — `SPIELBUCH.md:118`, `content/spielwerte.json`. Begebenheiten „etwa jeden zweiten Tag“ — `SPIELBUCH.md:875`; seltene Ereignisse eines je Spielstunde — `SPIELBUCH.md:1136`; „mindestens 40 Abende“ Pegeldienst geschrieben — `SPIELBUCH-GEHEIM.md:71`; die spielbegleitende Schachquest hat „höchstens 24 eigene Züge“, einen je Tag, mit Aufholmöglichkeit — `SPIELBUCH-GEHEIM.md:91` (nur Zahlen).
- Bosse: der erste rund 5 Minuten, spätere bis 8; Neustart beim zuletzt erreichten Abschnitt — `SPIELBUCH.md:745-746`. Stufe 5 ist im öffentlichen Plan geheim (`SPIELBUCH.md:743`).
- Materialbedarf im Stand: Schleuse 1 insgesamt sechs Kalk und zwei Wrackbleche — `content/README.md:112-113`; alle 19 Rezepte je einmal: 50 Materialeinheiten (17 Treibholz, 12 Kalk, 8 Algenfaser, 7 Wrackblech, 3 Segeltuch, 2 Korallenbruch, 1 Salz) — `content/rezepte.json` (Summe `counts`-Skript). Lose Vorräte auf der Karte: 28 Treibholz, 16 Wrackblech, 20 Segeltuch, 2 Kalk — `content/karten/riff.json` (`pickup`).
- Schleusenkosten später: 11, 11 und 8 Einheiten plus je ein Geschichtsstück — `SPIELBUCH.md:903-909`.

**Tabelle A: heute gebauter Inhalt (meine Schätzung, Annahmen in der rechten Spalte)**

| Baustein | Grundlage im Repo | zügig | typisch | alles | Annahmen |
|---|---|---|---|---|---|
| Eröffnung | 48 s Film, überspringbar | 0 | 1 | 1 | wird einmal gesehen |
| Haus ansehen, funken, erster Pegeldienst | 6 benutzbare Dinge im Haus, 2 Dialoge, 2 bis 5 Funksprüche | 1 | 3 | 5 | 5 s je Textzeile |
| Schleuse 1: sammeln, craften, reparieren | 6 Kalk, 2 Wrackblech, Spitzhacke; Luft 30 s | 6 | 10 | 14 | 4 bis 8 Tauchgänge zu je 30 bis 45 s plus Wege und Crafting |
| Absenken und Weg zu Veit, Gespräch | 2 Questschritte, 3 Tiere am Weg, 12 Sprechknoten | 4 | 7 | 9 | Kämpfe umgehbar; Gespräch 2 bis 3 min |
| **Hauptweg** | 4 Schritte | **11** | **21** | **29** | deckt sich mit der Zielzeit 20 bis 25 min |
| Zwei Nebenquests | 5 Schritte | 0 | 4 | 6 | plus Warten auf 19 Uhr (bis 12 min, per Bett abkürzbar) |
| Versteckter Sender | 7 Folgen, 1 Morgengruß | 0 | 0 | 5 | muss gefunden werden; je Folge neu einstellen |
| Drei freie Orte, Rest erkunden | 3 Kulissenorte, 104 × 39 Felder | 0 | 4 | 8 | nass und trocken je einmal |
| Gestrandete Tiere (kämpfen oder retten) | 3 Begegnungen, 3 Arten | 0 | 5 | 10 | je 1 bis 3 min, Wiederholungen |
| Übrige Rezepte, Kleidung, Bauen | 19 Rezepte, 4 Kleidungsstücke, Truhe, Wände | 0 | 8 | 25 | Material größtenteils als Vorrat auf der Karte |
| **Summe** | | **rund 11** | **rund 40 bis 45** | **rund 85** | Boss nicht mitgezählt (keine Arena auf der Karte) |

**Tabelle B: voller Plan (Minuten; „Projekt“ = `SPIELBUCH.md:930-944`, übrige Zeilen meine Schätzung)**

| Baustein | Grundlage | zügig | typisch | alles | Annahmen |
|---|---|---|---|---|---|
| Hauptweg Stufe 1 bis 5 inkl. Kampf unterwegs | Projekt: 415 | 300 | 415 | 480 | zügig: Sammelwege knapp, Texte schnell; alles: Verlaufen, Ohnmachten, Warten auf 19 Uhr |
| Bosse | Projekt: 40; 5 bis 8 min je Boss | 0 | 40 | 60 | freiwillig; 1 bis 2 Fehlversuche |
| Nebenquests | Projekt: 170 für 17 | 0 | 120 | 170 | typisch: zwei Drittel angefangen und beendet |
| Begebenheiten | alle 2 Tage, 2 bis 5 min, 18 bzw. 36 vorhanden | 0 | 45 | 110 | typisch 15 Stück zu 3 min; alles 30 Stück |
| Seltene Ereignisse | 1 je Stunde, 6 Arten | 0 | 20 | 40 | je 3 bis 5 min Aufmerksamkeit |
| Angeln, Kochen, Garten | 24 Arten, 12 Gerichte, 8 Pflanzen | 0 | 40 | 150 | alles: jede Art und jedes Gericht einmal |
| Hafenstube, Schnapsen, Kirtage | Abende, Runden bis sieben, 4 Feste | 0 | 45 | 120 | typisch 6 Stubenabende, 4 Runden, 4 Feste |
| Versteckte Sender, Skizzenbuch, Erinnerungswand | 8 Sender, 60 Einträge, 30 Stücke | 0 | 25 | 90 | Sender teils wetter- oder nachtgebunden |
| Hafen, Zimmer, eigenes Haus, Unterwasserbasis | 8 Zimmer zu mind. 6 × 4, Basis | 15 | 70 | 180 | Zimmer 5 bis 8 min; Basis und Dekor nach Laune |
| Ausrüstung über den Schleusenbedarf hinaus | Waffen, Kleidung, Werkzeugstufen je Stufe | 20 | 50 | 100 | teils im Hauptweg enthalten, hier nur der Rest |
| Zweite Welle (Tauchrekorde, Bergungen, Knoten, Musik, Museum, 4 weitere Quests) | Listen in Abschnitt 14 und 22 | 0 | 0 | 150 | nur für die fertige Fassung |
| Zweites Ende, Zeit nach dem Ende | je Ende rund 15 min; Inhalte danach | 0 | 15 | 150 | alles: beide Enden und die Abende danach |
| **Summe** | | **rund 335 (5,6 h)** | **rund 885 (14,7 h)** | **rund 1.800 (30 h)** | |
| **gerundete Spanne** | | **5,5 bis 7 h** | **12 bis 15 h** | **20 bis 30 h** | Erstdurchgang; Komplett ohne zweiten Durchgang für die anderen vier Gerufenen |

- Gegenprobe über den Tagestakt: 40 geschriebene Abende × 12 Minuten = 8 Stunden; 24 Schachzüge × 12 Minuten = 4,8 Stunden als Untergrenze ohne Aufholen. Der Plan ist also intern auf mindestens 8 Stunden Spielzeit dimensioniert.

### Inferences
- **Passt „5 bis 10 Stunden“?** Als Ziel für den Hauptweg ja (Projekt 7 h, meine Spanne 5,5 bis 8 h). Als Beschreibung des Geplanten nein: Schon die Projektrechnung endet bei 10,4 h und lässt Nebenaktivitäten, Begebenheiten, Bauen und alles nach dem Ende weg. Für einen normalen Spieler, der einen Teil der Nebendinge mitnimmt, ist 12 bis 15 h realistischer. Der Plan ist für das Ziel also eher zu groß als zu klein; „zu wenig“ ist er nur, wenn man an den Erwartungen des Genres misst (Überleben-und-Bauen-Spiele werden meist deutlich länger gespielt).
- **Unsicherheit nach unten:** Die einzige Zahl mit Bezug zu Gebautem ist „20 bis 25 Minuten für die erste Schleuse“. Der Plan setzt für den Hauptweg von Stufe 1 aber 60 Minuten an. Die fehlenden 35 bis 40 Minuten müssen aus Dingen kommen, die es noch nicht gibt (Einzug, Funkwahl, Kampf am Weg, Becken am Anfang). Skaliert jede weitere Stufe ähnlich, kann der Hauptweg auch bei 4,5 bis 5,5 Stunden landen. Das Projekt hat für diesen Fall bereits entschieden: lieber kürzer als gestreckt.
- **Was wäre zu tun für …**
  - **5 bis 10 h gesamt:** zweite Welle weglassen oder als spätere Erweiterung führen, Begebenheiten auf 18 belassen, Nebenquests auf etwa 12 mit den stärksten Eigenmechaniken kürzen, Zeit nach dem Ende klein halten. Der Hauptweg bleibt unverändert.
  - **10 bis 15 h gesamt:** Das ist der vorhandene Plan (erste Welle plus Kernaktivitäten Angeln, Hafenstube, Kochen, Sender, Begebenheiten). Nötig ist kein neuer Inhalt, sondern dass die Aktivitäten echte Abläufe bekommen und die Füllung der Welt zwischen den besonderen Orten kommt.
  - **15 bis 20 h gesamt:** zweite Welle vollständig, dazu Gründe für Wiederbesuche alter Gebiete (mehr als drei Werkzeugstellen je Stufe), mechanische Erträge aus Nebenaktivitäten, und spürbar mehr Bau- und Ausrüstungstiefe. Ohne das werden die zusätzlichen Stunden nur von Komplettisten erreicht.
- **Dichte je Stufe:** Stufe 1 ist mit Abstand am vollsten (5 bis 6 Nebenquests, 6 neue Aktivitäten, 12 Begebenheiten gegenüber 6 in den anderen Stufen). Stufe 2 hat die wenigsten Nebenquest-Minuten (26 bis 34). Stufe 5 hat 85 Minuten Hauptweg, aber keine neue Nebenquest und keine neue Aktivität; dort liegt die längste Strecke ohne neues freiwilliges Tun (**S-20**). Stufe 4 trägt die schwerste Erzähllast bei nur einer neuen Aktivität.
- **Heute:** Zwischen Reparatur und Veit gibt es keine Leerstrecke; die Leere liegt danach. Nach dem Gespräch am Stein endet der Inhalt, übrig bleiben Rezepte und drei Tiere.

### Gaps
- Keine gemessene Spielzeit im Repo (keine Telemetrie-Auswertung, keine Testprotokolle mit Zeiten); die K1-Rechnung liegt nur in einem PR, nicht im Klon.
- Sammelzeiten für Stufe 2 bis 5 sind nicht ableitbar, weil Karten, Vorkommen und Werkzeugstufen dort fehlen. Die Tabelle B ist deshalb eine begründete Schätzung, keine Messung.
- Wie viel der Ausrüstungs- und Bauzeit das Projekt schon in den 415 Minuten mitgerechnet hat, ist nicht ausgewiesen.

---

## 9. Arbeitsweise und Textqualität

### Takeaway
Drei KI-Instanzen arbeiten mit klarer Ordnertrennung, Gegenprüfung und einer strengen Spoilerregel; es gibt Tonregeln, aber keinen Stilleitfaden, kein Glossar und keine automatische Textprüfung. Die vorhandenen deutschen Texte sind sprachlich sauber; die Auffälligkeiten sind Regel- und Konsistenzfragen, keine Rechtschreibfehler.

### Cited Findings
- Rollen: Ferdl (Engine), Mira (UI, Grafik, Klang, **Texte**; `content/texte/`), Kodo (Inhalte, Balancing, Tests, Review; `content/` außer `texte/`); Kodo prüft PRs von Ferdl und Mira, Ferdl die von Kodo; niemand merged den eigenen PR — `AGENTS.md` (Abschnitte „Wer bist du?“, „Zusammenarbeit“, Regeln 3, 6, 7).
- Daniel entscheidet vor dem Merge über Änderungen an `KONZEPT.md`, `STORY.md` und größere Änderungen am Spielbuch — `AGENTS.md`, Regel 7. Spoilerregel für PRs, Issues, Commits — `AGENTS.md`, Regel 9; `SPIELBUCH.md:7`; `SPIELBUCH-GEHEIM.md:3`.
- Tonregel: „Texte halten den Ton aus `STORY.md`: kurz, eigen, ohne Erklärungen. Keine Platzhaltertexte in `main`.“ — `AGENTS.md` („Anspruch“); „Texte sind kurz. Lieber ein guter Satz als drei erklärende.“ — `STORY.md:71`. Inhalte sind Daten, „keine Zahlen oder Texte im Code“ — `AGENTS.md` („Technik“).
- Prüfschritte für die Geschichte: unabhängige Prüfungen vor dem 28.12. — `STORY.md:5`; „Eine unabhängige Prüfung der Geschichte gehört dazu“ im Schritt „roter Faden“, den Daniel nicht spielt — `SPIELBUCH.md:1084`; M9-Leseprobe — `AUFGABEN.md:328`; geplante „Gegenprobe“ für die Enden — `SPIELBUCH-GEHEIM.md:239` (nur Existenz).
- Stil- und Sprachregeln im Repo: Sprachregel Stufe/Schleuse — `STORY.md:144`, `SPIELBUCH.md:914`; Regeln für Sprechaufnahmen — `SPIELBUCH.md:1040-1054`, `.claude/skills/tiefstand-funk/SKILL.md`. Eine eigene Stil- oder Glossardatei gibt es nicht (Dateiliste des Repos).
- Automatische Prüfungen: Format der Inhaltsdateien, doppelte Kennungen, Erreichbarkeit — `tests/content-format.ts`, `tests/content.test.ts`; keine Prüfung auf Zeilenlänge, Sprachregel oder Dubletten.
- Platzhalter: Suche nach TODO, FIXME, Platzhalter, lorem, XXX, ???, TBD in allen Textdateien ohne Treffer (`counts.py`). Der Text `notes.notImplemented` („Das kann hier noch niemand.“) ist eine bewusst im Ton gehaltene Meldung für Nichtgebautes — `content/texte/oberflaeche.json`.
- Dubletten: Eddas erste Seite steht wortgleich in zwei Dialogen (`eddas-erste-seite`, `hebel`), die zweite ebenfalls (`veit-handschuh`, `hebel`), als gewolltes Wiederlesen; „Du warst es nicht.“ in zwei Varianten desselben Bretts; „Gute Nacht da oben.“ in mehreren Pegeldiensten — `content/texte/dialoge.json`, `content/texte/funk.json`. Der Text der Seiten liegt damit an je zwei Stellen und kann auseinanderlaufen.
- Konkrete Auffälligkeiten (Datei, Schlüssel):
  1. `content/texte/oberflaeche.json`, `where.stage`: „Stufe {stage}“ verstößt gegen die Sprachregel (siehe W3).
  2. `content/texte/dialoge.json`, `hafenbecken-leer`: „Als käme demnächst jemand Wichtiger.“ Standarddeutsch wäre „jemand Wichtiges“; die Form ist süddeutsch/österreichisch üblich und passt zum Ton, kollidiert aber mit „Hochdeutsch“ als Sprechvorgabe.
  3. `content/texte/dialoge.json`, `veit-handschuh`/`abschied`: „Ich bleib noch sitzen, Stehen muss man langsam angehen.“ Zwei Hauptsätze mit Komma verbunden; Punkt oder Gedankenstrich wäre sauberer.
  4. `content/texte/quests.json`, `riffschleuse-reparieren.steps.reparieren`: derselbe Kommaanschluss („… unter dem Hafen, am Schott siehst du …“) und mit 134 Zeichen der längste Aufgabentext.
  5. `content/texte/dialoge.json`, `direktor-nass`, Wahl `beleidigen`: „Du schaust aus wie eine nasse Socke.“ „Socke“ ist zugleich der Name eines geplanten Tieres (`SPIELBUCH.md:808`); als Anspielung möglich, als Zufall verwirrend.
  6. `content/texte/quests.json`, `riffschleuse-reparieren.title`: Titel nennt die Lösung, bevor der Spieler den Anlass kennt (siehe Abschnitt 2).
  7. `content/texte/oberflaeche.json`, `intro.lines[1]` gegen `radio.dial`: „fest auf eine Frequenz gestellt“ gegen drehbare Skala (siehe W2).
  8. Regionalismen in Figurenrede und Erzähltext („Es rinnt heraus“, „in die Früh“, „schaust aus“, „Kübel“, „wart ab“) bei Sprechvorgabe „Hochdeutsch, ohne Dialekt“ — `content/texte/dialoge.json`, `oberflaeche.json`; `SPIELBUCH.md:1044`.
- Rechtschreibung: In allen 62 Dialogzeilen, 59 Funkzeilen, 12 Eröffnungszeilen und 9 Aufgabentexten kein Tipp- oder Rechtschreibfehler gefunden (vollständig gelesen). Typografische Anführungszeichen („…“) sind einheitlich.

### Inferences
- **S-19:** Es fehlt ein kurzes Stil- und Begriffsblatt (Sprachregeln, Namensliste, erlaubte Regionalismen, Verhältnis Erzähltext zu Figurenrede, Höchstlängen). Bei zwei textschreibenden Instanzen (Mira für Spieltexte, der Planer für die Bücher) und bald einem Vielfachen an Text wird das ohne Blatt auseinanderlaufen; die erste Regelverletzung (W3) ist schon da.
- Das Prüfsystem ist gut gegen Fehler, aber schwach gegen Mittelmaß: Geprüft wird von der Instanz, die Inhalte und Zahlen verantwortet, nicht von einer Leserrolle. Die Regel „mindestens ein konkreter Verbesserungsvorschlag“ im Review (`AGENTS.md`, „Anspruch“) ist der einzige Hebel für Textqualität.
- Die Spoilerregel bedeutet, dass der Auftraggeber die Geschichte ab Stufe 2 nie selbst abnimmt. Qualitätssicherung der Handlung liegt damit vollständig bei den Agenten und bei „unabhängigen Prüfungen“; umso wichtiger ist, dass deren Ergebnisse (ohne Spoiler) als Urteil bei ihm ankommen.
- Die Textqualität des Vorhandenen ist hoch und trägt eine eigene Stimme (lakonisch, höflich-absurd). Das ist der stärkste Einzelposten des Projekts auf der Erzählseite.

### Gaps
- PR-Reviews und Issues liegen nicht im Klon; wie streng Texte tatsächlich geprüft wurden, ist nicht belegbar.
- Die Aufgabenliste hat keine Statusmarken; „offen“ wurde aus `CHECKLISTE.md` und aus fehlendem Code geschlossen.

---

## 10. Was zuletzt offen ist (AUFGABEN.md, CHECKLISTE.md)

### Takeaway
Für Geschichte, Quests, NPCs und Nebenaktivitäten gibt es im aktuellen Aufgabenplan fast keine offenen Aufgaben, weil der Plan noch im Riff steckt: offen sind die Eröffnung, das Becken am Anfang und die Bossarena; alles Weitere „entsteht mit Schritt 4“.

### Cited Findings
- Reihenfolge: nach den Nachbesserungen „Kampf im Riff“ in zwei Hälften, dann Koop, dann erst „Leben im Hafen“ — `AUFGABEN.md:5-15`; Fortsetzung nach `SPIELBUCH.md` Abschnitt 22.
- Story-nahe Aufgaben im Plan: M3 (Stimmen und Texte), M3b (versteckter Sender), M4 (der große Moment), M9 (Kompass und der Grund fürs Absenken), M20 (Eröffnung), K5/K6 (Ziele, Veit am warmen Stein), K13 (Eddas Becken) — `AUFGABEN.md:263-294`, `:320-328`, `:376-385`, `:503-516`, `:563-570`. Gebaut laut Daten: M3, M3b, M9, K5, K6 (Texte und Objekte vorhanden), M20 als Film (Code vorhanden).
- Offen laut Checkliste (Auszug mit Bezug zu Inhalt): „In Minute 5 bis 8 leert man selbst ein kleines Becken“, „Künftige Wasserlinie“, „Gerettete Tiere erkennt man am Tümpel wieder“, „Vorbereitung unter Wasser hilft danach an mindestens drei Stellen“ — `CHECKLISTE.md:61-66`; „Erste gefundene Waffe: das Ruderblatt“, „Rund 21 Rezepte im Riff“ — `CHECKLISTE.md:58`, `:81`.
- „Mit dem Leben im Hafen“: „Die Aufgaben dazu entstehen mit Schritt 4.“ Offen u. a. „Skizzenbuch als Lexikon“, „‚Was bisher geschah‘ nach langer Pause“, Statistik und kleine Erfolge — `CHECKLISTE.md:96-105`.
- „Vorgemerkt, noch ohne Termin“: Gamepad; Höhlen und Vorkommen aus dem Startwert der Welt — `AUFGABEN.md:589-592`.
- Jüngste Beschlüsse mit Datum: Becken, Wasserlinie, Tümpel, Kleidung, Statistik, englische Fassung (31.12.2026) — `CHECKLISTE.md:61`, `:68`, `:128-132`; kein Erzähler, Hochdeutsch (29.12.2026) — `SPIELBUCH.md:1042-1044`; Aufwand ist kein Streichgrund (28.12.2026) — `SPIELBUCH.md:1184`.
- Der Wunsch des Auftraggebers, die Eröffnung vollständig neu zu machen, steht im Repo nicht; M20 beschreibt noch den Nachbau der bisherigen Vorlage — `AUFGABEN.md:376-385`, `docs/entwurf/eroeffnung/README.md`.

### Inferences
- Zwischen dem heutigen Stand und der ersten neuen Nebenquest, dem ersten einziehenden Menschen und der ersten Nebenaktivität liegen laut Plan noch der Rest von „Kampf im Riff“ und der gesamte Koop-Schritt. Wer früh wissen will, ob Geschichte und Nebeninhalte tragen, müsste Schritt 5 („roter Faden“, grob begehbar) oder zumindest 4a vorziehen.
- Der Beschluss „Aufwand ist kein Grund, etwas zu streichen“ und das Zeitziel „5 bis 10 Stunden“ ziehen in verschiedene Richtungen; eine der beiden Größen wird nachgeben müssen (siehe Abschnitt 8).

### Gaps
- Ohne Commit-Historie und PR-Liste ist nicht belegbar, was genau in den letzten Tagen an Storytexten geändert wurde.

---

## Kurzliste der nummerierten Punkte (Details mit Namen in der Spoilerdatei)

| Nr. | Thema | Schwere (Einschätzung) |
|---|---|---|
| S-01 | Grund fürs Absenken in den ersten 15 Minuten: genannt, aber klein, spät, selbst entwertet | hoch |
| S-02 | Erster Pegeldienst nach rund 75 Sekunden, entgegen geplanter Reihenfolge | mittel |
| S-03 | Motive in Stufe 1 bis 3 gleichförmig, Dringlichkeit nur behauptet | hoch |
| S-04 | Zentrale Identitätsfrage früh erratbar | mittel |
| S-05 | Erklärlast und Vorbedingungen in Stufe 4 und 5 | hoch |
| S-06 | Märchenton gegen Aktenrealismus | mittel |
| S-07 | Hauptfigur ohne eigenes Wollen auf dem Hauptweg | mittel |
| S-08 | Einwände der Bewohner ohne spielerische Folge bis zum Schluss | mittel |
| S-09 | Zwei Enden: gleich lang, ungleich im Aufwand und im Danach | mittel |
| S-10 | Unstimmigkeiten zwischen Dokumenten und Daten | niedrig bis mittel |
| S-11 | Gebaute Nebenquests ohne eigene Tätigkeit | mittel (Prototyp) |
| S-12 | 21 Einmal-Mechaniken: Herstellungsaufwand je Spielminute | hoch |
| S-13 | Sieben Quests derselben Rätselfamilie; keine Quest nutzt Kampf oder Tauchen unter Druck | mittel |
| S-14 | Ungleiche Verteilung der Quests auf Figuren und Stufen | niedrig |
| S-15 | Sieben Nebenaktivitäten bisher nur Namen | mittel |
| S-16 | Aktivitäten vorn gehäuft, hinten keine neuen | mittel |
| S-17 | Vom Auftraggeber gewünschte Aktivitäten: 1 von 12 gebaut, 6 in der zweiten Welle | Hinweis |
| S-18 | Weltgedächtnis und Vertrauen nur auf Papier; eine Textstelle verspricht es bereits | mittel |
| S-19 | Kein Stil- und Begriffsblatt; Regionalismen gegen Sprechvorgabe | mittel |
| S-20 | Stufe 5: längste Strecke ohne neues Tun | mittel |
