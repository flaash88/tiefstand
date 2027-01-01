**ACHTUNG, SPOILER. Nur für die Entwickler-Agenten (Ferdl, Mira, Kodo, Planer). Daniel liest diese Datei nicht: Sie nennt Auflösung, Enden, Bossablauf und Questlösungen.**

# Tiefstand: Geschichte und Nebeninhalte, konkrete Kritik mit Namen (Spoilerfassung)

Stand: Commit 2010739. Nummern S-01 bis S-20 entsprechen den abstrakten Punkten in `notizen/runde-2/story_nebenaktivitaeten_repo.md`. Quellen: `STORY.md` (ab Zeile 75), `SPIELBUCH-GEHEIM.md`, `content/texte/*.json`. Beobachtung und Vorschlag sind getrennt.

## Kurzurteil

Die Geschichte ist tragfähig und hat einen echten Kern: Zwei Schwestern lesen einander 40 Jahre lang den Pegel vor, eine hat die andere versehentlich eingeschlossen, und der Enkel erbt die Entscheidung. Das Schlussbild beider Enden (Klopfen an der Tür / „Gute Nacht da oben“ vom eigenen Mikrofon) zahlt die Eröffnung sauber aus. Schwach sind: die Begründungskette für das Absenken in Stufe 1 bis 3, die Menge an Erklär-Apparat rund um Ada (warum sie niemand herausholt), drei gestapelte Zufälle, die Kommunikation verhindern, und eine Spielfigur, die bis zum Dach der Schule nur Eddas Liste abarbeitet.

## S-01 Der Grund in den ersten 15 Minuten

**Beobachtung.** Der wahre Grund (Adas Wettermaschine wird mit dem kleiner werdenden Feuer schwächer, jede Schleuse nimmt eine Luftblase von der Maschine, `STORY.md:104`) erscheint im Spiel als „Seine Luft wird schlechter“ (Eddas Seite 1, Dialog `eddas-erste-seite`) und als Veits „Die Luft war schon besser“ (`veit-wartet`, nur bei wiederholtem Funken). Gleichzeitig sagt Veit „Schwimmen? Könnt ich. Aber bei dem Wetter.“ (`veit-schleuse`). Das ist laut `SPIELBUCH-GEHEIM.md:153` seine Ausrede für elf Jahre Angst vor offenem Wasser, wirkt ohne dieses Wissen aber wie: Er könnte, will nur nicht nass werden. Die Antwort auf „Warum tauche ich nicht hin?“ (`STORY.md:113`: Kette aus Räumen, er geht bis zur Kante und kehrt um, „Da hör ich’s auf allen Seiten“) liegt erst viel später und ist im Riff nicht gebaut; `fundort-veit` existiert nass gar nicht.

**Vorschläge.**
1. Veits Angst im ersten Ruf hörbar machen, ohne sie zu benennen: Er bricht einen Satz über das Schwimmen ab oder wechselt hastig das Thema. Der Witz bleibt, die Entwertung fällt weg. Beispielrichtung: erst Prahlen, dann eine Pause, dann „Hilf mir bitte“ als zweiter Anlauf.
2. Den Luftgrund aus der Wiederholungsschleife (`veit-wartet`) in die Pflichtfolge holen: `veit-schleuse` oder `veit-keine-moewe` sollte einen konkreten, sinnlichen Satz zur Luft enthalten (riecht, drückt, das Rohr pfeift anders seit vier Monaten). Das verknüpft Eddas Ausbleiben mit der schlechteren Luft, also Ursache und Dringlichkeit, ohne Ada zu verraten.
3. Veits Glocke schon nass sichtbar machen: ein verschlossenes Bullauge mit Licht, an das man klopfen kann, er klopft zurück. Dann ist „warum nicht hintauchen“ beantwortet (man war dort, es geht nicht hinein), und es entsteht der erste „Ort mit zwei Leben“ der Hauptgeschichte.
4. Questtitel `riffschleuse-reparieren.title` erst nach dem ersten Funkkontakt auf „Die Schleuse reparieren“ setzen; davor ein Titel, der zum Kenntnisstand passt (etwa „Wer funkt da?“). Technisch: zwei Quests oder Titel je Schritt.
5. Hebel und Peilnadel in den Pflichtweg legen: Der Kompass-Schritt `funkgeraet` kann direkt am Tisch enden, auf dem beide stehen; die Peilnadel sollte beim ersten Pegeldienst sichtbar ausschlagen (nach unten). Das liefert „die Stimme kommt von unten“ ohne Text.
6. Für die neue Eröffnung: Sie darf den Auftrag nicht aussprechen (kein Erzähler), kann ihn aber zeigen. Vorschlag: letztes Bild im Zimmer ist Eddas Notizbuch mit herausgerissenen Seiten und einer Skizze der Felsnadel mit fünf Strichen; im Pegelhaus liegt dann die erste Seite. So trägt die Figur von Anfang an eine Frage („Was wollte sie noch tun?“) statt nur einem Signal nachzufahren.

