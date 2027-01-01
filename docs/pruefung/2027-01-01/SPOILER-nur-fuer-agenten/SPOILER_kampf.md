**!!! SPOILER-WARNUNG: Diese Datei enthält Boss-Identitäten, Abläufe und Inhalte aus `SPIELBUCH-GEHEIM.md`. Nur für die Entwickler-Agenten (Ferdl, Mira, Kodo). Der Projektinhaber liest sie NICHT. !!!**

# SPOILER: Kampf – Boss-Details und Fix-Vorschläge (Stand Commit 2010739)

Alle Pfade relativ zum Repository-Wurzelordner. Rechnungen aus `SPOILER-nur-fuer-agenten/skripte-kampf/boss.py` und `balance.py` (lesen nur `content/*.json`). Beobachtung = steht in den Dateien, Einschätzung = Urteil des Audits.

## Boss 1: Kalkrücken (`limeback`) – was gebaut ist

### Takeaway
Der Kalkrücken ist im Kern vollständig (3 Abschnitte, 4 Angriffe, Säulen, Steine, Becken, Wahl erlegen/heimbringen), aber nur im Entwickler-Raum `?kampf&arena` erreichbar, ohne Belohnung in den Daten, und dauert rechnerisch rund 40–70 s statt „rund 5 Minuten".

