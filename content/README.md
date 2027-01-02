# Inhalte

Alles hier sind Daten. Die verbindlichen Formate stehen mit Erklärung zu jedem Feld in `src/contracts/content.ts`.
Kodo pflegt die Inhaltsdaten, Mira die angezeigten Namen, Beschreibungen und Dialoge unter `texte/`.

| Datei | Format | Inhalt | Besitzer |
|---|---|---|---|
| `kacheln.json` | `TileFile` | Woraus die Welt besteht, was sich abbauen lässt | Kodo |
| `gegenstaende.json` | `ItemFile` | Materialien, Werkzeuge, Bauteile, Waffen, Hilfsmittel, Essen | Kodo |
| `rezepte.json` | `RecipeFile` | Was sich herstellen lässt, und die Werkplätze dafür | Kodo |
| `gegner.json` | `SpeciesFile` | Gestrandete: Zahlen, Schwäche, Beute | Kodo |
| `beute.json` | Daten für F16 | Beutetabelle, Bonusregeln und Beutepreise | Kodo |
| `bosse.json` | `BossFile` | Bosse: Abschnitte, Angriffe, was die Wahl am Ende bringt. **Spoiler** | Kodo |
| `kalkruecken-belohnungen.json` | Daten für Boss-Rezepte | Stücke und Preise für die beiden Ausgänge. **Spoiler** | Kodo |
| `spielwerte.json` | `TuningFile` | Tempo, Sprung, Luft, Tageslänge, Dauer des Absenkens, Regeln für den Kampf | Kodo |
| `karten/riff.json` | `MapFile` | Karte und Objekte des Riffs | Kodo |
| `karten/riff-arena.json` | `MapFile` | Östlicher Kartenabschnitt mit Arena | Kodo |
| `quests.json` | `QuestFile` | Ablauf der Quests: Schritte, Bedingungen, Folgen | Kodo |
| `entscheidungen.json` | `DecisionFile` | Was sich das Spiel merkt | Kodo |
| `texte/gegenstaende.json` | `ItemTextFile` | Namen und Beschreibungen der Gegenstände | Mira |
| `texte/quests.json` | `QuestTextFile` | Titel und Hinweise der Quests | Mira |
| `texte/stimmen.json` | `VoiceFile` | Wer spricht | Mira |
| `texte/dialoge.json` | `DialogFile` | Gespräche mit Auswahl | Mira |
| `texte/funk.json` | `RadioFile` | Funksprüche | Mira |

Die Engine lädt diese Inhaltsdateien. `beute.json` beschreibt die Beuteplanung und wird in den Inhaltstests mit dem Spiel abgeglichen.
Wer spielbare Inhalte ändert, überschreibt die jeweiligen Daten.
Aus `kalkruecken-belohnungen.json` macht die Engine Rezepte für die Werkbank. Sie erscheinen erst, wenn die Gruppe sie gelernt hat.
Stück und Probegerät liegen danach als Funde in `karten/riff-arena.json` und `karten/riff.json`.

## Regeln

- **Kennungen** sind klein, ohne Umlaute, mit Bindestrich. Sie landen im Spielstand: nach der Freigabe nicht mehr umbenennen.
- **Verweise** müssen aufgehen: Kacheln in der Legende, Gegenstände in Kosten und Funden, Stimmen, Schleusen und Entscheidungen in Quests und Texten.
- **Texte je Kennung:** Jeder Gegenstand und jede Quest braucht einen Eintrag in `texte/`.
- **Koordinaten** zählen Felder ab links oben, y wächst nach unten. Ein tieferer Meeresspiegel ist also eine **größere** Zahl.
- **Karte:** alle Zeilen gleich lang. `.` und Leerzeichen sind offener Raum, jedes andere Zeichen steht in `legend`.
- **Außerhalb der Karte** ist alles fest. Das Meer kommt vom linken und rechten Rand.
- **Objekte** stehen in einem offenen Feld mit festem Boden darunter. Genau ein `spawn` pro Karte.

## Nass und trocken

`whenDry` in `kacheln.json` macht aus einem Feld beim Absenken ein anderes. So entsteht Material, das es nur
nass oder nur trocken gibt:

- **Nur nass:** abbaubar, `whenDry` zeigt auf eine Kachel ohne `mining` oder mit anderem Fund.
- **Nur trocken:** nicht abbaubar, `whenDry` zeigt auf eine Kachel mit `mining`. Beispiel: `coral` wird zu `dead-coral`.