## S-02 Uhr

`startMinuteOfDay: 990` und 720 s je Tag: 19 Uhr nach rund 75 s. `SPIELBUCH.md:1062-1067` setzt den Pegeldienst ans Ende der ersten zehn Minuten. **Vorschlag:** Spielstart auf den Vormittag legen (das Boot kommt im Morgennebel an; passt zu „Nebel bis in die Früh“ aus der Durchsage) oder die Uhr bis zum ersten Verlassen des Hauses anhalten. Dann fällt der erste Live-Pegeldienst mit dem geleerten Becken zusammen, wie geplant.

## S-03 Gleichförmige Motive in Stufe 1 bis 3

**Beobachtung.** „Warum er weitermacht“ laut `SPIELBUCH-GEHEIM.md:11-17`: Stufe 1 Veits Luft, Stufe 2 Rosas Luft („sie gibt es nur nicht zu“), Stufe 3 Eddas Seite schickt zu Marta. Zweimal dasselbe Argument, einmal ein Botengang; dazu „Nie Zeitdruck: Niemand erstickt“ (`:61`). Die Eskalation kommt erst mit Protokoll und erstem Funkkontakt in Stufe 4.

**Vorschläge.** Die Luft sichtbar und unterschiedlich machen, ohne Uhr: In Stufe 2 welken Rosas Pflanzen an der Rohrseite zuerst (sie sieht es und schweigt); in Stufe 3 hustet Ilja wirklich, und seine Lampe brennt niedriger; um 19 Uhr wird es bei allen kurz besser (schon geplant, `:51`), aber von Stufe zu Stufe kürzer. Für Stufe 3 einen eigenen Antrieb statt „geh zu Marta“: Der Spieler findet die „Löschgerät“-Kiste selbst und will wissen, was gelöscht werden sollte; Eddas Seite 3 („Lies, was sie geladen haben“) stützt das bereits, die Tabelle in `:15` nutzt es nicht als Motiv.

## S-04 Erratbarkeit der Schwester

**Beobachtung.** Schon im Prototyp: Eröffnung „Das war Eddas Stimme. Eine Aufnahme war es nicht.“; zwei Tassen; Veit: „Früher hat sie sich selbst geantwortet. Seit ein paar Wochen nicht mehr.“ (`veit-gefunden`/`pegeldienst`). Geplant für Stufe 1: Pegelbuch mit zwei Handschriften; Stufe 2: Rosas „die hat nie allein geredet“ (`STORY.md:190-191`). Wer das zusammenlegt, weiß nach einer Stunde: Es sind zwei, eine lebt unten, sie klingen gleich. Das Klassenfoto in Stufe 4 ist dann Bestätigung, nicht Enthüllung.

