# Tiefstand: Der Kern trägt, das Stundenziel nicht

**Kurzantwort:** Das Kampfsystem hält als Entwurf zusammen und ist sauber gebaut, ist bei Commit `2010739` aber ein Prototyp für genau drei Tiere auf der echten Karte, ohne erreichbaren Boss, ohne Verwendung für Beute und ohne wirksame Stärkekurve. Die Geschichte ist auf dem Papier sorgfältig angelegt; gebaut ist der erste von fünf Akten in Kurzfassung, von 21 geplanten Nebenquests stehen 2, von 14 Nebenaktivitäten 1. **„5 bis 10 Stunden“ passt nur als Länge des Hauptwegs.** Heute sind typisch 40 bis 45 Minuten spielbar, das Projekt rechnet selbst mit 7 Stunden Hauptweg und 10,4 Stunden mit Quests und Bossen, die Prüfung kommt für den vollen Plan auf 12 bis 15 Stunden im normalen Durchgang; vergleichbare Survival-Craft-Spiele liegen bei 20 Stunden und mehr. Empfohlen wird, die Zahl „5–10 h“ durch drei Zielwerte zu ersetzen: **Hauptweg 7–10 h, typischer Erstdurchgang 15–20 h, alles 25–30 h**. Die Oberfläche ist ungewöhnlich solide (3.284 Tests ohne Fehlschlag, kein JavaScript-Fehler in über 25 Sitzungen), hat aber drei nachgestellte Darstellungsfehler, alle bei 1280 Pixeln Breite oder der Anzeigegröße „Klein“. Für Steam fehlen vor allem Tastenbelegung, Gamepad, Einstellungen am Titelbildschirm, ein Absturzbildschirm und ein verständlicher Grund fürs Absenken in den ersten Minuten. An drei Stellen widerspricht die Beleglage bestehenden Festlegungen oder schärft sie: beim Stundenziel, bei „unter Wasser passiert nichts“ im heutigen Bau und bei KI-Texten ohne menschlichen Leser.

**Zur Methode und zur Spoilergrenze.** Kampf und Geschichte wurden aus Code, Daten und den Projektdokumenten gelesen und nachgerechnet, nicht gespielt. Die Oberfläche wurde am laufenden Produktions-Build geprüft (Headless-Chrome, acht Fenstergrößen); was dabei nur gelesen wurde, ist gekennzeichnet. Dieser Bericht enthält keine Handlungspunkte, keine Auflösungen, keine Bossnamen und keine Questlösungen. Story- und Bossprobleme stehen hier nur abstrakt und mit Nummer (S-01 bis S-20). Die konkreten Stellen und Änderungsvorschläge liegen in zwei getrennten Dateien, die **nur für Ferdl, Mira und Kodo** gedacht sind: `SPOILER_story.md` (gleiche S-Nummern) und `SPOILER_kampf.md`, beide unter `SPOILER-nur-fuer-agenten/`. Wer sich überraschen lassen will, öffnet sie nicht. Die Kennzeichnung im Text: **(a)** heute in Code oder Daten gebaut, **(b)** in den Repo-Dokumenten geplant, aber nicht gebaut, **(c)** weder gebaut noch geplant. Bewusste Projektentscheidungen gelten als Entscheidungen, nicht als Versäumnisse, und werden an der Beleglage gemessen. Items, Beute, Inventar, Item-Texte und der Weg zu Steam stehen im Vorbericht „Tiefstand Items Inventar Steam Ideen“ und werden hier nur dort aufgegriffen, wo sich der Stand geändert hat oder ein Befund weiter offen ist.

## Spielzeit: 5–10 Stunden decken nur den Hauptweg, der Plan liegt schon bei 12–15

### Vier Zahlen nebeneinander

| Messlatte | zügig | typisch | alles | Grundlage |
|---|---|---|---|---|
| **Heute gebaut** | rund 11 min | **rund 40–45 min** (davon Hauptweg 21) | rund 85 min | Schätzung der Prüfung aus `content/quests.json` (nur Struktur), `content/karten/riff.json`, `content/rezepte.json`; deckt sich mit dem Prototyp-Ziel „20 bis 25 Minuten“ in `KONZEPT.md:113`. Der Boss zählt nicht mit, er steht nicht auf der Karte |
| **Eigene Schätzung des Projekts, voller Plan** | – | Hauptweg **415 min (rund 7 h)**; mit allen Quests und Bossen **625 min (rund 10,4 h)** | „Nebenaktivitäten: so lange man mag“ | `SPIELBUCH.md:930-946`, gleichlautend `KONZEPT.md:101` |
| **Schätzung der Prüfung, voller Plan** | 5,5–7 h | **12–15 h** | 20–30 h | Projektzahlen plus Begebenheiten, Angeln, Kochen, Hafenstube, Bauen, zweite Welle; Papierrechnung, keine Messung |
| **Genre (Hauptweg / mit Extras)** | – | Survival-Craft durchweg ab 20 h Hauptweg, meist 35–75 h mit Extras | – | HowLongToBeat-Werte über DekuDeals, siehe unten |

Die Projektschätzung ist in sich ehrlich: Sie nennt sich selbst Schätzung, verschiebt die Messung auf den „roten Faden“ und legt fest, dass bei zu wenig Inhalt die Zeit kürzer wird und nicht der Weg länger (`SPIELBUCH.md:946`). Sie klammert aber alles aus, was das Spielbuch an Nebenaktivitäten, Begebenheiten, Bauen und Weiterspielen nach dem Ende vorsieht. Rechnet man das mit, landet ein normaler Durchgang bei 12 bis 15 Stunden. Eine Gegenprobe über den Tagestakt stützt die Größenordnung: Das Spielbuch sieht mindestens 40 geschriebene Pegeldienst-Abende vor, bei 12 Minuten je Spieltag sind das 8 Stunden.

**Die Unsicherheit liegt nach unten.** Die einzige Zahl mit Bezug zu Gebautem ist „20 bis 25 Minuten bis zur ersten Schleuse“. Für den Hauptweg von Stufe 1 setzt der Plan aber 60 Minuten an; die fehlenden 35 bis 40 Minuten müssen aus Dingen kommen, die es noch nicht gibt. Skaliert jede weitere Stufe ähnlich, endet der Hauptweg bei 4,5 bis 5,5 Stunden.

### Was die Vergleichsdaten sagen

