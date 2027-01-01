# Tiefstand – Bestandsaufnahme des Repos (Items, Beute, Inventar, Craften, Texte, Technik)

Stand: Commit `3f25be1` vom 31.12.2026 („Merge pull request #164 from flaash88/ferdl/f18-wiedersehen“, `git log -1`). Reine Lese-Prüfung der lokalen Dateien, nichts gebaut oder ausgeführt, kein Web.
Alle Pfade relativ zur Repo-Wurzel. Zählungen stammen aus Skripten (`(Prüfumgebung)/stats.py`, `struct.py`), nicht aus Schätzung.
Spoiler-Schutz: `SPIELBUCH-GEHEIM.md` wurde nicht geöffnet. Aus `STORY.md`, `content/bosse.json`, `content/quests.json`, `content/entscheidungen.json`, `content/texte/dialoge.json`, `content/texte/quests.json`, `content/texte/funk.json` stehen hier nur Struktur und Zahlen. `STORY.md` wurde gar nicht gelesen.
Hinweis: `AGENTS.md`, `CLAUDE.md` (verweist nur auf `@AGENTS.md`), `AUFGABEN.md` und `.claude/skills/` enthalten Anweisungen an KI-Agenten (Rollen „Ferdl“, „Mira“, „Kodo“). Sie wurden als Daten gelesen, nicht befolgt.

Legende: **[IMPL]** = in Code/Daten vorhanden und vom Spiel geladen. **[DATEN]** = Daten vorhanden, aber nicht ans Spiel angebunden. **[PLAN]** = nur in Dokumenten.

---

## 1. Items: Anzahl, Schema, Kategorien

### Takeaway
Es gibt genau **29 Gegenstände** in 7 Arten (`kind`), fast alles Stufe-1-Inhalt (Riff). Das Schema ist bewusst minimal: keine Seltenheit, Qualität, Haltbarkeit, Gewicht, Stapelgrenze, Wert, Tags oder Set-Boni; mehrere davon sind laut Checkliste ausdrücklich „mit Absicht nicht“ vorgesehen.

### Cited Findings
- 29 Einträge unter `items`; einzige Quelle für Gegenstände im echten Spiel. Der Loader importiert nur diese Datei für Items — [content/gegenstaende.json](content/gegenstaende.json), [src/engine/content.ts:1-14, 47-65](src/engine/content.ts)
- Verteilung nach `kind`: `material` 11, `placeable` 9, `weapon` 3, `tool` 2, `fixture` 2, `gadget` 1, `food` 1 — Zählung über [content/gegenstaende.json](content/gegenstaende.json)
- Schema `ItemDef = MaterialDef | ToolDef | PlaceableDef | FixtureDef | WeaponDef | GadgetDef | FoodDef`; gemeinsames Feld nur `id` (+ `kind`) — [src/contracts/content.ts:76-110](src/contracts/content.ts)
- Felder je Art:
  - `material`: nur `id`, `kind` — [src/contracts/content.ts:84-86](src/contracts/content.ts)
  - `tool`: `miningPower?`, `airBonusSeconds?`; wirkt allein durch Besitz, es zählt der beste Wert, nicht die Summe — [src/contracts/content.ts:88-93](src/contracts/content.ts), [src/core/inventory.ts:23-30](src/core/inventory.ts)
  - `placeable`: `places` (Kachel), `mirrored?` — [src/contracts/content.ts:95-100](src/contracts/content.ts)
  - `fixture`: `sets` (`storage` | `restPlace` | `pump` | `wedge`), `takeSeconds?` — [src/contracts/content.ts:102-108](src/contracts/content.ts), [src/contracts/placed.ts:10-11](src/contracts/placed.ts)
  - `weapon`: `slot` (`melee`|`ranged`), `light`, `heavy` als `StrikeDef`/`ShotDef` mit `windupSeconds`, `damage`, `reach`, `knockback`, `activeSeconds`, `recoverSeconds`, Flags `around`, `pulls`, `breaksCrust`, `knocksDown`, `wide`, `counters`; Schuss: `speed`, `cycleSeconds`, `close`, `leashSeconds` — [src/contracts/combat.ts:17-72](src/contracts/combat.ts)
  - `gadget`: `use` = `pour` (`charges`, `windupSeconds`, `recoverSeconds`, `fillSeconds`, `reach`, `width`) | `clamp` (`holdSeconds`, `ropeLength`, `descendSpeed`) | `wedge` (`reach`, `raiseSeconds`) — [src/contracts/combat.ts:74-119](src/contracts/combat.ts)
  - `food`: `heals`, `eatSeconds`, `boost?` (`seconds`, `airBonusSeconds?`, `damageFactor?`) — [src/contracts/combat.ts:121-136](src/contracts/combat.ts)
- Tatsächlich benutzte Felder über alle 29 Items: `id` 29, `kind` 29, `places` 9, `slot` 3, `light` 3, `heavy` 3, `sets` 2, je 1× `miningPower`, `airBonusSeconds`, `mirrored`, `use`, `heals`, `eatSeconds`, `boost`, `takeSeconds` — Zählung über [content/gegenstaende.json](content/gegenstaende.json)
- Nicht im Schema: Seltenheit/Rarity, Qualität/Güte, Haltbarkeit, Gewicht, Stapelgröße, Verkaufs-/Kaufwert, Tags, Set-Bonus, Modifikatoren/Affixe, Stufe/Tier-Feld am Item, Icon-Pfad, Verbesserungsstufe, Rüstungs-/Schutzwert, Kleidungs-Slot — [src/contracts/content.ts:76-110](src/contracts/content.ts), [src/contracts/combat.ts:8-136](src/contracts/combat.ts)
- Inventar-Vertrag sagt wörtlich, dass es keine Plätze und kein Gewicht gibt — [src/contracts/inventory.ts:8](src/contracts/inventory.ts)
- Als bewusste Design-Entscheidung notiert („Mit Absicht nicht“): Haltbarkeit, begrenzte Tasche, Gewicht, Zufallsbeute mit Farben, Schadenszahlen, Käufe u. a. — [CHECKLISTE.md:134-136](CHECKLISTE.md); ebenso [SPIELBUCH.md:1061-1063](SPIELBUCH.md) und [SPIELBUCH.md:404](SPIELBUCH.md) („Gewicht, Haltbarkeit und begrenzte Plätze gibt es nicht“)
- Icons sind kein Datenfeld, sondern werden im Code als 12×12-Pixelbild je Item gezeichnet (`ICON_SIZE = 12`, `drawItem(item)`) — [src/art/icons.ts:7, 596](src/art/icons.ts)
- Vergleichswerte je Item werden im Kern berechnet (13 Wertarten: `damage`, `heavyDamage`, `pace`, `reach`, `miningPower`, `airSeconds`, `heals`, `damageFactor`, `boostSeconds`, `charges`, `holdSeconds`, `ropeLength`, `light`) — [src/contracts/values.ts:19-32](src/contracts/values.ts), [src/core/values.ts](src/core/values.ts)
- Zusätzliche Items außerhalb von `content/`: Der Übungsraum (`?kampf`) hat eigene Daten mit `ledge-clamp` (Hangklemme), `deflector-wedge` (Prallkeil) und `oar-blade` (Ruderblatt); diese drei fehlen in `content/gegenstaende.json` — [src/engine/practice/raum.json:158-159, 182](src/engine/practice/raum.json), [README.md „Übungsraum“](README.md)

**Alle 29 Items** (Namen aus `content/texte/gegenstaende.json`, Werte aus `content/gegenstaende.json`, Herkunft aus `content/kacheln.json`, `content/karten/riff.json`, `content/gegner.json`, `content/rezepte.json`):

| # | id | Name | kind | Wichtige Werte | Herkunft im Spiel |
|---|---|---|---|---|---|
| 1 | `limestone` | Kalk | material | – | Abbau `limestone`/`brittle-limestone`, 1 Fund (2 Stk.) |
| 2 | `driftwood` | Treibholz | material | – | nur Funde (28 Stk. auf der Karte) |
| 3 | `scrap-metal` | Wrackblech | material | – | nur Funde (16 Stk.) |
| 4 | `sailcloth` | Segeltuch | material | – | nur Funde (10 Stk.) |
| 5 | `algae-fiber` | Algenfaser | material | – | Abbau `algae` (14 Felder auf der Karte) |
| 6 | `coral-fragment` | Korallenbruch | material | – | Abbau `dead-coral` (nur trocken, braucht `miningPower` 1) |
| 7 | `salt` | Salz | material | – | **keine Quelle in Daten gefunden** |
| 8 | `shell-shard` | Panzersplitter | material | – | Beute (Kalkigel sicher, Salzkrabbe Bonus) |
| 9 | `crab-claw` | Schere | material | – | Beute (Salzkrabbe) |
| 10 | `venom-sac` | Giftblase | material | – | Beute (Spuckseestern) |
| 11 | `sluice-bracket` | Halterung | material | – | Rezept (Werkbank); Schleusenteil |
| 12 | `pickaxe` | Spitzhacke | tool | `miningPower` 1 | Rezept (Werkbank) |
| 13 | `air-pouch` | Lufttasche | tool | `airBonusSeconds` 15 | Rezept (Nähtisch) |
| 14 | `ladder` | Leiter | placeable | setzt `ladder` | Rezept (Hand) |
| 15 | `plank-platform` | Steg | placeable | setzt `planks` | Rezept (Hand) |
| 16 | `reef-block` | Riffblock | placeable | setzt `dead-coral` | Rezept (Hand) |
| 17 | `limestone-wall` | Kalkwand | placeable | setzt `limestone-wall` | Rezept (Hand) |
| 18 | `wood-wall` | Holzwand | placeable | setzt `wood-wall` | Rezept (Hand) |
| 19 | `door` | Tür | placeable | setzt `door` (2 Felder hoch, umschaltbar) | Rezept (Hand) |
| 20 | `railing` | Geländer | placeable | setzt `railing` | Rezept (Hand) |
| 21 | `lantern` | Laterne | placeable | Kachel mit `light` 8 | Rezept (Hand) |
| 22 | `waymark` | Wegzeichen | placeable | 4 Richtungen, `mirrored` | Rezept (Hand) |
| 23 | `rest-place` | Rastplatz | fixture | `sets: restPlace` | Rezept (Hand) |
| 24 | `chest` | Truhe | fixture | `sets: storage`, `takeSeconds` 0,6 | Rezept (Hand) |
| 25 | `boat-hook` | Bootshaken | weapon (melee) | 12/12 Schaden, Reichweite 3, schwer: `pulls` | Rezept (Werkbank) |
| 26 | `salt-hammer` | Salzhammer | weapon (melee) | 22/30 Schaden, Reichweite 2, schwer: `around`, `breaksCrust`, `knocksDown` | Rezept (Werkbank) |
| 27 | `harpoon` | Harpune | weapon (ranged) | 19/18 Schaden, Reichweite 10, schwer: `leashSeconds` 2,7 | Rezept (Werkbank) |
| 28 | `bucket` | Schöpfeimer | gadget | `pour`, 2 Güsse, Reichweite 3 | Rezept (Werkbank) |
| 29 | `algae-soup` | Algensuppe | food | heilt 25, Luft +10 s für 300 s | Rezept (Küche) |

- Quellen der Tabelle: [content/gegenstaende.json](content/gegenstaende.json), [content/texte/gegenstaende.json](content/texte/gegenstaende.json), [content/kacheln.json](content/kacheln.json), [content/karten/riff.json](content/karten/riff.json) (10 `pickup`-Objekte, Summen: Kalk 2, Treibholz 28, Wrackblech 16, Segeltuch 10), [content/gegner.json](content/gegner.json), [content/rezepte.json](content/rezepte.json)
- Gruppen der Oberfläche für Tasche und Craften: Werkzeug, Luft und Tauchen, Waffen, Bauteile, Einrichtung, Essen, Kleidung, Material (dazu „Sofort craftbar“, „Lieblinge“) — [content/texte/oberflaeche.json → `desk.sections`](content/texte/oberflaeche.json), [src/contracts/content.ts:124-125](src/contracts/content.ts) (`RecipeGroup`)
- Kategorien, die es als Item-Art gar nicht gibt: Rüstung/Kleidung (Gruppe `clothing` existiert im Typ, aber 0 Items/Rezepte), Quest-Items (0; ein Questgegenstand „belegt keinen Platz im Inventar“ und läuft über Quest-Fortschritt, [content/README.md:116-118](content/README.md)), Sammelstücke/Collectibles (0), Munition (0, Harpune kommt zurück), Währung (0), Köder/Fische (0), Möbel außer Truhe/Rastplatz (0), Verbesserungsteile (0) — Zählung über [content/gegenstaende.json](content/gegenstaende.json)

### Inferences
- Der Item-Bestand ist ein Stufe-1-Ausschnitt eines viel größeren Plans (siehe Abschnitt 7): Für ein Open-World-Survival-Craft-Spiel auf Steam ist 29 sehr wenig, das Dokument plant aber um ein Vielfaches mehr.
- `salt` hat einen Item-Eintrag und ein Rezept, das es braucht (Algensuppe), aber weder eine Kachel, die es fallen lässt, noch einen Fund auf der Karte, noch einen Quest-/Dialog-Effekt, der Items gibt. Das einzige Essen des Spiels ist damit im normalen Spiel vermutlich nicht herstellbar. `content/README.md:154-155` bestätigt: „Eine Fundstelle braucht noch ihr eigenes Bild“, im Materialtest kommt das Salz „aus der Testvorgabe“.
- Die drei Beute-Materialien (`shell-shard`, `crab-claw`, `venom-sac`) kommen in **keinem** der 19 geladenen Rezepte als Zutat vor (Skript: „materials unused in recipes“). Beute hat im echten Spiel derzeit keinen Verwendungszweck.
- Fehlende Felder wie Seltenheit/Haltbarkeit/Gewicht sind kein Versehen, sondern dokumentierte Absicht; eine Lückenanalyse sollte sie nicht als „fehlt“ werten, sondern als Design-Position, die man für Steam höchstens bewusst hinterfragt.

### Gaps
- `src/ui/recipes.ts` (`groupOfItem`) wurde nicht Zeile für Zeile gelesen; welche UI-Gruppe Items ohne Rezept-`group` genau bekommen (z. B. Lufttasche → „Luft und Tauchen“), ist nur aus Kommentar `recipes.ts:23` („folgt aus dem, was dabei entsteht“) bekannt.
- Ob `oar-blade` im Übungsraum vollständig spielbar ist, wurde nicht geprüft (nur Namenseintrag `raum.json:182` gesehen; Checkliste führt das Ruderblatt als offen).

---

## 2. Item-Texte (Namen und Beschreibungen)

### Takeaway
Alle 29 Items haben Namen und Beschreibung, nichts fehlt, nichts ist doppelt oder Platzhalter. Die Beschreibungen sind sehr kurze, trockene Einzeiler (im Schnitt 42 Zeichen / 7 Wörter) mit lakonischem Humor und Melancholie; sie tragen fast keine Spielinformation – die steckt in separat berechneten Werten und UI-Zeilen. Es gibt nur Deutsch und keine Sprach-Ebene in den Daten.

### Cited Findings
- 29 Einträge, je genau `name` und `description`; keine weiteren Felder (kein Flavor/Lore getrennt, kein Kurztext, kein Plural) — [content/texte/gegenstaende.json](content/texte/gegenstaende.json), Typ `ItemText` in [src/contracts/content.ts:393-401](src/contracts/content.ts)
- Abdeckung: 0 Items ohne Text, 0 Texte ohne Item, 0 leere Felder, 0 doppelte Namen, 0 doppelte Beschreibungen — Skriptauswertung über [content/gegenstaende.json](content/gegenstaende.json) und [content/texte/gegenstaende.json](content/texte/gegenstaende.json)
- Regel dazu: „Jeder Gegenstand und jede Quest braucht einen Eintrag in `texte/`“ und ein Test prüft die Zuordnung — [content/README.md:31](content/README.md), [tests/content.test.ts:296](tests/content.test.ts)
- Längen der Beschreibungen: min 30 Zeichen (`bucket`), max 62 (`limestone`), Mittel 42,4, Median 39; Wörter min 4, Mittel 7,0, max 11 — Skriptauswertung über [content/texte/gegenstaende.json](content/texte/gegenstaende.json)
- Namen: 3 bis 14 Zeichen („Tür“ bis „Panzersplitter“), durchweg ein Wort — [content/texte/gegenstaende.json](content/texte/gegenstaende.json)
- Repräsentative Beispiele (wörtlich, je unter 15 Wörter) — alle aus [content/texte/gegenstaende.json](content/texte/gegenstaende.json):
  - Treibholz: „Hat schon mehr gesehen als du.“
  - Korallenbruch: „Jahrhunderte Arbeit. Ein Schlag.“
  - Spitzhacke: „Überzeugt Steine, die nicht zuhören wollen.“
  - Harpune: „Kommt immer zurück. Meistens nicht allein.“
  - Laterne: „Brennt auch dann, wenn keiner heimkommt.“
  - Giftblase: „Hinten im Beutel tragen. Ganz hinten.“
  - Schöpfeimer: „Zwei Güsse Meer zum Mitnehmen.“
  - Algensuppe: „Schmeckt nach unten. Danach hält man es dort länger aus.“
- Ton laut Projektregel: „kurz, eigen, ohne Erklärungen. Keine Platzhaltertexte in `main`“ — [AGENTS.md:66](AGENTS.md); Anspruch „Texte, die man weitererzählt: kurz, eigen, mit Humor und Gewicht“ — [KONZEPT.md:16](KONZEPT.md)
- Spielhinweise in den Texten: nur indirekt, bei wenigen Items (Schöpfeimer nennt 2 Güsse, Algensuppe deutet Luftbonus an, Lufttasche „ein paar Atemzüge mehr“, Truhe „Was darin liegt, trägst du nicht“). Zahlen/Wirkungen stehen stattdessen in der Wertetafel (`facts`) — [content/texte/gegenstaende.json](content/texte/gegenstaende.json), [src/ui/facts.ts:84-99](src/ui/facts.ts)
- Ergänzende UI-Texte rund um Items liegen getrennt in `oberflaeche.json`: Wert-Labels (`facts.labels`, z. B. „Schaden“, „Schwer“, „Tempo“, „Härte“, „Luft“, „Güsse“), Eigenschaftswörter (`facts.traits`, z. B. „bricht Krusten“, „zieht heran“), Leertexte der Ausrüstungsplätze (`carried.wear`), Werkplatz-Beschreibungen (`desk.places.*.about`) — [content/texte/oberflaeche.json](content/texte/oberflaeche.json)
- Auch die Leertexte der Ausrüstungsplätze sind im selben Ton geschrieben (z. B. Platz „Luft“ leer: „Nur die Lunge. Sie gibt sich Mühe.“) — [content/texte/oberflaeche.json → `carried.wear.air.empty`](content/texte/oberflaeche.json)
- Gegner-/Tiernamen stehen (noch) nicht als Textdatei für das Spiel bereit: Kommentar „Namen kommen, wenn man sie braucht, nach content/texte/“ — [src/contracts/combat.ts:138](src/contracts/combat.ts)
- Lokalisierung: nur Deutsch. `index.html` hat `lang="de"`; Textdateien haben keine Sprachschlüssel (direkt `items.<id>.name`); die Oberfläche importiert `oberflaeche.json` fest; Sortierung nutzt `localeCompare(..., "de")`, Zahlen `Intl.NumberFormat("de-AT")` — [index.html:2](index.html), [content/texte/gegenstaende.json](content/texte/gegenstaende.json), [src/ui/bagPage.ts:4](src/ui/bagPage.ts), [src/ui/carried.ts:26](src/ui/carried.ts), [src/ui/facts.ts:33-34](src/ui/facts.ts)
- Englische Fassung ist geplant, aber ausdrücklich als letzter Schritt: „erst wenn alle deutschen Texte fertig sind. Bis dahin genügt es, dass Texte als Daten in `content/` liegen“ — [SPIELBUCH.md:1080](SPIELBUCH.md), [CHECKLISTE.md:124-126](CHECKLISTE.md)
- Grammatik-Sonderfall bereits in Daten: je Item eigener Satz „Keine/Keines/Keiner in der Tasche.“ (`hotbar.noneOf`) — [content/texte/oberflaeche.json → `hotbar`](content/texte/oberflaeche.json)
- Geplante Zusatztexte an Items: handschriftliche Randnotizen einer Figur im Rezeptbuch bei den ersten selbst gemachten Dingen — [SPIELBUCH.md:442](SPIELBUCH.md) [PLAN]

### Inferences
- Die Texte sind Flavor, keine Tooltips im Genre-Sinn. Funktionale Information (Schaden, Reichweite, „Gebraucht für“, Fundort) erzeugt die UI aus Daten. Das ist sauber getrennt und lokalisierungsfreundlich, aber Items ohne Zahlenwerte (alle 11 Materialien, 9 Bauteile) zeigen als „Erklärung“ nur den Witz plus „Gebraucht für“.
- Es gibt keine zweite Textebene (Lore-Eintrag, Fundgeschichte, Lexikon). Das geplante „Skizzenbuch als Lexikon“ (siehe Abschnitt 7) wäre der Ort dafür.
- Für Englisch müssen Wortspiele neu geschrieben statt übersetzt werden; strukturell fehlt nur eine Sprachwahl-Schicht (Datei je Sprache), der Rest ist vorbereitet. Deutsche Genus-Sonderfälle (`noneOf`) zeigen, dass Satzbausteine teils sprachspezifisch sind.

### Gaps
- `STORY.md` (laut AGENTS.md Stilreferenz für den Ton) wurde wegen der Spoiler-Regel nicht gelesen.
- Ob Tooltips in der Welt (z. B. beim Zeigen auf eine gebaute Truhe) den Item-Text zeigen, wurde nicht geprüft; in Tasche und Truhe wird `description` gezeigt ([src/ui/chest.ts:111](src/ui/chest.ts), [src/ui/bagPage.ts](src/ui/bagPage.ts) Zeile mit `content.texts.items[id]?.description`).

---

## 3. Drops / Beute

### Takeaway
Beute ist vollständig deterministisch: Jedes Tier gibt ein sicheres Stück und – wenn man seine Schwäche nutzt oder es rettet – genau ein Bonusstück. Es gibt keine Zufallstabellen, Chancen, Mengen-Spannen, Seltenheitsstufen, Pity- oder Glücks-Mechanik. Im Spiel aktiv sind nur 3 Tierarten mit zusammen 3 Materialien; die größere Beutetabelle (`beute.json`, 11 Begegnungen, 5 Preise) ist nur geprüfte Datengrundlage und nicht angebunden.

### Cited Findings
**Aktive Quellen für Items [IMPL]** (Ereignis `itemCollected` kennt genau vier `source`-Werte: `mined`, `pickup`, `gift`, `loot`) — [src/contracts/events.ts:76](src/contracts/events.ts)
- **Abbau (`mined`)**: `TileDef.mining` = `seconds`, `power` (nötige `miningPower`), `drops: ItemStack[]` (feste Menge). 22 Kacheln, 16 mit `mining`; davon 4 Rohstoff-Kacheln (`limestone`→Kalk, `brittle-limestone`→Kalk mit Power 1, `dead-coral`→Korallenbruch mit Power 1, `algae`→Algenfaser), die übrigen 12 geben das gebaute Bauteil zurück — [content/kacheln.json](content/kacheln.json), [src/contracts/content.ts:69-74](src/contracts/content.ts), [src/core/digging.ts:279-286](src/core/digging.ts)
- Nass/Trocken als Drop-Bedingung über Kachelwechsel `whenDry` (2 Kacheln: `coral`→`dead-coral`, `algae`→`dry-algae`); „Material, das es nur nass oder nur trocken gibt“ — [content/kacheln.json](content/kacheln.json), [content/README.md:37-43](content/README.md)
- **Funde (`pickup`)**: 10 Kartenobjekte `kind: "pickup"` mit festem `contents` (Summe: 28 Treibholz, 16 Wrackblech, 10 Segeltuch, 2 Kalk); einmalig; keines nutzt `forEach` (pro Spieler) und keines eine Bedingung `when` — [content/karten/riff.json](content/karten/riff.json), [src/contracts/content.ts:288-295](src/contracts/content.ts), [src/core/players.ts:132-137](src/core/players.ts)
- **Tierbeute (`loot`)**: `SpeciesDef.drops` („Lässt er sicher zurück, je Spieler“) und `bonus?` (fehlt es, ist es noch einmal `drops`). 3 Arten: `salt-crab` → 1 `crab-claw`, Bonus 1 `shell-shard`; `spitting-star` → 1 `venom-sac` (Bonus = dasselbe); `lime-urchin` → 1 `shell-shard` (Bonus = dasselbe) — [content/gegner.json](content/gegner.json), [src/contracts/combat.ts:182-188](src/contracts/combat.ts), [src/core/stranded.ts:123-151](src/core/stranded.ts)
- Bonus-Bedingung: `isOutwitted` (Krabbe von hinten getroffen; Seestern mit Haken von der Decke geholt; Igel gegen Wand gerollt) **oder** Ausgang `rescued` — [src/core/striking.ts:175-185](src/core/striking.ts), [src/core/hunting.ts:197](src/core/hunting.ts), [src/core/stranded.ts:131](src/core/stranded.ts); Tests dazu in [src/core/loot.test.ts:21-80](src/core/loot.test.ts)
- Auf der Karte stehen 3 Gestrandete (je 1 pro Art) — [content/karten/riff.json](content/karten/riff.json) (`stranded`-Objekte)
- Wiederkehr: Besiegte kommen nach `returnDays` = 3 Tagen wieder — [content/spielwerte.json → `combat.returnDays`](content/spielwerte.json), [src/contracts/combat.ts:379-391](src/contracts/combat.ts)
- **Geschenke (`gift`)**: Gerettete Tiere legen nach `returnDays` Tagen 1 Stück ab, reihum aus `drops`+`bonus`; das nächste zählt erst ab Abholen; liegt als Ding in der Welt, wird durch Berühren geholt; **alle** nicht ausgestiegenen Spieler bekommen es — [src/core/gifts.ts:18-70](src/core/gifts.ts)
- **Story-Effekte**: Vertrag kennt `giveItems`/`takeItems` (Quelle `gift`), aber in den Inhalten kommt kein solcher Effekt vor (Quests: nur 1× Entscheidungs-Effekt; Dialoge: 2× Entscheidung, 1× Dialogstart; Funk: 0) — [src/contracts/story.ts:83-90](src/contracts/story.ts), [src/core/effects.ts:27-34](src/core/effects.ts), Strukturzählung über `content/quests.json`, `content/texte/dialoge.json`, `content/texte/funk.json`
- **Boss**: 1 Boss definiert; `fates` hat `slay` und `release` mit je `effects` (Struktur), kein `drops`-Feld im Boss-Eintrag — Strukturzählung über [content/bosse.json](content/bosse.json) (Inhalt der Effekte bewusst nicht ausgelesen)
- Nicht vorhandene Quellen: Kisten/Container mit Zufallsinhalt, Angeln, Wracks ausschlachten, Händler, Questbelohnungen mit Items — keine entsprechenden Objektarten in `MapObject` (11 Arten: spawn, harbor, radio, sluice, voice, pickup, stranded, boss, bed, wheel, prop) — [src/contracts/content.ts:345-357](src/contracts/content.ts)

**Regeln / Mechanik**
- Kein Zufall bei Beute: `randomAt` wird im Kern nur für das Herumlaufen der Tiere und für Wiedererkennungs-Merkmale benutzt, nicht für Drops — [src/core/hunting.ts:499](src/core/hunting.ts), [src/core/reunion.ts:31](src/core/reunion.ts), [src/core/stranded.ts:146-151](src/core/stranded.ts)
- Design-Aussage: „Zufall gibt es dabei keinen, auch keine seltenen Varianten, keine Güteklassen und nichts Besonderes für den letzten Treffer“; „Niemand muss farmen“; höchstens drei Begegnungen je Gegenstand — [SPIELBUCH.md:315, 345](SPIELBUCH.md)
- Koop-Regel im Kern schon umgesetzt: Beute fällt je Spieler; wer ein Rezept mit Tierbeute als Zweiter erstmals baut, zahlt die Tierbeute nicht (`costFor`, `noteCrafted`, `ProgressState.crafted`) — [src/core/crafting.ts:4-21](src/core/crafting.ts), [src/contracts/save.ts:86-94](src/contracts/save.ts), Test [src/core/loot.test.ts:100-113](src/core/loot.test.ts)
- Keine Mechanik gefunden für: Seltenheitsstufen, gewichtete Tabellen, Drop-Chance, Min/Max-Mengen, Pity/Pechschutz, Glückswert, Erst-Kill-Bonus, Tageszeit-/Tiefe-/Werkzeug-Bedingungen (außer `miningPower` beim Abbau und Nass/Trocken) — [src/contracts/content.ts:69-74](src/contracts/content.ts), [src/contracts/combat.ts:152-191](src/contracts/combat.ts)

**Darstellung der Beute**
- Tierbeute geht ohne Aufheb-Objekt direkt ins Inventar (`gather` beim `settle`); kein Pickup-Entity, kein Magnet, kein Despawn — [src/core/stranded.ts:123-133](src/core/stranded.ts), [src/core/bundles.ts:34-43](src/core/bundles.ts)
- Sichtbar: Beute „springt sichtbar heraus und fliegt zur Figur“ (abgehakt), Beute-Schild über der Figur für 2,9 s, höchstens 3 Karten, zeigt je Tier seine „Plätze“ – ein leerer Platz heißt: es wäre mehr zu holen gewesen — [CHECKLISTE.md:23-24](CHECKLISTE.md), [src/ui/loot.ts:9-76](src/ui/loot.ts), [src/art/combat/loot.ts](src/art/combat/loot.ts), [src/audio/loot.ts](src/audio/loot.ts)
- **Bündel** (bei Ohnmacht durch Luft- oder Lebensmangel): `BundleState` = `id`, `owner`, `position`, `items`; „Es verschwindet nie. Wer es berührt, nimmt es mit, auch für andere“; schwebt im Wasser, fällt an der Luft (6 Felder/s), sinkt mit dem Meer, Berührradius 0,4 Felder; in Boss-Arenen liegt es vor dem Eingang; mehrere Bündel möglich; Ereignisse `bundleDropped`/`bundleCollected` — [src/contracts/save.ts:46-56](src/contracts/save.ts), [src/core/bundles.ts:21-129](src/core/bundles.ts)
- Was im Bündel landet, hängt an der Schwierigkeit: `gentle` → nichts, `normal` → seit dem letzten sicheren Moment gesammeltes Material (`gathered`), `harsh` → alles Material. Nur `kind: "material"` zählt; Werkzeug, Waffen, Bauteile bleiben immer — [content/spielwerte.json → `combat.difficulties`](content/spielwerte.json), [src/core/bundles.ts:34-84](src/core/bundles.ts), [src/contracts/player.ts:85-89](src/contracts/player.ts)
- Aus einer Truhe Genommenes gilt als sicher — [src/core/storage.ts:105-106](src/core/storage.ts)
- Bündel stehen auf der Karte (abgehakt: „Karte mit Bündeln und eigenen Zeichen“) — [CHECKLISTE.md:57](CHECKLISTE.md)

**`content/beute.json` [DATEN, nicht angebunden]**
- Inhalt: `materials` (5: `crab-claw`, `shell-shard`, `venom-sac`, `tendon`, `ink`), `rules` (5 Regeln: `bonusFor: [weakness, rescue]`, `bonusLimitPerEncounter: 1`, `rememberBonusOnReload`, `freeLootForSecondFirstCraft`, `maxEncountersPerItem: 3`), `encounters` (11 Einträge über 4 Stufen: 3/3/2/3, je `drop` + `bonus.trigger` + `bonus.drop`), `returnsStolenOnly` (1), `prices` (5), `firstUpgrade` (3 Gebietsmaterial + 1 Beute; Zuordnung für 14 Ausrüstungs-IDs) — [content/beute.json](content/beute.json)
- Nicht vom Spiel geladen: `src/engine/content.ts` importiert die Datei nicht; nur Tests tun es — [src/engine/content.ts:1-14](src/engine/content.ts), [tests/content.test.ts:2, 161](tests/content.test.ts), [src/ui/carried.test.ts:2](src/ui/carried.test.ts); README: „`beute.json` ist bis F16 eine geprüfte Datengrundlage“ und „Bis dahin gelten im laufenden Spiel die bisherigen Beutelisten in `gegner.json`“ — [content/README.md:24, 143-144](content/README.md)
- Verweise ins Leere (zukünftige Inhalte): Materialien `tendon`, `ink`, `iron` und 11 der 14 Ausrüstungs-IDs (`oar`, `rivet-pliers`, `porthole`, `anchor-chain`, `slingshot`, `kelp-sickle`, `tension-crossbow`, `casting-net`, `sprayer`, `boarding-knife`, `flare-gun`) sind keine Items — Skriptabgleich [content/beute.json](content/beute.json) gegen [content/gegenstaende.json](content/gegenstaende.json)
- Preise: `ledge-clamp` (1 Schere, 1 Wrackblech, 1 Algenfaser; `availability: f16`), `deflector-wedge` (1 Panzersplitter, 2 Kalk; `f16`), `spit-bladder` (1 Giftblase, 1 Segeltuch, 2 Algenfaser; `after-playtest`), `large-fish-bait` (`later`), `shell-jacket` (3 Panzersplitter, 4 `iron`; `later`) — [content/beute.json → `prices`](content/beute.json)

### Inferences
- „Loot-Tabellen“ im üblichen Sinn gibt es null. Zählt man großzügig: 3 aktive Tier-Drop-Listen (3 sichere + 1 abweichender Bonus-Eintrag), 4 Rohstoff-Kacheln, 10 feste Funde; dazu 11 vorbereitete Begegnungs-Einträge in `beute.json`.
- Die Beute-Schleife ist im echten Spiel offen: Man bekommt Schere/Panzersplitter/Giftblase, kann daraus aber nichts bauen, weil Hangklemme und Prallkeil zwar als Mechanik (`src/core/clamp.ts`, `src/core/wedge.ts`), Icons und im Übungsraum existieren, aber weder als Item in `content/gegenstaende.json` noch als Rezept in `content/rezepte.json` stehen.
- Das deterministische „Können statt Glück“-Prinzip ist ein Alleinstellungsmerkmal, bedeutet aber auch: keine Überraschungsfunde, kein Sammelreiz über Seltenheit. Geplanter Ersatz laut Spielbuch: seltene, schimmernde Vorkommen und gefundene Waffen/Baupläne (Abschnitt 7).
- Koop-Beute ist „instanziert“ (jeder bekommt seine), Lager und Funde der Karte sind geteilt; Geschenke geretteter Tiere gehen an alle.

### Gaps
- Wie genau ein `pickup` ausgelöst wird (Berührung oder Taste E), wurde nicht bis zur Aufrufstelle verfolgt; die Vergabe steht in `src/core/players.ts:132-137`.
- Die Effekte in `bosse.json → fates` wurden wegen Spoiler-Schutz nicht ausgelesen; ob dort Items vergeben werden (Spielbuch spricht allgemein von „Bossstücken“), ist offen.
- Zufallshöhlen/Vorkommen aus dem Startwert sind in `AUFGABEN.md` „Vorgemerkt, noch ohne Termin“; ob `CAVE_VERSION`-Code schon Vorkommen erzeugt, wurde nicht geprüft.

---

## 4. Inventar („Tasche“), Schnellleiste, Truhen

### Takeaway
Das Inventar ist ein unbegrenzter Zähler je Item-ID – ohne Plätze, Stapelgrenzen oder Gewicht. Die Oberfläche darum ist für den Entwicklungsstand ungewöhnlich weit: Gruppen, Suche, vier Sortierungen, Werte mit Vergleich, „Gebraucht für“, „Fast beisammen“, Punkt an Neuem, 9er-Schnellleiste mit Ziehen, Truhen mit Namen/Farbe und „Gleiches einräumen“, alles auch per Tastatur. Es fehlen vor allem: Wegwerfen/Zuwerfen, Schützen (Stern), echte Kleidungsplätze, Gamepad.

### Cited Findings
**Datenmodell [IMPL]**
- `InventoryState = { counts: Record<ItemId, number> }`, Kommentar: „Es gibt keine Plätze und kein Gewicht“ — [src/contracts/inventory.ts:8-11](src/contracts/inventory.ts)
- Kernfunktionen nur `hasItems`, `addItems`, `payItems`, `bestTool` (30 Zeilen) — [src/core/inventory.ts](src/core/inventory.ts)
- Keine Stapelgrenze: `addItems` addiert unbegrenzt — [src/core/inventory.ts:7-9](src/core/inventory.ts); Plan bestätigt „Taschenplatz: unbegrenzt für Material. Verwalten soll keinen Spaß kosten“ — [SPIELBUCH.md:388](SPIELBUCH.md)
- Werkzeug, Waffen und Hilfsmittel gibt es je Figur nur einmal: Craften eines zweiten wird mit `alreadyDone` abgelehnt — [src/core/commands.ts:97-100](src/core/commands.ts)
- Jeder Spieler hat eigenes `inventory`, dazu `gathered` (ungesicherter Teil), `fighter.equipment`, `hotbar`, `selectedPlaceable` — [src/contracts/player.ts:71-115](src/contracts/player.ts)

**Ausrüstung [IMPL / teilweise]**
- Kern: 3 Ausrüstungsplätze `EquipmentSlot = "melee" | "ranged" | "gadget"`; `FighterState.equipment`; Befehl `equip`; `Hand = "tool" | "melee" | "ranged"` mit Befehl `takeInHand`; frisch gecraftete Waffe füllt leeren Platz automatisch — [src/contracts/combat.ts:10-11, 268-296](src/contracts/combat.ts), [src/contracts/game.ts:28-33](src/contracts/game.ts), [src/core/commands.ts:106](src/core/commands.ts)
- Tasche zeigt die eigene Figur mit 4 Plätzen: links `helmet`, `jacket`, rechts `air`, `light` (Namen „Kopf“, „Schultern“, „Luft“, „Licht“). Nur `air` zeigt etwas an (bestes Luft-Werkzeug); Code-Kommentar: „Für Kopf, Schultern und Licht gibt es noch nichts“ — [src/ui/bagPage.ts:26-27, 122-152](src/ui/bagPage.ts), [src/ui/signs.ts:23](src/ui/signs.ts), [content/texte/oberflaeche.json → `carried.wear`](content/texte/oberflaeche.json)
- Dazu Anzeige von Leben und Luft neben der Figur — [src/ui/bagPage.ts:142-152](src/ui/bagPage.ts)

**Schnellleiste [IMPL]**
- 9 Plätze: 1–3 fest (Werkzeug, Nahkampf, Fernwaffe), 4–9 frei (`HOTBAR_PLACES = 6`); frei belegbar mit `placeable`, `fixture`, `weapon`, `gadget`, `food`; es sind nur Verweise, das Ding bleibt im Inventar; Belegung gehört zum Spielstand — [src/contracts/player.ts:16-27](src/contracts/player.ts), [src/ui/places.ts:6-22](src/ui/places.ts)
- Neues legt sich selbst in den ersten freien Platz, bis man einmal selbst geordnet hat (`isArranged`) — [src/contracts/player.ts:25-26](src/contracts/player.ts), [src/ui/hotbar.ts:238-244](src/ui/hotbar.ts)
- Bedienung: Ziehen aus Tasche/Craften auf die Leiste, Plätze tauschen, Zahl 1–9, Mausrad, Q (Essen), Entf/Rücktaste nimmt herunter; Anzeige von Güssen im Hilfsmittel und laufender Essenswirkung — [src/ui/hotbar.ts:24-60, 130-144, 168-204](src/ui/hotbar.ts), [src/ui/desk.ts:243](src/ui/desk.ts), [src/ui/mouse.ts:51-59](src/ui/mouse.ts), [src/ui/keyboard.ts:83](src/ui/keyboard.ts)
- Geordnet wird nur bei offenem Fenster („Im Kampf soll ein verrutschter Klick nichts umräumen“) — [src/ui/hotbar.ts:204](src/ui/hotbar.ts)

**Taschen-Fenster [IMPL]**
- Ein Fenster mit zwei Reitern (Tasche, Craften), liegt neben der Figur und hält das Spiel nicht an; Tab wechselt; Tasten `KeyI` (Tasche), `KeyC` (Craften), `KeyB` (Bauen) — [src/ui/desk.ts:48-55, 85](src/ui/desk.ts), [src/ui/keyboard.ts:14](src/ui/keyboard.ts)
- Raster mit 5 Spalten je Gruppe; Zelle zeigt Icon, Menge, Schnellleisten-Zahl, Punkt für „neu“ — [src/ui/bagPage.ts:28-29, 92-118](src/ui/bagPage.ts)
- Sortieren: `group`, `new`, `name`, `amount` („Gruppe“, „Neu“, „Name“, „Menge“), Taste O, gemerkt im `localStorage` (`tiefstand.tasche.ordnung`, gehört zum Gerät) — [src/ui/carried.ts:20-29](src/ui/carried.ts), [src/ui/bagPage.ts:34, 47-55, 156-175](src/ui/bagPage.ts), [content/texte/oberflaeche.json → `carried.sorts`](content/texte/oberflaeche.json)
- Suche (Taste R) über Itemnamen, tolerant gegenüber Umlauten („säge, sage, saege“) — [src/ui/desk.ts:55-101](src/ui/desk.ts), [src/ui/recipes.ts:51-54](src/ui/recipes.ts), [src/ui/carried.ts:15-18](src/ui/carried.ts)
- Detailseite rechts: Bild, Name, Beschreibung, Menge bzw. „getragen/in der Hand“, Füllstand, Aktionsknopf je Art („In die Hand“, „Weglegen“, „Tragen“, „Essen“), Hinweis zum Bauen — [src/ui/bagPage.ts:36-43](src/ui/bagPage.ts), [content/texte/oberflaeche.json → `carried.use`](content/texte/oberflaeche.json)
- Werte mit Balken und Vergleich zum Getragenen („▲ 10“, bei Tempo „schneller/langsamer“), Eigenschaften als Wörter, „gegen <Item>“ — [src/ui/facts.ts:7-99](src/ui/facts.ts), [src/contracts/values.ts](src/contracts/values.ts); in Checkliste abgehakt — [CHECKLISTE.md:75](CHECKLISTE.md)
- Bei der Hacke: was sie schafft / was zu hart ist / Hinweis auf bessere — [src/ui/facts.ts:101-116](src/ui/facts.ts), [content/texte/oberflaeche.json → `carried.manages`, `tooHard`, `nextPick`](content/texte/oberflaeche.json)
- „Gebraucht für“: Rezepte, in denen das Ding steckt, sortiert nach Machbarkeit, mit Sprung zum Rezept; auch offene Schleusen-Teile — [src/ui/carried.ts:74-96](src/ui/carried.ts), [src/ui/bagPage.ts](src/ui/bagPage.ts) (Abschnitt „Das gewählte Ding“)
- Fundort: „Zuletzt gefunden“ bzw. „kommt von“, Taste K legt die Stelle auf den Kompass — [src/ui/guide.ts:7-18](src/ui/guide.ts), [src/ui/memory.ts:11-19](src/ui/memory.ts), [content/texte/oberflaeche.json → `desk.keys.mark`](content/texte/oberflaeche.json)
- „Fast beisammen“: bis zu 2 Rezepte/Werkplätze, denen am wenigsten fehlt — [src/ui/carried.ts:31-52](src/ui/carried.ts), [src/ui/bagPage.ts:30-31](src/ui/bagPage.ts)
- Frische Beute liegt beim Öffnen vorn, zuerst das, woraus man gleich etwas bauen kann — [src/ui/carried.ts:98-105](src/ui/carried.ts)
- Punkt an Neuem (Item erstmals in der Tasche; Rezept, sobald man alle Zutaten einmal hatte) — [src/ui/memory.ts:11-15](src/ui/memory.ts), [CHECKLISTE.md:51](CHECKLISTE.md)
- Tastatur komplett: Pfeile/Pos1/Ende wählen, E/Enter benutzt, Doppelklick benutzt, Rechtsklick benutzt bzw. nimmt Bauteil in die Hand und schließt — [src/ui/bagPage.ts:23-25, 101-114](src/ui/bagPage.ts), [src/ui/carried.ts:111-129](src/ui/carried.ts)
- Tooltips vorhanden (11 `tooltip.attach`-Stellen in `src/ui`) — [src/ui/tooltip.ts](src/ui/tooltip.ts), z. B. [src/ui/bagPage.ts:132](src/ui/bagPage.ts)
- Anzeigegröße klein/normal/groß (abgehakt) — [CHECKLISTE.md:117](CHECKLISTE.md), [src/ui/size.ts](src/ui/size.ts)

**Truhen [IMPL, Einzelspieler-Fassung]**
- Truhe = `fixture` mit eigenem `InventoryState`, beliebig viele, unbegrenzter Inhalt, Name (max. 20 Zeichen) und 6 Farben (`wood`, `rust`, `amber`, `moss`, `teal`, `plum`); abbaubar nur leer (0,6 s) — [src/contracts/placed.ts:25-37](src/contracts/placed.ts), [src/core/placed.ts:8-14](src/core/placed.ts), [content/gegenstaende.json](content/gegenstaende.json)
- Befehle: `storeItem`, `takeItem`, `storeMatching` („Gleiches einräumen“), `labelStorage` — [src/contracts/game.ts:52-62](src/contracts/game.ts), [src/core/storage.ts:78-119](src/core/storage.ts)
- Nicht einlagerbar: `tool`, `weapon`, `gadget` — [src/core/storage.ts:64-65](src/core/storage.ts)
- Fenster: links Truhe, rechts Tasche; Klick verschiebt alles, Rechtsklick die Hälfte (`Math.ceil(n/2)`); Tasten Tab (Seite), E (verschieben), R (Gleiches einräumen); Spiel läuft weiter; Tooltip mit Name+Beschreibung — [src/ui/chest.ts:37, 88-94, 111, 154](src/ui/chest.ts), [content/texte/oberflaeche.json → `chest.how`, `chest.keys`](content/texte/oberflaeche.json)
- Craften aus dem Lager: Im Hafen zählen alle Truhen im Hafen mit; bezahlt wird zuerst aus der Tasche, dann aus Truhen; die Oberfläche zeigt „Tasche 7, Lager 4“ bzw. Truhennamen — [src/core/storage.ts:121-166](src/core/storage.ts), [src/ui/carried.ts:54-72](src/ui/carried.ts)

**Klar nicht vorhanden**
- Kein Befehl zum Wegwerfen, Ablegen, Zerstören, Zuwerfen, Verkaufen oder Teilen von Items: `GameCommand` kennt 23 Befehlsarten, keine davon dafür — [src/contracts/game.ts:24-84](src/contracts/game.ts)
- Kein Stern/Sperren/Favorit für Items (Favoriten gibt es nur für Rezepte, im `localStorage` `tiefstand.lieblinge`) — [src/ui/favourites.ts](src/ui/favourites.ts); Item-Stern, Umschalt-Klick und gleichzeitiges Greifen sind auf den Koop-Schritt F5 verschoben — [AUFGABEN.md:192-194](AUFGABEN.md), [CHECKLISTE.md:90-91](CHECKLISTE.md)
- Kein „In alle nahen Truhen einräumen“ (geplant, „Mit dem Leben im Hafen“) — [CHECKLISTE.md:101](CHECKLISTE.md)
- Keine Taschen-Erweiterungen/Upgrades, kein Gewichtslimit, keine Platzbegrenzung (per Design) — [src/contracts/inventory.ts:8](src/contracts/inventory.ts), [CHECKLISTE.md:136](CHECKLISTE.md)
- Kein Gamepad: Phaser-Eingabe ist komplett abgeschaltet (`gamepad: false`), eigene Eingabe nur Tastatur/Maus/Touch; Gamepad steht unter „Im Feinschliff“ und „Vorgemerkt, noch ohne Termin“ — [src/engine/engine.ts:42](src/engine/engine.ts), [CHECKLISTE.md:122](CHECKLISTE.md), [AUFGABEN.md:589-592](AUFGABEN.md)
- Tasten selbst belegen: offen (Koop-Schritt M5) — [CHECKLISTE.md:94](CHECKLISTE.md)
- Offen laut Checkliste trotz vorhandenem Code: „Figur und Ausrüstung in der Tasche, ‚Gebraucht für‘, Sortieren (M22, M23)“ ist noch nicht abgehakt — [CHECKLISTE.md:76](CHECKLISTE.md)

### Inferences
- Inventar-Logik (Kern) ist trivial, Inventar-UI ist stark. Klassische Inventar-Features, die Spieler auf Steam erwarten, sind teils absichtlich gestrichen (Plätze, Gewicht, Haltbarkeit), teils noch offen (Wegwerfen/Zuwerfen, Item-Schutz, Kleidungsplätze, Gamepad-Bedienung, frei belegbare Tasten).
- Die vier angezeigten Ausrüstungsplätze sind derzeit überwiegend Kulisse: drei davon können nichts aufnehmen. Der Plan (6 Plätze) widerspricht dem aktuellen Stand (4 Plätze, „Schultern“ statt „Brust“).
- Da die Tasche unbegrenzt ist, sind Truhen rein für Ordnung und Koop-Teilen da; ein spielmechanischer Grund (Bündel-Risiko: Eingelagertes ist sicher) existiert aber.
- Die Checkliste ist nicht ganz synchron mit dem Code (Sortieren und „Gebraucht für“ sind im Code vorhanden, der Haken fehlt) – vermutlich wartet der Haken auf M23/Prüfung.

### Gaps
- `src/ui/bagPage.ts` Zeilen 260–577 wurden nur über Kommentare/Textschlüssel gesichtet, nicht vollständig gelesen.
- Touch-Bedienung der Tasche (`src/ui/bag.ts`, 192 Zeilen, vermutlich die ältere Handy-Fassung) wurde nicht gelesen; laut AGENTS.md wird Touch nicht mehr gepflegt.
- Ob Items in der Welt-Ansicht (HUD) als Material-Chips dauerhaft angezeigt werden, wurde nur indirekt gesehen (`src/ui/pin.ts:20` spricht von „unter dem Material“ am rechten Rand).

---

## 5. Craften / Rezepte

### Takeaway
19 Rezepte, 2 baubare Werkplätze (Nähtisch, Küche) plus fest vorhandene Werkbank im Hafen und „Hand“ überall. Craften ist sofort (keine Zeit, keine Warteschlange), zahlt aus Tasche und Hafen-Truhen und hat eine ausgebaute Oberfläche (Gruppen, Suche auch über Zutaten, Lieblinge, Anheften, ×1/×5/Max, Schattenrisse). Es gibt keine Verbesserungs-, Reparatur- oder Bauplan-Rezepte; Kochen besteht aus einem einzigen Rezept.

### Cited Findings
- 19 Einträge in `recipes`, 2 in `stations` — [content/rezepte.json](content/rezepte.json)
- Schema `RecipeDef`: `id`, `group?` (tool, diving, weapon, building, furniture, food, clothing), `station` (`anywhere` | `harbor`), `needs?` (Werkplatz-ID), `cost: ItemStack[]`, `result: ItemStack`; `StationDef`: `id`, `cost` — [src/contracts/content.ts:112-135](src/contracts/content.ts)
- Verteilung: `anywhere` 11, `harbor` 8 (davon 1 braucht `sewing-table`, 1 `kitchen`); `group` gesetzt bei 13: building 7, weapon 3, tool 1, furniture 1, food 1; ohne `group` 6 — Skriptauswertung [content/rezepte.json](content/rezepte.json)
- Werkplätze: Nähtisch = 4 Treibholz + 2 Segeltuch; Küche = 6 Kalk + 2 Wrackblech; einmal für alle aufgebaut (Befehl `buildStation`, nur im Hafen); Werkbank „steht schon da und gehört nicht dazu“ — [content/rezepte.json → `stations`](content/rezepte.json), [src/core/commands.ts:110-121](src/core/commands.ts), [src/contracts/content.ts:118-122](src/contracts/content.ts)
- Ablauf `craft`: Rezept finden → Ort prüfen (`harbor` nur im Hafen, sonst `wrongPlace`) → Werkplatz prüfen → Einmal-Regel für Werkzeug/Waffe/Hilfsmittel (`alreadyDone`) → bezahlen (`missingItems`) → Ergebnis sofort ins Inventar → Ereignis `itemCrafted` — [src/core/commands.ts:92-108](src/core/commands.ts)
- Keine Craft-Dauer, keine Warteschlange: Ergebnis im selben Rechenschritt; Plan sagt „Gecraftet wird sofort, ohne Wartezeit“ — [src/core/commands.ts:101-105](src/core/commands.ts), [SPIELBUCH.md:433](SPIELBUCH.md)
- Mehrfach-Craften: Knöpfe ×1, ×5, Max (höchstens 99), jedes Stück ein eigener Befehl; Taste X wählt Menge — [src/ui/recipes.ts:165-171](src/ui/recipes.ts), [src/ui/craftPage.ts:197-198, 638](src/ui/craftPage.ts)
- Craften aus dem Lager (Hafen-Truhen) mit Herkunftsanzeige — [src/core/storage.ts:121-166](src/core/storage.ts), [src/contracts/values.ts:56-63](src/contracts/values.ts)
- Freischaltung: Alle Rezepte existieren von Anfang an; solange man einen Stoff noch nie hatte, steht das Rezept als namenloser Schattenriss da (höchstens 3 je Gruppe, Text „Dafür kennst du den Stoff noch nicht.“); Beute „kennt man erst, wenn man sie einmal hatte“ — [src/ui/recipes.ts:173-185](src/ui/recipes.ts), [src/ui/craftPage.ts:134](src/ui/craftPage.ts), [content/texte/oberflaeche.json → `desk.later`, `laterAbout`](content/texte/oberflaeche.json), [SPIELBUCH.md:431](SPIELBUCH.md)
- Keine Baupläne/Rezept-Items im Spiel: Es gibt keinen Item-Typ und keinen Zustand für gelernte Rezepte; „bekannt“ leitet die UI aus dem Gedächtnis `owned` ab — [src/ui/memory.ts:9-19](src/ui/memory.ts), [src/contracts/save.ts:64-88](src/contracts/save.ts)
- Oberfläche Craften: oben Werkplätze (stehen/kosten/öffnen welche Gruppen), links Liste mit Gruppenzeichen, „Sofort craftbar“ oben, rechts gewähltes Rezept groß mit Bild, Name, Beschreibung, Zutaten, Fehlmengen, Fundort je fehlender Zutat, „wofür die knappste Zutat sonst noch gut wäre“ — [src/ui/craftPage.ts:61, 218-263, 313, 343, 389-420](src/ui/craftPage.ts)
- Suche findet Treffer im Namen und in den Zutaten (Abschnitte „Heißt so“ / „Braucht das“) — [src/ui/recipes.ts:15](src/ui/recipes.ts), [content/texte/oberflaeche.json → `desk.sections.named`, `needing`](content/texte/oberflaeche.json)
- Lieblinge (G), geräteweit gespeichert — [src/ui/favourites.ts](src/ui/favourites.ts), [src/ui/craftPage.ts:634](src/ui/craftPage.ts)
- Anheften (H): höchstens ein Rezept, steht klein am rechten Rand mit dem, was fehlt, zeigt nach dem Craften 1,8 s „Fertig“ — [src/ui/pin.ts:11-60](src/ui/pin.ts), [src/ui/craftPage.ts:334, 646](src/ui/craftPage.ts)
- Ablehnungsgrund steht unter dem Knopf („Der Grund steht dort, wo man hinschaut“ – abgehakt) — [src/ui/craftPage.ts:55, 366](src/ui/craftPage.ts), [CHECKLISTE.md:15](CHECKLISTE.md)
- Fehlt der Werkplatz, baut derselbe Knopf zuerst ihn auf — [src/ui/craftPage.ts:206-212, 478](src/ui/craftPage.ts)
- Test „Materialkette“: bezahlt jedes Rezept und die Schleuse aus den Funden des richtigen Abschnitts — [tests/crafting-chain.test.ts:26](tests/crafting-chain.test.ts)
- Zutaten-Nutzung (in wie vielen Rezepten): Treibholz 10, Kalk 6, Wrackblech 5, Algenfaser 4, Segeltuch 2, Korallenbruch 1, Salz 1; Summe benötigter Stücke über alle Rezepte: Treibholz 17, Kalk 12, Algenfaser 8, Wrackblech 7, Segeltuch 3, Korallenbruch 2, Salz 1 — Skriptauswertung [content/rezepte.json](content/rezepte.json)
- Nicht als Rezept vorhanden: Verbesserung/Upgrade, Reparatur, Zerlegen/Recycling, Rüstung/Kleidung, Rastplatz-Ausbau, Hangklemme, Prallkeil — Abgleich [content/rezepte.json](content/rezepte.json) mit [SPIELBUCH.md:466-546](SPIELBUCH.md)

**Alle 19 Rezepte** — [content/rezepte.json](content/rezepte.json)

| # | Ergebnis (Menge) | Zutaten | Ort | `group` in Daten |
|---|---|---|---|---|
| 1 | Leiter (2) | 1 Treibholz | Hand | – |
| 2 | Spitzhacke (1) | 1 Treibholz, 2 Kalk | Werkbank | – |
| 3 | Lufttasche (1) | 2 Segeltuch, 2 Algenfaser | Nähtisch | – |
| 4 | Steg (2) | 2 Treibholz | Hand | – |
| 5 | Halterung (1) | 1 Wrackblech, 1 Kalk | Werkbank | – |
| 6 | Riffblock (1) | 2 Korallenbruch | Hand | – |
| 7 | Kalkwand (2) | 1 Kalk | Hand | building |
| 8 | Holzwand (2) | 1 Treibholz | Hand | building |
| 9 | Tür (1) | 2 Treibholz | Hand | building |
| 10 | Geländer (2) | 1 Treibholz | Hand | building |
| 11 | Laterne (1) | 1 Wrackblech, 2 Algenfaser | Hand | building |
| 12 | Wegzeichen (3) | 1 Kalk | Hand | building |
| 13 | Bootshaken (1) | 2 Treibholz, 2 Wrackblech | Werkbank | weapon |
| 14 | Salzhammer (1) | 4 Kalk, 2 Treibholz | Werkbank | weapon |
| 15 | Harpune (1) | 2 Wrackblech, 2 Algenfaser | Werkbank | weapon |
| 16 | Schöpfeimer (1) | 1 Wrackblech, 1 Treibholz | Werkbank | tool |
| 17 | Rastplatz (1) | 3 Kalk, 1 Segeltuch | Hand | building |
| 18 | Truhe (1) | 4 Treibholz | Hand | furniture |
| 19 | Algensuppe (1) | 2 Algenfaser, 1 Salz | Küche | food |

Freischaltbedingung für alle: von Anfang an vorhanden; sichtbar mit Namen, sobald man die Stoffe kennt (siehe oben). Einzige Sonderzutat ohne Rezeptpfad: die Schleuse verlangt 4 Kalk + 2 Halterungen — [content/karten/riff.json → `sluice.repairCost`](content/karten/riff.json).

### Inferences
- 19 statt der angepeilten „rund 21 Rezepte im Riff“ ([CHECKLISTE.md:81](CHECKLISTE.md), offen): Es fehlen genau die zwei Beute-Dinge Hangklemme und Prallkeil (und die geplanten 4 Kleidungsteile kämen noch dazu).
- Rezepttiefe ist flach: Es gibt nur eine einzige Zwischenstufe (Halterung → Schleuse). Kein Rezept verbraucht ein gecraftetes Zwischenprodukt außer der Schleusenreparatur. Für das Genre typisches „Veredeln“ (Rohstoff → Halbzeug → Gerät) ist erst mit der geplanten Esse/Werkstatt vorgesehen.
- Drei von sieben craftbaren Roh-/Beute-Materialien (Schere, Panzersplitter, Giftblase) und eines der Rezepte (Algensuppe wegen Salz) hängen im aktuellen Stand in der Luft.

### Gaps
- `src/ui/craftPage.ts` (677 Zeilen) wurde über Kommentare gesichtet, nicht vollständig gelesen.
- Ob Schattenrisse im aktuellen Stand tatsächlich erscheinen (sie setzen Rezepte mit unbekannten Stoffen voraus; bei 19 Riff-Rezepten gibt es wenige), wurde nicht im Spiel geprüft – es wurde nichts ausgeführt.

---

## 6. Progression: Werkzeugstufen, Verbesserungen, Wirtschaft

### Takeaway
Fortschritt läuft derzeit nur über wenige Schalter: eine Werkzeugstufe (Spitzhacke), ein Luft-Bonus (Lufttasche), drei Waffen, ein Hilfsmittel, zwei Werkplätze und die eine Schleuse. Verbesserungen, Währung, Händler und Verkaufen existieren nicht im Code; einzelne Haken dafür (Faktor, Flag) liegen aber schon in Daten und Verträgen.

### Cited Findings
- Werkzeugstufen: `miningPower` 0 (Hand) und 1 (Spitzhacke). Kacheln verlangen Power 0 oder 1; Power 1 nur für `brittle-limestone` (brüchige Kalkrippe) und `dead-coral` — [content/gegenstaende.json](content/gegenstaende.json), [content/kacheln.json](content/kacheln.json), [src/contracts/content.ts:70-71](src/contracts/content.ts)
- Luft: Basis 30 s, Warnung bei 8 s, Auffüllen 2 s; Lufttasche +15 s; Algensuppe +10 s für 300 s; Schwierigkeit „gentle“ ×1,5 — [content/spielwerte.json → `air`, `combat.difficulties`](content/spielwerte.json), [content/gegenstaende.json](content/gegenstaende.json), [src/core/players.ts:94-95](src/core/players.ts)
- Verbesserungen von Waffen: nur ein Zahlenwert `upgradeFactor: 1.25` mit Kommentar „Bis es sie im Spiel gibt, rechnet nur die Probe damit“; kein Item-Feld für Stufe, kein Befehl — [content/spielwerte.json → `combat.upgradeFactor`](content/spielwerte.json), [src/contracts/combat.ts:238-239](src/contracts/combat.ts), [tests/combat-balance.test.ts](tests/combat-balance.test.ts)
- Rastplatz-Ausbau („Einbau“ im Sinn von Ausbau): `RestPlaceState.isUpgraded` existiert und wirkt auf den Ruhe-Radius (5 → 15 Felder), wird beim Aufstellen aber immer `false` gesetzt; es gibt keinen Befehl, der es ändert — [src/contracts/placed.ts:49-54](src/contracts/placed.ts), [src/core/digging.ts:358](src/core/digging.ts), [src/core/strandings.ts:74](src/core/strandings.ts), [content/spielwerte.json → `combat.quietRadius`](content/spielwerte.json), [src/contracts/game.ts:24-84](src/contracts/game.ts)
- Pumpe: `PumpState` ist im Vertrag als aufstellbares Ding vorgesehen, es gibt aber kein Item dafür — [src/contracts/placed.ts:19-23](src/contracts/placed.ts), [content/gegenstaende.json](content/gegenstaende.json)
- Schwierigkeit je Spieler jederzeit umstellbar: Schaden ×0,5 / 1 / 1,5; Bündelverlust nichts / Gesammeltes / alles Material — [content/spielwerte.json → `combat.difficulties`](content/spielwerte.json), [src/core/commands.ts:44-45](src/core/commands.ts)
- Kampfwerte: Leben 100; Heilung im Hafen 4/s, am Rastplatz 20/s; Essen: 12 s Pause, 6 s Nachheilung, Tempo ×0,4 beim Essen; Schwachstelle ×1,5; höchstens 3 Angreifer zugleich — [content/spielwerte.json → `combat`](content/spielwerte.json)
- Zeit: Spieltag 720 s (12 Minuten), Start 16:30 Uhr (`startMinuteOfDay` 990), Schlafzeiten definiert — [content/spielwerte.json → `time`](content/spielwerte.json)
- Reichweiten: Abbauen/Benutzen 2 Felder, Bauen 6 — [content/spielwerte.json → `player`](content/spielwerte.json)
- Nachwachsen: Feld `regrowDays` existiert im Kachel-Schema und es gibt `src/core/regrowth.ts`, aber keine der 22 Kacheln setzt `regrowDays` — [src/contracts/content.ts:55-56](src/contracts/content.ts), Feldzählung über [content/kacheln.json](content/kacheln.json)
- Keine Währung, keine Händler, kein Kaufen/Verkaufen im Code: keine entsprechenden Befehle, Objektarten oder Items — [src/contracts/game.ts:24-84](src/contracts/game.ts), [src/contracts/content.ts:345-357](src/contracts/content.ts)
- In `content/spielwerte.json` steht nichts zu Inventargröße, Stapeln, Drop-Raten oder Preisen (Schlüssel nur `player`, `air`, `water`, `time`, `combat`) — [content/spielwerte.json](content/spielwerte.json)
- Keine Erfahrungspunkte/Stufen (per Design): „Man wird besser durch Ausrüstung, Orte, Menschen und Können“ — [SPIELBUCH.md:890](SPIELBUCH.md)
- Mengengerüst der Karte: 28 Treibholz, 16 Wrackblech, 14 Algenfelder; laut Materialtest reicht das für Schleuse, beide Werkplätze, Ausrüstung und Bauteile, auch für eine zweite Figur — [content/README.md:148-151](content/README.md), [content/karten/riff.json](content/karten/riff.json)

### Inferences
- Treibholz, Wrackblech und Segeltuch sind im aktuellen Stand endlich (nur feste Funde, kein Nachwachsen, kein Händler). Das begrenzt freies Bauen im Riff hart; das Spielbuch sieht dafür Nachwachsen (2–3 Tage), Händler und Mindestmengen vor.
- Die Progression pro Stufe (neue Hacke, neuer Luftvorrat, neue Waffen, Rüstungssatz, neuer Werkplatz) ist konzeptionell klar, im Code aber nur für Stufe 1 und dort ohne Verbesserungs-Ebene vorhanden.

### Gaps
- `tests/combat-balance.test.ts` wurde nicht gelesen; welche Vergleichswerte („zweite Verbesserung“, „Scharfer Krebs“) dort hart kodiert sind, ist nur aus `content/README.md:160-161` bekannt.

---

## 7. Geplant vs. umgesetzt (Items, Beute, Inventar, Craften, Ausrüstung, Handel, Sammeln)

### Takeaway
Die Dokumente planen ein Vielfaches des heutigen Inhalts (5 Stufen, rund 25 Materialien, ~15 Waffen, 4 Rüstungssätze, ~12 Gerichte, ~20 Möbel, Händler mit Währung, Angeln, Skizzenbuch, Erinnerungswand, Statistik). Umgesetzt ist der Riff-Prototyp samt Kampf gegen drei Tierarten, Truhen, Bauteilen und einer starken Taschen-/Craften-Oberfläche. Der jüngste Arbeitsstand ist Schritt 5b (F18 gemerged); F16 ist nur teilweise in den Inhalten angekommen, F19 (Kleidung) und F5 (Koop) stehen aus.

### Cited Findings
**Arbeitsstand / Meilensteine**
- Reihenfolge laut Plan: Schritt 5a (drei kleine Gegner) → 5b (Boss, Karte, F13–F19, M15–M25, K9–K14) → 6 Koop (F5, M5, M6, K4) → 7 Test zu zweit → danach Spielbuch Abschnitt 22 — [AUFGABEN.md:5-15](AUFGABEN.md)
- Letzter Commit ist der Merge von „f18-wiedersehen“ (PR #164) — `git log -1`
- Vorhandene Bild-/Klang-Ordner als Indiz für erledigte Arbeit: `docs/bilder/m18-tasche`, `m18-funde`, `m21-beute`, `f16-beute`, `m22-tasche-craften`, `m22-einbau`, `m23-neue-dinge`, `tasche-bilder`, `f17`, `f18`, `m19-bauen`, `m15-karte` u. a.; `docs/klang/m21-beute`, `m23-neue-dinge` — Verzeichnisliste [docs/bilder/](docs/bilder), [docs/klang/](docs/klang)
- Abgehakt (Auswahl): Craften mit Gruppen/Suche/Lieblingen/Fehlmengen/mehreren auf einmal; Tasche als Fenster, Schnellleiste; Beute sichtbar; ein Stück oder beide erkennbar; Rezept anheften, Punkt an Neuem; Essenswirkung mit Restzeit; Werte und Vergleich; Werkplätze im Fenster, Schattenrisse, ×1/×5/Max; Nähtisch, Wände, Tür, Geländer, Laterne, Wegzeichen; Truhe allein; drei Spielstände mit Export/Import; Karte mit Bündeln — [CHECKLISTE.md:9-25, 49-57, 75-80](CHECKLISTE.md)
- Offen (Auswahl): Ruderblatt als erste gefundene Waffe; „Musik aus“; alle vier Punkte „Vor dem großen Absenken“; beide Punkte „Kleidung“; „Figur und Ausrüstung in der Tasche, ‚Gebraucht für‘, Sortieren“; „Rund 21 Rezepte im Riff“; alle 10 Koop-Punkte; alle 6 Punkte „Mit dem Leben im Hafen“; alle 5 Punkte „Stufen 2 bis 4“; 5 von 6 Feinschliff-Punkten (inkl. Gamepad); englische Fassung — [CHECKLISTE.md:58-126](CHECKLISTE.md)

**F16 „Dinge aus Beute“ – teilweise**
- Geplant: Beute nach Tabelle, Hangklemme und Prallkeil im Kern mit Vorschau, Koop-Regel, Geschenk an geretteten Stellen — [AUFGABEN.md:181-187](AUFGABEN.md)
- Umgesetzt im Kern: Bonus-Regel, Koop-Preisregel, Geschenke, Mechanik für Klemme (`src/core/clamp.ts`) und Keil (`src/core/wedge.ts`, `WedgeState`), Vorschau (`GadgetPreview`), Ereignisse `clampSet`/`wedgeSet` — [src/core/stranded.ts](src/core/stranded.ts), [src/core/crafting.ts](src/core/crafting.ts), [src/core/gifts.ts](src/core/gifts.ts), [src/contracts/player.ts:165-172](src/contracts/player.ts), [src/contracts/events.ts:131-139](src/contracts/events.ts)
- Nicht in den Spielinhalten: `ledge-clamp` und `deflector-wedge` fehlen in `content/gegenstaende.json`, `content/rezepte.json` und `content/texte/gegenstaende.json`; sie existieren nur im Übungsraum und als Preise in `beute.json` — [content/gegenstaende.json](content/gegenstaende.json), [src/engine/practice/raum.json:158-159](src/engine/practice/raum.json), [content/beute.json → `prices`](content/beute.json)

**Geplante Items/Systeme, die es noch nicht gibt [PLAN]**
- Materialien je Stufe: Stufe 2 Riesentang, Leuchtalge, Harz, Moorholz, Schilfstroh; Stufe 3 Schwamm, Eisen, Kupferdraht, Tauwerk, Schiffsglas, Teer; Stufe 4 Perlmutt, Messing, Ziegel, Stoff, Uhrwerk, Papier; Stufe 5 geheim — [SPIELBUCH.md:303-309](SPIELBUCH.md)
- Beute bleibt bei fünf Arten (Panzersplitter, Schere, Sehne, Giftblase, Tinte) plus Bossstücke; 11 Tierarten in der Tabelle — [SPIELBUCH.md:317-343](SPIELBUCH.md)
- Regeln für Funde: jeder Stoff mindestens drei Verwendungen; Nachwachsen (Pflanzen 2 Tage, Vorkommen/Treibgut 3); Mindestmengen (Schleusenmaterial 3-fach, Ausrüstung 2-fach); mindestens fünf feste trockene Stellen je Stoff — [SPIELBUCH.md:363, 367-372](SPIELBUCH.md)
- Eigene Handgriffe beim Sammeln je Stufe (z. B. Segeltuch mit der Strömung abziehen); besseres Werkzeug löst mehrere Felder auf einmal — [SPIELBUCH.md:374-386](SPIELBUCH.md)
- Händler alle drei Tage am Hafen; Währung „Schleusengroschen“ (finden, mit Quests verdienen, Überzähliges tauschen); Preis: ein Stück = zwei gewöhnliche Stoffe oder zwei Groschen; führt Stoffe erst, wenn man sie selbst finden könnte — [SPIELBUCH.md:368, 803-805](SPIELBUCH.md)
- Werkplätze geplant: Hand, Werkbank, Esse (10 Kalk, 4 Wrackblech, 2 Harz), Küche, Nähtisch, Werkstatt (6 Eisen, 4 Moorholz); ausgebauter Rastplatz als mobiler Werkplatz — [SPIELBUCH.md:413-421](SPIELBUCH.md)
- Werkzeug geplant (15 Zeilen): u. a. Eisenhacke, Messinghacke, Tanglunge (70 s), Kupferhelm (95 s, Licht), Tiefenanzug (120 s), Flossen, Leuchtglas, Wurfhaken, Luftfass, Notluft, Schwamm — [SPIELBUCH.md:446-464](SPIELBUCH.md)
- Dinge aus Beute: Hangklemme, Prallkeil, Spuckbalg; weitere „vorgemerkt, noch nicht beauftragt“ (Tangschere, Blasenpfeife, Laternenmantel, Rückholleine, Federriemen, Nietenfänger, Dunkelschirm/Tintenfahne) — [SPIELBUCH.md:466-481](SPIELBUCH.md)
- Bauteile geplant (17 Zeilen): zusätzlich Treppe, Balken, Dachstück, Eisenwand, Ziegelwand, Fenster, ausgebauter Rastplatz, Luke, Pumpe, Schleusentor, Seilrutsche; zweite Welle: Rinne und Rohr — [SPIELBUCH.md:483-513](SPIELBUCH.md)
- Einrichtung geplant: rund 20 Möbelarten, „ein Andenken je Boss“, jedes Stück von mindestens einer Person gemocht und benutzbar — [SPIELBUCH.md:515-517](SPIELBUCH.md)
- Rüstung: vier Sätze zu je vier Teilen (Kopf, Brust, Beine, Füße; Schutz 10/15/30/40 % mit ganzem Satz), jedes Teil mit eigener Wirkung, **kein** Set-Bonus, Mischen erlaubt; sechs Plätze (dazu Luft, Licht); „So hat es Daniel am 31.12.2026 entschieden“ — [SPIELBUCH.md:519-546](SPIELBUCH.md); Aufgaben F19/M25/K14 — [AUFGABEN.md:207-215, 469-475, 572-578](AUFGABEN.md)
- Essen: 12 Gerichte geplant, immer nur eine Wirkung gleichzeitig, 5 Minuten; Zutaten aus Angeln, Harpune, Garten, Händler — [SPIELBUCH.md:548-573](SPIELBUCH.md)
- Waffen: 14 geplant (im Spiel: 3); 5 Waffen/Hilfsmittel werden gefunden statt gecraftet (u. a. Ruderblatt); Verbesserung zweimal je Waffe (Stufe 1: +25 % Schaden und spürbare Eigenschaft, kostet 3 Gebietsmaterial + 1 Beute; Stufe 2: eine von zwei Eigenschaften, umbaubar) — [SPIELBUCH.md:610-654](SPIELBUCH.md), [SPIELBUCH.md:345](SPIELBUCH.md)
- Zweites Hilfsmittel mit Taste X ab Stufe 2 — [SPIELBUCH.md:37, 612](SPIELBUCH.md), [CHECKLISTE.md:109](CHECKLISTE.md)
- Funde und Baupläne: mindestens vier seltene, schimmernde Vorkommen je Stufe; rund 15 Baupläne in der Welt, gelernt durch Zeichnen ins Skizzenbuch; „Jeder Fund klingt. Je seltener, desto länger“ — [SPIELBUCH.md:439-444](SPIELBUCH.md)
- Tasche/Truhe geplant über den Stand hinaus: sechs Plätze um die Figur; Stern zum Schützen; Umschalt-Klick; „In alle nahen Truhen einräumen“ ab der dritten Truhe; Verbesserungsstufen in der Wertetafel — [SPIELBUCH.md:392-409](SPIELBUCH.md)
- Koop-Item-Regeln: Zuwerfen bis 8 Felder (Danebengeworfenes bleibt liegen und geht nie verloren); Tasche/Ausrüstung je Spieler, Lager/Rezepte/Bossstücke gemeinsam; „Beute fällt für jeden einmal“; nichts lässt sich verdoppeln — [SPIELBUCH.md:952, 972](SPIELBUCH.md), [CHECKLISTE.md:83-94](CHECKLISTE.md)
- Sammeln/Erinnern: Skizzenbuch (Tiere mit Schwäche und Beute, Klick zum Rezept; Lexikon), Erinnerungswand (rund 60 mögliche Stücke, etwa 30 je Durchgang), Statistik und kleine Erfolge (nur im Spielstand, keine Prozente, keine Meldungen), Tonband — [SPIELBUCH.md:349, 1140-1163](SPIELBUCH.md), [CHECKLISTE.md:96-105, 128-132](CHECKLISTE.md)
- Zweite Welle (später, nicht gestrichen): Schnapsen, Garten, Musik selbst machen, **Museum**, **Tauchrekorde**, **Bergungen**, Rinne und Rohr, weitere Bewohner und Begebenheiten — [SPIELBUCH.md:1082-1096](SPIELBUCH.md)
- Nebenaktivitäten laut Konzept: Angeln, Hafen einrichten, Hafenstube, Kochen, Funk durchdrehen, Skizzenbuch, Schnapsen; im Prototyp davon nur ein versteckter Sender — [KONZEPT.md:62-74](KONZEPT.md)
- Bewusst ausgeschlossen: Hunger/Durst, Haltbarkeit, Taschenplatz-Rätsel, Zufallsbeute mit Farben, tägliche Aufgaben, Zeitdruck, Werbung, Käufe, XP/Level, Handschuhe/Gürtel/Ringe, Textchat, Handysteuerung, Zoom — [SPIELBUCH.md:1061-1063, 890, 533](SPIELBUCH.md), [CHECKLISTE.md:134-136](CHECKLISTE.md)
- Geplante Spielzeit: Hauptweg rund 7 Stunden, mit Nebenquests und Bossen rund 10 — [KONZEPT.md:99-101](KONZEPT.md)
- Kein Hinweis auf Steam, Electron, Tauri oder eine Desktop-Verpackung in Dokumenten, Code oder Konfiguration (Textsuche ohne Treffer); Ziel ist überall „PC-Spiel im Browser“ — [AGENTS.md:69-71](AGENTS.md), [KONZEPT.md:5](KONZEPT.md), [README.md:1-5](README.md)

**Offene Aufgaben in `AUFGABEN.md`, die Items/Beute/Inventar/Craften berühren**
- F16 (Rest: Klemme/Keil als Inhalt), F17 (laut Checkliste beide Teile erledigt), F19 Kleidung, F5 Koop (Truhen-Schutz, Zuwerfen, gleichzeitiges Greifen) — [AUFGABEN.md:181-231](AUFGABEN.md)
- M21 (Beute-Bild und -Bedienung), M22 (Tasche/Craften mit mehr Tiefe), M23 (Bilder neue Dinge, Symbole), M25 (Kleidung, sechs Plätze, „Schultern“ → „Brust“) — [AUFGABEN.md:439-475](AUFGABEN.md)
- K11 (Beute in Zahlen; Tests „nach der ersten Begegnung lässt sich etwas Neues bauen“, siebte Übungslage), K12 (rund 21 Rezepte, jedes neue Ding braucht einen Grund im Riff), K14 (Kleidung in Zahlen) — [AUFGABEN.md:548-578](AUFGABEN.md)
- Ohne Termin: Gamepad; Höhlen und Vorkommen aus dem Startwert der Welt — [AUFGABEN.md:589-592](AUFGABEN.md)

### Inferences
- Verhältnis geplant zu vorhanden (grob aus den Tabellen): Materialien rund 29 (24 Stoffe der Stufen 1–4 plus 5 Beutearten, ohne Stufe 5) zu 11, Waffen 14 zu 3, Werkplätze 6 zu 4 (inkl. Hand/Werkbank), Gerichte 12 zu 1, Rüstungsteile 16 zu 0, Möbel ~20 zu 2 (Truhe, Rastplatz).
- Was in Genre-Vergleichen als „fehlt“ auffallen würde, ist hier zu einem großen Teil schon geplant (Rüstung, Verbesserungen, Händler, Angeln, Kochen, Lexikon, Erfolge) – die echte Lücke liegt eher bei Dingen, die **weder umgesetzt noch geplant** sind: z. B. Steam-Verpackung/-Erfolge/-Cloud, Controller-Unterstützung als Priorität, Item-Lore/Lexikontexte je Item, Zerlegen/Recycling, Sammel-Sets mit Belohnung (bewusst vermieden), Wegwerfen im Einzelspiel, Transmog (teils über „eigene Kleidung zeigen“ abgedeckt), Modding.
- Mehrere Design-Positionen (keine Zufallsbeute, keine Seltenheit, keine Prozent-Vollständigkeit, kein Set-Bonus) sind bewusst gegen Genre-Standards gesetzt; Ideen von außen sollten daran gemessen werden, ob sie diese Linie ergänzen (z. B. schimmernde feste Vorkommen, Baupläne, Erinnerungswand) statt sie zu brechen.

### Gaps
- SPIELBUCH-Abschnitte 11 „Bosse“, 12 „Menschen“, 13 „Nebenquests“ sowie `STORY.md` und `SPIELBUCH-GEHEIM.md` wurden wegen Spoiler-Schutz nicht gelesen; dort können weitere geplante Items (Bossstücke, Questgegenstände, Andenken) stehen.
- Ob einzelne offene Checklisten-Punkte in Wahrheit schon gebaut, aber nicht abgehakt sind (wie bei Sortieren/„Gebraucht für“), wurde nur stichprobenartig geprüft.
- `AUFGABEN.md` hat keine Erledigt-Markierungen je Aufgabe; der Status wurde aus `CHECKLISTE.md`, Ordnernamen und dem letzten Commit erschlossen.

---

## 8. Technik-Fakten (relevant für späteren Steam-Release)

### Takeaway
Reines Browserspiel: TypeScript + Vite, Phaser 4 nur fürs Zeichnen (WebGL mit Canvas-Rückfall), gesamte Oberfläche als DOM/CSS darüber, Eingabe selbst gebaut (Tastatur/Maus, Touch ungepflegt, kein Gamepad). Alle Grafiken und Klänge entstehen aus Code, es gibt keine Asset-Dateien. Speichern lokal (IndexedDB + localStorage, 3 Plätze, Export/Import). Koop ist nur als Vertrag und Architektur vorbereitet, Server-Code fehlt. Nur Deutsch. Sehr hohe Testdichte.

### Cited Findings
- Abhängigkeiten: Laufzeit nur `phaser` 4.3.0; Dev: `typescript` 7.1.2, `vite` 8.4.6, `vitest` 5.1.2, `oxlint` 1.99.0, `fake-indexeddb` 6.2.9; Node ≥ 22.12; Version `0.1.0`, `private: true` — [package.json](package.json)
- Skripte: `dev`, `typecheck`, `build`, `preview`, `lint`, `test` — [package.json](package.json)
- Build: `base: "./"` (läuft lokal und unter `/tiefstand/` auf GitHub Pages), Ziel `es2023` — [vite.config.ts](vite.config.ts)
- Auslieferung: GitHub Actions „Prüfen“ (lint, test, build) und „Veröffentlichen“ nach GitHub Pages; spielbar unter `https://flaash88.github.io/tiefstand/` (Stand `main`) — [.github/workflows/pruefen.yml](.github/workflows/pruefen.yml), [.github/workflows/veroeffentlichen.yml](.github/workflows/veroeffentlichen.yml), [README.md:5](README.md)
- Architektur: `src/contracts` (Typen/Ereignisse), `src/core` (Spiellogik ohne Browser, Simulation in festen Schritten, deterministisch aus `seed` + `tick`), `src/engine` (Phaser, Laden), `src/ui`, `src/art`, `src/audio`, Inhalte als JSON in `content/` — [README.md:21-29, 51-58](README.md), [src/contracts/save.ts:96-106](src/contracts/save.ts)
- Rendering: `Phaser.AUTO`, `pixelArt: true`, `Scale.NONE` mit `zoom`; Gelände entsteht klein (bei Full HD 641 × 361) und wird per Shader ganzzahlig vergrößert; ohne WebGL alles in voller Größe; Malen in Web Workern — [src/engine/engine.ts:34-42](src/engine/engine.ts), [README.md „Landschaft“](README.md), [src/painter.worker.ts](src/painter.worker.ts)
- Auflösung/Skalierung: Richtgröße 1920 × 1080, muss bei 1366 × 768 und breiten Bildschirmen funktionieren; „Mehr Bildschirm heißt mehr Welt im Bild, nicht größere Pixel“; Ziel 60 fps auf normalem Laptop — [AGENTS.md:75-80](AGENTS.md)
- Oberfläche: DOM-Elemente in `<div id="ui">` über `<div id="game">`, eigene CSS-Dateien (`ui.css`, `pc.css`, `desk.css`, `chart.css`, `story.css`, `start.css`) — [index.html](index.html), Dateiliste [src/ui/](src/ui)
- Eingabe: Phaser-Eingabe komplett aus (`keyboard: false, mouse: false, touch: false, gamepad: false`); eigene Module `keyboard.ts`, `mouse.ts`, `touch.ts`, `stick.ts`; einheitlicher `InputFrame` („Maus, Tastatur, Daumenstick, Tasten liefern dasselbe Bild“); alles auch nur mit Tastatur bedienbar — [src/engine/engine.ts:42](src/engine/engine.ts), [src/contracts/input.ts:3-35](src/contracts/input.ts), [AGENTS.md:78](AGENTS.md)
- Gamepad: nicht vorhanden; geplant im Feinschliff / ohne Termin. Tastenbelegung ändern: offen — [CHECKLISTE.md:94, 122](CHECKLISTE.md), [AUFGABEN.md:591](AUFGABEN.md)
- Touch: vorhanden aus dem Prototyp, wird nicht mehr gebaut/geprüft/repariert; Handy ist seit 28.12.2026 kein Ziel — [AGENTS.md:69-73](AGENTS.md)
- Assets: keine Bild-, Ton- oder Schriftdateien im Quellcode (Dateisuche findet PNG/Medien nur unter `docs/`); Regel „Nur selbst erzeugt, durch Code im Repo. Keine fremden Assets“, einzige geplante Ausnahme KI-Sprachaufnahmen — Dateisuche, [AGENTS.md:82-85](AGENTS.md)
- Audio: WebAudio (`AudioContext`), eigener Synthesizer (`synth.ts`), Rendern im Worker, prozedurale Musik (`src/audio/music/`: Dirigent, Instrumente, Rhythmus, Fragmente), Lautstärkeregler; Stimmen bisher Text mit Funkgeräusch — [src/audio/index.ts:95, 227](src/audio/index.ts), [src/audio/synth.ts](src/audio/synth.ts), [src/audio/render.worker.ts](src/audio/render.worker.ts), [src/audio/music/](src/audio/music), [KONZEPT.md:109](KONZEPT.md)
- Speichern: automatisch alle 10 s bei Änderung und beim Verlassen; IndexedDB `tiefstand` (gepackt, mit Kopf je Stand) plus `localStorage` (`tiefstand.spielstand`, `.2`, `.3`); drei Plätze; unüberschreibbare Sicherung vor jeder Schleusenöffnung; Export/Import als Datei; Zwei-Reiter-Schutz; `SAVE_VERSION = 5` mit Migration alter Stände — [README.md „Speichern“](README.md), [src/engine/saveStore.ts](src/engine/saveStore.ts), [src/engine/saves.ts](src/engine/saves.ts), [src/contracts/save.ts:27-35, 132-139](src/contracts/save.ts)
- Geräte-Einstellungen liegen getrennt im `localStorage` (Sortierung, Lieblinge, Bildrate, Größe, Lautstärke) — [src/ui/bagPage.ts:34](src/ui/bagPage.ts), [src/ui/favourites.ts:3](src/ui/favourites.ts), [src/engine/display.ts:4](src/engine/display.ts)
- Kein Konto, kein Login, kein Tracking, auch nicht im Koop — [AGENTS.md:49-50](AGENTS.md)
- Koop: geplant für 2 Spieler (Code bis 4, `MAX_PLAYERS = 4`), Raumcode ohne Konto, dieselbe Simulation soll auf einem Node-Server in `server/` laufen, der Server entscheidet — [KONZEPT.md:76-85](KONZEPT.md), [AGENTS.md:54-60](AGENTS.md), [src/contracts/player.ts:11-12](src/contracts/player.ts)
- Koop-Umsetzungsstand: Es gibt nur `src/core/soloSession.ts`; kein `server/`-Ordner im Repo; `src/main.ts` erzeugt nur die Solo-Sitzung; keine Treffer für WebSocket/WebRTC im Quellcode; Verträge sind koop-fähig (`GameHandle.mode: "solo" | "coop"`, Spielerliste, `presence`, Zustimmung aller bei Unumkehrbarem) — Verzeichnisliste, [src/main.ts:7](src/main.ts), Textsuche in `src/`, [src/contracts/game.ts:120-141](src/contracts/game.ts), [src/contracts/player.ts:32-41](src/contracts/player.ts)
- Netzwerktechnik (WebSocket vs. WebRTC), Hosting und Spielersuche sind in den gelesenen Dokumenten nicht festgelegt; genannt wird nur „Server“ und „Raumcode“ — [AGENTS.md:58-60](AGENTS.md), [SPIELBUCH.md:965-970](SPIELBUCH.md)
- Sprache: nur Deutsch; Texte liegen als Daten in `content/texte/` (7 Dateien; `oberflaeche.json` mit 629 Zeichenketten in 33 Bereichen); Code-Bezeichner Englisch; Englisch als allerletzter Schritt geplant — [content/texte/](content/texte), Zählung über [content/texte/oberflaeche.json](content/texte/oberflaeche.json), [AGENTS.md:51](AGENTS.md), [SPIELBUCH.md:1080](SPIELBUCH.md)
- Tests: 211 Testdateien, rund 2.027 `it(`/`test(`-Fälle; 401 Nicht-Test-TS-Dateien mit rund 58.000 Zeilen; dazu Inhaltsprüfungen (`tests/content.test.ts`, `tests/content-format.ts`), Materialkette, Kampf-Balance, Riff-Durchlauf, ein Browser-Skript (`tests/prototyp_browser.py`) — Zählung per `find`/`grep`, [tests/](tests)
- Testhilfen im Spiel: `?kampf` (Übungsraum mit sechs Lagen), `?testkarte` (Welt in Endgröße 1248 × 330 Felder), `?tag=9|12|15` (Tageslänge), F3 Bildrate — [README.md „Karte“, „Tageslänge ausprobieren“](README.md), [src/engine/display.ts:4-5](src/engine/display.ts)
- Zugänglichkeit: Anzeigegröße klein/normal/groß vorhanden; Schriftgröße, Kontrast, Farbfehlsichtigkeit, Wackeln/Blitze aus, Untertitel für Geräusche, Tonregler-Set, Weiterschlagen durch Halten offen — [CHECKLISTE.md:115-122](CHECKLISTE.md)
- Offene Grundsatzfrage im Konzept: „Reicht Grafik und Musik aus Code für den Anspruch, oder braucht es einen Menschen dafür?“ — [KONZEPT.md:140-142](KONZEPT.md)

### Inferences
- Für Steam fehlt eine Desktop-Hülle (Electron/Tauri o. ä.) samt Steamworks-Anbindung (Erfolge, Cloud-Saves, Overlay, Rich Presence, ggf. Steam-Netzwerk/Einladungen statt Raumcode). Nichts davon ist begonnen oder dokumentiert.
- Speichern in IndexedDB/localStorage ist an den Browser-Ursprung gebunden; für Steam Cloud bräuchte es Dateispeicherung. Der vorhandene Datei-Export/-Import und das JSON-fähige `SaveGame` machen das leicht nachrüstbar.
- DOM-basierte UI und selbst gebaute Eingabe bedeuten: Controller-/Steam-Deck-Unterstützung muss von Grund auf ergänzt werden (inkl. Fokus-Navigation in Tasche/Craften; die vollständige Tastaturbedienung ist dafür eine gute Basis). Die Regel „mehr Bildschirm = mehr Welt, kein Zoom“ ist auf 1280 × 800 (Steam Deck) zu prüfen; getestet wird bisher 1366 × 768.
- Die Projektregel „keine fremden Assets, alles aus Code“ ist rechtlich bequem (keine Lizenzfragen), macht aber Store-Material (Capsule-Grafiken, Trailer) zu einer eigenen Aufgabe; ein Entwurfsvideo existiert (`docs/entwurf/eroeffnung/eroeffnung.mp4`).
- Nur-Deutsch ist für Steam der größte Reichweiten-Engpass; technisch ist die Übersetzung vorbereitet (Texte als Daten), organisatorisch bewusst ans Ende gelegt.
- Deterministische Simulation + Server-Autorität ist eine solide Basis für Koop; da der Server fehlt, ist Koop real noch 0 % umgesetzt, obwohl vieles „koop-fähig“ gedacht ist.

### Gaps
- `package-lock.json` wurde nicht auf transitive Abhängigkeiten/Lizenzen geprüft.
- Größe des fertigen Builds und Ladezeit sind unbekannt (nichts gebaut).
- Ob das Spiel offline als PWA läuft (Service Worker) wurde nicht gezielt gesucht; in `index.html` ist keiner eingebunden.
- Performance-Messwerte (fps) stehen nicht im Repo, nur das Ziel.

---

## 9. Übriger Bestand im Überblick (Welt, Gegner, Kampf, Bosse, Quests, NPCs, Audio, UI)

### Takeaway
Spielbar ist ein einzelnes handgebautes Gebiet (Riff, 104 × 39 Felder) mit einer Schleuse, einem Hafen, drei Gegnerarten, einem Boss, vier Quests, drei Stimmen und einem vollständigen Tag-Nacht-, Wasser-, Kampf-, Bau-, Karten- und Speichersystem. Von fünf geplanten Stufen existiert Stufe 1.

### Cited Findings
- Karte: genau eine Kartendatei `content/karten/riff.json` (`stage: 1`), 104 Spalten × 39 Reihen, 7 Kachelarten in der Legende, 31 Objekte: 1 spawn, 1 harbor, 12 prop (8 benutzbar), 1 radio, 1 bed, 1 sluice, 1 voice, 10 pickup, 3 stranded; keine `zones`, kein `wheel`-Objekt; `MORE_SECTIONS` ist leer — Strukturzählung [content/karten/riff.json](content/karten/riff.json), [src/engine/content.ts:32-33](src/engine/content.ts)
- Geplante Welt: 5 Stufen, jede nass und trocken (Riff/Kalkgebirge, Algenwald/Moor, Wrackfeld/Schrottwüste, Versunkener Ort/Ruinenstadt, Tiefer Graben/geheim); Endgröße der Testkarte 1248 × 330 Felder — [KONZEPT.md:87-97](KONZEPT.md), [README.md „Testkarte“](README.md)
- Kacheln: 22 Definitionen, davon 14 gebaute Varianten (Steg, Leiter, 2 Wände, Tür in 4 Kacheln, Geländer, Laterne, Wegzeichen in 4 Richtungen) — [content/kacheln.json](content/kacheln.json)
- Wasser: Pegel als Zahl, Absenken live über 20 s (`water.loweringSeconds`), Restseen, Schwall, Becken mit Handrad im Vertrag — [content/spielwerte.json → `water`](content/spielwerte.json), [README.md „Wie läuft ein Schritt?“](README.md), [src/contracts/content.ts:319-329](src/contracts/content.ts)
- Gegner: 3 Arten (`salt-crab`, `spitting-star`, `lime-urchin`) mit je einem Verhalten (`scuttle`, `cling`, `roll`), Leben 76/73/72, Kruste, Nass-Verhalten, Schwachstelle (`back`/`down`), 4 Wiedererkennungs-Merkmale je Art; retten statt töten möglich — [content/gegner.json](content/gegner.json), [src/contracts/combat.ts:144-191](src/contracts/combat.ts)
- Geplant: 11 Tierarten in der Beutetabelle plus eine, die nur Gestohlenes zurückgibt — [content/beute.json → `encounters`, `returnsStolenOnly`](content/beute.json)
- Kampf: leichter/schwerer Angriff (Halten), Ausweichen (3 Felder, 0,3 s, 0,8 s Pause), Schonfrist 0,6 s nach Treffer, Wasser als Kampfmittel (Eimer macht nass), Essen im Kampf mit Pause, drei Schwierigkeiten — [content/spielwerte.json → `combat`](content/spielwerte.json), [src/contracts/combat.ts:14-16, 213-264](src/contracts/combat.ts)
- Bosse: **1** definiert; Felder: `id`, `behavior`, `wakesWithin`, `wakeSeconds`, `openAfterAttacks`, `openSeconds`, `restSeconds`, `sharedHealthFactor`, `attacks` (4), `sections` (3), `rocks`, `fates` (`decision`, `slay`, `release` mit `effects`); kein `drops`-Feld — Strukturzählung [content/bosse.json](content/bosse.json)
- Quests: **4**, mit 2/2/3/2 Schritten; Felder `id`, `start`, `steps`; 4 Quest-Textsätze — Strukturzählung [content/quests.json](content/quests.json), [content/texte/quests.json](content/texte/quests.json)
- Entscheidungen: **3** (`id`, `options`) — Strukturzählung [content/entscheidungen.json](content/entscheidungen.json)
- Dialoge: **17** mit zusammen 36 Knoten; Funksprüche: **30**; Stimmen/NPCs mit Namen: **3** (`id`, `unknownName`, `name`); 1 Stimmen-Fundort auf der Karte — Strukturzählung [content/texte/dialoge.json](content/texte/dialoge.json), [content/texte/funk.json](content/texte/funk.json), [content/texte/stimmen.json](content/texte/stimmen.json), [content/karten/riff.json](content/karten/riff.json)
- NPC-Systeme (Einzug, Tagesablauf, Handwerk, Händler) sind geplant, nicht umgesetzt: „Nicht drin: … Einzug von Bewohnern, Stufe 2, Enden“ — [KONZEPT.md:117](KONZEPT.md), [SPIELBUCH.md:1070-1072](SPIELBUCH.md)
- Tageszeit und Schlafen: 12-Minuten-Tag, Bett und Rastplatz, Schlafen bis Morgen/Abend — [content/spielwerte.json → `time`](content/spielwerte.json), [src/contracts/game.ts:40-44](src/contracts/game.ts)
- Karte/Kompass: eigene Karte mit setzbaren Zeichen (Befehle `setMapSign`/`removeMapSign`), Kompass, Bündel auf der Karte — [src/contracts/game.ts:45-48](src/contracts/game.ts), [src/ui/chart.ts](src/ui/chart.ts), [src/ui/compass.ts](src/ui/compass.ts)
- Komfort: „Ich stecke fest“ (`unstick`), Gespräche/Funk nachlesen, Pause, Startbildschirm mit 3 Spielständen, Eröffnungsfilm, Lernhinweise — [src/contracts/game.ts:35-39](src/contracts/game.ts), [src/ui/readback.ts](src/ui/readback.ts), [src/ui/start.ts](src/ui/start.ts), [src/ui/opening/](src/ui/opening), [src/ui/lessons.ts](src/ui/lessons.ts)
- Bauen: Bauvorschau mit Ablehnungsgrund (8 Gründe), Halten baut weiter, Reichweite 6 Felder, geschützte Zonen — [src/contracts/player.ts:132-156](src/contracts/player.ts), [CHECKLISTE.md:50](CHECKLISTE.md)
- Klang: getrennte Module für Ambiente, Kampf, Boss, Beute, Hafen, Bewegung, Absenken, Eröffnung, Musik über den Tag — Dateiliste [src/audio/](src/audio)
- Figur: Zeichnung der eigenen Figur je Spielerplatz (`art.drawPlayer`), Auswahl/Anpassung der eigenen Figur ist geplant (Abschnitt 26 des Spielbuchs, M6) — [src/ui/bagPage.ts:144](src/ui/bagPage.ts), [AUFGABEN.md:305](AUFGABEN.md)

### Inferences
- Der Umfang entspricht einem polierten vertikalen Schnitt (laut Konzept 20–25 Minuten Prototyp plus Kampf-Erweiterung), nicht einem Early-Access-fähigen Inhaltspaket.
- Die Systeme sind breit und sauber, der Inhalt schmal: 1 Gebiet, 3 Gegner, 1 Boss, 29 Items, 19 Rezepte. Der Engpass für „Steam-Reife“ ist Inhalt (Stufen 2–5), Koop-Server, Lokalisierung und Plattform-Integration, weniger die Grundmechanik.

### Gaps
- Inhalte von Quests, Dialogen, Funk, Boss und Entscheidungen wurden absichtlich nicht gelesen; Aussagen dazu sind reine Struktur-/Zählangaben.
- Die zwölf `prop`-Objekte (Aussehen/Zweck) wurden nicht einzeln aufgelistet, um keine Story-Details zu verraten.
- Ob das Handrad-Becken (F18, laut Commit gemerged) schon als Kartenobjekt geplant platziert ist: In `riff.json` steht kein `wheel`; der Inhalt dazu (K13) scheint offen.