**Vorschlag.** Das ist kein Fehler, solange Stufe 4 nicht auf den Namen Ada als Pointe setzt. Den emotionalen Schlag dorthin legen, wo die Spieler nicht voraus sind: (a) Edda hat einen Abend zu früh umgelegt und es nie gestanden, Ada wusste es immer (`STORY.md:122`); (b) Martas Trennung von Irrtum und Schweigen (`:128`). Veits Zeile ist die stärkste Vorwegnahme; erwägen, sie auf „Seit ein paar Wochen redet sie anders“ abzuschwächen, damit Stufe 1 bei „Vielleicht spukt es“ bleibt, wie `:13` es will.

## S-05 Erklärlast in Stufe 4 und 5

**Beobachtung.** `STORY.md:108-116` braucht sieben Absätze, um zu begründen, warum niemand Ada herausholt (Dammtor nach außen, Bergamt, Dienstglocke unten offen, eigene Pumpe, Loch im Salz, Wetterschacht weckt das Feuer, Graben zu tief, Panzeranzug). Dazu drei Brüche, die Kontakt verhindern: Sendequarz beim Stranden zerbrochen, Sendekabel in Eddas Todeswoche vom Sturm abgerissen, Seil der Dienstglocke „beim ersten Sturm danach“ gerissen (`SPIELBUCH-GEHEIM.md:81-84`, `STORY.md:93`). Und sechs Vorbedingungen vor dem Schlussgespräch (`STORY.md:164`: Tor, Streitzettel, Register, zehnter Name, zwei Proben, letzter Abend).

**Einschätzung.** Jede einzelne Begründung ist klug; in Summe liest es sich wie ein Autor, der Einwände abarbeitet. `SPIELBUCH-GEHEIM.md:142` zeigt den richtigen Weg (Druckmesser am Anschlag, eingedrücktes Gerät, Angeln auf der falschen Seite: sehen statt hören).

**Vorschläge.** (1) Pro Einwand höchstens ein Bild, kein Dialog; Bergamt-Telefonat als einzige gesprochene Begründung behalten, weil es Thema trägt („Laut Akt sind alle draußen“). (2) Die drei Brüche auf eine Ursache zusammenziehen: ein Sturm in der Woche von Eddas Tod reißt Mast und Seil, der Quarz fehlt, weil Edda ihn zu Marta gebracht hat (das steht ohnehin so da, `:84`); „beim Stranden zerbrochen“ streichen. (3) Die sechs Vorbedingungen auf drei Stationen bündeln (am Tor: Schauglas, Streitzettel; Waschkaue und Heimweg: Register, zehnter Name; letzter Abend: beide Proben als Teil des Kirtags). Der Kompass führt dann drei Wege, nicht sechs.

## S-06 Märchen gegen Akte

**Beobachtung.** Veit elf Jahre, Rosa 19 Jahre, Ilja 40 Jahre in einem versenkten Schiff, Marta unbestimmt lange in einer Schule unter Wasser, versorgt einmal im Monat von einer Großmutter mit Taucherglocke, deren Familie „Kartenspielen“ glaubt; daneben Protokolle mit Uhrzeiten, Markennummern, Bergamt. Iljas Geschichte knirscht am stärksten: Er wird am Tag 1 „mit dem letzten Wasser ins Tal gezogen“, später „lässt [der Gemeinderat] die Schiffe versenken“, er bleibt an Bord, atmet erst durch einen Schlauch, dann durch Eddas Rohr (`STORY.md:99`, `SPIELBUCH-GEHEIM.md:35-36`). Wer versenkt Schiffe in einem frisch gefluteten Tal, ohne den Mann an Bord zu bemerken, und warum ist die offizielle Lesart „alle draußen“ dann 40 Jahre haltbar?

**Vorschlag.** Die Fabelseite offen umarmen: Niemand im Spiel erklärt die Dauer; die Bewohner behandeln sie als normal, und genau das ist unheimlich. Dafür die Aktenseite auf zwei Dokumente begrenzen (Protokoll, Register). Für Ilja eine einfachere Fassung: Sein Schiff sank nicht durch Befehl, es wurde nach der Flut am Kanal losgemacht und trieb ins Tal; der Stempel „Fisch“ vom dritten Tag bleibt als Lüge bestehen. Martas Aufenthaltsdauer festlegen (fehlt in Zeitleiste `SPIELBUCH-GEHEIM.md:25-43`).