## Becken mit Handrad

Ein Objekt mit `kind: "wheel"` steht neben dem Becken. `basin` ist das Rechteck, in dem alles Offene dazugehört, `seconds` die Zeit von
voll bis leer. Mit E läuft es leer und wieder voll.

- **Rundum dicht,** auch zum Meer: Seine oberste Reihe ist der Rand, bis zu dem es voll steht. Eine Zone `core` mit `keepsWater` schützt die Wände.
- **Ein Weg hinaus:** Vom Grund führt immer eine Leiter oder Treppe bis über den Rand. Schwimmend kommt man ohnehin hinauf.
- **Was auf dem Grund liegt,** bekommt die Bedingung `{"is": "basin", "wheel": "…", "stands": "empty"}`. Dann ist es erst zu sehen, wenn das Becken leer ist.
- **Ist das Meer gesunken,** kommt nichts mehr nach. Ein volles Becken bleibt ein Tümpel, ein leeres füllt sich nach zwei Tagen.

## Merkmale der Tiere

`marks` in `gegner.json` zählt auf, woran man einzelne Tiere einer Art wiedererkennt. Jedes bekommt eines, das der Startwert der Welt bestimmt.

- **So viele Merkmale wie Plätze dieser Art,** besser eines mehr. Sonst sehen zwei Tiere gleich aus.
- **Neue Plätze kommen in `riff.json` hinter die alten.** Dazwischen verschieben sie die Merkmale in neuen Welten, begonnene Welten behalten ihre.
- **Wohnen können Gerettete,** wo sie ganz im Wasser sind und einen Schritt zur Seite können: die Krabbe ab vier Feldern Breite, Seestern und Igel
  ab zwei. Der Igel braucht dazu zwei Felder Tiefe. Je Tümpel wohnen höchstens fünf, im Meer beliebig viele.

## Quests, Dialoge und Funksprüche

Alle drei beginnen mit einem `Cue` und nutzen dieselben Bausteine aus `src/contracts/story.ts`:

- **`on`** ist ein Moment: „Die Schleuse wird repariert“, „es schlägt 19 Uhr“.
- **`when`** sind Bedingungen, die gerade gelten: „Entscheidung ist gefallen“, „Schleuse ist offen“.
- **Beides zusammen** heißt: In diesem Moment, und nur wenn alle Bedingungen gelten.
- **Folgen** (`effects`) merken Entscheidungen, geben Gegenstände oder starten das Nächste.

**Damit keine Quest hängt:** Ein verpasster Moment kommt nicht wieder. Kann etwas schon vorher passiert sein, etwa
das Öffnen der Schleuse, dann `when` statt `on` verwenden. Kann es zu spät werden, braucht die Quest `missed`.

**Was man baut**, besteht aus einer Kachel und einem Ding mit `kind: "placeable"`. Dafür gibt es in `kacheln.json`:

- `stands`: braucht festen Boden und kommt mit ihm zurück in die Tasche.
- `carries`: Das Ding ist zwei Felder hoch, diese Kachel steht darüber. Auch sie braucht `stands`.
- `turnsTo`: Mit E wird daraus diese Kachel, etwa aus der Tür die offene Tür. Die Kette muss im Kreis führen.
- `light`: leuchtet so viele Felder weit, höchstens 12.

`mirrored` beim Ding ist die Kachel, wenn die Figur nach links schaut. Werkplätze stehen in `rezepte.json` unter `stations`, ihr Name in
`texte/oberflaeche.json`. Mit der Bedingung `stationBuilt` erscheint ein Kartenobjekt, sobald der Werkplatz steht.

**Folgen sichtbar machen:** Ein Objekt der Karte mit `when` ist nur da, solange die Bedingungen gelten.

Jeder Questschritt nennt ein Ziel (`target`) oder einen Grund zu warten (`waitsFor`). Ein bekannter Ort
kann als `object` verlinkt werden. Bei einem unbekannten oder versteckten Ort beschreibt `area` nur die
genannte Gegend. Ein Zugang für Höhlenziele steht als `entrance` am Objekt oder an der Gegend.