### Cited Findings
- Daten `content/bosse.json`: Abschnitt 1 („Hügel") 120 Leben, 8 × 5,5 Felder, Tempo 2,5, Kruste 3 schwere Treffer, `softHeight` 2,5 (nur Beine verwundbar), Muster `sweep, hammer, sweep`. Abschnitt 2 („Boot") 140 Leben, `isClosed`, `bumps` 3, `dazedSeconds` 3,5, Muster `roll`. Abschnitt 3 („ohne Haus") 140 Leben, 3 × 2 Felder, Tempo 6, `wetSpeedFactor` 0,25, Muster `pinch`, keine Kruste.
- Angriffe: `sweep` 18 Schaden, Ansage 0,8 s, aktiv 0,3 s, Reichweite 0–7,8 Felder vor der Mitte, Höhe 1,6. `hammer` 35 Schaden, Ansage 1,1 s, aktiv 0,25 s, `breaksGuard`, 2,5–6,5 Felder, Höhe 6, löst 3 Steine. `roll` 18 Schaden, Ansage 1,0 s, bis 6 s, Tempo 10, Trefferfeld −2,5 bis +3, Höhe 4,5. `pinch` 18 Schaden, Ansage 0,7 s, aktiv 0,25 s, 0–4,8 Felder. Steine: 18 Schaden, Fallzeit 1 s, Breite 1,2, Abstand 4.
- Verhalten `src/core/limeback.ts:30-60`: Abschnitt 2 greift nur an, solange eine Säule steht (sonst fällt eine neue, `needsPillar`); Abschnitt 3 flieht unter 4 Feldern Abstand bis 6,5, sucht sein Wrack (`wreckX`), zwickt nur trocken und in Reichweite. Geduld 4 s in Abschnitt 1, dann schlägt er dort zu, wo er steht.
- Säulenaufprall zählt als Angriff, macht benommen, gibt je Aufprall ein Drittel des Lebens frei (`least`), Wandaufprall zählt nicht – `src/core/bossFighting.ts:83-113`, `src/core/bossHits.ts:56-58`.
- Friedliche Phase vor dem Absenken (schläft, grast 6–9 und 17–20 Uhr, wandert 1–4 Uhr zwischen Plätzen) – `src/core/peaceful.ts`.
- Wahl: `slay` oder `release` (6 Kacheln `planks` in der Baufläche, er folgt mit Tempo 2 zum Wasser bei `homeX`) – `content/bosse.json` `fates`, `src/core/bossFate.ts:40-72`. Beide `effects` sind leer: weder Rumpfplatte noch Schere, kein Rezept (Kipptritt, Wanderstein), keine zweite Verbesserungsstufe.
- Arena nur in `src/engine/practice/arena.ts:24-52` (5 Säulen bei x = 20, 27, 34, 48, 55; Becken 3 × 2 links; Boden 12–61); in `content/karten/riff.json` kein Boss-Objekt.
- Plan `SPIELBUCH-GEHEIM.md:97-104`: „400 Leben", Abschnitte 120/140/140, „die ersten zwei verkrustet", „Angriffe 18 Schaden, der große Schlag 35, Ankündigung mindestens 0,7 s", „Nach jedem dritten Angriff 3 Sekunden offen, das reicht auch zum Essen". Allgemein `:95`: „darum reichen die Lebenspunkte für 5 bis 8 Minuten".

### Inferences
- Daten und Geheimbuch stimmen bei allen Startwerten überein; die Abweichung liegt allein in der Zeitannahme.

### Gaps
- Kein Durchlauf-Test mit einfachster Ausrüstung (K9 offen), keine Messung im Browser in dieser Aufgabe.

## Konkrete Probleme und Fix-Vorschläge

### Takeaway
Fünf Punkte: (1) Kampfdauer rund ein Fünftel des Plans, (2) `sweep` ist mit dem Satz nur bildgenau zu vermeiden, (3) `roll` ist mit dem Satz nicht durchquerbar, (4) `hammer` + Stein kann 53/79 Leben in einer Kette kosten, (5) Abschnitt 3 kippt zwischen unfangbar und wehrlos.

### Cited Findings
- (1) Dauer, Rechnung `boss.py`: Abschnitt 1 Zyklus 10,55 s (3 Angriffe + 3 s offen). Nur im offenen Fenster schlagen: Haken leicht 20,5 s trocken / 9,9 s nass, Hammer schwer 19,7 / 10,3 s. Dauernd an den Beinen schlagen: Haken 8,6 / 4,5 s, Hammer schwer 7,2 / 4,8 s. Abschnitt 2: je Benommenheit 7 leichte Hakentreffer = 63 Leben trocken (Deckel 46,7 je Aufprall) → 3 Runden à 5,8–7,3 s = 17,4–21,9 s. Abschnitt 3: 12 leichte Hakentreffer = 5,4 s reine Schlagzeit. Dazu 2 × 5 s Ruhe, 1,8 s Aufwachen. Summe rund 40–70 s.
- (2) `sweep` aktiv 0,3 s = 18 Rechenschritte; Satz unverwundbar 18 Schritte (`content/spielwerte.json` `combat.dodge.seconds` 0,3; Ablauf `src/core/fighting.ts:183-196`). Reichweite 7,8 Felder → ein Satz von 3 Feldern führt nicht hinaus. Getestete Antworten: hinter ihn kommen (`src/core/bosses.test.ts:130`), drüber springen (Höhe 1,6 gegen Sprunghöhe 2,4, `:140`).
- (3) `roll`: Trefferfeld 5,5 Felder + Figurbreite 0,75 = 6,25 Felder; im Satz relativ zurückgelegt (10 + 10) × 0,3 = 6,0 Felder. Sprung reicht nicht (Höhe 4,5 gegen 2,4). Vorgesehen: hinter eine Säule stellen (`src/core/bosses.test.ts:367`), wer davor steht, wird überrollt (`:379`).
- (4) Kette: `hammer` trifft (35), Schonfrist 0,6 s (`combat.graceSeconds`), der gezielte Stein landet 1,0 s nach Angriffsbeginn auf der Stelle, an der die Figur beim Lösen stand (`src/core/bossFighting.ts:143-152`) → 35 + 18 = 53 auf Normal, 52 + 27 = 79 auf Rau, wenn die Figur nach dem Stoß (9 Felder/s für 0,15 s = 1,35 Felder) wieder im 1,2 Felder breiten Fallweg steht oder zurückläuft.
- (5) Abschnitt 3: Tempo 6 = `player.runSpeed` 6; flieht unter 4 Feldern. Nass: Tempo 1,5 und kein Angriff (`src/core/limeback.ts:48-49`), Nässe hält 15 s; Randstein am Becken lösbar ab Abschnitt 1 (`SPIELBUCH-GEHEIM.md:101`, Test `src/core/bosses.test.ts:449`).
- Koop: 640 Leben gesamt (×1,6), aber zwei Angreifer und weiter nur 3 Aufpraller nötig – `content/bosse.json` `sharedHealthFactor`, `src/core/bossHits.ts:51-52`.
- Rau: Neubeginn ganz von vorn, sobald einer der Gefallenen auf Rau spielt – `src/core/bosses.ts:112`.

### Inferences
- Zu (1), Vorschlag: Nicht einfach Leben verdreifachen (würde Abschnitt 1 zur Geduldsprobe machen). Besser: Abschnitt 1 nur im offenen Fenster und nach gebrochener/gelöster Kruste wirklich verwundbar machen (Kruste ×0,5 → z. B. ×0,25 bei Bossen, oder Beine außerhalb des Fensters nur „anknacksen"), Abschnitt 2 auf 4–5 Aufpraller mit nachfallenden Säulen, Abschnitt 3 mit Wrack-Rückkehr als Heil-/Reset-Druck. Oder ehrlich die Planzeit auf 2–3 Minuten senken und `SPIELBUCH.md:745`, `:942` sowie `SPIELBUCH-GEHEIM.md:95` anpassen. In jedem Fall einen Test „Durchlauf mit Haken allein liegt im Zielfenster" ergänzen (wie `tests/k8-bouts.test.ts`).
- Zu (2), Vorschlag: `sweep.attackSeconds` auf 0,2 s senken (dann verzeiht der Satz 6 Schritte) oder die Ansage so malen, dass „springen" eindeutig ist (flache Schere am Boden). Der Tipp nach drei Niederlagen sollte genau das sagen.
- Zu (3), Vorschlag: so lassen (Säulen sind der Witz des Abschnitts), aber sicherstellen, dass der erste `roll` nie beginnt, bevor eine Säule zwischen Figur und Boss erreichbar ist; sonst ist der erste Treffer unvermeidbar. Alternativ Trefferfeld auf 5 Felder kürzen, damit ein perfekter Satz als Notausgang reicht.
- Zu (4), Vorschlag: gezielten Stein nicht auf die Position beim Lösen, sondern mit sichtbarem Schatten 1,3–1,5 s später, oder die Schonfrist nach `hammer` auf die Fallzeit verlängern; auf Rau sonst 79 von 100 in einer Kette.
- Zu (5), Vorschlag: nass nicht völlig wehrlos machen (z. B. zwickt langsamer statt gar nicht) oder die Nässe in Abschnitt 3 auf 8 s kürzen; erzählerisch („klein, schnell, verängstigt") darf er harmlos sein, dann aber den Abschnitt kurz halten und den Schwerpunkt auf die Wahl legen. Ohne Wasser braucht es eine Fangmöglichkeit (Ecke funktioniert laut `src/core/limeback.ts:53-54`: dort dreht er sich um) – prüfen, ob das ohne Eimer in der Praxis reicht.
- Belohnung: Mit K9 müssen `fates.*.effects` gefüllt und die zweite Verbesserungsstufe verdrahtet werden; sonst ist der Boss „freiwillig und folgenlos". Prüfregel „keiner der Wege ist offensichtlich besser" (`SPIELBUCH-GEHEIM.md:95`) braucht dann einen Test.
- `release` verlangt 6 `planks` in der Baufläche; Holz soll laut Geheimbuch bereitliegen – in der Übungsarena liegt keines (`src/engine/practice/arena.ts`, Vorrat nur über `supplies` 20 Stege in `raum.json:53`). Für die echte Arena einplanen.

### Gaps
- Ob Figur und Boss kollidieren (Durchlaufen des Körpers), wurde nicht geprüft; betrifft Punkt (2).
- Die Zeitspannen sind Modellrechnungen ohne Laufwege, Fehlschläge und ohne `roll`-Fehlversuche an der Wand.

## Spätere Bosse und Gegner (nur Planstand)

### Takeaway
Bosse 2–4 und die „Flucht" in Stufe 5 existieren nur als Text; die Lebenswerte (700/1000/1400) würden bei heutigem Waffenschaden dieselbe Zeitlücke wie Boss 1 erzeugen.

### Cited Findings
- `SPIELBUCH-GEHEIM.md:106-131`: Die Lange (Muräne, 700), Der Sammler (Krake, 1000), Der Glöckner (Pistolenkrebs, 1400), Stufe 5 kein Kampf (Anglerfisch, Schleichstrecke 6 Minuten). `BossDef.behavior` kennt nur `"limeback"` – `src/contracts/boss.ts:45`.
- Planwaffen bis 30–35 Schaden je Schlag (Ankerkette 30, Armbrust schwer 35) – `SPIELBUCH.md:635-640`; erste Verbesserung ×1,25 – `content/spielwerte.json` `combat.upgradeFactor`.
- Abschnitt-Ideen verlangen neue Systeme: Waffe stehlen (Boss 3), Arena umbauen (Boss 3), Gegner herbeirufen (Boss 4), Boden sinkt (Boss 2) – `SPIELBUCH-GEHEIM.md:107-125`.

### Inferences
- Rechnung grob: 700 Leben bei ~27 Schaden/s × 1,25 = ~21 s reine Schlagzeit; „bis 8 Minuten" verlangt Fenster-/Mechanikzeit von über 90 % des Kampfs. Das ist machbar (Mechanik-Bosse), sollte aber als Regel festgehalten werden: Bossdauer entsteht aus Ablauf, nicht aus Leben.
- „Neue Gegner nur, wenn man sie anders bekämpfen muss" ist für die 9 geplanten Arten gut erfüllt (Springer zu dritt, Lichtlocker, Schildträger, Dieb, Schwarm, Türsteher) – jede braucht aber neue KI im Kern (`SpeciesBehavior` kennt nur `scuttle | cling | roll`, `src/contracts/combat.ts:150`); Aufwand je Art dürfte dem der ersten drei entsprechen (`src/core/hunting.ts` 563 Zeilen für drei Verhalten).

### Gaps
- Keine Zahlen zu Bossen 2–4 außer Gesamtleben.