## S-07 Spielfigur

**Beobachtung.** „Der Spieler führt ihren letzten Plan zu Ende“ (`STORY.md:104`). Erste eigene Äußerung nach Schleuse 4 (`SPIELBUCH-GEHEIM.md:85`). Der persönlichste Fund, der Kinderhandschuh mit dem eigenen Namen und die Markierung am Türstock, steckt in der Nebenquest „Fundbüro“ (`:196`).

**Vorschlag.** Türstock-Markierung auf den Hauptweg in Stufe 1 (ein Blick im Pegelhaus, ohne Erklärung: Hier war ein Kind). Der Handschuh bleibt Belohnung der Nebenquest. Und der Figur vor Schleuse 2 eine echte Wahl mit Echo geben, die nicht „ob“, sondern „wie“ betrifft (siehe S-08). Die zwei Antworten in `veit-handschuh` („Das war meine Großmutter.“ / „Die mit der Glocke kommt nicht mehr.“) als Entscheidung merken; Veit kann später darauf zurückkommen. Das wäre das erste Stück Weltgedächtnis und kostet einen Eintrag in `entscheidungen.json`.

## S-08 Einwände ohne Folge

**Beobachtung.** Rosa ist dagegen und gibt die Schere trotzdem her (`SPIELBUCH.md:900`); „Frag sie vorher“ (Seite 2) wird erst im Schlussgespräch als „Hast du gefragt?“ abgerufen, „sperrt nichts und ist keine Note“ (`STORY.md:168`). Das ist thematisch stark (Edda hat einmal allein entschieden), aber 5 bis 6 Stunden lang unsichtbar.

**Vorschlag.** Ein kleines, frühes Echo je Schleuse: Wer gefragt hat, bekommt von der Person eine Bedingung, die er erfüllen kann (steht für alle vier schon in `STORY.md:95-100`: trockener Weg, Samen, Schiff sichern, Akten räumen). Diese Bedingungen als sichtbare, freiwillige Vorbereitung vor dem Hebel ausspielen; wer nicht fragt, erfährt sie nicht und sieht nach dem Absenken, was gefehlt hat. Damit wird „Fragen“ zur Handlung mit Folge, und Adas Frage am Ende greift auf Erlebtes zurück.

## S-09 Enden

**Beobachtung.** „Öffnen“ verlangt: Schleuse 5 reparieren (4 Tiefensalz, 2 Schwarzglas), Griff, 24 Ringsteine unter Wasser setzen, Dichtheitsprobe; danach endet das Tauchen, Tiere und Socke ziehen fort, der Hafen zieht um (`SPIELBUCH-GEHEIM.md:144-145`, `:231`, `STORY.md:176-178`). „Geschlossen“ verlangt: 2 Schwarzglas, 1 Tiefensalz (notfalls schickt Ada es), Lack und Daumen; Tauchen, Tiere, Hafen bleiben, die Glocke fährt wieder (`:144`, `STORY.md:180`). „Geschlossen“ ist also billiger und erhält das Kernspiel; „Öffnen“ kostet Arbeit und nimmt etwas weg. Spieler von Aufbauspielen werden „Geschlossen“ schon aus Verlustangst wählen.

**Vorschläge.** (1) Aufwand angleichen: Die Kette durch den Wetterschacht und das Flicken der Glocke vor die Wahl ziehen, als gleich großes Gegenstück zum Ring (beides „legt nichts fest“). (2) „Öffnen“ etwas geben, das es nur dort gibt und das man vorher sieht: der begehbare Talgrund unter den Bootswegen (`:290`) als angekündigte neue Art, sich zu bewegen. (3) Die „Gegenprobe“ (`:239`) um eine Zeile ergänzen: „Was verliert der Spieler an Spielmechanik?“ Für beide Enden beantworten.