**Beispiel:** „Ein Zug pro Tag“ geht durch alle Dateien. Das Brett steht in `karten/riff.json`, der Zug fällt in
`texte/dialoge.json`, gemerkt wird er über `entscheidungen.json`, die Antwort kommt um 19 Uhr aus `texte/funk.json`,
und `quests.json` hält den Ablauf zusammen.

## Das Riff

### Kalkhöhlen (K24)

Die Leiter bei x 61 und der Zugang bei x 40 führen zum oberen Quergang. Sein Boden liegt bei y 31. Die Schächte bei x 44 und 61 gehen durch die Abschnittsgrenze. In `kalkhoehlen.json` ist (0, 0) das Weltfeld (8, 39), der Startpegel also 11 − 39 = −28. Der Abfluss läuft unter dem Boot auf y 41–42 nach Westen und steigt bei x 12 zum offenen Meer auf. Ohne ihn bleibt nach dem Absenken ein Restsee im Quergang.

### Wege und Funde

- Im Pegelhaus lassen sich die Kartenobjekte `pegelhaus-hebel` und `peilnadel` ansehen.
- Zur Schleuse führen der äußere Riffhang westlich vom Hafen und ein tieferer Gang. Der Gang beginnt
  am Leiterschacht im Hafendeck und mündet von Osten an der Schleuse. Im Gang versperrt eine Kalkrippe
  den kürzeren Weg, bis sie mit der Spitzhacke abgebaut wird. Zwei Stücke Kalk liegen auf der Schachtseite.
  Der Weg am äußeren Riffhang bleibt frei.
- Die Planke neben der Leiter schließt die Lücke im Hafendeck. Man läuft über den Schacht hinweg
  und klettert mit der Abwärts-Eingabe hinein.
- Gebaute Planken (`planks`) lassen sich mit der Hand abbauen und geben je einen Steg zurück.
  Das Hafendeck und das fest verbaute Holz auf der Karte verwenden `harbor-deck`.
- Der Kielbogen liegt westlich hinter dem Restbecken. Die Lotnische zweigt unten am Hafenschacht nach
  Osten ab. Das Salzfenster liegt auf einem Vorsprung hinter der östlichen Grotte. Kielbogen und
  Lotnische haben optionale Vorräte. Am Salzfenster lässt sich nach dem Absenken Korallenbruch abbauen.
- Der Felsbogen im Osten bleibt über die obere Riffkante erreichbar. Die Leiter am östlichen Vorsprung
  führt nach dem Absenken in die Grotte an seinem Fuß.
- Für die Schleuse braucht man insgesamt sechs Kalk und zwei Wrackbleche, einschließlich der zwei
  Halterungen, die im Hafen gefertigt werden. Kalk und Wrackblech haben Vorräte auf beiden Seiten des Riffs.
  Für die Lufttasche findet man Algenfasern an lebenden Algen. Korallenbruch für den Riffblock gibt es
  nur trocken.
- „Herr Direktor“ beginnt am Riffbecken. Sobald die Schleuse offen ist, kann man den Fisch dort bergen und
  im Hafenbecken aussetzen. Die Quest trägt den gemeinsamen Fortschritt. Der Fisch belegt keinen Platz im
  Inventar. Am Ende ersetzt `direktor-im-hafen` das leere Becken.
- Beim Schach gelten ab der Grundstellung die weißen Züge e2–e4 und g1–f3. Der vorhandene Funk antwortet
  jeweils mit e7–e5 oder d7–d5. Nach der Antwort ersetzt `schachbrett-nach-gegenzug` das erste Brett.

Für M3 brauchen die Gegenstände `scrap-metal`, `sailcloth`, `algae-fiber`, `coral-fragment`, `air-pouch`,
`plank-platform`, `sluice-bracket` und `reef-block` Texte. „Herr Direktor“ hat die Schritte
`pegel-abwarten`, `bergen` und `umsetzen`. Der warme Stein ist als benutzbares Objekt `warmer-stein`
eingetragen. Veits Funksprüche können auf den östlichen Felsbogen und die Leiter verweisen.

Für M2 kommen die trockene Algenkachel `dry-algae` und die Objektvarianten `reef-basin`, `harbor-basin`,
`director-in-harbor`, `chessboard-replied` und `warm-stone` hinzu. Die drei freien Fundorte haben
`wreck-keel`, `sounding-niche` und `salt-window` als Objektvarianten.

## Beutetabelle und Preise

