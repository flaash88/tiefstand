# Kampfsystem im Repository „tiefstand" (Stand Commit 2010739, main, 31.12.2026 abends, PR #171)

Nur lokale Dateien gelesen, nichts ausgeführt außer eigenen Rechenskripten (`SPOILER-nur-fuer-agenten/skripte-kampf/balance.py`, `boss.py`, `map.py`). Alle Pfade relativ zu `Repo-Wurzel`. **Spoilerfrei:** Bosse nur als Struktur und Zahlen; konkrete Boss-Details und Fix-Vorschläge stehen in `SPOILER-nur-fuer-agenten/SPOILER_kampf.md`. Kennzeichnung: **(a)** gebaut in Code/Daten, **(b)** geplant in den Dokumenten, nicht gebaut, **(c)** weder gebaut noch geplant. „Beobachtung" = steht so in den Dateien, „Einschätzung" = eigenes Urteil.

## Gesamturteil: Hält das Kampfdesign zusammen („passt das?")

### Takeaway
Der Kern (ansagen – ausweichen – bestrafen, Wasser gegen Kruste, Retten statt Töten) ist sauber gebaut, gut getestet und in sich stimmig; er ist aber bisher ein Prototyp für genau drei Gegnerexemplare auf der echten Karte, ohne erreichbaren Boss, ohne wirksame Progression (Verbesserungen, Kleidung, Beute-Dinge sind Daten oder Übungsraum, nicht Spiel). Für 5–10 Stunden trägt der Kampf in diesem Stand nicht – er ist laut Plan auch nur mit rund 11 % der Spielzeit veranschlagt.

### Cited Findings
- (a) Kampfregeln im Kern: `src/core/fighting.ts` (446 Zeilen), `src/core/striking.ts` (352), `src/core/hunting.ts` (563, Gegner-KI), `src/core/stranded.ts` (255), Verträge `src/contracts/combat.ts` (391).
- (a) Echte Karte `content/karten/riff.json`: genau 3 Gegner-Plätze (`salzkrabbe-restsee`, `spuckseestern-riffhang`, `kalkigel-aussenkante`), alle erst `when: sluiceOpened riffschleuse`; kein Objekt `kind: "boss"` (Zählung per Skript `map.py`: stranded 3, boss 0).
- (b) Plan Spielzeit: „Kampf unterwegs 30" Minuten von 415 (Hauptweg), „Bosse, freiwillig, mit Fehlversuchen 40" von 625 – `SPIELBUCH.md:932-944`.
- (b) Reihenfolge: Kampf im trockenen Riff ist Schritt 2, Stufen 2–5 erst Schritt 6 – `SPIELBUCH.md:1074-1087`.

### Inferences
- Einschätzung: Das Design hält zusammen, weil jede Regel (Kruste ×0,5, Nässe 15 s, Schwachstelle ×1,5, Deckung bei Unerreichbarkeit, höchstens 3 Angreifer) dieselbe Idee „Wasser ist Werkzeug, Tiere sind Folgen" bedient. Schwachpunkte sind nicht Widersprüche, sondern fehlende Tiefe: ein Angriffsmuster je Art, keine Spieler-Statuseffekte, keine wirksame Stärke-Kurve, Boss viel kürzer als geplant (siehe unten).
- Einschätzung: Kampf ist bewusst Nebensache (ca. 70 von 625 Planminuten). Für Steam ist das in Ordnung, solange die Seite „Survival-Craft mit Kampf" nicht mehr verspricht; als tragendes Hauptelement reicht es nicht.

### Gaps
- Kein Spieltest im Browser in dieser Aufgabe (separate Aufgabe); alle Aussagen zum Gefühl stammen aus Code, Tests und Bildern.

## Kampfkit der Figur (Waffen, Angriffe, Zielen, Ausweichen, Ressourcen)

### Takeaway
Gebaut sind 3 Waffen (Bootshaken, Salzhammer, Harpune), 1 Hilfsmittel (Schöpfeimer), 1 Essen, leichter/schwerer Schlag per Tippen/Halten, Ausweichsatz mit 0,3 s Unverwundbarkeit, 0,6 s Schonfrist; kein Blocken im echten Spiel (Abfangen existiert nur im Übungsraum), keine Ausdauer, keine Krits, keine Munition, kein Kampf unter Wasser.