Zur Auszahlung der Prämisse: „Öffnen“ ist die konsequente Vollendung des Titels (Tiefstand erreicht), „Geschlossen“ die Verweigerung. Dass beides ein Schlussbild um 19 Uhr hat, ist gelungen. Stille nach dem Hebel („Hier steht eine Zeit lang kein Text“) ist der stärkste geplante Moment des Spiels.

## S-10 Unstimmigkeiten (Spoilerseite)

1. **Ein Hebel, zwei Bedeutungen:** Edda „legte den Hebel um“ und flutete (`STORY.md:83`); der Hebel im Pegelhaus mit fünf Kerben senkt (`dialoge.json`, `hebel`). Ist es derselbe? Wenn ja, fehlt die sechste Stellung „Kanal“; wenn nein, braucht das Protokoll ein anderes Wort (Schieber, Wehr). Empfehlung: zweites Bedienelement (Kanalschieber) sichtbar und verplombt im Pegelhaus.
2. **„Elf Jahre“:** Veit sitzt elf Jahre (`veit-gefunden`/`lange`); im Sender „Schwimmkurs“ übt „Herr Lindner seit elf Jahren und war noch nie nass“ (`schwimmkurs-hoererpost`). Da Veits Geheimnis die Angst vor dem Wasser ist, liest sich Herr Lindner als Veit. M3b verbietet, dass der Sender etwas aus der Wahrheit verrät. Entweder bewusst als Spiegel markieren (dann Veits Nachnamen festlegen) oder Zahl ändern.
3. **Kind im Pegelhaus:** Edda arbeitete dort, „ohne je davon zu erzählen“ (`STORY.md:15`), nahm das Enkelkind mit vier aber einmal mit (`SPIELBUCH-GEHEIM.md:196`). Geht, wenn die Figur sich nicht erinnert; dann sollte eine Zeile das sagen.
4. **Funkgerät:** Eröffnung „fest auf eine Frequenz gestellt“; laut `SPIELBUCH-GEHEIM.md:81` hat „das Gerät“ zwei Bänder und einen beim Stranden zerbrochenen Sendequarz, und man dreht daran Sender. Klären: geerbtes Gerät (festgeklebt, bleibt zu Hause oder im Boot) und Gerät im Pegelhaus sind zwei Geräte.
5. **„Druck vom Stausee“** (`veit-gefunden`/`rohr`) ist die Lüge, die Edda den dreien erzählt hat (`STORY.md:102`). Gut gesetzt; darauf achten, dass der Stausee nass irgendwo am Horizont sichtbar ist, sonst ist der Satz für Spieler nur Technikgerede.
6. **Seite 2** nennt „den Garten“ und Rosa, bevor Stufe 2 existiert; im Prototyp ist das der Schluss und funktioniert als Ausblick.
7. **Marke 36/Matthias** und Rosas Suche: stimmig. Zählung zehn Namen, elf Marken, 42 Haken: stimmig (`STORY.md:150-160`, `SPIELBUCH-GEHEIM.md:140`).

## S-11 bis S-14 Nebenquests im Einzelnen

Tätigkeiten laut `SPIELBUCH-GEHEIM.md:174-214` und Familie (R = Abgleich/Einstellen, H = Handwerk, B = Bauen, U = Untersuchen, M = Bewegung/Geschick, T = Tragen):