`beute.json` enthält K11 nach Spielbuch, Abschnitt 8 und 9. `drop` steht jeweils für ein Stück. Der zweite
Eintrag gilt für den Auslöser in `bonus.trigger` oder fürs Retten. Beides zusammen bringt höchstens ein
Bonusstück. Der Kern merkt sich den Bonus bis zum Ende der Begegnung, auch über das Laden hinweg.

`prices` nennt die Kosten für Hangklemme, Prallkeil und Spuckbalg sowie die Preise für Panzerjacke und
großen Fischköder. `availability` hält fest, was F16 zuerst umsetzt und was erst nach dem Spieltest folgt.
`firstUpgrade` ordnet der ersten Verbesserung die jeweilige Beute zu. Die drei gewöhnlichen Stücke
wählt die Umsetzung aus dem passenden Gebiet. Der zweite Spieler zahlt bei der ersten eigenen
Herstellung keine Tierbeute, wenn der andere das Rezept bereits einmal gebaut hat.

Im Spiel gelten die Beutelisten aus `gegner.json` und die Kosten aus `rezepte.json`. Die Tests prüfen,
dass sie für jede bereits spielbare Art und die ersten beiden Beuterezepte der Tabelle entsprechen.

## Kampf und Materialkette im Riff

- Im Riff liegen 28 Stück Treibholz, 16 Stück Wrackblech und 20 Stück Segeltuch. Es wachsen
  14 Algenfelder mit je zwei Fasern. Im Materialtest lassen sich Schleuse, beide Werkplätze, persönliche Ausrüstung
  und alle Bauteile aus diesen Funden bezahlen, auch mit einer zweiten Figur. Die zweite Figur
  nutzt das gemeinsame Material aus einer Truhe im Hafen.
- Das Treibholz für die Bauten liegt vor allem an der Ostkante. Das westliche Wrackblech und die
  Kiste am Hafen behalten ihre bisherigen Mengen für den Weg zur Schleuse.
- Nach dem Absenken liegen neben Veits Glocke zwei Portionen Salz für die Algensuppe.
- Gestrandete und Beute sind definiert. Aufstellung und spielbare Begegnungen folgen mit K8.
  Panzersplitter braucht man für Waffenverbesserungen und später die Panzerjacke. Scheren braucht
  man für Scharfen Krebs mit Moorkraut und zum Einrichten. Giftblasen werden Köder, sobald man angeln
  kann, und dienen später als Material für Waffenverbesserungen. Sehnen für die Harpune kommen im Moor.
- Die Zahlenprobe in `tests/combat-balance.test.ts` rechnet die Ausrüstung anhand fester Situationen
  durch. Die zweite Verbesserung und Scharfer Krebs sind dort Vergleichswerte für spätere Spielstufen.

## Kleidung (K14)

`kleidung.json` enthält die vier Preise am Nähtisch und die Wirkungen für F19.
Der Schutz wird in Prozentpunkten addiert. Ein Satz kostet sechs Segeltuch und vier Algenfasern.
Die Rechnung für zwei enthält auch zwei Suppen und zwei Hangklemmen. Die Mütze und die Jacke
brauchen für die Probe im Spiel noch Salzsturm und Unterwassergefahren.

## Eddas Becken und Vorbereitung im Riff (K13)

Westlich der Hafenkiste schwimmt man durch Eddas Becken zum Handrad. Die Leitern an beiden
Seiten führen auch nach dem Leeren hinaus. Ganz unten kommen zwei Kalk und ein kleiner Fisch
zum Vorschein. Der Fisch verschwindet beim Füllen. Der Fund lässt sich nur einmal aufheben.
Der Pfeiler im Osten lässt Wasser durch seine geschützte Kalkrippe. Vom Boot führt eine Leiter hinauf.
Im Westen bleibt der Zugang zum Wrackblech frei.

Drei Bauproben vor dem Absenken, jeweils mit demselben Weg ohne Vorbereitung verglichen:

- Sechs Planken über dem Restsee am Kielbogen (x 13 bis 18, y 22) halten die Füße trocken.
- Zehn Leitern im Schacht der östlichen Grotte (x 85, y 25 bis 16) sparen den Umweg über die feste Ostleiter.
- Zwei Planken östlich der Algen (x 71, y 14 und 13) schließen die Mulde. Die Algen bleiben grün.