Unter 28 verglichenen Titeln haben nur reine Erzählspiele und Dredge einen Hauptweg unter 15 Stunden. Die nächsten Verwandten: Dredge liegt bei 9,5 / 13 / 21 Stunden (Hauptweg / mit Extras / komplett) zum Listenpreis von 24,99 US-Dollar ([DekuDeals](https://www.dekudeals.com/items/dredge)), verkaufte über eine Million Stück ([Game Developer](https://gamedeveloper.com/business/dredge-smashes-internal-expectations-after-topping-1-million-sales)), und trotzdem nennt das Team die Länge als häufigste Beschwerde ([Boiling Steam](https://boilingsteam.com/interview-with-the-developers-of-dredge-black-salt-games-at-the-bitsummit-2023/)). Subnautica 2 startete im Mai 2026 für 29,99 Dollar mit 14 bis 20 Stunden laut Entwickler ([Wccftech](https://wccftech.com/subnautica-2-new-planet-systems-roadmap/amp/)); ein Teil der Käufer fand rund 20 Stunden zu wenig ([PC Gamer](https://www.pcgamer.com/au/games/survival-crafting/im-glad-they-didnt-release-subnautica-2-all-at-once-the-episodic-early-access-structure-has-me-even-more-excited-to-explore-this-alien-ocean/)). Dave the Diver kommt auf 25 / 34 / 52 Stunden für 19,99 Dollar ([DekuDeals](https://www.dekudeals.com/items/dave-the-diver)), Starbound auf 26 / 61 / 153,5 für 14,99 ([DekuDeals](https://www.dekudeals.com/items/starbound)), Core Keeper auf 39 / 51,5 / 124 für 19,99 ([DekuDeals](https://www.dekudeals.com/items/core-keeper)). Am kurzen Ende stehen zwei Unterwasser-Erzählspiele mit mäßigen Wertungen: Under The Waves (7,5 h Hauptweg, Metacritic 70) und Song of the Deep (7 h, Metacritic 71) ([DekuDeals](https://www.dekudeals.com/items/under-the-waves), [DekuDeals](https://www.dekudeals.com/items/song-of-the-deep)).

Chris Zukowski, der Steam-Daten für kleine Studios auswertet, zitiert eine Spieler-Skala, auf der 3 bis 15 Stunden als kurz gelten, und hält 15 bis 20 Stunden aufwärts für das, was Steam-Käufer erwarten ([How To Market A Game](https://howtomarketagame.com/2023/05/30/respect-players-time-by-making-longer-games/)). Teilt man Listenpreis durch Stunden mit Extras (eigene Rechnung der Recherche), liegen die meistverkauften Survival-Craft-Titel bei 0,16 bis 0,60 Dollar je Stunde; rund 1 Dollar je Stunde geht bei erzählgetragenen Spielen noch durch. Dredge (1,92) und Subnautica 2 im Early Access (1,71) sind die oberen Ausreißer, und genau sie bekamen Längenkritik. Für Tiefstand hieße das bei 14,99 bis 19,99 Dollar: **15 bis 20 Stunden mit Extras als Untergrenze**, wenn man bei rund einem Dollar je Stunde bleiben will.

Zwei Befunde ziehen in die andere Richtung und gehören dazu. Erstens hören auch in erfolgreichen Spielen viele früh auf: Der Median der Lebenszeit-Spielstunden unter den meistgespielten Titeln mit dem Etikett „Open World Survival Craft“ liegt bei etwa 5 Stunden ([GameDiscoverCo](https://newsletter.gamediscover.co/p/which-game-genres-get-the-most-playtime)). Die ersten Stunden sieht also fast jeder, das letzte Drittel wenige. Zweitens wird Streckung genauso bestraft wie Kürze: Bei Dave the Diver beschreiben Kritiker das Schlussdrittel als zäh, weil zu viel dazukommt ([Midlife Gamer Geek](https://midlifegamergeek.com/2024/11/08/video-game-review-dave-the-diver)), bei Pacific Drive stand Wiederholung in der Kritik ([Wikiwand](https://wikiwand.com/en/articles/Pacific_Drive_%28video_game%29)).

**Grenzen dieser Daten:** HowLongToBeat selbst ließ sich nicht abrufen; alle Stundenwerte stammen aus der Spiegelung auf DekuDeals (Stand November/Dezember 2026) und sind Community-Mediane. Die Preise sind aktuelle Listenpreise, nicht Startpreise, teils Konsolenpreise. Die Dollar-je-Stunde-Werte sind eigene Rechnung, keine veröffentlichte Regel. Spielzeit-Mediane je Einzeltitel auf Steam waren nicht zugänglich.

### Empfehlung und was sie für den Plan heißt

**Zielwerte: Hauptweg 7–10 h, typischer Erstdurchgang 15–20 h, alles 25–30 h.** Die Web-Recherche empfiehlt höher (Hauptweg 10–14 h, typisch 18–25 h). Hier wird bewusst darunter geblieben, aus drei Gründen: Der einzige gemessene Anker deutet eher auf einen kürzeren als längeren Hauptweg; Streckung des Hauptwegs ist der billigste und sichtbarste Weg zu schlechten Rezensionen; und handgebauter Inhalt ist teuer. Dredge brauchte vier Leute plus zwei Ton-Zulieferer und rund zwei Jahre für 13 Stunden ([Boiling Steam](https://boilingsteam.com/interview-with-the-developers-of-dredge-black-salt-games-at-the-bitsummit-2023/)), nach eigener Rechnung der Recherche etwa sieben Personenmonate je Spielstunde. Bei Tiefstand sind nicht die Agenten der Engpass, sondern Spieltest-Stunden eines einzelnen Menschen.

Daraus folgt für den Plan:

Das Ziel „5–10 h“ und die Regel „Aufwand ist kein Grund, etwas zu streichen“ (`SPIELBUCH.md:1184`) ziehen in verschiedene Richtungen, und die Regel hat bereits gewonnen: Der Plan, so wie er steht, ergibt 12 bis 15 Stunden, mit zweiter Welle 20 bis 30. Das ist nach der Beleglage die richtige Richtung. Die Zahl „5–10 h“ sollte deshalb aus `KONZEPT.md` verschwinden und durch die drei Werte ersetzt werden, sonst planen die Agenten gegen ein Ziel, das niemand mehr meint.

Die zweite Welle ist damit kein Zierrat, sondern der Teil, der den typischen Durchgang über 15 Stunden hebt. Der Hauptweg bleibt, wie er ist; die Projektregel „lieber kürzer als gestreckt“ ist richtig.

Nebenaktivitäten verlängern die Spielzeit nur für jene, die sie ohnehin suchen, solange ihr Ertrag fast nur Stimmung und Dekoration ist (`KONZEPT.md:64`: „nichts Wichtiges dahinter versteckt“). Dave the Divers Regisseur beschreibt das Gegenmodell: Jede Nebentätigkeit gibt der Kernschleife eine Option dazu ([Game Developer](https://gamedeveloper.com/design/dave-the-diver)).

Der Preis dieser Linie ist Produktionsmenge, nicht Planungsmenge. Gebaut sind rund 5 % eines typischen Durchgangs. Ob Tempo und Länge halten, zeigt erst der „rote Faden“, der als Schritt 5 hinter Koop und „Leben im Hafen“ liegt (`SPIELBUCH.md`, Abschnitt 22). Er gehört nach vorn.

Weil eine Rückgabe bis zur Zwei-Stunden-Marke möglich ist und ein abruptes Ende innerhalb dieses Fensters Rückgaben einlädt ([Game Developer](https://www.gamedeveloper.com/business/analysis-what-s-with-steam-refunds-and-short-games-)), müssen Anlass, erste Gefahr, erster Bau und das erste Absenken in den ersten 90 bis 120 Minuten liegen. Heute endet der Inhalt nach 40 bis 45 Minuten.

## Kampf: sauberer Kern für drei Tiere, ohne Boss, Beutezweck und Stärkekurve

### Was gebaut ist

**(a) Gebaut:** drei Waffen (Bootshaken, Salzhammer, Harpune), ein Hilfsmittel (Schöpfeimer), ein Essen; leichter Schlag durch Tippen, schwerer durch Halten; Ausweichsatz über 3 Felder mit 0,3 s Unverwundbarkeit und 0,8 s Pause; 0,6 s Schonfrist nach einem Treffer; Eingabepuffer 0,25 s (`content/gegenstaende.json`, `content/spielwerte.json`, `src/core/fighting.ts:37-39, 122-146`). Drei Tierarten mit je einem Angriffsmuster plus Nass-Variante und einer für einen Prototyp starken KI: Deckung suchen, lauern, fliehen, sich erholen (`content/gegner.json`, `src/core/hunting.ts`). Die Regel „Wasser gegen Kruste“ (Kruste halbiert Schaden, Nässe hält 15 s, Schwachstelle ×1,5) und „Retten statt Töten“ sind vollständig gebaut. Dazu ein Boss im Kern mit drei Abschnitten und vier Angriffstypen (`content/bosse.json`, nur Struktur gelesen).

**Was davon im echten Spiel ankommt:** Auf der Karte stehen genau **3 Tiere**, alle erst nach dem Öffnen der Schleuse; ein Boss-Objekt gibt es nicht (`content/karten/riff.json`; Zählung per Skript: 3 Gestrandete, 0 Bosse). Der Boss läuft nur im Entwickler-Raum `?kampf&arena`; die Aufgabe K9 (Arena auf der Karte, Rastplatz davor, Beute) ist offen (`AUFGABEN.md:533-538`). Ruderblatt mit Abfangen, Hangklemme und Prallkeil existieren als Kernlogik, aber nur im Übungsraum (`src/engine/practice/raum.json:112-125, 158-159`), nicht in `content/gegenstaende.json`.

**(b) Geplant, nicht gebaut:** 14 Waffen mit je zwei Verbesserungen, vier Rüstungssätze, 12 Gerichte, 12 Landarten über vier Stufen, 6 Unterwasser-Gefahren, ein Boss je Stufe in den Stufen 1 bis 4 (`SPIELBUCH.md:519-581, 621-683, 731-754`). **(c) Weder noch:** zweites Angriffsmuster je Art, Tag/Nacht-Unterschiede im Gegnerverhalten, Statuseffekte auf der Figur, Zielhilfe für Maus oder Gamepad, ein sichtbares Zeichen für Schwachstellentreffer, ein Kampf-Lehrstück im echten Spiel.

Der Plan veranschlagt Kampf mit rund 70 von 625 Minuten, also etwa 11 % (`SPIELBUCH.md:932-944`). `KONZEPT.md:39` verspricht dagegen „richtigen Kampf mit Waffen, Gegnern und einem Boss je Stufe“. Als Nebensache ist das Gebaute stimmig; als tragende Säule reicht es nicht. Das ist eine Gewichtungsfrage an den Projektinhaber, kein Fehler der Agenten.

### Balance in Zahlen

Die Werte sind konsistent, ohne grobe Ausreißer (eigene Rechnung der Prüfung aus `content/gegenstaende.json`, `content/gegner.json`, `content/spielwerte.json`).

| Größe | Wert | Einordnung |
|---|---|---|
| Schaden je Sekunde | Haken leicht **26,7**, Hammer leicht 24,4, Hammer schwer 25,0, Harpune leicht 13,6, Haken schwer 13,3, Harpune schwer 10,6 | Der leichte Haken hat den höchsten Schaden bei der größten Nahkampf-Reichweite. „Schwer = stärker“ gilt nur beim Hammer |
| Zeit bis besiegt (reine Schlagzeit) | 1,8 s bis 5,9 s mit dem Haken; Hammer schwer 4,8 s; Harpune durch Kruste 11,2 s | Keine Schadensschwämme, kein Ein-Schlag-Tod |
| Aushalten (100 Leben, Normal) | Krabbe 9, Seestern 10, Igel **8** Treffer; Gemütlich 15–20; Rau 5–7 | Spielbuch sagt „neun bis zehn“ (`SPIELBUCH.md:668`) |
| Gegnerdruck auf stehende Figur | 2,5 bis 4,6 Schaden/s | Rund ein Viertel des Zyklus ist der Gegner offen |
| Heilung im Feld | höchstens 2,1 Leben/s über das einzige Essen | Die Algensuppe braucht Salz, und Salz hat weiter keine Fundstelle (`content/README.md:154-155`); im normalen Spiel gibt es damit **keine Heilung unterwegs** |
| Schwierigkeit | ändert nur erlittenen Schaden (×0,5 / 1 / 1,5), Luft und Bündelregel | Gegnerleben, Ansagen, Tempo bleiben gleich (`src/core/fighter.ts:91-96`) |
| Boss | 400 Leben (zu zweit 640); Figur übersteht auf Normal 6 gewöhnliche oder 3 große Treffer | Rechnung: sauberer Durchlauf **40–70 s**, realistisch 2–3 min |

Drei Folgerungen. Der Hammer lebt nur vom schweren Schlag, und laut der projekteigenen Prüfregel ist Haken plus Wasser ihm immer überlegen (`tests/combat-balance.test.ts:118-158`). Die Harpune hat halben Schaden, unter zwei Feldern nochmals halb, und Beschuss aus sicherer Lage löst Deckung plus 10 % Erholung je Sekunde aus (`src/core/hunting.ts:15-41, 266-270`); außerhalb einer Art gibt es wenig Grund, sie zu ziehen. Und: Ein Treffer bricht die eigene Handlung nicht ab. Die gemessenen Übungslagen **ohne Ausweichen** gewinnen jede Lage mit 1 bis 4 Gegentreffern (`SPIELBUCH.md:689-696`, `tests/k8-bouts.test.ts:91-112`). Auf Normal ist Durchhauen damit mindestens so gut wie Ausweichen; das Kernversprechen „ansagen, ausweichen, bestrafen“ wird vom Zahlenwerk nicht erzwungen.

### Treffergefühl: die stärkste Seite

**(a)** Bildstillstand 0,05 s je Treffer, beim letzten doppelt; Bildzittern 0,2 s bei schweren Treffern; Rückstoß; Aufblitzen; Splitter je nach Panzerung; 26 Kampf-Klangereignisse, darunter ein Ton je Ansage; Lebensbalken mit Salzschicht für die Kruste; Kerze als Lebensanzeige; Randzeichen für Geschosse von außerhalb des Bildes (`src/engine/fight/FightLayer.ts:34-37, 298-322`, `src/audio/fight.ts`, `src/ui/lifebars.ts`, `src/engine/fight/IncomingLayer.ts`). Das ist für den Stand überdurchschnittlich. Der Verzicht auf Schadenszahlen ist eine bewusste Entscheidung (`SPIELBUCH.md:607`) und vertretbar: Hollow Knight zeigt nicht einmal Boss-Balken ([Destructoid](https://www.destructoid.com/hollow-knight-silksong-is-great-but-theres-one-issue-dating-back-to-the-original-they-really-should-have-addressed/)), ARC Raiders hat Balken und Zahlen wieder entfernt und zeigt den Zustand über Rauch, Funken und brechende Panzerung ([GamesRadar](https://www.gamesradar.com/games/battle-royale/arc-raiders-studio-founder-is-an-enemy-health-bar-hater-saying-they-turn-games-into-an-excel-sheet-and-immersion-is-better-than-answers-served-on-a-silver-platter)). Der Verzicht funktioniert also nur, wenn der Gegner seinen Zustand selbst zeigt.

Die Lücken: Leichte Treffer unterbrechen keinen Gegnerangriff und lassen den Gegner nur im Bild zucken. Ein Schwachstellentreffer hat kein eigenes Zeichen; das Ereignisfeld `weakSpot` wird in der Darstellung nicht ausgewertet (`src/engine/fight/FightLayer.ts:298`). Damit ist ausgerechnet der Bonus, auf dem das Beutesystem ruht, ohne Zahlen kaum wahrnehmbar. Ohnmacht ist ein Abblenden über eine Sekunde ohne eigene Inszenierung (`src/core/blackout.ts:10`). Zittern und Blitze lassen sich nur über die Systemeinstellung abschalten (`CHECKLISTE.md:119, 132`, als Feinschliff offen). Gehört wurde nichts; die Klangaussagen stammen aus dem Code.

### Konkrete Mängel und Widersprüche

| # | Befund | Beleg | Art |
|---|---|---|---|
| K-1 | Tierbeute (`shell-shard`, `crab-claw`, `venom-sac`) steckt in keinem Rezept; der Kettentest führt sie als begründete Ausnahmen | `content/rezepte.json`, `tests/crafting-chain.test.ts:17-21` | offen seit Vorbericht |
| K-2 | Boss nicht platziert; der Ausgang des Kampfs hat in den Daten leere Folgenlisten, also keine Belohnung | `content/karten/riff.json`, `content/bosse.json`, `AUFGABEN.md:533-538` | (b), K9 offen |
| K-3 | Bossdauer: Plan „rund 5 Minuten“, Rechnung 40–70 s | `SPIELBUCH.md:745` | Widerspruch Plan/Daten |
| K-4 | Eine Angriffskette des Bosses setzt zwei Treffer, weil der Folgetreffer nach 1,0 s kommt und die Schonfrist 0,6 s dauert: 53 von 100 Leben auf Normal, **79 auf Rau** | `content/bosse.json`, `src/core/fighting.ts:382` | Ausreißer |
| K-5 | Zwei der vier Boss-Angriffstypen lassen sich mit dem Ausweichsatz nicht verlässlich beantworten; einer ist genau so lang aktiv wie der Satz unverwundbar macht (18 Schritte) | `content/bosse.json`, `src/core/bosses.test.ts:130-150, 367-379` | Lesbarkeitsrisiko |
| K-6 | Der letzte Abschnitt kippt nach Rechnung abrupt von sehr schwer zu wehrlos | Details in `SPOILER_kampf.md` | Antiklimax |
| K-7 | `upgradeFactor` 1,25 rechnet nur in einem Test, nicht im Kern | `content/spielwerte.json`, `tests/combat-balance.test.ts:83` | toter Schalter |
| K-8 | Kleidung (4 Teile, zusammen 10 % Schutz) wird im Kern nicht gelesen; der neue Test prüft nur Preise | `content/kleidung.json`, `src/core/fighting.ts:378`, `tests/k14-clothing.test.ts` | neue Daten ohne Wirkung |
| K-9 | „Höchstens drei Angreifer“ zählt weltweit, nicht je Spieler | `src/core/hunting.ts:111-115` | Koop-Falle |
| K-10 | Koop: geplantes Aufhelfen (15 s) fehlt, Ohnmacht dauert fest 1 s; geplante +60 % Leben für kleine Gegner fehlen | `SPIELBUCH.md:955, 983`, `src/core/blackout.ts:10` | (b) |
| K-11 | Harpune „geht als einzige unter Wasser“, der Kern beendet im Wasser jede Handlung | `SPIELBUCH.md:629`, `src/core/fighting.ts:243` | (b), Teil 4b |
| K-12 | Gegner greifen niemanden an, dessen Brust unter Wasser ist, und gehen nie selbst hinein | `src/core/hunting.ts:61-66`, `src/core/paths.ts:43` | Wasser ist vollständige Schutzzone |
| K-13 | Kleinere Unstimmigkeiten: veraltete Eigenwerte im Übungsraum; `oar` gegen `oar-blade`; Verweise auf `iron`, `tendon`, `ink` | `src/engine/practice/raum.json`, `content/beute.json` | Pflege |

Am Kampf selbst hat sich seit dem Vorbericht nichts geändert: Zwischen Commit `3f25be1` und `2010739` liegt unter `src/core` kein Diff; neu sind Kleidungsdaten ohne Wirkung, mehr Segeltuch und Algenfaser und ein Musik-Schalter im Klang-Teil.

### Abgleich mit den recherchierten Richtwerten

| Kriterium | Tiefstand | Vergleichswert | Urteil |
|---|---|---|---|
| Gegnerarten | 3 gebaut; Plan 12 Landarten plus 6 Unterwasser-Gefahren | Hollow Knight: 164 gezählte Einträge ([Hollow Knight Wiki](https://www.hollowknight.wiki/w/Hunter%27s_Journal_(Hollow_Knight))) bei rund 27 h Hauptweg ([Twinfinite](https://twinfinite.net/?p=922036)), also etwa 6 je Stunde; Core Keeper 67 Gegner ([Core Keeper Wiki](https://core-keeper.fandom.com/wiki/Enemies)). Abgeleiteter Zielwert 25–40 Arten für 5–10 h | Plan mit 18 am unteren Rand. Der Nass/Trocken-Zustand je Art mildert das, ersetzt aber kein zweites Muster |
| Bosse | 1 gebaut, 4 im öffentlichen Plan | Dave the Diver 14 Bosse ([Dot Esports](https://dotesports.com/dave-the-diver/news/all-dave-the-diver-bosses-listed)) auf rund 25 h; abgeleitet 4–6 Pflichtbosse für 5–10 h | im Rahmen |
| Bossdauer | 40–70 s gerechnet, Plan 5 min | 2–6 min für Story-Bosse (Sekundärquelle: [Webiano](https://webiano.digital/knowledge-base/gaming/game-design/boss-fight/)) | Planzahl mit diesen Werten unerreichbar; 2–3 min wären für den ersten Boss in Ordnung |
| Ansagezeit | Kleine 0,5–0,7 s, Boss 0,7–1,1 s | Dark Souls 3: Signal plus Angriff nie unter 340 ms, bei einer Reaktionskette von rund 240 ms ([Game Developer](https://www.gamedeveloper.com/game-platforms/anatomy-of-an-enemy-attack-in-dark-souls-3)) | erfüllt, großzügig |
| Trefferpause | 3 Bilder je Treffer, 6 beim letzten, unabhängig von der Waffe | leicht 2–4, schwer 8–12, Schlusstreffer 12–20 Bilder (Faustregel-Quelle: [gamejuice](https://gamejuice.pages.dev/articles/hit-stop-frame-trick)) | leicht passt; Hammer und Schlusstreffer zu kurz, nicht nach Wucht gestaffelt |
| Schonfrist | 0,6 s | Terraria 0,67 s ([Terraria Wiki](https://terraria.wiki.gg/wiki/Invulnerability_frames)) | passt; Ausnahme K-4 |
| Ausweichen | 0,3 s unverwundbar | Dark Souls 3, mittlere Rolle: 433 ms ([Game Developer](https://www.gamedeveloper.com/game-platforms/anatomy-of-an-enemy-attack-in-dark-souls-3)) | unterer Rand |
| Koop-Skalierung | Boss ×1,6 zu zweit; Kleine ×1,0; Vertrag erlaubt 4 Spieler, Spielbuch nennt 2 (`src/contracts/player.ts:12`, `SPIELBUCH.md:950`) | Terraria Expert: ×1,35 zu zweit, ×2,63 zu viert ([Terraria Wiki](https://terraria.wiki.gg/wiki/Expert_Mode)); Valheim zählt nur Spieler in der Nähe ([Valheim Fandom](https://valheim.fandom.com/wiki/Enemies)) | steiler als Terraria, keine Kurve für 3–4 |
| Assistenz | 3 Stufen, jederzeit umstellbar | Hades: 20 % Schadensschutz plus 2 Punkte je Tod bis 80 % ([Inverse](https://inverse.com/gaming/hades-god-mode-interview)); Dead Cells: Regler für Gegnerschaden und -leben, Auto-Treffer ([Nintendo Life](https://www.nintendolife.com/news/2022/06/dead-cells-accessibility-focused-update-adds-assist-mode-difficult-options-and-more)) | Grundstufe erfüllt; keine Einzelregler, kein „Weiterschlagen durch Halten“ |
| Fernwaffe | Harpune Nischenwaffe | Dead Cells musste umbauen, weil Spieler nur noch Fernwaffen nutzten ([Game Developer](https://gamedeveloper.com/design/how-watching-people-play-i-dead-cells-i-incorrectly-influenced-its-designers)) | Gegenteil des bekannten Problems: hier dominiert der Haken |

Die abgeleiteten Zielwerte (Artenzahl, Bossminuten, Bildzahlen) sind **Startwerte zum Ausprobieren**, keine an Tiefstand geprüften Zahlen. Mehrere stammen aus Faustregel-Quellen.

### Kein Kampf unter Wasser: die Entscheidung hält, der heutige Zustand nicht

Die Web-Recherche nennt Kampf an Land und im Wasser das stärkste Unterscheidungsmerkmal. Das Projekt hat am 28.12.2026 das Gegenteil festgelegt: „Unter Wasser wird nicht gekämpft, aber man ist nicht hilflos“ (`SPIELBUCH.md:75-85`). Die Einschätzung hier fällt zugunsten der Projektentscheidung aus, mit einer Einschränkung.

Für die Entscheidung spricht, dass Unterwasserkampf genau die Stelle ist, an der Vergleichsspiele Kritik einstecken: Aquaria gilt im Kampf als am schwersten zu empfehlen ([Metroidvania Review](https://metroidvaniareview.com/aquaria/)), bei Song of the Deep nannte GamesRadar die Kämpfe überflüssig ([GamesRadar](https://gamesradar.com/song-of-the-deep-review)), Dave the Diver wird für schwer abzuwehrende Fische und eingeschränkte Zielwinkel kritisiert ([Push Square](https://pushsquare.com/reviews/ps5/dave-the-diver)). Dass die Recherche „Kampf im Wasser“ als Merkmal nennt, ist deren eigene Ableitung, keine Quelle. Das eigentliche Alleinstellungsmerkmal ist der **Pegel als Werkzeug**: Dasselbe Tier ist im Wasser überlegen und gestrandet verwundbar. Das steckt im Kern bereits (Nässe, Kruste, Retten) und kommt in keinem der verglichenen Spiele vor.

Die Einschränkung: Subnautica 2 zeigt, dass ein Teil der Spieler heftig reagiert, wenn es auf Gefahr keine Antwort gibt ([Notebookcheck](https://www.notebookcheck.net/Dev-says-go-play-Sons-of-the-Forest-to-Subnautica-2-players-furious-over-no-weapons.1303080.0.html)), und die Entwickler räumen ein, dass ein waffenloser Entwurf nur mit fairen, lesbaren Begegnungen funktioniert ([Kotaku](https://kotaku.com/subnautica-2-weapons-kill-fish-knife-weapons-updates-changes-unknown-worlds-2000697909)). Im heutigen Bau ist das Wasser aber nicht „unheimlich ohne Kampf“, sondern gefahrlos: Außer der Luft bedroht dort nichts, und im Landkampf ist jedes Becken eine sichere Zone (K-12). Vertreiben mit der Harpune, Licht, Jagen und die sechs Unterwasser-Gefahren, die Luft statt Leben kosten, sind erst für Teil 4b geplant. **Für ein Spiel, dessen halbe Prämisse Tauchen ist, kommt das zu spät.** Dieser Block sollte vor den Koop-Schritt, zusammen mit einem Ausweichen im Wasser; das Fehlen genau dessen ist der am klarsten belegte Mechanik-Vorwurf an Dave the Diver ([Backloggd, Spielermeinung](https://www.backloggd.com/u/isaiaheverin/review/894053)).

### Was der Kampf braucht, nach Dringlichkeit

**Zuerst (Riff fertig machen):** Beute einen Zweck geben, also Hangklemme und Prallkeil als Gegenstand mit Rezept ins echte Spiel und die erste Verbesserung verdrahten (K-1, K-7). Das Ruderblatt als Fund, damit es eine zweite Verteidigung neben dem Satz gibt. Salzfundstelle, damit Heilung existiert. Boss platzieren mit Belohnung, Rastplatz und Tipp nach drei Niederlagen (K-2), die Doppeltreffer-Kette entschärfen (K-4), die zwei satzfesten Angriffe im Bild klar kennzeichnen (K-5), und die Länge entscheiden: Leben und Fenster anheben oder die Planzahl auf 2 bis 3 Minuten senken (K-3). Dazu ein Test „Boss in Zielzeit mit einfachster Ausrüstung“, den K9 selbst fordert.

**Dann:** ein eigenes Zeichen und ein eigener Ton für Schwachstellentreffer; Trefferpause nach Wucht staffeln (Startwerte: Haken 3, Hammer 7–8, Schlusstreffer 10–12 Bilder); mehr Gegnerplätze im Riff in Lagen mit Höhe, Enge und zwei Arten zusammen, wie `SPIELBUCH.md:704` es selbst verlangt; Kleidung verdrahten (K-8); leichte Treffer sollen Kleine wenigstens kurz stocken lassen oder das Ausweichen muss sich lohnen, sonst bleibt Durchhauen die beste Taktik.

**Vor Koop:** Angreifergrenze je Spieler statt weltweit (K-9), Aufhelfen, Skalierung nach Spielern in der Nähe mit flacherer Kurve (Startwert ×1,35 für den zweiten Spieler), Entscheidung über 2 oder 4 Spieler.

**Vor Steam:** Gamepad mit Zielen über den rechten Stick, Umbelegen, „Weiterschlagen durch Halten“ (der Haken verlangt sonst gut zwei Klicks je Sekunde), Schalter für Zittern und Blitze, Schwierigkeit als Voreinstellung über einzeln stellbare Regler.

## Geschichte und Nebeninhalt: auf dem Papier stark, zu rund fünf Prozent gebaut

### Hauptgeschichte

**(b)** Fünf Akte, einer je Pegelstufe, je Stufe eine Hauptfigur mit eigener Haltung zum Absenken, jede Schleuse mit einer anderen Tätigkeit, eine Regel, dass alles für das Verständnis Nötige auf dem Hauptweg liegt, kein Zeitdruck (`KONZEPT.md:31-57, 89-95`, `SPIELBUCH.md:198-206, 824, 900, 1072`). **(a)** Gebaut sind 4 Quests mit 9 Schritten, davon 2 Hauptquests mit 4 Schritten; rund 1.500 Wörter Geschichtstext; 3 Entscheidungen in den Daten, von denen eine genau einen Funksatz und einen Gegenstandstext ändert und eine gar nichts.

Was hält: Die Prämisse (dieselbe Gegend erst tauchend, dann zu Fuß) ist mit der Geschichte verzahnt statt aufgesetzt. Die Fährtenregel verhindert, dass Wichtiges in Nebenquests verschwindet. Die vorhandenen Texte sind handwerklich gut: kurz, mit eigenem trockenem Witz, ohne Füllsätze, ohne einen einzigen Tippfehler in allen gelesenen Zeilen. Das ist der stärkste Einzelposten auf der Erzählseite.

Was nicht hält, steht in der Tabelle. Die Schwere ist Einschätzung der Prüfung; zu allen Punkten ab Stufe 2 ist sie eine Papierbewertung, weil es dort noch nichts zu spielen gibt.

| Nr. | Befund, spoilerfrei | Schwere |
|---|---|---|
| S-01 | Grund fürs Absenken in den ersten 15 Minuten: genannt, aber klein, spät und vom Hilfesuchenden selbst entwertet | hoch |
| S-02 | Der erste Pegeldienst kommt rund 75 Sekunden nach Spielbeginn, entgegen der geplanten Reihenfolge | mittel |
| S-03 | Der Antrieb ist in Stufe 1 bis 3 vom selben Typ; Dringlichkeit wird behauptet, nie gespürt | hoch |
| S-04 | Eine zentrale Auflösung ist nach Einschätzung der Prüfung früh erratbar | mittel |
| S-05 | Hohe Erklärlast und eine Liste von Vorbedingungen in Stufe 4 und 5 | hoch |
| S-06 | Märchenton im Alltag gegen Aktengenauigkeit im Hintergrund | mittel |
| S-07 | Die Spielfigur hat auf dem Hauptweg kein eigenes Wollen | mittel |
| S-08 | Einwände von Bewohnern gegen das Absenken lösen bis zum Schluss keine spielerische Weiche aus | mittel |
| S-09 | Gewichtung der Enden gegeneinander ist auf dem Papier nicht gelöst; das Team kennt das Risiko | mittel |
| S-10 | Unstimmigkeiten zwischen Dokumenten und Daten | niedrig bis mittel |
| S-11 | Die zwei gebauten Nebenquests haben keine eigene Tätigkeit | mittel (Prototyp) |
| S-12 | 21 Einmal-Mechaniken: sehr hoher Herstellungsaufwand je Spielminute | hoch |
| S-13 | Ein Drittel der Nebenquests gehört zur selben Rätselfamilie; keine nutzt Kampf oder Tauchen unter Luftdruck | mittel |
| S-14 | Ungleiche Verteilung der Quests auf Figuren und Stufen | niedrig |
| S-15 | Sieben Nebenaktivitäten sind bisher nur Namen | mittel |
| S-16 | Aktivitäten vorn gehäuft, hinten keine neuen | mittel |
| S-17 | Vom Projektinhaber gewünschte Aktivitäten: 1 von 12 gebaut, 6 in der zweiten Welle | Hinweis |
| S-18 | Weltgedächtnis und Vertrauen nur auf Papier; eine Textstelle verspricht Gedächtnis bereits | mittel |
| S-19 | Kein Stil- und Begriffsblatt; Regionalismen gegen die Sprechvorgabe Hochdeutsch | mittel |
| S-20 | Stufe 5 ist die längste Strecke ohne neues freiwilliges Tun | mittel |

Eigene Einschätzung dazu: S-03 und S-05 sind die beiden Punkte, an denen die Geschichte am ehesten scheitert. Drei Stufen lang dasselbe Motiv bei ausdrücklich verbotenem Zeitdruck ist die wahrscheinlichste Stelle für ein Durchhängen in der Spielmitte; und die Menge dessen, was die letzten beiden Stufen erklären müssen, ist hoch für die dort geplanten 85 bis 90 Minuten. S-04 ist weniger schlimm, als es klingt: Riskant wird es nur, wenn das Spiel die Antwort später als Überraschung inszeniert. S-08 ist als Thema gewollt und kann so bleiben, wenn der Text es trägt.

### Die ersten 15 Minuten: warum senke ich das Meer?

Der Projektinhaber hat nach seinem Test vermerkt, dass ihm der Grund nicht klar wurde (`KONZEPT.md:119`); die Aufgabe M9 sollte das beheben (`AUFGABEN.md:320-328`). Der Stand ist nachgebessert, aber nicht behoben.

**(a) Was heute passiert:** Die Eröffnung (rund 48 Sekunden, 79 Wörter, überspringbar) baut nur das Rätsel auf und erwähnt weder Schleusen noch einen Auftrag. Die Quest heißt vom ersten Moment an „Die Schleuse reparieren“, bevor der Spieler weiß, was eine Schleuse hier tut. Erst am Funkgerät fällt der Grund, und zwar als Rettung eines einzelnen Mannes, der im selben Atemzug sagt: „Schwimmen? Könnt ich.“ Danach stehen Ziel, Grund und Ort dreifach in der Oberfläche (Aufgabenkasten, Pausenmenü, Karte); das wurde am laufenden Bau bestätigt. Der größere Zusammenhang hängt an zwei Gegenständen im Haus, zu denen kein Questschritt führt. Der Preis des Absenkens steht erst im Bestätigungsfenster. Warum man nicht einfach hintaucht, beantwortet nichts; der Mann ist vor dem Absenken kein Ort in der Welt (`content/karten/riff.json`).

Die beiden Prüfstränge urteilen hier verschieden. Die Oberflächenprüfung hält die Anzeige für ausreichend, die Storyprüfung unterscheidet zwischen Verstehen und Einverständnis. Die zweite Lesart ist die zutreffende: Die M9-Probe („ein Satz, warum“) würde der Stand bestehen, aber ein neuer Spieler hört, dass ein Meer unumkehrbar gesenkt werden soll, damit jemand nicht nass wird. Für die Figur ist der Satz stimmig, für die Motivation ist er schädlich.

**(b) Geplant und offen:** „Eddas Becken“ (in Minute 5 bis 8 selbst ein kleines Becken leeren) und die künftige Wasserlinie in Welt und Karte (`CHECKLISTE.md:61-66`, `AUFGABEN.md:563-570`). **(c)** Der Wunsch, die Eröffnung vollständig neu zu machen, steht nicht im Repo; M20 beschreibt noch den Nachbau der alten Vorlage.

Die Recherche stützt die Richtung: Outer Wilds setzt auf sichtbare Ereignisse als Haken, geschriebener Text ist der schwächere ([Game Developer](https://gamedeveloper.com/business/explaining-the-value-of-show-don-t-tell-storytelling-in-i-outer-wilds-i-)). Die mittlere Demo-Sitzung dauert 14 Minuten ([How To Market A Game](https://howtomarketagame.com/2022/10/26/what-is-a-good-median-play-time-for-a-demo-benchmark/)); die erste Viertelstunde ist also die Demo. Der Anlass sollte vor dem Ende des ersten Tauchgangs **zu sehen** sein: etwas oder jemand, den man sieht, aber nicht erreicht. Dazu kommt ein Uhrenfehler (W1): Das Spiel beginnt um 16:30 bei 30 Sekunden je Spielstunde, der Pegeldienst um 19 Uhr fällt damit in die zweite Spielminute, vor den ersten Tauchgang (`content/spielwerte.json`, `SPIELBUCH.md:1062-1067`).

### Nebenquests

**(b)** 21 Quests, 17 je Durchgang, mit einer harten Regel: keine Sammelaufträge, kein reines Hin und Zurück, jede Quest mit einer Tätigkeit, die in keiner anderen vorkommt (`SPIELBUCH.md:818-848`). Geplanter Gesamtansatz 170 Minuten. **(a)** Gebaut sind 2 Quests mit 5 Schritten; beide bestehen aus Hingehen, Benutzen, Warten. Scheitern kann keine.

Die Regel entspricht dem, was gute Nebenquests ausmacht. CD Projekt Red arbeitete bei The Witcher 3 nach dem Grundsatz „We don't do fetch quests“ ([GamesRadar](https://www.gamesradar.com/games/the-witcher/the-witcher-4s-narrative-lead-is-holding-onto-some-of-his-earliest-witcher-3-feedback-for-the-rpgs-sequel-we-dont-do-fetch-quests)) und behandelt die Geschichte selbst als Belohnung ([Game Informer](https://www.gameinformer.com/b/features/archive/2017/02/09/side-quest-syndrome-designing-the-road-less-travelled.aspx)). Die Anzahl passt ebenfalls: Für 18 bis 25 Stunden leitet die Recherche 15 bis 25 Nebenquests ab.

Der Einwand gilt dem Preis (S-12). 21 Quests bedeuten rund 20 einmalige Sondermechaniken für zusammen 170 Minuten, im Schnitt acht Minuten Nutzung je System, jedes mit eigener Steuerung, Rückmeldung, Koop-Fassung, Nass/Trocken-Fassung und Tests. Das Spielbuch sieht für den Fall, dass nichts Eigenes einfällt, nur den Umbau vor, kein Streichen. Zukowski berichtet aus eigener Erfahrung, dass Spieler ein Rätsel, an dem er wochenlang gebaut hatte, in etwa fünf Minuten lösten ([How To Market A Game](https://howtomarketagame.com/2023/05/30/respect-players-time-by-making-longer-games/)). Dazu kommt S-13: Keine einzige Nebenquest fordert Kampf, Verteidigung, Jagd oder Erkundung unter Luftdruck, obwohl das die Kernsysteme sind. Und die Belohnungen sind fast nur kosmetisch und sozial; die Recherche nennt Werkzeuge, die die Bewegung ändern, und dauerhafte Veränderungen am Ort als die Belohnungen, die in diesem Genre zählen. Ersteres fehlt im Plan.

Ehrliche Einordnung zum Wunsch „Nebenmissionen, bei denen man wirklich etwas tut“: Im Plan ist er stark verankert, im Spiel steht er bei null.

### Nebenaktivitäten, Bewohner, Welt

**Nebenaktivitäten (b):** 14 Aktivitäten (Angeln, Funk durchdrehen, Skizzenbuch, Schnapsen, Garten, Kochen, Hafenstube, Hafen einrichten, Musik, Tauchrekorde, Bergungen, Museum, Knoten, Kirtag), 36 handgeschriebene Begebenheiten, 6 seltene Ereignisse (`SPIELBUCH.md:856-883, 1134-1147`). **(a)** Gebaut ist ein versteckter Funksender mit 8 Nachrichten. Für Angeln, Hafenstube, Kochen als Tätigkeit, Skizzenbuch, Schnapsen, Tonband, Wetter und Vertrauen gibt es in `src` keinen Code. Sieben Aktivitäten sind bisher eine Tabellenzeile (S-15). Die Recherche setzt die Tragfähigkeit eines 18-bis-25-Stunden-Spiels bei vier bis sechs Aktivitäten an (eigene Schätzung der Recherche) und verweist auf Dredge, das bei Varianten einer einzigen Tätigkeitsfamilie bleibt. Bei Dave the Diver sind zu viele und erzwungene Minispiele ein wiederkehrender Kritikpunkt ([Game8](https://game8.co/articles/reviews/898)). **14 sind nach dieser Beleglage eher zu viele als zu wenige**; entscheidend ist, dass die ersten vier oder fünf echte Abläufe bekommen, bevor weitere Namen dazukommen. Die Hafenstube ist die originellste Idee und zugleich eine reine Inhaltsmaschine: Jede Wiederholung eines Tischgesprächs entwertet sie.

**Bewohner (b):** 4 Hauptfiguren und 8 „Gerufene“ (4 je Durchgang) mit Tagesablauf, fünfstufigem Vertrauen und je eigener Quest; dazu ein Weltgedächtnis (`SPIELBUCH.md:758-803, 1112-1132`). Geplante Textmenge: rund 880 Figurenzeilen. **(a)** Im Spiel steht eine Figur an einer Stelle; Vertrauen, Tagesablauf und Gedächtnis haben keinen Code. Eine Textstelle behauptet bereits, dass sich jemand etwas merkt, ohne dass etwas gespeichert wird (S-18). Die Größenordnung ist vertretbar: Dredges gesamter Text umfasst 30.000 bis 35.000 Wörter ([Boiling Steam](https://boilingsteam.com/interview-with-the-developers-of-dredge-black-salt-games-at-the-bitsummit-2023/)). Das billigste Mittel für Lebendigkeit sind zustandsabhängige Bemerkungen zum letzten Absenken und zu Mitgebrachtem; das passt zum geplanten Weltgedächtnis und braucht kein weiteres System.

**Welt (b):** rund 1200 × 300 Felder, 35 besondere Orte (`SPIELBUCH.md:155, 222`). **(a)** 104 × 39 Felder, gut 1 % der Fläche; sechs von sieben geplanten Riff-Orten, davon drei ohne eine einzige Zeile Text. Die Füllung zwischen den besonderen Orten (Höhlen und Vorkommen aus dem Startwert der Welt) ist „vorgemerkt, noch ohne Termin“ (`AUFGABEN.md:589-592`). Ohne sie sind sieben Orte je Stufe auf etwa der 18-fachen Fläche des heutigen Riffs dünn.

### KI-Texte, Stimmen und der Wunsch, nicht gespoilert zu werden

Drei Agenten schreiben, prüfen sich gegenseitig und halten eine Spoilerregel ein (`AGENTS.md`, Regeln 3, 6, 7, 9). Es gibt Tonregeln, aber kein Stilblatt, kein Glossar und keine automatische Prüfung auf Zeilenlänge oder Sprachregeln (S-19). Die erste Regelverletzung ist schon da: Die Oberfläche schreibt „Stufe“, obwohl nur der Pegeldienst das Wort benutzen soll (`content/texte/oberflaeche.json:328` gegen `SPIELBUCH.md:914`).

Die Beleglage zum Risiko ist deutlich. Eine Auswertung von 508.192 englischen Steam-Rezensionen fand 63,7 % der Rezensionen, die generative KI erwähnen, negativ; als Hauptvorwürfe nennt sie lieblos wirkende Inhalte, roboterhafte Stimmen und Fehler, die auf fehlendes Korrekturlesen deuten ([Inven Global](https://www.invenglobal.com/articles/30476/lazy-and-soulless-northeastern-study-finds-steam-players-recommend-generative-ai-games-less); die Studie wurde nur über Presseberichte gelesen). Die Fälle vom Herbst 2026 haben dieselbe Ursache: Bei Crusader Kings III ließ der Leiter nach eigener Aussage zu viele KI-Fragmente durch ([TechSpot](https://www.techspot.com/community/topics/crusader-kings-iii-director-apologizes-for-below-standard-ai-writing-in-his-games-dlc.299763/)), bei Suzerain wurde die vorgesehene menschliche Gegenlesung nicht durchgehend angewandt ([GamingOnLinux](https://www.gamingonlinux.com/2026/12/after-complaints-about-ai-the-game-director-for-suzerain-apologises-and-confirms-its-use/)).

**Hier liegt ein echter Zielkonflikt.** Der Projektinhaber will die Geschichte nicht kennen und zugleich, dass sie „sitzt“. Die Qualitätssicherung der Handlung ab Stufe 2 liegt damit vollständig bei den Agenten und bei weiteren KI-Prüfungen. Das Prüfsystem ist gut gegen Fehler und schwach gegen Mittelmaß, und keine der belegten Pannen wurde von einer KI-Gegenprüfung verhindert; in allen Fällen fehlte ein Mensch. Nach der Beleglage braucht jede ausgelieferte Zeile einen menschlichen Leser vor der Veröffentlichung. Wenn das nicht der Projektinhaber sein soll, dann eine zweite Person. Sein eigener erster Durchgang bleibt als Blindtest wertvoll, ersetzt das aber nicht, weil er nur einmal möglich ist und erst am Ende käme.

Zwei Stilentscheidungen sind offen und nirgends festgehalten. Erstens der Beschluss „es sprechen nur die Figuren, einen Erzähler gibt es nicht“ (`SPIELBUCH.md:1040-1054`): 24 von 36 Dialogknoten sind heute sprecherloser Erzähltext, darunter die tragenden Sätze der Prämisse. Sie bleiben entweder stumm oder müssen in Figurenrede umgeschrieben werden. Zweitens die Sprache: Die Texte sind hörbar österreichisch gefärbt („Kübel“, „in die Früh“, „schaust aus“), die Stimmen sollen Hochdeutsch sprechen. Das kann als Hochlautung mit österreichischem Wortschatz funktionieren, ist aber eine Regieentscheidung. Außerdem sind Funkzeilen bis 106 und Dialogzeilen bis 155 Zeichen lang; Untertitel-Richtwerte liegen bei etwa 38 bis 40 Zeichen je Zeile und zwei Zeilen ([Game Developer](https://www.gamedeveloper.com/audio/how-to-do-subtitles-well-basics-and-good-practices)).

## Oberfläche: drei nachgestellte Fehler, alle bei 1280 Pixeln oder „Klein“

### Test- und Build-Ergebnis

`npm ci`: 45 Pakete, 0 Schwachstellen. `npx tsc --noEmit` und der Kern-Typcheck: ohne Fehler. `npx vitest run`: **213 Testdateien, 3.284 Tests, 0 Fehlschläge, 213 s**. `npx vite build`: erfolgreich in 0,98 s, eine Warnung (ein Chunk über 2.000 kB); das Paket ist 2,8 MB groß und enthält keine Bild-, Ton- oder Schriftdateien. In über 25 Sitzungen und acht Fenstergrößen: 0 JavaScript-Fehler, 0 fehlgeschlagene Anfragen, kein Text außerhalb des Bildes, kein roher Textschlüssel, kein Tastendruck, der aus einem Textfeld ins Spiel durchschlägt.

**Am laufenden Spiel geprüft:** Startbildschirm, Eröffnung, Anfangsbereich bis Funkkontakt, Steg, erster Tauchgang bis zur Ohnmacht, Übungsraum `?kampf`, Tasche, Craften, Truhe, Karte, Pausenmenü, Speichern und Laden mit absichtlich beschädigten Ständen; Auflösungen 1280×800, 1366×768, 1920×1080, 2560×1080 sowie Zoom 125 % und 150 %. **Nur aus dem Code gelesen:** Schleusenfenster, Boss-Balken, Schlafansicht, Funkfenster mit Skala, HUD während des Absenkens. **Nicht getestet:** echte Grafikkarte, Steam-Deck-Hardware, Firefox und Safari, Ton (der Lauf war stumm), Koop (existiert nicht), die öffentliche Fassung auf GitHub Pages.

**Leistungswerte gelten nur für Software-Rendering** (SwiftShader, 2 Kerne) und sind nicht auf echte Hardware übertragbar: bei 1920×1080 im Mittel 32 bis 39 ms je Bild (rund 24 bis 33 Bilder je Sekunde), längstes Bild 117 ms beim Öffnen der Karte; neues Spiel bis zur sichtbaren Welt 3,9 s. Der Speicher lag bei 222 bis 290 MB ohne stetiges Wachstum über 2,5 Minuten.

### Die drei echten Fehler

**UI-01: Der Funkkasten überdeckt die Materialleiste bei 1280 Pixeln Breite.** Mit neun oder mehr Materialsorten bricht die Leiste oben rechts auf drei Zeilen um; der Funkkasten liegt dann über den linken Chips der dritten Zeile (gemessene Überdeckung 136 × 24 px). Bei 1366 px tritt es nicht auf. Ursache: Die Leiste wächst ohne Obergrenze (`src/ui/hud.ts:85-96, 134-143`). Behebung: Funkkasten an der Chip-Kante begrenzen oder die Chips auf zwei Zeilen deckeln.

**UI-02: Das Aktionsschild links der Schnellleiste schneidet „Schlagen“ zu „Schlag…“ ab**, sobald das Fenster höchstens 1340 px breit ist, also auf dem Steam Deck und bei 720p, dauerhaft mit jeder Waffe in der Hand. Ursache: feste Breite von 142 px plus Auslassungspunkte (`src/ui/pc.css:186, 203-205`). Behebung: Schildbreite nach Inhalt.

**UI-03: „Größe der Anzeige: Klein“ verkleinert alles außer der Pixelschrift.** Bei Zoom 0,875 rastet die Schrift wieder auf zwei Gerätepixel ein (27,43 px statt 24 px), während Fächer und Rahmen schrumpfen. Mengenzahlen verdecken die Symbole fast ganz, „Abbauen“ wird zu „Abbau…“. Ursache: die Rundungsregel der Pixelschrift (`src/ui/size.ts`). Behebung: Zähler bei Zoom unter 1 in der normalen Schrift setzen oder eine kleinere Schriftstufe erlauben. Betrifft vermutlich nur Bildschirme ohne Skalierung.

Alle drei hängen an festen Pixelbreiten im unteren Auflösungsbereich. 1280×800 ist die Auflösung des Steam Deck; entwickelt und geprüft wurde bisher auf 1366×768 und 1920×1080. Ein kleiner Bildschirmtest (drei Auflösungen, fünf Fenster, Prüfung auf Überdeckung und abgeschnittenen Text) hätte alle drei gefangen. Den gibt es nicht: 47 von 93 UI-Modulen haben keine eigene Testdatei, darunter alle großen Fenster (UI-32).

### Die wichtigsten Schwächen

| Nr. | Schwäche | Beleg | Behebung |
|---|---|---|---|
| UI-05 | Ein Gespräch lässt sich nicht pausieren: Esc wird geschluckt, der Menüknopf ist ausgeblendet, die Uhr läuft weiter (17:00 → 17:20 in 8 s) | `src/ui/dialog.ts:20`, `src/ui/ui.css:448` | Esc im Gespräch öffnet das Pausenmenü |
| UI-07 | Startbildschirm ohne Einstellungen, Credits, Versionsnummer, „Beenden“; Lautstärke erst im laufenden Spiel, obwohl am Titel Musik spielt | `src/ui/start.ts:49`, `package.json` (0.1.0) | Einstellungen an den Titel |
| UI-08 | Schalter „Musik aus“ fehlt, obwohl das Sollbild ihn zeigt und der Klang-Teil ihn anbietet | `docs/bilder/m17-schalter/aus-1366.webp`, `src/audio/volume.ts:48-53`, `src/ui/volume.ts` | Knopf anbinden |
| UI-04 | Mengenzahlen verdecken schon bei „Normal“ etwa das halbe Symbol in der Schnellleiste | `src/ui/pc.css:60` | Zähler kleiner |
| UI-20 | Die Materialleiste zeigt dauerhaft jede besessene Sorte; mit jeder Stufe länger, Wurzel von UI-01 | `src/ui/hud.ts:85-96` | nur zuletzt Verändertes oder Angeheftetes zeigen |
| UI-09 | Pausenseite rollt ohne erkennbaren Hinweis; bei 1280×720 und „Groß“ liegt „Vollbild“ unter dem Rand | `src/ui/ui.css:474` | Verlauf oder Pfeil am Rand |
| UI-12 | Die Fließtext-Schrift wird nicht mitgeliefert; je System eine andere Laufweite, Auslöser für Abschneider wie UI-02 | `src/ui/ui.css:17, 28, 37` | eine Textschrift bündeln |
| UI-24 | Tasten nicht umbelegbar; Abfragen über rund zehn Dateien verstreut, Anzeigenamen getrennt davon | `src/ui/keyboard.ts:6-17`, `src/ui/desk.ts`, `src/ui/chart.ts` u. a. | eine zentrale Tabelle Aktion → Taste → Anzeigename |
| UI-25 | Gamepad abgeschaltet und nirgends vorbereitet | `src/engine/engine.ts:41-42`, `AUFGABEN.md:589-592` | Eingabeschicht, siehe Prüfliste |
| UI-26 | Kein globaler Fehlerfänger, kein Absturzbildschirm, keine Behandlung eines verlorenen Grafikkontexts | `src/main.ts`, kein `window.onerror` in `src/` | Hinweisbildschirm mit „Spielstand mitnehmen“ und „Neu laden“ |

Kleinere, belegte Punkte: uneinheitliche Schließen-Taste in der Anzeige (Tasche „C“, Truhe „Esc“, Karte „M“, obwohl Esc alle schließt); Tasche, Craften und Truhe halten die Welt bewusst nicht an (UI-06); die Seite „Steuerung“ verschweigt rund zehn Tasten (UI-21); F schaltet das Vollbild um und liegt neben E, R und D (UI-31); nach Rückkehr des Fokus läuft das Spiel ohne Zutun weiter (UI-17); der Aufwach-Satz nach der Ohnmacht steht nur Sekunden und sagt nicht, was liegen blieb (UI-18); der Pixelschrift fehlen Zeichen wie `' " & ’ —`, die man in Truhennamen tippen kann (UI-11); unter 1080×610 bricht das Layout (UI-16); Touch-Code wird mitgebaut, obwohl die Checkliste Handysteuerung ausschließt (UI-33); ein Rechtsklick mit einem Bauteil in der Hand löst auf einem Gegenstand dessen Gespräch aus statt zu bauen, im Test mehrfach ungewollt passiert.

### Was solide ist

**Speichern und Laden ist der stärkste Teil des Projekts.** Drei Plätze, Autosave alle 10 Sekunden und beim Verlassen, doppelte Ablage, Rückfragen vor Löschen, Neuanfang und Import. Ein Stand aus einer älteren Fassung lädt ohne Meldung, ein zu neuer und ein beschädigter Stand bekommen verständliche Meldungen, und der kaputte Stand wird nicht still überschrieben. Zerstört man eine der beiden Ablagen, lädt das Spiel unauffällig aus der anderen. Verweigert der Browser das Speichern, warnt das Spiel im Bild und bietet sofort den Datei-Export an. All das wurde nachgestellt.

**Tastaturbedienung:** Startbildschirm, Pausenmenü, Tasche, Craften, Truhe, Karte und Gespräche laufen vollständig ohne Maus, mit sichtbarem Fokusring und Fokusfalle; alle Abfragen gehen über `event.code`, sind also vom Tastaturlayout unabhängig. Das ist der Grund, warum der Weg zum Gamepad kürzer ist als bei einer mausgebundenen Oberfläche: Es fehlt die Eingabeschicht, nicht die Navigation.

**Außerdem sauber:** auf den dunklen Fenstern keine Textstelle unter dem Kontrast 4,5:1 (3:1 bei großer Schrift) gemessen; 2560×1080 ohne Streckung; das Spiel startet auch ohne WebGL über den Canvas-Weg; ARIA-Rollen und benannte Knöpfe durchgängig; keine TODO- oder FIXME-Kommentare; die Checkliste stimmt in den geprüften Punkten mit dem Bau überein, bis auf zwei Pflegefehler (UI-36, UI-08).

## Alles Übrige: Prüfliste gegen ein fertiges Steam-Spiel

Die Einstufung **Muss / Soll / Kür** ist das Urteil der Prüfer für eine Steam-Veröffentlichung eines kleinen 2D-Spiels. Sie ist aus den Quellen abgeleitet, aber nicht selbst belegt. Valves Seiten wurden aus gespeicherten Kopien gelesen (Kompatibilitätsseite vom 27.10.2026) und sind vor einer Einreichung neu zu prüfen.

| Baustein | Stand | Beleg | Maßstab | Rang |
|---|---|---|---|---|
| **Titel, Pause, Rückfragen** | vorhanden | `src/ui/start.ts`, `src/ui/pause.ts` | – | – |
| **Einstellungen** | teilweise: Schwierigkeit, 4 Lautstärkeregler, Anzeigegröße, Vollbild; nur im Spiel | `src/ui/volume.ts:9`, UI-07 | Erreichbar aus Hauptmenü und Pause; Auflösung, Fenstermodus, Bildratenbegrenzung ([PC Gamer](https://www.pcgamer.com/the-features-pc-gamers-wantan-open-letter-to-developers-and-gamers/)) | Muss |
| **Fenstermodus, V-Sync, Mindestgröße** | fehlt (c) | `src/ui/fullscreen.ts`, UI-16 | wie oben | Muss |
| **Tastenbelegung** | fehlt, geplant (b) als M5 am Koop-Schritt | `CHECKLISTE.md:94`, UI-24; `SPIELBUCH.md:49` verspricht „jede Taste ist umlegbar“ | Fehlendes Umbelegen führt zu langen Beschwerdefäden ([Steam-Diskussion, Spielermeinung](https://steamcommunity.com/app/1154810/discussions/0/3058492406522604330)) | Muss; vom Koop-Schritt lösen |
| **Gamepad** | fehlt, vorgemerkt ohne Termin (b) | `src/engine/engine.ts:42` | Für „Verifiziert“: Standardbelegung erreicht alles, Glyphen folgen dem Gerät, Bildschirmtastatur für Textfelder ([Steamworks](https://partner.steamgames.com/doc/steamhardware/compat)) | Muss für Deck, sonst Soll |
| **Schriftgröße** | kleinste Schrift 10 px (Tastenschilder), Fließtext 12–14 px | Messung bei 1280×800 | Deck: mindestens 9 px, empfohlen 12 ([Steamworks](https://partner.steamgames.com/doc/steamhardware/compat)); Microsoft nennt 18 px bei 1080p am PC ([XAG 101](https://learn.microsoft.com/xbox/accessibility/xbox-accessibility-guidelines/101)) | Minimum erfüllt; Tastenschilder auf 12 px: Soll |
| **Barrierefreiheit** | teilweise: 3 Anzeigegrößen, Bewegungsreduktion nur über das System, ARIA, Tastatur | `src/ui/size.ts:7-13`, `src/engine/fight/FightLayer.ts:121-122` | Die vier häufigsten Klagen: Umbelegen, Textgröße, Farbabhängigkeit, Untertitel ([Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/basic/)) | Muss: Schalter für Zittern und Blitze, Halten statt Klicken |
| **Steam-Etiketten zur Barrierefreiheit** | nichts erklärt; nach Einschätzung der Prüfer heute belegbar: „Adjustable Difficulty“, „Keyboard Only Option“; nahe dran: „Custom Volume Controls“, „Playable at Your Own Pace“ | Einstellungen und Tastaturlauf, nachgestellt | Etiketten sind freiwillig, selbst erklärt und im Shop durchsuchbar ([Steamworks](https://partner.steamgames.com/doc/accessibility_features)). „Save Anytime“ verlangt automatisches **und** händisches Speichern in getrennten Plätzen | Soll; händisches Speichern ist eine Entscheidung |
| **Untertitel und Funk** | Text steht immer dabei, mit unsichtbarem Volltext für Vorleseprogramme; keine Optionen für Größe oder Hintergrund; Zeilen bis 155 Zeichen; Stimmen noch Text mit Funkgeräusch | `content/texte/stimmen.json`, `KONZEPT.md:109` | etwa 38 Zeichen je Zeile, zwei Zeilen, Sprechername, Größenoption ([Game Developer](https://www.gamedeveloper.com/audio/how-to-do-subtitles-well-basics-and-good-practices)) | Muss: Längenprüfung in der Textkette; Soll: Optionen |
| **Funk-Regie** | 7 von 30 Funksprüchen hängen an erneutem Benutzen des Geräts, darunter der einzige Hinweis auf den Preis; Nachlesen vorhanden; Tonband geplant; Vorrangregeln nicht belegt | `SPIELBUCH.md:1160-1165`, `CHECKLISTE.md:55` | Subnautica 2: automatisch startende, sich wiederholende Sprachzeilen stören Spannung und Entdecken ([PC Gamer](https://www.pcgamer.com/uk/games/survival-crafting/subnautica-2-could-become-a-chilling-horror-game-if-only-it-would-shut-up/)) | Soll: Warteschlange mit Vorrang, nie zwei Stimmen zugleich, nie in Gefahr |
| **Einstieg** | vorhanden: Tastenhinweise erst bei Zögern, je Handgriff einmal; Aufgabe und Kompass ab der ersten Sekunde | `src/ui/lessons.ts:3-21` | Core Keeper wird für den sanften Einstieg gelobt ([Shacknews](https://shacknews.com/article/141134/core-keeper-review)) | erfüllt |
| **Grund fürs Absenken** | teilweise, siehe S-01; Becken und Wasserlinie geplant (b); neue Eröffnung nicht im Repo (c) | `CHECKLISTE.md:61-66` | Ziel und Anlass binnen Minuten im Spiel, nicht im Text | **Muss, höchste Dringlichkeit** |
| **Karte und Navigation** | vorhanden: Karte zeichnet sich selbst, 6 eigene Zeichen, Wasserstände, Kompass mit Schritten und „hinauf/hinunter“, abschaltbar | `src/ui/chart.ts`, `src/ui/compass.ts` | Subnautica-Spieler bemängeln Marker ohne Entfernung und Tiefe ([Straight Dope](https://boards.straightdope.com/t/subnautica/807227?page=7)) | erfüllt und besser als die Vorbilder; künftige Wasserlinie: Soll |
| **Tonmischung** | über 60 vertonte Spielereignisse, alles zur Laufzeit erzeugt; keine Klänge für Überfahren, Klick, Fenster, Ablehnung; 4 statt der geplanten 5 Regler; Lautheit nicht gemessen | `src/audio/index.ts`, `src/contracts/modules.ts:111-133` | −24 LUFS für Wohnzimmer, −18 für Tragbares, Spitze höchstens −1 dBTP ([Audiokinetic](https://audiokinetic.com/ko/blog/mastering-a-game-with-wwise-part1)) | Muss: Lautheit einmal messen; Soll: Ton für „geht nicht“, eigener Stimmenregler |
| **Speichern** | vorhanden und vorbildlich; kein händisches Speichern (bewusst), keine Bestätigung „jetzt gespeichert“ beim Beenden; Export unverschlüsselt (UI-34) | `src/main.ts:24, 113`, `src/ui/saves.ts` | Steam Cloud braucht echte Dateien; gerätespezifische Einstellungen nicht synchronisieren ([Steamworks](https://partner.steamgames.com/doc/steamdeck/recommendations)) | Muss für Steam: Dateischicht (siehe Vorbericht) |
| **Fehlerbehandlung** | teilweise: Speicherfehler vorbildlich, sonst kein Fänger (UI-26) | `src/main.ts` | Phaser stellt einen verlorenen Kontext seit 3.80 wieder her ([Phaser-Änderungsprotokoll](https://cdn.jsdelivr.net/npm/phaser@4.1.0/changelog/v3/3.80/WebGLContextRestore.md)), das Spiel muss dabei pausieren und Eigenes neu aufbauen; Rezensionen kommen zum Start und werden selten korrigiert ([Game Developer](https://www.gamedeveloper.com/programming/8-tips-for-a-smooth-launch-to-your-indie-game)) | Muss |
| **Koop-Oberfläche** | fehlt vollständig, geplant (b) mit F5 | `CHECKLISTE.md:83-94`; kein `server/` | Subnautica 2 startete ohne Wiederbeleben ([PC Gamer](https://www.pcgamer.com/au/games/survival-crafting/subnautica-2-multiplayer/)) und lieferte es samt Sprachchat und Emotes nach ([Shacknews](https://www.shacknews.com/article/150401/subnautica-2-buddy-system-update-12-multiplayer)) | Muss zum Koop-Start: Namensschild, Partner auf Karte und Kompass, Aufhelfen mit Zeit und Richtung, sauberes Trennen |
| **Sprache** | nur Deutsch; Datumsformat fest `de-AT` („Jänner“); Sätze teils aus Teilen zusammengesetzt (UI-28, UI-30) | `src/ui/saves.ts:21` | kurze Oberflächentexte können sich in der Übersetzung verdoppeln bis verdreifachen ([W3C](https://www.w3.org/International/articles/article-text-size/index.en)) | Muss für Steam, siehe Vorbericht |
| **Credits, Version, Beenden** | fehlt, nicht geplant (c) | UI-07 | Versionsnummer am Titel und in Protokollen | Muss für eine Hülle |
| **Erfolge, Statistik** | fehlt, geplant (b) | `SPIELBUCH.md:1167-1172` | – | Soll |
| **Feinschliff-Details** | vorhanden: „Ich stecke fest“, Bildraten-Anzeige, Spielstand-Bild mit Kerben am Titel, Fundmeldungen, Ablehnungsgrund am Blickpunkt. Fehlt: Text an den drei freien Riff-Orten, eigene Inszenierung der Ohnmacht | `src/ui/stuck.ts`, `content/karten/riff.json` | Kleine reaktive Details werden von Presse und Spielern gezielt hervorgehoben ([Game Developer](https://gamedeveloper.com/design/deep-dive-strange-horticulture)) | Soll |
| **Spieltests mit Fremden** | nicht belegt (c) | – | Nach fünf Testern bestätigt man vor allem Muster der ersten vier ([GDC 2026](https://media.gdcvault.com/gdc2026/Slides/Cronin_Brian_PlaytestingProcessForUltraSmallTeams.pdf)) | Muss vor einer Demo |

Nicht als Lücke zählen die bewusst ausgeschlossenen Dinge: Hunger, Haltbarkeit, begrenzte Tasche, Schadenszahlen, Zoom, Textchat.

## Nächste Schritte und offene Entscheidungen

### Was aus dem Vorbericht weiter offen ist

Von den neun „sofort zu beheben“-Befunden des Vorberichts ist bei Commit `2010739` **keiner vollständig geschlossen**. Die Befunde 1 bis 6 und 9 wurden für diesen Bericht erneut gegen die Dateien geprüft, 7 und 8 stammen aus den Prüfnotizen. (1) Tierbeute steckt in keinem Rezept. (2) Hangklemme, Prallkeil und Ruderblatt fehlen in `content/gegenstaende.json`. (3) Salz hat keine Fundstelle; im Materialtest wird es von Hand zugeteilt. (4) `content/beute.json` wird nicht geladen (`src/engine/content.ts:1-14`). (5) `regrowDays` ist in keiner Kachel gesetzt; gemildert wurde nur die Menge (Segeltuch auf der Karte von 10 auf 20, Algen geben zwei Fasern). (6) Die Regel „jeder Stoff mindestens drei Verwendungen“ wird in `content/rezepte.json` weiter verfehlt: Korallenbruch 1, Salz 1, Segeltuch 2, Beute 0. (7) `upgradeFactor` rechnet weiter nur im Test, und mit der Kleidung ist ein weiterer Datensatz ohne Wirkung im Kern dazugekommen. (8) Die Checkliste führt vorhandene Taschenfunktionen weiter als offen (UI-36). (9) Der Kettentest kennt die Beutelücke, führt sie aber als begründete Ausnahme statt als Fehler (`tests/crafting-chain.test.ts:17-21`). Das Wort „Steam“ kommt in Dokumenten, Code und Daten des Repos weiterhin nicht vor; die Agenten planen also noch für ein reines Browserspiel.

### Empfohlene Reihenfolge

1. **Kleine Fehler sofort:** UI-01 bis UI-03, UI-05 (Esc im Gespräch), UI-08 (Musik aus); dazu ein Bildschirmtest bei 1280×800, 1366×768 und 1920×1080 in der Testkette. Textfehler W1 (Uhrzeit des ersten Pegeldiensts), die Frequenz-Aussage der Eröffnung gegen die drehbare Skala, „Stufe“ in der Oberfläche.
2. **Beute-Schleife schließen** wie im Vorbericht beschrieben, samt Salzfundstelle; die Ausnahmen im Kettentest streichen.
3. **Die ersten 15 Minuten:** neue Eröffnung, „Eddas Becken“, sichtbarer Anlass vor dem ersten Tauchgang (S-01, S-02). Das ist zugleich die künftige Demo.
4. **Riff-Kampf fertig:** Boss auf die Karte mit Belohnung und Zeittest, Ruderblatt, Kleidung und Verbesserung verdrahten, Schwachstellen-Zeichen, mehr Gegnerplätze.
5. **Roter Faden vorziehen:** die Hauptgeschichte aller Stufen grob begehbar, mit Zeitmessung, vor dem Koop-Schritt. Die Agenten arbeiten dabei `SPOILER_story.md` ab. Erst danach steht fest, ob 7 Stunden Hauptweg stimmen.
6. **Eingabeschicht:** zentrale Tastentabelle, dann Umbelegen, dann Gamepad mit wechselnden Tastenschildern.
7. **Steam-Grundausstattung:** Einstellungen, Version, Credits und Beenden am Titel; Fenstermodi; globaler Fehlerfänger; Textschrift bündeln; Schalter für Zittern und Blitze; Steam als Ziel in `KONZEPT.md` und `AGENTS.md`.
8. **Textkette:** Stilblatt mit Glossar und erlaubten Regionalismen, automatische Prüfung auf Zeilenlänge und Sprachregeln, ein menschlicher Leser.
9. **Unter Wasser:** Vertreiben, Licht, Jagen und die Unterwasser-Gefahren aus Teil 4b vorziehen, mit Ausweichen im Wasser.
10. **Koop** mit Aufhelfen, Skalierung nach Nähe, Angreifergrenze je Spieler und der Koop-Oberfläche.
11. **Fünf fremde Erstspieler** je Runde, stumm beobachtet, die ersten 30 Minuten; spätestens vor einer öffentlichen Demo.

### Offene Entscheidungen für den Projektinhaber

1. **Stundenziel:** „5–10 h“ durch Hauptweg 7–10 h, typisch 15–20 h, alles 25–30 h ersetzen?
2. **Zweite Welle:** Teil der Erstveröffentlichung oder Nachlieferung? Ohne sie bleibt der typische Durchgang bei 12 bis 15 Stunden.
3. **Gewicht des Kampfs:** Nebensache mit 11 % der Spielzeit, wie der Plan rechnet, oder tragende Säule, wie `KONZEPT.md` formuliert? Davon hängen Artenzahl und Gegnerdichte ab.
4. **Unter Wasser:** Bleibt es bei „kein Kampf“, und kommen die Unterwasser-Gefahren dafür früher?
5. **Reihenfolge:** roter Faden vor Koop?
6. **Menschlicher Leser:** Wer liest die versiegelten Teile der Geschichte, wenn nicht der Projektinhaber?
7. **Nebenquests:** 21 Einmal-Mechaniken wie geplant, oder einige zu Mechanik-Familien bündeln und zwei bis drei Quests ergänzen, die Kampf oder Tauchen nutzen?
8. **Nebenaktivitäten:** Dürfen sie spürbaren Nutzen für die Kernschleife abwerfen, entgegen „nichts Wichtiges dahinter versteckt“? Und: erst vier bis fünf ausbauen, bevor weitere dazukommen?
9. **Erzähltext:** umschreiben in Figurenrede oder stumm lassen? Österreichischer Wortschatz bei hochdeutscher Aussprache: ja oder nein?
10. **Händisches Speichern** zusätzlich zum automatischen, für das Steam-Etikett „Save Anytime“?
11. **Pause im Solo-Spiel:** Sollen Tasche, Craften, Truhe und Gespräche die Welt anhalten, zumindest als Option?
12. **Schwierigkeit:** nur drei Stufen oder zusätzlich einzelne Regler; Auswahl schon beim Spielstart?
13. **Koop:** zwei oder vier Spieler?
14. **Bossdauer:** 2 bis 3 Minuten akzeptieren oder auf 5 Minuten ausbauen?
15. **Touch-Code** entfernen?

## Fazit

Die naheliegende Sorge, 5 bis 10 Stunden seien zu wenig, trifft das falsche Ziel. Der Plan ist mit der Regel „nichts wird gestrichen“ längst über diese Zahl hinausgewachsen und liegt dort, wo ein erzählgetragenes Spiel dieses Preises hingehört. Die offene Frage ist die Lücke zwischen Papier und Spiel: Gebaut sind rund fünf Prozent eines Durchgangs, und fast alles, was der Projektinhaber sich ausdrücklich gewünscht hat (Nebenmissionen mit eigener Tätigkeit, Aktivitäten, eine Welt mit Gedächtnis), existiert bisher nur als Text. Die Reihenfolge im Bauplan prüft diese Dinge zuletzt. Solange der rote Faden hinter Koop und Hafenleben liegt, bleibt jede Aussage über Geschichte und Länge eine Papieraussage, auch die in diesem Bericht.

Die zweite Verschiebung betrifft das, was Tiefstand von den Vorbildern trennt. Das ist weder ein Unterwasserkampf noch die Menge an Systemen, sondern der Pegel selbst: dasselbe Tier, derselbe Ort, dieselbe Quest in zwei Zuständen. Der Kampfkern, die Karte mit Wasserständen und etwa die Hälfte der geplanten Nebenquests nutzen das bereits. Der Einstieg nutzt es nicht, denn der Spieler erfährt in den ersten Minuten nicht, warum er diesen Hebel überhaupt umlegen soll. Von allen Befunden wiegt dieser am schwersten, und er lässt sich am günstigsten beheben.