| Quest | Tätigkeit | Familie | Urteil |
|---|---|---|---|
| Herr Direktor | Kübel nicht verschütten, fünf Wege | T | Stark, weil es die Laufsteuerung selbst zur Aufgabe macht. Im Stand nur zwei E-Drücke: Schwapp-Mechanik als Erstes nachziehen. |
| Ein Zug pro Tag | geschriebene Partie mit 2 bis 4 Fortsetzungen | M | Gut als Taktgeber; im Stand ein Zug. Brettdrähte (`:65`) sind ein schönes Detail. |
| Veits Rekord | Route mit Uhr und Lotleine nachmessen | U | Nutzt nass/trocken und Wasserlinien; sieben Fähnchen können zäh werden, sechs davon sind „geht nicht auf“. Auf vier kürzen. |
| Socke | sich ziehen lassen, mit Gewicht lenken | M | Kurz, körperlich, eigen. |
| Rosas letztes Beet | dicht bauen, Blasenprobe | B | Kernquest: lehrt die Technik des Endes „Öffnen“. Sollte nicht verpassbar wirken; Rosas Funkhinweis ist richtig. |
| Moorlichter | Lampe löschen, nach Gehör gehen | M | Gut, einziger Stealth-artiger Abschnitt vor dem „Licht“ in Stufe 5; als Vorübung dafür kennzeichnen. |
| Schaukelkaiser | Ausschlag nass markieren, trocken einstellen | R | Klein, rührend („E + A“). |
| Aufrecht | Lasten verteilen, Balken biegen sich | B | Vorzeigequest, einzige mit Live-Ergebnis beim Absenken. |
| Das Klavier | Welle aufzeichnen, Saiten angleichen | R | Sammelgerüst (5 Teile) plus Abgleich; dem Schaukelkaiser ähnlich. |
| Fracht ohne Hafen | zwei Kisten schwimmen lassen | U | Ein einziger Versuch, dann Text; für 8 Minuten dünn. |
| Unzustellbar | Stadtplan drehen und auflegen | R | Zustellgerüst (7 Briefe) plus Abgleich. |
| Fundbüro | Vorder- und Rückseite lesen | U | Gutes Deduktionsformat, trägt die persönlichste Pointe. |
| Klassenfoto | Bewohner auf Plätze stellen | R | Schön als Gruppenszene, mechanisch „Plätze tauschen bis es passt“. |
| Kein guter Stahl | im Takt schmieden; oder verschweigen | H | Einzige mit echter moralischer Seite. |
| Der Große | Köder erfinden, führen | H | Hängt an Angeln als System. |
| Hausbesuch | Tücher auflegen | H | Gegenstück zum Kampf, gut. |
| Fünf Töne | Luken stellen, mit dem Wind laufen | R | Zweite Welle. |
| Halbe-halbe | Regal auf Pegel ziehen, dann Wahl | R | „Schuld bist du“ ist ein guter Gedanke. |
| Zu laut | Glocke gießen, Wasserglas | H | Experimentierformat, dem Schmieden nah. |
| Einschreiben | Rohrpost-Weichen stellen | R | Zweite Welle. |
| Weißer Fleck | Raum nach Plan bauen | B | Nutzt das Bausystem, gut. |

**Einschätzung.** R-Familie siebenmal (Schaukel, Klavier, Stadtplan, Foto, Luken, Regal, Rohrpost): Davon je Durchgang fünf bis sechs. Vorschlag: zwei davon in andere Familien umbauen. Kandidaten: „Fracht ohne Hafen“ und „Klavier“ zusammenlegen (die Kiste mit dem Klavierdeckel), und eine Quest schaffen, die Kampf oder Luftdruck nutzt, etwa eine Bergung unter Zeit der eigenen Luft (kein Uhr-Zeitdruck, nur Atem) oder das Geleit eines Tieres an Gestrandeten vorbei. Der letzte Direktor-Umzug im Graben (`:174`, Hitzeschwaden abhalten) ist genau das und zeigt, dass es passt.

**Verteilung.** Veit hat eine Quest, Ilja und Marta je drei. „Socke“ und „Herr Direktor“ sind Riff-Quests ohne Person; eine davon Veit zuordnen (er kennt den Otter, er hat den Fisch „gefragt“, `veit-riecht-etwas`).

**Herstellung.** Reihenfolge nach Wert je Aufwand: Direktor (Kübel), Beet (dicht bauen, wird fürs Ende gebraucht), Aufrecht (Lasten), Fundbüro (Zeichnungen), Schach (Skript). Diese fünf tragen die Hälfte der Wirkung.

## S-15 bis S-17 Nebenaktivitäten