### Cited Findings
- (a) Waffenwerte `content/gegenstaende.json`: Bootshaken leicht 12 Schaden, Ausholen 0,12 / trifft 0,10 / Nachschwingen 0,23 s (Takt 0,45 s), Reichweite 3, Rückstoß 5; schwer 12 Schaden, 0,4/0,15/0,35 s, `pulls`. Salzhammer leicht 22, 0,35/0,10/0,45 s (0,9 s), Reichweite 2, Rückstoß 8; schwer 30, 0,6/0,15/0,45 s (1,2 s), `around`, `breaksCrust`, `knocksDown`. Harpune leicht 19, Takt 1,4 s, Reichweite 10, Tempo 20, unter 2 Feldern ×0,5; schwer 18, Takt 1,7 s, `leashSeconds` 2,7.
- (a) Leicht/schwer: Drücken holt aus, früh loslassen = leicht (frühestens nach `light.windupSeconds`), halten = schwer – `src/contracts/combat.ts:13-16`, `src/core/fighting.ts:257-262`. Kein Aufladen in Stufen, keine Kombos (c; ein Kombo ist nur für eine spätere Waffe geplant, `SPIELBUCH.md:630`).
- (a) Eingabepuffer 0,25 s (`QUEUE_SECONDS`), `src/core/fighting.ts:37`.
- (a) Ausweichen: 3 Felder in 0,3 s, danach 0,8 s Pause, nur am Boden (Pose idle/run), nicht im Wasser, bricht Ausholen/Essen/Füllen ab, kein Nachschwingen; man fällt nicht von Kanten (`staysOnGround: true`) – `content/spielwerte.json` `combat.dodge`, `src/core/fighting.ts:122-146`, `:78`. Unverwundbar während `action.kind === "dodge"` – `src/core/fighter.ts:127-129`.
- (a) Schonfrist nach Treffer 0,6 s (`graceSeconds`), Stoß 0,15 s mit dem Rückstoß-Tempo des Angreifers (5–8 Felder/s → 0,75–1,2 Felder) – `src/core/fighting.ts:39`, `:380-384`. Ein Treffer bricht die eigene Handlung nicht ab (nur Leben, Schonfrist, Stoß werden gesetzt) – `src/core/fighting.ts:377-389`.
- (a) Zielen: mit Maus frei in Richtung Zeiger; ohne Zeiger automatisch auf den Nächsten vor der Figur, sonst geradeaus oder nach `moveY` – `src/core/striking.ts:69-86`. Nahkampf trifft im Kegel ±60° (`SWEEP = 0.5`), Fels dazwischen schützt (`isLineOpen`) – `src/core/striking.ts:25-30`, `:65-67`, `:103-117`. Flugbahn-Vorschau beim Ausholen für Harpune und Eimer – `src/core/fighting.ts:316-330`.
- (a) Schadensformel: Grundschaden × Essen, dann Schwachstelle ×1,5, dann Kruste ×0,5, gerundet wird der Rest an Leben – `src/core/striking.ts:131`, `:160-181`; Werte `content/spielwerte.json` `combat.weakSpotFactor`, `combat.crust.damageFactor`.
- (a) Statuseffekte nur auf Gegnern: nass (15 s), Kruste (bricht 8 s), umgeworfen 1,5 s, danach 4 s dagegen gefeit – `content/spielwerte.json` `combat.crust`, `downSeconds`, `steadySeconds`; `src/core/stranded.ts:74-112`. Auf der Figur gibt es keinen Statuseffekt (c bzw. „Brand" nur als Formelzeile geplant, `SPIELBUCH.md:615`).
- (a) Keine Krits, keine Ausdauer (Absicht: „Keine Ausdaueranzeige", `SPIELBUCH.md:590`), keine Munition (Harpune kommt an der Leine zurück, `src/core/striking.ts:246-341`).
- (a) Schöpfeimer: 2 Güsse, Ausholen 0,25 s, füllen 0,5 s, Reichweite 3, 3 Felder breit – `content/gegenstaende.json` `bucket`; Logik `src/core/fighting.ts:157-173`, `src/core/pouring.ts`.
- (a) Waffenwechsel/Hand: `takeInHand` (tool/melee/ranged), Ausholen endet, Nachschwingen bleibt; neu Gebautes rückt in leeren Platz – `src/core/fighting.ts:394-425`. Leiste 1 = Werkzeug, 2 = Nahkampf, 3 = Fernwaffe, Mausrad – `SPIELBUCH.md:54`, `src/ui/mouse.ts:50-113`, `src/ui/keyboard.ts:71`.
- (a) Wasser: Schwimmend oder kletternd beginnt kein Angriff, laufende Handlungen enden beim Schwimmen; Ausweichen im Wasser geht nicht; Essen im Wasser geht nicht – `src/core/fighting.ts:117`, `:139`, `:243`, `:433`. Gegner greifen niemanden an, dessen Brust unter Wasser ist – `src/core/hunting.ts:61-66`. Spucke zerplatzt auf Wasser – `src/core/spit.ts:46`.
- (b) Unterwasser ist Absicht: „Unter Wasser wird nicht gekämpft"; nur die Harpune soll dort vertreiben (2 s Luft je Schuss, 6 Felder), geplant für Schritt 4b – `SPIELBUCH.md:75-85`, `AUFGABEN.md:156`, `SPIELBUCH.md:1082`. Nicht gebaut.
- (b, nur Übungsraum) Ruderblatt (Abfangen/Gegenschlag, `counters`), Hangklemme, Prallkeil: Kernlogik vorhanden (`src/core/fighting.ts:345-363`, `src/core/clamp.ts`, `src/core/wedge.ts`), Dinge aber nur in `src/engine/practice/raum.json:112-125`, `:158-159`, nicht in `content/gegenstaende.json`. Checkliste offen: „Erste gefundene Waffe: das Ruderblatt" – `CHECKLISTE.md:58`.
- (b) Plan: 14 Waffen, zweites Hilfsmittel mit X ab Stufe 2 – `SPIELBUCH.md:621-640`, `CHECKLISTE.md:109-112` (alle offen).

### Inferences
- Einschätzung: Für ein 2D-Seitenansicht-Spiel ist das Kit schlank, aber rund: ein defensives Mittel (Satz), ein Kontrollmittel (schwerer Haken/Hammer), ein Umgebungsmittel (Wasser). Es fehlt im echten Spiel jede zweite Verteidigungsoption (Blocken/Abfangen) und alles, was Luftkampf oder Vertikalität nutzt (Angriff im Sprung geht technisch, hat aber keine eigene Wirkung).
- Einschätzung: Dass Treffer die eigene Handlung nicht unterbrechen, macht Schlagabtausch attraktiv; zusammen mit 0,6 s Schonfrist kann „durchhauen" die bessere Taktik als Ausweichen sein (die Übungsraum-Probe ohne Ausweichen gewinnt jede Lage mit 1–4 Gegentreffern, `SPIELBUCH.md:689-696`).

### Gaps
- Ob sich 0,12 s Ausholen/0,23 s Nachschwingen gut anfühlen, lässt sich nur spielend beurteilen.

## Gegner (Arten, KI, Ansagen, Reichweiten, Wiederkehr, Retten)

### Takeaway
Es gibt 3 Arten mit je einem Angriffsmuster plus Nass-Variante und einer erstaunlich ausgearbeiteten KI (Deckung suchen, lauern, fliehen, erholen); auf der echten Karte stehen davon insgesamt 3 Tiere. Tag/Nacht-Unterschiede im Verhalten gibt es nicht. Retten (ins Wasser bringen) ist vollständig gebaut und wirtschaftlich fair gegen Töten austariert.

### Cited Findings
- (a) `content/gegner.json`: 3 Arten. Salzkrabbe 76 Leben, 12 Schaden, Reichweite 1,5, Ansage 0,5 s (30 Schritte bei 60/s), trifft 0,2 s, danach 0,7 s offen, Pause 1,2 s, Sicht 8, Kruste (2 schwere Treffer), Schwäche Rücken; nass Tempo ×0,4, Ansage 0,7 s, 1 s Flucht. Spuckseestern 73 Leben, 10 Schaden, Reichweite 8, Ansage 0,6 s (36 Schritte), Spucke 9 Felder/s, 0,8 s offen, Pause 1,8 s, Sicht 10, keine Kruste, Schwäche „liegt". Kalkigel 72 Leben, 14 Schaden, rollt mit 9 Feldern/s bis 2 s, Ansage 0,7 s (42 Schritte), 1,5 s offen, Pause 1,5 s, Sicht 10, Kruste 2; nass Stich ringsum Reichweite 1,2, Ansage 0,9 s.
- (a) Verhaltensarten im Code: `scuttle`, `cling`, `roll` – `src/contracts/combat.ts:144-150`. Phasen: idle → announce → attack → open, dazu down – `src/core/hunting.ts:118-148`.
- (a) KI-Konstanten `src/core/hunting.ts:15-41`: Gedächtnis Sicht ×1,5, vergisst nach 8 s ohne Sicht, Wegsuche 14 Felder, Geduld 5 s, Deckung 5 s, erholt sich in Deckung nach 2 s Ruhe um 10 % Leben/s, Lauerabstand 3,5, „wach" bis 40 Felder (weiter weg: zurück nach Hause mit vollem Leben, `src/core/actors.ts:38`, `:52-73`), streift 2,5 Felder um den Platz.
- (a) Höchstens 3 greifen zugleich an (`combat.attackers`), Rest lauert – `src/core/hunting.ts:111-115`, `:349-356`. Die Zählung gilt für die ganze Welt, nicht je Spieler.
- (a) Unerreichbar beschossen → sofort Deckung – `src/core/hunting.ts:266-270`. Kein Gegner geht in den Hafen (`closedTo`, `:364`), keiner geht von selbst ins Wasser (`src/core/paths.ts:43`, Test `src/core/hunting.test.ts:636`).
- (a) Leichte Treffer unterbrechen keinen Gegnerangriff; nur Umwerfen (schwerer Hammer), Heranziehen (schwerer Haken), Leine (schwere Harpune), erster Guss oder Abfangen tun das – `src/core/striking.ts:185-199`, `src/core/stranded.ts:86-99`.
- (a) Entstehen/Wiederkehr: Platz aus der Karte, Prüfung alle 60 Schritte, nicht näher als 32 Felder an einer Figur, nicht im Hafen, nicht im Umkreis 5 (ausgebaut 15) eines Rastplatzes, nicht in nassem Feld; Besiegte kommen nach 3 Tagen wieder (Tag = 720 s → 36 Minuten Echtzeit), Gerettete nie – `src/core/strandings.ts:9-76`, `content/spielwerte.json` `combat.returnDays`, `quietRadius`, `time.dayLengthSeconds`.
- (a) Tag/Nacht: in `src/core/hunting.ts`, `stranded.ts`, `strandings.ts` kein Bezug auf Uhrzeit (grep ohne Treffer). Gegner „hören" nicht; Wahrnehmung ist nur Sicht (`sees`, `src/core/hunting.ts:68`).
- (a) Retten: wer in ein nasses Feld gerät, gilt als gerettet, gibt immer beide Stücke, schwimmt friedlich weiter, legt nach 3 Tagen ein Stück ab, das nächste erst nach dem Abholen – `src/core/actors.ts:28-36`, `src/core/stranded.ts:122-143`, `src/core/gifts.ts:19-70`. Der schwere Haken macht bei Nassen 0 Schaden und zieht nur (`isCarried`, `src/core/striking.ts:178-180`).
- (a) Beute: sicheres Stück je anwesendem Spieler, zweites nur für Schwäche oder Rettung – `src/core/stranded.ts:122-151`; Auslöser Rücken / Wandaufprall / Haken von der Decke – `src/core/striking.ts:175`, `src/core/hunting.ts:191-198`. Stimmt mit `content/beute.json` `encounters[0..2]` überein.
- (b) Plan je Stufe (nur Zahlen): 3 Landgegner in jeder der Stufen 1–4 = 12 Arten, davon 1 gebaut-fertige Stufe; dazu 6 Unterwasser-Gefahren, die Luft statt Leben kosten – `SPIELBUCH.md:670-683`, `:731`; `content/beute.json` führt 11 Begegnungen plus 1 Art ohne eigene Beute. Regel: „Neue Gegner nur, wenn man sie anders bekämpfen muss" – `SPIELBUCH.md:1087`.
- (b) Geplant, nicht gebaut: „Geworfenes lenkt ab" (`SPIELBUCH.md:616`), Hörweite der Stiefel (`content/kleidung.json` `hearingRangeFactor`).

### Inferences
- Einschätzung: KI-Qualität ist für einen Prototyp hoch (Flucht mit Blick zur Figur, Schnappen nach Verfolger, Deckung, Erholung). Die Vielfalt je Gebiet ist mit 3 Arten × 1 Muster knapp; nach drei Kämpfen hat man alles gesehen. Für 60 Planminuten Stufe 1 mit nur 3 Exemplaren ist das eher „Begegnung" als „Kampfsystem".
- Einschätzung: Die 10 %/s-Erholung in Deckung plus Zurücksetzen ab 40 Feldern verhindert Käsen, bestraft aber auch ehrliches Fernkämpfen; die Harpune verliert dadurch ihren Hauptnutzen als Fernwaffe.
- Einschätzung: Retten ist mühsam bemessen: Der schwere Haken zieht ein Tier bis auf 1,2 Felder heran (`PULLED_TO`, `src/core/striking.ts:32`), danach ist es 1,5 s am Boden und 4 s dagegen gefeit; ohne Hangklemme (nicht im echten Spiel) schafft man so nur wenige Felder je ~5,5 s, während die Nässe nach 15 s endet. Ob das in der echten Karte reicht, ist ungetestet (kein Test misst Rettungsdauer).
- Einschätzung: Wirtschaft Töten vs. Retten ist ausgewogen: Töten mit Schwäche 2 Stück alle 3 Tage mit Risiko, Retten 2 Stück sofort und 1 Stück alle 3 Tage ohne Risiko.

### Gaps
- Dichte der Gegner in späteren Stufen ist nirgends beziffert (nur Arten, keine Stückzahlen).

## Bosse (nur Struktur, spoilerfrei)

### Takeaway
Definiert und im Kern gebaut ist genau 1 Boss mit 3 Abschnitten, 4 Angriffstypen, klarer Ansage-Phase, Neustart-Logik, Koop-Skalierung und Endwahl; er ist aber auf der echten Karte nicht platziert, hat in den Daten keine Belohnung und dauert nach Rechnung rund 40–70 Sekunden statt der geplanten rund 5 Minuten.

### Cited Findings
- (a) `content/bosse.json`: 1 Eintrag, 3 `sections` mit 120/140/140 Leben (Summe 400, zu zweit ×1,6 = 640), 4 Einträge in `attacks`, `openAfterAttacks` 3, `openSeconds` 3, `restSeconds` 5, `wakeSeconds` 1,8, `wakesWithin` 10.
- (a) Ansagen der 4 Angriffe: 0,7 / 0,8 / 1,0 / 1,1 s (42–66 Schritte), aktive Trefferzeit 0,25 / 0,3 / 0,25 s und einmal bis 6 s; Schaden 18/18/18/35, dazu ein Folgeschaden 18 – `content/bosse.json` `attacks` und Nachbareintrag.
- (a) Ablauf im Kern: Phasen wake/announce/attack/recover/open/dazed – `src/contracts/boss.ts:161-171`; Kampf `src/core/bossFighting.ts:21-49`; Modi waiting/fighting/resting/yielded/leading/settled – `src/contracts/boss.ts:117-121`.
- (a) Scheitern: Neubeginn beim erreichten Abschnitt, auf „Rau" von vorn; Arena verlassen → nach 10 s legt er sich hin, Abschnitt von vorn, zählt nicht als Niederlage; Niederlagen werden gezählt – `src/core/bosses.ts:11`, `:108-138`. Bündel liegt vor dem Eingang – `src/core/bundles.ts:86-88`. Gebautes in der Arena kommt beim Neubeginn zurück in die Tasche – `src/core/bossArena.ts:17-37`.
- (a) Uhr steht allein still, zu zweit läuft sie – `src/core/bossFate.ts:103-104`, Tests `src/core/bosses.test.ts:76`, `:93`.
- (a) Koop: +60 % Leben, entschieden beim ersten Treffer – `src/core/bossHits.ts:51-52`; Endwahl braucht alle Anwesenden – `src/core/bossFate.ts:40-58`.
- (a) Belohnung: `fates.slay.effects` und `fates.release.effects` sind in `content/bosse.json` leere Listen → derzeit keine Belohnung in den Daten.
- (a) Platzierung: kein Boss-Objekt in `content/karten/riff.json`; nur im Entwickler-Raum `?kampf&arena` – `src/engine/practice/arena.ts:14-21` („bevor es im Riff einen Ort dafür gibt (K9)"). K9 „Arena auf der Karte, Rastplatz davor, Beute und Rezepte für beide Wege … Test: Der Boss ist mit der einfachsten Ausrüstung schaffbar" ist offen – `AUFGABEN.md:533-538`.
- (a) Anzeige/Klang: großer Balken `src/ui/bossbar.ts`, Bild `src/engine/boss/BossLayer.ts` (348 Zeilen), Klang `src/audio/bossFight.ts` (16 Ereignisse inkl. `bossAnnounced`, `bossOpened`), eigene Boss-Musik `src/audio/library.ts:55`.
- (b) Plan: 4 Bosskämpfe (Stufen 1–4), Stufe 5 „geheim"; „Der erste rund 5 Minuten, die späteren bis 8. Drei Abschnitte"; Tipp nach drei Niederlagen; Rastplatz vor der Arena; Bossstück mit drei Rezepten – `SPIELBUCH.md:733-754`. Zeitbudget alle Bosse 40 Minuten – `SPIELBUCH.md:942`.
- Rechnung (`boss.py`, aus `content/bosse.json` und `content/gegenstaende.json`): Abschnitt 1 je nach Waffe/Wasser 4,5–20,9 s, Abschnitt 2 mindestens 17,4–21,9 s, Abschnitt 3 ab 5,4 s reine Schlagzeit, dazu 2 × 5 s Ruhe und 1,8 s Aufwachen → rund 40–70 s bei sauberem Spiel.
- Rechnung: Die Figur übersteht auf Normal 6 gewöhnliche Bosstreffer bzw. 3 große (35), auf Rau 4 bzw. 2 (je 52), auf Gemütlich 12 bzw. 6 – `balance.py`.
- Rechnung: In Abschnitt 1 ist die aktive Zeit eines Angriffstyps 0,3 s = 18 Schritte und damit genau so lang wie die Unverwundbarkeit des Satzes (18 Schritte) – `content/bosse.json`, `content/spielwerte.json` `combat.dodge.seconds`. Getestete Antworten darauf sind Bewegung, nicht der Satz – `src/core/bosses.test.ts:130-150`.
- Rechnung: Der Hauptangriff von Abschnitt 2 lässt sich mit dem Satz allein nicht durchqueren: Trefferfeld 5,5 + Figur 0,75 = 6,25 Felder gegenüber 6,0 Feldern relativer Strecke in 0,3 s – `boss.py`. Der Abschnitt ist auf ein Arena-Element ausgelegt (Test `src/core/bosses.test.ts:367-379`).
- Rechnung: Eine Angriffskette in Abschnitt 1 kann zwei Treffer setzen, weil der Folgetreffer 1,0 s nach dem ersten kommt und die Schonfrist nur 0,6 s dauert: 35 + 18 = 53 von 100 auf Normal, 52 + 27 = 79 auf Rau – `content/bosse.json`, `src/core/fighting.ts:382`.
- Rechnung: In Abschnitt 3 ist der Boss mit Tempo 6 genau so schnell wie die Figur (`player.runSpeed` 6) und weicht aus; mit dem vorgesehenen Umgebungsmittel wird er auf Tempo 1,5 gebremst und greift nicht mehr an – dann genügen 12 leichte Hakentreffer (5,4 s) – `content/bosse.json` `sections[2]`, `content/spielwerte.json`.

### Inferences
- Einschätzung Lesbarkeit: Ansagen von 0,7–1,1 s sind großzügig (Kleine haben 0,5–0,7 s), mit eigenem Ton je Ansage; fair.
- Einschätzung Abschnittsvielfalt: gut – die drei Abschnitte verlangen laut Daten drei verschiedene Verhaltensweisen (anderes Tempo, andere Verwundbarkeit, andere Bewegung), nicht nur mehr Leben.
- Einschätzung Länge: Die 400 Leben sind bei 24–27 Schaden/s der Nahkampfwaffen in 15 s reiner Schlagzeit weg; selbst mit Kruste und Zeitfenstern liegt ein sauberer Durchlauf bei rund einer Minute, realistisch 2–3 Minuten mit Fehlern. Die Planzahl „rund 5 Minuten" ist mit diesen Werten nicht erreichbar; entweder Leben/Fenster anheben oder die Planzeit (40 Minuten für alle Bosse) senken.
- Einschätzung Fairness: Der Satz, den man an den Kleinen lernt, hilft gegen zwei der vier Boss-Angriffe nicht verlässlich. Das ist als Lernschritt vertretbar, braucht aber eine klare Ansage im Bild; sonst wirkt es wie ein Fehler. Die Doppeltreffer-Kette (79 von 100 auf Rau) ist ein Ausreißer.
- Einschätzung: Abschnitt 3 kippt mit dem Umgebungsmittel von „unfangbar" zu „wehrlos"; spielerisch ein Antiklimax, erzählerisch womöglich gewollt.

### Gaps
- Kein Test misst die Gesamtdauer oder „mit einfachster Ausrüstung schaffbar" (K9 offen). Die 40–70 s sind ein Modell ohne Laufwege und ohne Fehler.
- Checkpoint-Rastplatz vor der Arena und Tipp nach drei Niederlagen sind nicht nachweisbar gebaut (nur der Zähler `losses`).

## Spielgefühl und Rückmeldung

### Takeaway
Die Treffer-Rückmeldung ist für den Stand überdurchschnittlich vollständig: Bildstillstand, Bildzittern, Rückstoß, Aufblitzen, Splitter je Panzerung, eigene Töne je Ereignis, Lebensbalken mit Kruste, Kerze als Lebensanzeige, Randzeichen für Geschosse von außen. Dünn sind: Gegner zucken nicht im Angriff, kein eigenes Trefferbild der Figur über 0,18 s hinaus, keine Abschaltung von Zittern/Blitzen im Spiel selbst.

### Cited Findings
- (a) Bildstillstand 0,05 s je Treffer, letzter Treffer doppelt; auch bei eigenem Treffer und beim Abfangen – `src/engine/fight/FightLayer.ts:36-37`, `:240-241`, `:298-300`; Mechanik `src/engine/stepClock.ts:7-9`.
- (a) Bildzittern 0,2 s bei schwerem/letztem Treffer, eigenem Treffer, Wandaufprall; aus bei `prefers-reduced-motion` – `src/engine/fight/FightLayer.ts:34-35`, `:122-125`, `:319`.
- (a) Rückstoß der Figur im selben Bild (4 Bildpunkte, 0,15 s) – `src/engine/fight/recoil.ts`. Getroffene Figur 0,18 s hell getönt, danach Blinken während der Schonfrist – `src/engine/fight/FightLayer.ts:423-431`, `src/engine/fight/figureAction.ts:7`.
- (a) Splitter/Effekte nach Lage: Kruste staubt (Salz), ohne Kruste spritzt es (Schale/Schleim), Harpune prallt an Kruste ab und überschlägt sich – `src/engine/fight/FightLayer.ts:312-322`, `src/engine/fight/bounce.ts`. Gemalte Effekte `crust`, `shatter`, `flesh`, `heavy`, `caught` – `:40`.
- (a) Töne: 26 Kampfereignisse in `src/audio/fight.ts` (u. a. `attackWoundUp`, `attackSwung`, `attackMissed`, `strandedAnnounced`, `strandedHit`, `crustChanged`, `playerHurt`, `playerDodged`, `groundStruck`), Klangbau `src/audio/fightSounds.ts` (652 Zeilen); Ansage hat also einen Ton. Wenig Leben: Atem ab 25 % – `src/audio/fight.ts:73`, Ereignis `healthLow` `src/core/fighting.ts:41`, `:386-387`.
- (a) Lebensbalken über Gegnern nach dem ersten Treffer, einer, mit Salzschicht für Kruste, verschwindet nach 5 s – `src/ui/lifebars.ts`, `src/ui/wounds.ts:6`; keine Schadenszahlen (Absicht, `SPIELBUCH.md:607`, `CHECKLISTE.md:136`).
- (a) Leben der Figur als Kerze, sichtbar nur bei Gefahr oder wenn etwas fehlt, klein unter 25 % – `src/ui/fight.ts:5-31`, `src/ui/candle.ts`; Bild `docs/bilder/m14-kampf/kampf-1920.webp` (Kerze oben links, Leiste mit „Schlagen"/„Schütten" an den Enden).
- (a) Randzeichen, bevor etwas von außen trifft – `src/engine/fight/IncomingLayer.ts`, `CHECKLISTE.md:53` abgehakt. Gefahr leuchtet vor Nacht/Nebel (`DEPTH.danger`) – `src/engine/fight/FightLayer.ts:450-457`.
- (a) Gegner: Umfallen (`flip`), Zucken (`flinch`), Verschwinden mit Staub, Platscher beim Retten – `src/engine/fight/FightLayer.ts:304-327`, `src/engine/fight/StrandedLayer.ts`.
- (a) Checkliste hakt ab: Treffer sichtbar/spürbar, mit Ton, Ansage auch nachts lesbar, Schonfrist sichtbar, Lebensbalken mit Kruste – `CHECKLISTE.md:17-21`.
- (b) „Wackeln und Blitze aus" als Einstellung: offen, bewusst in den Feinschliff verschoben – `CHECKLISTE.md:119`, `:132`.

### Inferences
- Einschätzung: Rückmeldung ist die stärkste Seite des Kampfs. Lücken: (1) kein Treffer-Stocken der Gegner bei leichten Schlägen (nur Zucken im Bild, die Ansage läuft weiter), (2) Ohnmacht ist ein 1-s-Abblenden ohne eigene Sterbe-/Fallanimation im Kern (`src/core/blackout.ts:10`), (3) ohne Schadenszahlen hängt die Lesbarkeit von Schwachstelle/Kruste allein an Balkenfarbe, Splittern und Ton – das ist umgesetzt, aber für den Unterschied ×1 gegen ×1,5 gibt es kein eigenes Zeichen außer dem Ereignisfeld `weakSpot` (in `FightLayer` nicht ausgewertet: der Listener liest `crusted`, `heavy`, `isLast`, `damage`, `tug`, `isCounter`, `src/engine/fight/FightLayer.ts:298`).

### Gaps
- Ob `weakSpot` im Ton (`src/audio/fight.ts`) hörbar wird, wurde nicht Zeile für Zeile geprüft.

## Balance-Arithmetik

### Takeaway
Die Zahlen sind konsistent und ohne grobe Ausreißer: Kleine fallen in 2–7 s, die Figur übersteht auf Normal 8–10 Treffer, nichts tötet mit einem Schlag. Auffällig sind die Dominanz des leichten Hakens (höchster Schaden/s bei größter Reichweite), die Nischenrolle der Harpune und dass Schwierigkeit nur den erlittenen Schaden ändert.

### Cited Findings
- Rechnung Schaden/s (`balance.py`, Werte `content/gegenstaende.json`): Haken leicht 26,7 (Takt 0,45 s), Haken schwer 13,3; Hammer leicht 24,4 (0,9 s), Hammer schwer 25,0 (1,2 s); Harpune leicht 13,6, schwer 10,6.
- Rechnung Treffer/Zeit bis besiegt (reine Schlagzeit, ohne Laufen): Salzkrabbe 76 Leben – Haken leicht 13 Treffer/5,9 s durch Kruste, 7/3,1 s blank, 5/2,2 s auf den Rücken; Hammer schwer trocken 4 Schläge/4,8 s (zwei brechen die Kruste: 76→61→46→16→0); Harpune leicht 8/11,2 s durch Kruste, 4/5,6 s blank. Spuckseestern 73 – Haken 7/3,1 s, am Boden 5/2,2 s; Harpune 4/5,6 s. Kalkigel 72 – Haken 12/5,4 s Kruste, 6/2,7 s blank, 4/1,8 s offen liegend; Hammer schwer 4/4,8 s.
- (a) Gemessene Übungslagen ohne Ausweichen: 6,12 s / 3,60 s / 4,80 s / 5,37 s / 3,50 s / 11,90 s bei 3/1/2/1/1/4 Gegentreffern, Ziel 4–7 s (nass 2,5–7 s, Dreierlage 8–12 s) – `SPIELBUCH.md:689-696`; als Test `tests/k8-bouts.test.ts:91-112`.
- Rechnung Aushalten (100 Leben): Normal Krabbe 9, Seestern 10, Igel 8 Treffer; Gemütlich 17/20/15; Rau 6/7/5 – `content/spielwerte.json` `combat.difficulties`. Das Spielbuch nennt „neun bis zehn Treffer" (`SPIELBUCH.md:668`); der Igel liegt mit 8 darunter.
- Rechnung Gegnerdruck gegen stehende Figur: Krabbe 4,6 Schaden/s (Zyklus 2,6 s), Seestern 3,0 (3,3 s), Igel 2,5 (5,7 s); jeweils rund ein Viertel des Zyklus offen.
- (a) Heilung: Hafen 4/s (0→100 in 25 s), Rast/Schlaf 20/s (5 s), sonst nur Essen – `src/core/fighting.ts:88-106`. Einziges Essen: Algensuppe 25 Leben (Hälfte sofort, Rest über 6 s), 1,2 s essen bei 40 % Tempo, 12 s Pause → höchstens 2,1 Leben/s; Wirkung nur +10 s Luft – `content/gegenstaende.json` `algae-soup`, `content/spielwerte.json` `combat.eating`. Sie braucht Küche und Salz – `content/rezepte.json`.
- (a) Ohnmacht: 1 s Abblenden, Aufwachen an Bett/Rastplatz/Hafen mit vollem Leben; liegen bleibt ein Bündel: Gemütlich nichts, Normal das seit dem letzten sicheren Moment gesammelte Material, Rau alles Material; Waffen/Werkzeug bleiben immer – `src/core/blackout.ts`, `src/core/bundles.ts:60-82`, `src/core/fighter.ts:55-64`.
- (a) Schwierigkeit ändert nur erlittenen Schaden (×0,5/1/1,5), Luft (+50 % auf Gemütlich) und Bündelregel; Gegnerleben, Ansagen und Tempo bleiben gleich – `content/spielwerte.json` `combat.difficulties`, `src/core/fighter.ts:91-96`.
- (a) Essen-Schadensbonus: Feld `damageFactor` wird gerechnet (`src/core/striking.ts:131`), kein Gericht in `content/gegenstaende.json` hat es. (b) „Scharfer Krebs +15 %" – `SPIELBUCH.md:575`.
- (a) `upgradeFactor` 1,25 steht in `content/spielwerte.json`, wird nur in `tests/combat-balance.test.ts:83` benutzt, nicht im Kern (grep). Rechnung Wirkung: Haken leicht blank 7→6 (Krabbe), 7→5 (Seestern), 6→5 (Igel) Treffer; Hammer leicht 4→3.
- (a) Kleidung: `content/kleidung.json` (4 Teile, zusammen 10 % Schutz) wird im Kern nicht gelesen (`protectionPercent` nur in `src/contracts/content.ts`, `src/ui/recipes.ts`, `src/ui/signs.ts`; `hurtPlayer` rechnet nur Schwierigkeit, `src/core/fighting.ts:378`). Rechnung Wirkung, wenn verdrahtet: Krabbe 9→10, Seestern 10→12, Igel 8→8 Treffer.
- (a) Zahlenprobe im Test: jede der 3 Waffen gegen jede der 3 Arten in 5 Profilen, Fenster 3–7 s, jede Waffe gewinnt mindestens eine Lage; „Eimer dabei < Hammer < Wasser holen" – `tests/combat-balance.test.ts:118-158`.

### Inferences
- Einschätzung Ausreißer: keine Ein-Schlag-Tode, keine Schadensschwämme (längster Fall 13 leichte Hakentreffer = 5,9 s), kein Gegner ohne Schaden.
- Einschätzung Dominanz: Hammer leicht ist dem Haken leicht fast überall unterlegen (weniger Schaden/s, 2 statt 3 Felder Reichweite, 0,35 statt 0,12 s Ausholen); der Hammer lebt nur vom schweren Schlag. Haken schwer und Harpune schwer machen nicht mehr Schaden als ihre leichten Varianten und sind reine Kontrollschläge – als Rolle in Ordnung, aber „schwer = stärker" gilt nur beim Hammer, was Spieler irritieren kann.
- Einschätzung: Harpune hat halben Schaden/s, unter 2 Feldern nochmals halb, und Beschuss aus sicherer Lage löst Deckung plus Erholung aus – außerhalb des Seesterns bleibt wenig Grund, sie zu ziehen.
- Einschätzung: Mit Eimer (2 Güsse, überall nachfüllbar) ist Haken + Wasser dem Hammer laut eigener Prüfregel immer überlegen; der Hammer ist die Waffe für „Wasser vergessen". Tragfähig, aber eng.
- Einschätzung: Heilung im Feld ist knapp (2,1 Leben/s gegen 2,5–4,6 Gegnerschaden/s), dafür ist Ohnmacht billig; das passt zum freundlichen Ton, senkt aber die Spannung im Normalmodus.

### Gaps
- Keine Messung realer Kämpfe auf der echten Karte (nur Übungsraum-Lagen). Wirkung von Gelände (Hang, Enge) auf die Zeiten unbekannt.

## Progression (stärker werden)

### Takeaway
Im echten Spiel wird man nur durch das Bauen der drei Waffen und des Eimers stärker; Verbesserungen, Rüstungswirkung, Beute-Dinge und Fertigkeiten existieren als Plan oder Daten, aber nicht als Wirkung. Beute der Gegner hat aktuell keinen Verwendungszweck.

### Cited Findings
- (a) Rezepte für Bootshaken, Salzhammer, Harpune, Eimer, Algensuppe – `content/rezepte.json` (19 Rezepte, 2 Werkplätze). Kein Rezept verbraucht `shell-shard`, `crab-claw` oder `venom-sac`.
- (a) `content/beute.json` (`prices`, `firstUpgrade`) wird von keinem Modul in `src/` außer einem Oberflächen-Test geladen (grep: `tests/*.ts`, `src/ui/carried.test.ts`).
- (b) Plan: 14 Waffen, je 2 Verbesserungen (erste: +25 % Schaden und eine spürbare Eigenschaft; zweite: eine von zwei Eigenschaften, gelernt durch Boss-Begegnung) – `SPIELBUCH.md:659-664`; `content/beute.json` `firstUpgrade.lootByEquipment` listet 14 Einträge.
- (b) Rüstung: 4 Sätze × 4 Teile, 10/15/30/40 % Schutz, jedes Teil mit eigener Wirkung – `SPIELBUCH.md:519-555`. Gebaut als Daten: Satz 1 (`content/kleidung.json`), Kern offen (F19, `AUFGABEN.md:207-214`, `CHECKLISTE.md:70-71`).
- (b) Dinge aus Beute: Hangklemme, Prallkeil zuerst, Spuckbalg später – `SPIELBUCH.md:466-474`; F16/K11 – `AUFGABEN.md:181-187`, `:548-553`.
- (b) 12 Gerichte geplant, davon 1 mit Schadensbonus, 1 mit kürzerer Ausweichpause, 1 mit halbem Rückstoß – `SPIELBUCH.md:568-581`; 1 gebaut.
- (c) Kein Fertigkeiten-/Stufensystem, weder gebaut noch geplant (Fortschritt läuft über Dinge, `SPIELBUCH.md:897-914`).

### Inferences
- Einschätzung: Die geplante Kurve (seitwärts wachsendes Arsenal statt Zahlen-Inflation, „Keine Waffe ist nur eine stärkere andere", `SPIELBUCH.md:657`) ist gutes Design und kann 7–10 h tragen, wenn pro Stufe wirklich 3 neue Arten und 3–4 neue Werkzeuge kommen. Heute ist davon Stufe 1 zu etwa zwei Dritteln da (3 von 5 Riff-Waffen/-Dingen im echten Spiel, 0 Verbesserungen).
- Einschätzung: Das dringendste Loch ist der Beutekreislauf: Drei Materialien fallen, nichts verbraucht sie. Der erste Kampf belohnt derzeit mit etwas, das die Tasche nur füllt.

### Gaps
- Kosten/Nutzen der zweiten Verbesserungsstufe sind nur beispielhaft beschrieben, nicht beziffert.

## Koop-Kampf

### Takeaway
Der Kern rechnet durchgängig für mehrere Spieler (Beute je Spieler, Bosswahl gemeinsam, Boss +60 % Leben), ein Netzspiel gibt es aber noch nicht, und mehrere Koop-Kampfregeln des Spielbuchs fehlen: Aufhelfen, +60 % Leben für Kleine, Anzeige des Partners.

### Cited Findings
- (a) Kein Eigenbeschuss: Schläge und Harpune treffen nur Gestrandete und Bosse – `src/core/striking.ts:103-129`, `:283-294`.
- (a) Beute fällt für jeden anwesenden Spieler einmal, unabhängig vom Abstand – `src/core/stranded.ts:129-135`; Geschenke Geretteter ebenso – `src/core/gifts.ts:59-64`.
- (a) Zielwahl: der Nächste, den das Tier sieht – `src/core/hunting.ts:70-87`; Boss: der Nächste in der Arena – `src/core/bossFighting.ts:51-52`.
- (a) Boss zu zweit ×1,6 Leben, Bosskampf läuft weiter, solange einer steht – `src/core/bossHits.ts:51-52`, Test `src/core/bossArena.test.ts:30`.
- (a) Obergrenze im Vertrag: `MAX_PLAYERS = 4` – `src/contracts/player.ts:12`; Spielbuch spricht von zwei Spielern – `SPIELBUCH.md:950`.
- (b) Nicht gebaut: „An Land umgefallen: 15 Sekunden Zeit zum Aufhelfen" (`SPIELBUCH.md:955`) – im Kern dauert die Ohnmacht fest 1 s (`src/core/blackout.ts:10`, Kommentar `:25` verweist auf F5). „Gegner haben 60 % mehr Leben … nur wenn beide in der Nähe" (`SPIELBUCH.md:983`) – für Kleine keine Skalierung in `src/core/striking.ts`/`stranded.ts`. Zustand des Partners, Rufe, Server: F5 offen – `AUFGABEN.md:216-231`, `CHECKLISTE.md:83-94`.
- (a) Die Grenze „höchstens drei Angreifer" zählt weltweit, nicht je Spieler – `src/core/hunting.ts:111-115`.

### Inferences
- Einschätzung: Zu zweit an verschiedenen Orten teilen sich beide das Dreier-Kontingent; mit je einem Gegner je Gebiet fällt das heute nicht auf, ab dichteren Stufen schon.
- Rechnung: Mit geplanten +60 % bräuchte der leichte Haken blank 11 statt 7 Treffer (Krabbe); zwei Spieler teilen sich das – Kämpfe würden zu zweit trotzdem kürzer.

### Gaps
- Kein Koop-Server im Repository (`server/` fehlt); Latenzverhalten von Treffern ungeprüft.

## Steuerung, Zugänglichkeit, Pause

### Takeaway
Maus und Tastatur sind vollständig belegt (auch eine reine Tastatur-Variante mit automatischem Zielen), aber fest verdrahtet: kein Umbelegen, kein Gamepad, keine Halten-statt-Klicken-Option, kein Schalter für Zittern/Blitze außer der Systemeinstellung.

### Cited Findings
- (a) Tasten fest im Code: Bewegung WASD/Pfeile, Leertaste Sprung, J Hand benutzen, K Hilfsmittel/Bauen, E benutzen, Umschalt Ausweichen, Doppeltipp links/rechts Ausweichen, Q essen, 1–9 Leiste, M Karte, Esc Pause – `src/ui/keyboard.ts:6-17`, `:71-97`; Maus links/rechts und Mausrad – `src/ui/mouse.ts`. Hilfe-Text „Umschalt: Ausweichen", „A A, D D: Auch ausweichen" – `content/texte/oberflaeche.json:490-491`.
- (a) Automatisches Zielen, wenn mit Pfeilen/J/K gespielt wird oder kein Zeiger da ist – `src/ui/keyboard.ts:16-17`, `src/core/striking.ts:78-85`. Eine Zielhilfe bei Mausbedienung gibt es nicht (c).
- (a) Gamepad aus: `input: { keyboard: false, mouse: false, touch: false, gamepad: false }` – `src/engine/engine.ts:42`; „Gamepad" vorgemerkt ohne Termin – `AUFGABEN.md:591`, `CHECKLISTE.md:122`.
- (b) Umbelegen: Spielbuch sagt „jede Taste ist umlegbar" (`SPIELBUCH.md:49`, `:993`); offen als „Tasten selbst belegen (M5)" – `CHECKLISTE.md:94`. Im Code keine Belegungstabelle zum Ändern (grep `rebind|keymap|Tastenbelegung` ohne Treffer).
- (b) „Weiterschlagen durch Halten", „Wackeln und Blitze aus", Farben für Farbfehlsichtige, Untertitel für Geräusche: offen – `CHECKLISTE.md:117-121`, `:132`.
- (a) Weniger Bewegung nur über `prefers-reduced-motion` des Systems (Zittern aus, Balken ruhig) – `src/engine/WorldScene.ts:141`, `src/ui/lifebars.ts:138`, `src/ui/bossbar.ts:99`.
- (a) Pause bei Esc, Reiterwechsel, Fokusverlust – `CHECKLISTE.md:10`; die Simulation steht dann (`src/engine/stepClock.ts:13`, `:41-43`). Schwierigkeit jederzeit umstellbar – `src/core/fighting.ts:438-446`, `src/ui/difficulty.ts`.
- (a) Berührungssteuerung existiert als Code (`src/ui/touch.ts`, 139 Zeilen), obwohl „Handysteuerung" unter „Mit Absicht nicht" steht – `CHECKLISTE.md:136`.

### Inferences
- Einschätzung: Halten = schwerer Schlag bedeutet, dass leichte Schlagfolgen rund 2,2 Klicks/s verlangen (Takt 0,45 s); ohne „Weiterschlagen durch Halten" ist das für manche Spieler ermüdend. Für Steam (Steam Deck, Controller-Erwartung bei 2D-Seitenansicht) sind Gamepad und Umbelegen die größten Lücken; beide sind eingeplant, aber ohne Termin bzw. erst mit Koop.

### Gaps
- Ob Tasche/Craften-Fenster den Kampf pausieren, wurde nicht geprüft (Spielbuch: „Die Figur läuft solange mit WASD", `SPIELBUCH.md:47`).

## Tests, Übungsraum, offene Stellen und Widersprüche

### Takeaway
Der Kampf ist sehr dicht getestet (rund 309 Testfälle in 16 Kern-Testdateien, dazu Balance- und Lagenproben); ungetestet sind Boss-Gesamtdauer, Rettungsdauer, echte Karte im Kampf und alles Geplante. Widersprüche zwischen Dokumenten und Daten sind klein.

### Cited Findings
- (a) Übungsraum `?kampf`: 6 Lagen (Krabbe mit Haken / mit Eimer / mit Hammer, Seestern, Igel, alle drei), Alt+1–6, R wiederholen, N Nacht; misst Dauer, Treffer, Fehlschläge, Schaden mit/ohne Kruste, Gegentreffer, Benutztes – `src/engine/practice/raum.json:43-52`, `:185`, `src/engine/practice/boutLog.ts`, `practicePanel.ts`. Entwickler-Varianten `?kampf&arena` und `?kampf&becken` – `src/engine/practice/arena.ts`, `basin.ts`.
- (a) Testumfang (Zählung per Regex `it(`): `src/core/hunting.test.ts` 50, `striking.test.ts` 44, `bosses.test.ts` 37, `fighting.test.ts` 35, `bundles.test.ts` 23, `clamp.test.ts` 19, `bossArena.test.ts` 17, `reunion.test.ts` 16, `catching.test.ts` 12, `aim.test.ts` 12, `wedge.test.ts` 10, `loot.test.ts` 9, `strandings.test.ts` 9, `bossSaves.test.ts` 6, `gifts.test.ts` 6, `spit.test.ts` 4; dazu `tests/combat-balance.test.ts` 3, `tests/k8-bouts.test.ts` 4, Klang `src/audio/fight.test.ts` 26, Oberfläche `src/ui/fight.test.ts` 22, `wounds.test.ts` 18. Gesamt im Repository 2116 Treffer in 213 Testdateien.
- (a) Keine TODO/FIXME in den Kampfdateien (grep über `src/core` Kampf, `src/engine/fight`, `boss`, `practice`); einziger Vorläufigkeits-Hinweis: `src/engine/practice/raum.json:2`.
- Widerspruch (klein): `src/engine/practice/raum.json` führt veraltete Eigenwerte (Kruste `damageFactor` 0,3; Leben 24/18/30; Harpune 18 Schaden, Leine 2 s), die echten Daten gehen aber vor (`addMissing`, `src/engine/practice/practiceRoom.ts:70-87`) – nur irreführend beim Lesen.
- Widerspruch (klein): „neun bis zehn Treffer" (`SPIELBUCH.md:668`) gegen Kalkigel 8 Treffer (14 Schaden, `content/gegner.json`).
- Widerspruch: „Geht als einzige auch unter Wasser" für die Harpune (`SPIELBUCH.md:629`) gegen Kern, der jede Handlung im Wasser beendet (`src/core/fighting.ts:243`) – geplant für 4b.
- Widerspruch: Bossdauer „rund 5 Minuten" (`SPIELBUCH.md:745`) gegen Rechnung 40–70 s (siehe Bosse).
- Widerspruch (Namen): `content/beute.json` `firstUpgrade.lootByEquipment` nennt `oar`, der Übungsraum `oar-blade`; `prices` verweist auf `iron`, `materials` auf `tendon`, `ink` – keines davon in `content/gegenstaende.json` (spätere Stufen).
- Übereinstimmung geprüft: Takt Haken 0,45 s, Hammer 0,9/1,2 s, Harpune 1,4 s/2,7 s Leine, Ausweichen 3/0,3/0,8, Schonfrist 0,6, Kruste ×0,5, 15 s nass, 8 s gebrochen, 3 Angreifer, 3 Tage, Radius 5/15, Schwierigkeiten – `SPIELBUCH.md:590-617`, `:625-629`, `:989-991` gegen `content/spielwerte.json`, `content/gegenstaende.json`. Gegnerwerte `SPIELBUCH.md:670-674`, `:710-716` gegen `content/gegner.json`: gleich.

### Inferences
- Einschätzung: Testkultur ist ein echter Aktivposten (deterministische Simulation mit 60 Schritten/s, Lagen als automatische Durchläufe). Was fehlt, sind Tests auf Erlebnisebene: Bossdauer im Zielkorridor, Rettung in der echten Karte machbar, Beute hat Zweck im echten Rezeptbestand (der Kettentest führt die drei Beutestücke als Ausnahmen mit Begründung, `tests/crafting-chain.test.ts:18-20`).

### Gaps
- Die Testzahlen sind Regex-Zählungen (`it(`); Dateien mit anderer Schreibweise (z. B. `src/engine/practice/hook.test.ts`, die Fälle enthält, aber mit 0 gezählt wurde) sind untererfasst. Tests wurden nicht ausgeführt.

## Seit dem letzten Audit (Commit 3f25be1) behoben?

### Takeaway
Nein. Zwischen 3f25be1 (PR #164) und 2010739 (PR #171) hat sich am Kampf nichts geändert; neu sind nur Kleidungsdaten ohne Wirkung, mehr Segeltuch/Algenfaser auf der Karte und ein Musik-Schalter.

### Cited Findings
- `git diff --stat 3f25be1 HEAD`: 23 Dateien, +457/−107; unter `content/` nur `README.md`, `kacheln.json` (Alge gibt 2 statt 1 Faser), `karten/riff.json` (Segeltuch 4→8, 4→8, 2→4), neu `kleidung.json`; unter `src/core` keine Änderung; `content/gegenstaende.json`, `beute.json`, `gegner.json`, `spielwerte.json`, `rezepte.json`, `bosse.json` unverändert (leerer Diff).
- Weiter offen: `shell-shard`, `crab-claw`, `venom-sac` in keinem Rezept von `content/rezepte.json`; `ledge-clamp`, `deflector-wedge`, `oar-blade` fehlen in `content/gegenstaende.json` (nur `src/engine/practice/raum.json:112`, `:158-159` und `content/beute.json` `prices`).
- Neu: `tests/k14-clothing.test.ts` (2 Fälle) prüft nur Preise und Materialmengen, nicht die Schutzwirkung; `content/README.md` (Abschnitt „Kleidung (K14)") sagt selbst, dass Mütze und Jacke „für die Probe im Spiel noch Salzsturm und Unterwassergefahren" brauchen.

### Inferences
- Einschätzung: Die Befunde des Vor-Audits zum Beutekreislauf gelten unverändert; die neuen Kleidungsdaten vergrößern die Lücke zwischen Daten und Wirkung um einen weiteren Posten (F19 offen).

### Gaps
- Flacher Klon (1 Commit sichtbar); Vergleich nur über die beiden vorhandenen Commit-Objekte, keine PR-Texte gelesen.

## Was für einen Kampf fehlt, der sich in einem Steam-Spiel gut anfühlt (Liste nach a/b/c)

### Takeaway
Am meisten fehlt nicht Mechanik, sondern Wirkung und Menge: ein geschlossener Beutekreislauf, wirksame Verbesserungen/Rüstung, ein platzierter und länger tragender Boss, mehr Begegnungen und Muster je Art, dazu Gamepad und Umbelegen.

### Cited Findings
- (b, geplant, nicht gebaut) Ruderblatt/Abfangen im echten Spiel, Hangklemme, Prallkeil, Spuckbalg (`CHECKLISTE.md:58`, `SPIELBUCH.md:466-474`); Waffenverbesserungen 2 Stufen (`SPIELBUCH.md:659-662`); Rüstungswirkung (`AUFGABEN.md:207-214`); Boss auf der Karte mit Belohnung, Rastplatz, Tipp (`AUFGABEN.md:533-538`, `SPIELBUCH.md:752-754`); Harpune unter Wasser (`SPIELBUCH.md:79`); 9 weitere Landarten und 11 weitere Waffen (`SPIELBUCH.md:625-640`, `:675-683`); Koop-Aufhelfen und Gegner-Skalierung (`SPIELBUCH.md:955`, `:983`); Gamepad, Umbelegen, Halten-Option, Wackeln aus (`CHECKLISTE.md:94`, `:117-122`); Ablenken durch Geworfenes (`SPIELBUCH.md:616`).
- (c, weder gebaut noch geplant, per grep und Durchsicht von `SPIELBUCH.md` §2, §4, §11, §17): Treffer-Stocken der Gegner bei leichten Schlägen; zweites Angriffsmuster je Art oder Varianten/Elite derselben Art; Tag/Nacht-Unterschiede im Gegnerverhalten; Statuseffekte auf der Figur; Zielhilfe für Maus/Gamepad; eigene Sturz-/Niederlagen-Inszenierung der Figur; ein sichtbares Zeichen für Schwachstellentreffer; Schwierigkeit, die auch Gegnerverhalten ändert; Kampf-Lehrstück im echten Spiel (der Übungsraum ist nur per Adresse `?kampf` erreichbar, `src/engine/practice/practiceRoom.ts:67-68`); Messung „Boss in Zielzeit" als Test.

### Inferences
- Einschätzung Reihenfolge nach Nutzen: (1) Beute einen Zweck geben (Hangklemme/Prallkeil ins echte Spiel, erste Verbesserung verdrahten), (2) Ruderblatt als Fund, (3) Boss platzieren und Länge/Lesbarkeit nachziehen, (4) mehr Gegnerplätze im Riff mit Lagen (Höhe, Enge, zwei Arten zusammen – das Spielbuch fordert das selbst, `SPIELBUCH.md:704`), (5) Kleidung verdrahten, (6) Gamepad/Umbelegen vor einem Steam-Auftritt.

### Gaps
- Marktvergleich (was Steam-Spieler in diesem Genre erwarten) war nicht Teil dieser Aufgabe (kein Web).