- Hafenstube: braucht pro Paarung eigene Sätze. Bei 6 Bewohnern im Kernspiel sind das 15 Paare; mit drei Gerichten und Lieblingsessen schnell dreistellige Zeilenzahlen. Vorschlag: zuerst 12 Abende fest schreiben (je Stufe drei), nicht kombinatorisch.
- Flaschenpost über Dampf lesbar machen (`SPIELBUCH-GEHEIM.md:273`) ist die beste kleine Tätigkeit im ganzen Geheimbuch und verbindet Kochen mit Geschichte; als Vorlage für „Kochen hat einen zweiten Zweck“ nutzen.
- Sender 5 („Oben“ und „Unten“, zwei Kinder, `:222`) und Sender 7 (Meldung der letzten Schicht, nur bei Gewitter, `:224`) sind erzählerisch stark, aber wettergebunden; das Tonband fängt sie erst nach eigenem Fund. Prüfen, ob Sender 7 für die meisten Spieler unsichtbar bleibt.
- Begebenheiten: Die vier Ideen (`:298-301`) sind alle Hafen-Miniaturen. Für das Gefühl offener Welt fehlen Begebenheiten draußen (unter Wasser, im Trockenen), in die man mit Tauch- oder Kampfmitteln eingreift.
- Walgesang = Wettermaschine (`:274`) und Schwarm flieht vor Wärme (`:276`): gute stille Fährten. Geisterschiff mit „Spätschicht, 11“ (`:272`) erlaubt früheren Widerspruch gegenüber Marta; das ist die einzige Stelle, an der ein seltenes Ereignis die Hauptgeschichte verändert, und widerspricht leicht „nichts Wichtiges dahinter versteckt“. So lassen, aber als Ausnahme wissen.

## S-18 Gedächtnis

Im Stand: `direktor-nass`/`beleidigen` sagt „Er merkt sich das“, speichert nichts. Kleinster Schritt: Entscheidung `direktor-beleidigt` (ja/nein), `direktor-im-hafen` reagiert darauf mit einer Zeile. Ebenso `limeback` (`slain`/`released`): Die Echos stehen fest (`SPIELBUCH-GEHEIM.md:255-256`: nächtliches Schaben bzw. Veit meidet den Rumpf), `content/bosse.json` hat leere `effects`. Ein Funkspruch von Veit je Ausgang wäre das erste „Echo nach Tagen“ und zeigt Daniel das Prinzip, ohne etwas zu verraten.

## S-19 Stilblatt

Aufnehmen: Stufe/Schleuse; „Dienstglocke“ nur Eddas, Eigenbau heißt „Luftfass“ (`SPIELBUCH-GEHEIM.md:142`); Anreden für Edda je Figur („die Frau mit der Glocke“, „die Pünktliche“, „Frau Kollegin“, „Edda“, `:55`); Adas Pause vor „Gute Nacht“ als Untertitelregel (`:73`); erlaubte Austriazismen; Erzähltext nur für Dinge, nie für Gefühle der Spielfigur; Höchstlänge je Zeile.

## S-20 Stufe 5

85 Minuten ohne neue Nebenquest und ohne neue Aktivität, der „Boss“ ist eine sechsminütige Schleichstrecke ohne Kampf (`SPIELBUCH-GEHEIM.md:130-131`), danach Gespräche, zwei Proben, Kirtag, 15 Minuten Ende. Neu sind Bleigurt und schweres Wasser (`:87`). Risiko: Wer wegen Tauchen und Kampf spielt, bekommt im Finale fast nur Gehen, Lesen und Zuhören. **Vorschlag:** Den Graben vor dem Tor als das anspruchsvollste Tauchgebiet des Spiels bauen (Luft von Flansch zu Flansch alle 32 Sekunden ist dafür die richtige Grundlage, `:136`) und den Ringbau als spielerischen Höhepunkt des Bausystems behandeln, nicht als Pflichtarbeit. Die Hilfe heimgebrachter Bosse bzw. ihrer Stücke auf der Schleichstrecke (`:131`) ist die beste Langzeitfolge im Plan; sie sollte sichtbar und unverwechselbar inszeniert sein, weil sie das einzige dritte Echo ist, das jeder Spieler garantiert erlebt.
