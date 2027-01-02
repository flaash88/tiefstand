# Tiefstand: Das Spielbuch

Hier steht, was es im Spiel gibt und wie es sich verhalten soll. Was hier fehlt, gibt es nicht. Wer beim Bauen eine Lücke findet, fragt, statt zu raten.

- **`KONZEPT.md`** sagt, warum. **Dieses Buch** sagt, was. **`content/`** enthält die Zahlen.
- **Zahlen hier sind Startwerte.** Kodo stimmt sie durch Rechnen und Testen ab. Weicht er ab, ändert er auch dieses Buch.
- **Dieses Buch verrät keine Lösungen.** Auflösungen, Bosskämpfe im Detail und alles über Stufe 5 stehen in `SPIELBUCH-GEHEIM.md`. Daniel liest dort nicht.

---

## 1. Das Spiel in einer Minute

Du lebst auf einer Felsnadel im Meer und senkst es Stufe für Stufe ab. Was eben noch Meeresgrund war, wird Land. Du tauchst, solange Wasser da ist, und kämpfst dich später zu Fuß durch dieselbe Gegend. Im Hafen sammeln sich Menschen, jeden Abend um 19 Uhr spricht eine Stimme, und mit jeder Schleuse wird klarer, dass sie mehr weiß, als sie sagt.

**Drei Gefühle, die wir wollen:** Neugier unter Wasser, Mut an Land, Ankommen im Hafen.

**Qualität vor Umfang.** Eine lebendige, glaubwürdige Welt ist wichtiger als das nächste große System. Im Zweifel bekommt etwas Vorhandenes eine Animation, einen Ton oder eine Folge, statt dass etwas Neues dazukommt. Was das praktisch heißt, steht in Abschnitt 25.

**Ein typischer Tag im Spiel (12 Minuten):**

| Zeit | Was man gerne tut |
|---|---|
| Morgen | Kaffee am Steg, mit den Leuten reden, losziehen |
| Tag | Tauchen, erkunden, kämpfen, abbauen |
| Abend | Heimkommen, craften, bauen, um 19 Uhr Funk hören |
| Nacht | Angeln, Funk durchdrehen, schlafen oder gefährlich leben |

## 2. Steuerung

| Aktion | PC |
|---|---|
| Laufen, klettern, schwimmen | WASD oder Pfeile |
| Springen | Leertaste |
| Ausweichen | Umschalt oder zweimal kurz in eine Richtung |
| Angreifen, Abbauen | linke Maustaste |
| Benutzen, Bauen | rechte Maustaste oder E. Steht irgendwo die Bauvorschau, baut die rechte Maustaste dort oder sagt, warum nicht, auch wenn daneben etwas zum Benutzen steht. Zeigt man genau auf ein Ding, benutzt sie es. Mit einer Waffe in der Hand gehört sie dem Hilfsmittel. E benutzt immer. |
| Zweites Hilfsmittel | X wechselt zwischen zweien, sobald man zwei hat |
| Durch einen Steg fallen | S und Leertaste |
| Werkzeug, Waffe, Bauteil wählen | Mausrad, 1 bis 9 |
| Essen | Q |
| Tasche und Craften | C öffnet, was zuletzt vorn war, I immer die Tasche |
| Karte | M |
| Auf der Karte | Ziehen oder WASD verschiebt, Mausrad oder + und − ändert den Maßstab, Leertaste geht zur Figur. 1 bis 6 oder ein Klick auf die Leiste nimmt ein Zeichen in die Hand, der nächste Klick oder E setzt es, danach ist die Hand wieder leer. Mit Umschalt bleibt es für das nächste. Esc oder Rechtsklick legt es weg. Ohne Zeichen in der Hand löscht Rechtsklick oder Entf das Zeichen unter der Maus. P blendet frühere Wasserstände ein und aus, X wischt Eddas Strich weg und zieht ihn nach, Tab geht durch die Knöpfe. |
| Schlafen bis zur anderen Zeit | R am Bett |
| Pause | Esc, auch mitten im Gespräch. Allein steht dann die Welt, danach geht das Gespräch an derselben Stelle weiter. Nach einem Wechsel des Fensters bleibt das Pausenmenü offen, bis man weiterspielt. |
| Fenster schließen | Esc. Diese Taste steht an jedem Knopf zum Schließen. |
| Vollbild | Alt+Enter |
| Tauchlicht an und aus | L |
| Im Fenster | Tab wechselt zwischen Tasche und Craften, Pfeile wählen, E craftet oder nimmt in die Hand, 1 bis 9 legt auf die Schnellleiste, Entf nimmt herunter, G merkt einen Liebling, H heftet ein Rezept an, X wählt beim Craften die Menge, O ordnet die Tasche, K legt einen Fundort auf den Kompass, R sucht, N geht durch die Knöpfe. Die Figur läuft solange mit WASD. |

- **Die Seite „Steuerung“ im Pausenmenü nennt jede Taste.** Ein Test vergleicht sie mit dem Code. Wer eine Taste einbaut, trägt sie dort ein.
- **Strg und Alt bleiben frei,** nur Alt+Enter schaltet das Vollbild. Im Browser schließt Strg+W das Fenster, und W hält man ständig. Fünfmal Umschalt ruft unter Windows eine Rückfrage auf, darum geht Ausweichen auch ohne diese Taste, und jede Taste ist umlegbar.
- **Leicht und schwer:** Beim Drücken holt die Figur aus. Früh loslassen schlägt leicht, halten schlägt schwer. So fühlt sich beides sofort an.
- **Die Figur schaut zur Maus,** im Stehen, Laufen und Springen. Wer nach links läuft und nach rechts zielt, geht rückwärts, gleich schnell. Sie dreht sich erst, wenn die Maus deutlich auf der anderen Seite ist, damit sie nicht zappelt.
  - Wird die Maus 3 Sekunden nicht bewegt und keine Maustaste gehalten, schaut sie wieder dorthin, wohin sie läuft. Hat es ein Gegner auf sie abgesehen, bleibt der Blick bei der Maus. Wer nur mit Tastatur spielt, merkt also nichts davon.
  - Beim Schwimmen zeigt der Körper, wohin man schwimmt, nur der Kopf dreht sich mit. Auf Leitern, beim Ausweichen und im Gespräch zählt die Maus nicht.
- **Beim Sprung bleibt das Bild unten,** damit man das Tier unter sich weiter sieht. Es geht erst nach der Landung auf einer anderen Höhe mit, oder sofort, wenn die Figur tiefer fällt oder dem oberen Rand nahe kommt.
- **Reichweiten:** abbauen und benutzen 2 Felder, bauen 6, Waffen laut Tabelle.
- **Links ist immer „Hand benutzen“:** Mit der Hacke wird abgebaut, mit der Waffe zugeschlagen. Die Leiste zeigt, was man hält, und an ihren Enden, was die linke und die rechte Maustaste gerade tun.
- **Zahlen:** Sobald man kämpfen kann, ist 1 das Werkzeug, 2 die Nahkampfwaffe, 3 die Fernwaffe. 4 bis 9 füllt man selbst (Abschnitt 8). Zurück zum Werkzeug geht es mit 1. Die Zahl der Waffe, die man schon hält, tut nichts: Wer im Kampf zweimal drückt, steht sonst ohne Waffe da. Nur ein Bauteil legt dieselbe Zahl wieder weg.
- **Verzeihen:** Sprung zählt kurz nach der Kante und kurz vor der Landung noch. Ausweichen bricht das Ausholen ab, aber nicht das Nachschwingen nach einem Schlag.
- **Meldungen stehen dort, wo man hinschaut:** beim Craften direkt unter dem Knopf, in der Welt über der Figur. Nie in einer Ecke. Der Hinweis zum Benutzen steht über dem Ding, bei Bedarf über den Luftblasen, nie darunter.
- **Sprache der Oberfläche:** Der Knopf heißt **Craften**, der Reiter ebenso. Nicht „Machen“, nicht „Herstellen“.

## 3. Luft und Tauchen

- **Vorrat:** 30 Sekunden, mit Ausrüstung bis 120. An der Oberfläche in 2 Sekunden wieder voll.
- **Anzeige:** **immer zehn Blasen**, im Bogen direkt neben der Figur, egal wie groß der Vorrat ist. Jede steht für ein Zehntel. Bessere Ausrüstung macht nicht mehr Blasen, sondern größere und langsamere, die Hülle ändert ihr Aussehen: Haut, Tang, Kupfer, Messing. So bleibt es auch bei 120 Sekunden übersichtlich, und man spürt den Fortschritt trotzdem. Sichtbar, sobald der Kopf unter Wasser ist.
- **Unter 8 Sekunden,** bei jeder Ausrüstung gleich: Blasen werden rostrot, ein Herzschlag setzt ein und wird schneller, der Bildrand schließt sich, die Figur greift sich an den Hals.
- **Beim allerersten Tauchgang** erscheint einmal ein Satz am Blasenrand: „Das ist alles, was du dabeihast.“
- **Luft unterwegs:** Luftglocken unter Felsen, aufsteigende Blasen aus Spalten, später ein eigenes Luftfass. Leuchtfische ziehen gern zu Luft. Wer das bemerkt, findet sie leichter.
- **Notluft:** kleine Flaschen ab dem Algenwald, im Hafen gefüllt, höchstens zwei dabei. Jede gibt einmal 12 Sekunden. Im Riff gibt es sie mit Absicht nicht: Dort soll die Lufttasche der erste große Schritt sein.
- **Bessere Ausrüstung kann mehr, nicht nur länger:** Mit der Tanglunge kommt ein kurzer Vorstoß dazu (kostet 3 Sekunden Luft), mit dem Kupferhelm Licht, mit dem Tiefenanzug hält man jeder Strömung stand. Was das Alte konnte, kann das Neue auch.
- **Umziehen muss man sich nie:** An den Füßen wechseln Stiefel und Flossen von selbst, sobald man ins Wasser geht oder herauskommt. Tauchzeug hat einen eigenen Platz und ist nur unter Wasser zu sehen, die Kleidung bleibt an.
- **Strecken:** Der Hauptweg braucht hin, dort und zurück höchstens 60 % der Luft, die man in dem Gebiet üblicherweise hat. Seltenes braucht bis zu 90 %, **aber es bleiben immer mindestens 8 Sekunden übrig.** Bei 45 Sekunden Luft sind das also höchstens 37. Ein Test rechnet das für jeden Startwert nach, mit einfacher, üblicher und bester Ausrüstung samt Essen und Notluft, und mit einem Fehler unterwegs (8 Sekunden). Mit der besten soll es leichter werden, aber nicht egal.
- **Gefahren unter Wasser kosten Luft, nicht Leben:** Quallen, Strömungen, Muränen in Löchern. Nach einer Berührung ist man 2 Sekunden sicher. Unter 8 Sekunden Restluft kostet sie höchstens 3.

### Wehren und jagen

**Unter Wasser wird nicht gekämpft, aber man ist nicht hilflos.** Daniel hat das am 28.12.2026 entschieden. Nass heißt erkunden, trocken heißt kämpfen, das bleibt so.

- **Die Harpune** ist die einzige Waffe, die unter Wasser geht. Ein Schuss kostet 2 Sekunden Luft, unter 8 Sekunden Restluft nur 1. Sie fliegt 6 Felder weit und hängt an der Leine, verloren geht sie nie.
- **Vertreiben statt töten:** Ein getroffenes Tier erschrickt und zieht sich für 20 Sekunden zurück. Die Muräne verschwindet im Loch, die Qualle treibt ab, in der Klappmuschel klemmt der Schaft. Es stirbt nicht und lässt nichts zurück.
- **Licht geht auch,** ohne Luft zu kosten, aber jede Art reagiert anders: Manche fliehen davor, manche kommen erst recht. Das findet man selbst heraus.
- **Jagen:** Fische holt man mit der Harpune an der Leine heran. Das gibt gewöhnlichen Fisch für die Küche. Barsch und alles Besondere gibt es nur beim Angeln, so bleibt beides schön. Wird an einer Stelle viel gejagt, ziehen die Fische fort und kommen nach 2 Tagen wieder.
- **Nicht zu treffen** sind Tiere mit Namen, gerettete Tiere, die friedlichen Bosse und der andere Spieler. Die Figur senkt die Harpune.
- **Das große Tier** einer Stufe beeindruckt weder Harpune noch Licht. Die Tiefe bleibt unheimlich.
- **Nie Pflicht:** Jeder Weg geht auch ohne Schuss, nur mit Ausweichen. Der Test für die Strecken rechnet ohne Harpune.

### Die Salzschicht: warum man nicht zu tief kommt

**Unter jeder Stufe liegt eine Schicht aus schwerem Salzwasser.** Man sieht sie flimmern, und darunter schon Lichter und Umrisse. Wer hineintaucht, wird sanft wieder hinaufgetragen wie ein Korken.

- Sie hält auch, was man baut oder wirft: Alles treibt wieder herauf. Auch graben kann man darunter nicht. So gibt es keinen Umweg mit Stollen, Räumen, Leitern oder einem Partner am Seil.
- Beim Absenken zieht die Schleuse zuerst das schwere Wasser ab. Danach liegt die Schicht eine Stufe tiefer.
- Keine unsichtbare Wand, kein Verbotsschild. Man versteht sie beim ersten Versuch.

### Die Tiefe

**Je tiefer, desto dunkler, stiller und fremder.** Oben ist das Meer hell und voller Leben. Unten bleiben der eigene Atem, das eigene Licht und Geräusche, die man nicht zuordnen kann.

- **Etwas Großes:** Ab Stufe 2 lebt in jeder Stufe ein sehr großes Tier. Man hört es lange, bevor man es sieht, dann einen Schatten, dann erst das Tier. Es gehört nicht zu den Bossen, lässt sich nicht bekämpfen und tötet nicht. Wer ihm zu nahe kommt, verliert Luft und wird abgedrängt. Welches Tier es ist, steht vor dem Bau der Stufe in `SPIELBUCH-GEHEIM.md`.
- **Der Punkt ohne Umkehr:** Mindestens drei Orte je Stufe sind so gebaut, dass man bei halber Luft noch etwas glitzern sieht. Umkehren ist immer möglich, und niemand wird ohne Vorwarnung eingesperrt. Die Entscheidung gehört dem Spieler.
- **Halbe Luft hört man:** Der Atem ändert einmal leise den Klang. Kein Text, keine Warnung.
- **Tiere mit Eigenleben:** Jede Art hat ein eigenes Verhalten: ausweichen, neugierig folgen, Licht suchen, Licht meiden, im Schwarm ziehen oder ein Revier verteidigen. In jeder Stufe reagieren mindestens zwei Arten auf Licht.

## 4. Leben, Ohnmacht und das Bündel

- **Leben:** 100, dargestellt als Kerze neben der Messlatte. Nur sichtbar, wenn nicht voll oder ein Gegner nahe ist.
- **Heilung:** Essen, Schlafen, ein Rastplatz. Von selbst heilt man nur im Hafen.
- **Ohnmacht statt Tod:** Ist Luft oder Leben zu Ende, wird das Bild in einer Sekunde dunkel. Man wacht im selbst gewählten Bett auf, sonst am letzten Rastplatz, sonst im Hafen, mit einem kurzen Satz. Ist das Bett oder der Rastplatz nicht mehr nutzbar, etwa weil der Raum unter Wasser undicht ist, gilt das nächste. Rund 20 verschiedene Sätze, passend zur Ursache. Wohnt schon jemand im Hafen, hat einen diese Person gefunden.
- **Das Bündel:** Alles **Material**, das man seit dem letzten sicheren Moment gesammelt hat, bleibt als Bündel am Unglücksort.
  - *Sicherer Moment:* im Hafen, am Rastplatz oder mit vollem Luftvorrat an der Oberfläche, ohne Gegner in der Nähe.
  - Werkzeug, Waffen, Bauteile, Questdinge und alles von vorher behält man immer.
  - Es leuchtet bernsteinfarben, steht auf der Karte und **verschwindet nie**. Es dürfen mehrere liegen.
  - Sinkt das Meer, sinkt es mit zu Boden. In Boss-Arenen liegt es vor dem Eingang.
  - Im Koop kann es auch der andere bringen.

## 5. Tag, Nacht und Wetter

**Ein Tag dauert 12 Minuten.** Das hat Daniel nach seinem Test am 28.12.2026 entschieden. Licht, Himmel und Klang ändern sich fließend, die Tagesabschnitte wachsen im gleichen Verhältnis mit.

**Nur am ersten Abend geht die Uhr langsamer,** von 16:30 bis 18 Uhr. So kommt 19 Uhr nach 8 Minuten statt nach 75 Sekunden, und der erste Pegeldienst erst nach dem ersten Tauchgang und dem geleerten Becken (Abschnitt 20). Die Zahl steht in `content/spielwerte.json`.

An vier Fragen messen wir das auch in späteren Stufen: Schafft man einen Ausflug samt Heimweg an einem Tag? Freut man sich auf 19 Uhr, oder stört es? Ist die Nacht lang genug, um schön zu sein, und kurz genug, um nicht zu nerven? Hat man Zeit, den Bewohnern zuzusehen?

Damit das Testen nichts anderes verschiebt, hängen Kampf, Luft und Essen an Minuten, nur Garten, Funk, Tagesabläufe und Wetter an Spieltagen.

| Zeit | Licht | Was anders ist |
|---|---|---|
| 5 bis 8 | rosa Nebel | Beste Angelzeit, Gegner schlafen |
| 8 bis 18 | hell | Normal |
| 18 bis 21 | warm, lange Schatten | 19 Uhr Pegeldienst, alle Bewohner kommen zum Haus |
| 21 bis 5 | dunkelblau, Lampen, Quallenlicht | Andere Fische, mehr und stärkere Gegner, nächtliche Funksender, Leuchtalgen sammeln |

**Schlafen** geht in jedem Bett in einem geschlossenen Raum: im Hafen, im selbst gebauten Haus, in der Unterwasserbasis.

- **Zwei Möglichkeiten:** bis zum Morgen oder bis kurz vor 19 Uhr. Den Pegeldienst verschläft man nie aus Versehen: **E am Bett** nimmt, was als Nächstes kommt, von 6 bis 18:30 Uhr den Abend, sonst den Morgen um 6. Von 18:30 bis 20 Uhr liegt man nur und ruht. Wer lieber bis zur anderen Zeit schläft, drückt **R**. Beides steht mit der Uhrzeit über dem Bett. Im Liegen wählt R um, solange die Zeit noch nicht springt.
- **Das Bett** heilt ganz. **Am Rastplatz** kann man bis zum Morgen dösen, das heilt zur Hälfte: einmal E setzt sich, noch einmal E döst, von 20 bis 6 Uhr. So sitzt niemand eine Nacht fest, auch weit draußen.
- **Nie Pflicht:** Es gibt keine Müdigkeit und keinen Nachteil, wenn man durchmacht.
- **Nicht,** solange ein Gegner einen verfolgt, im Gespräch, an der Leine der Hangklemme, im Kampf gegen einen Boss oder während das Meer sinkt. Jede Bewegung und jeder Treffer lässt einen wieder aufstehen.
- **Nach zwei Sekunden Liegen** springt die Zeit. Was über Nacht nachwächst und sich füllt, ist am Morgen da. Verschlafene Stunden schlagen nicht nach.
- **Zu zweit** legen sich beide hin, dann springt die Zeit. Liegt nur einer, läuft die Uhr normal weiter, und er ruht sich aus. Wollen beide zu verschiedenen Zeiten auf, gilt die frühere.
- Was in der Nacht geschehen ist, geschieht trotzdem: Pflanzen wachsen, das Tonband hat aufgenommen, jemand hat etwas vor die Tür gelegt.

| Wetter | Wirkung |
|---|---|
| Klar | Weite Sicht, Sterne in der Nacht |
| Nebel | Man hört mehr, als man sieht. Gegner bemerken einen später. |
| Regen | Füllt kleine Becken, weicht Salzkrusten auf (siehe Kampf), Bewohner bleiben drinnen |
| Salzsturm | Nur an Land. Sicht kurz, Rastplätze werden wichtig, danach liegt frisches Salz frei |
| Gewitter | Funk spinnt, Blitze schlagen in Masten ein. Selten. |

**Das Wetterglas** hängt im Pegelhaus. Wer morgens hineinschaut, sieht an den Salzkristallen, ob abends Nebel, Regen oder Sturm kommt. Es sagt nie, was dann geschieht.

Wetter kündigt sich an: Möwen fliegen tiefer, Rosa holt die Wäsche herein, das Wasser riecht im Text der Bewohner anders. Es wirkt nach: Pfützen, nasses Holz, Salz auf den Fenstern.

## 6. Welt

**Eine zusammenhängende Welt, rund 1200 Felder breit und 300 tief.** Von Rand zu Rand läuft man etwa dreieinhalb Minuten. Das Riff aus dem Prototyp ist die Mitte davon.

**Das Riff wächst** (Daniel, 1.1.2027). Der Prototyp war für 20 bis 25 Minuten gedacht, man lief in 17 Sekunden hindurch. Für zwei Stunden wird es rund dreimal so breit und doppelt so tief. Das Bisherige bleibt, wie und wo es ist, Neues schließt daran an.

| Ort | Wo | Was es nur dort gibt |
|---|---|---|
| Kalkhöhlen | unter der Mitte | abbaubarer Fels, dunkel, ein eigener Stein für Mörtel und Beschläge |
| Alter Kutter | im Westen | Blech und ein Bauplan |
| Korallengarten | flach, westlich vom Hafen | Essen und Schmuck fürs Haus |
| Steilhang | im Osten | tief, seltene Funde |
| Kluft | ganz unten | nur mit viel Luft, der beste Bauplan |
| Salzpfannen | im Osten, erst trocken | Salz im Überfluss, dafür viele Krabben |

- Namen und Lage sind Startwerte. **Jeder Ort lohnt sich zweimal,** nass und trocken, und hat etwas, das es nur dort gibt.
- **Besseres Zeug öffnet Orte:** Licht die Höhlen, Luft die Kluft, Leitern und Klemme den Steilhang.
- **Abbaubarer Fels** kommt nur in den Höhlen und in einzelnen Adern vor. So gräbt sich niemand an der Geschichte vorbei.
- Was unter dem neuen Wasserstand liegt, bleibt auch nach der ersten Schleuse zum Tauchen da.

- **Von Hand gebaut:** Hafen, Schleusen, Wohnorte, Quest-Orte, Arenen, sieben besondere Orte je Stufe
- **Aus dem Startwert der Welt:** Höhlen, Vorkommen, Pflanzen, kleine Fundstellen dazwischen
- **Man sieht immer etwas, das man noch nicht erreicht:** ein Licht in der Tiefe, ein Mast am Horizont.
- **Reisen:** Der **Korb** ist ein Lift an der Felsnadel. Jede geöffnete Schleuse gibt eine Haltestelle frei. Dazu Rastplätze, zwischen denen man reisen kann, sobald man sie ausgebaut und angezündet hat. **Wer etwas Lebendes trägt oder führt, geht zu Fuß.** Der Lift geht, aber er schaukelt. Rastplätze brennen nur im Trockenen oder in einem leergepumpten Raum.
- **Der Kahn:** ein kleines Ruderboot für die Oberfläche, solange dort eine ist. Er sinkt mit dem Meer.
- **Karte:** zeichnet sich beim Gehen. Unbekanntes bleibt weißes Papier. Eigene Zeichen setzen ist möglich. **Frühere Wasserstände** lassen sich als feine Linien einblenden, jede mit dem Tag, an dem das Meer dort stand.

### Kompass und Karte

**Man weiß immer, wohin die gewählte Aufgabe führt.** Eine schmale Leiste oben am Bildschirm, gebaut wie die Peilnadel eines Funkgeräts.

- **Sie zeigt** Richtung, Entfernung in Schritten und ob es hinauf oder hinunter geht.
- **Eine Aufgabe zur Zeit:** Man wählt sie im Pausenmenü oder auf der Karte. Am Anfang ist es die Hauptgeschichte. Eine neue Aufgabe drängt sich nie vor.
- **Dazu das eigene Bündel,** und im Koop der andere Spieler in seiner Schalfarbe.
- **Sie zeigt zum Eingang, nicht durch die Wand:** Jedes Ziel in einer Höhle kennt seinen Zugang. Dorthin führt sie zuerst.
- **Nahe am Ziel lässt sie los:** Ist man im selben Raum und auf rund 12 Felder heran, steht dort nur noch „Hier irgendwo“, dazu ob es höher oder tiefer liegt. Das Finden bleibt beim Spieler.
- **Eine Zutat verfolgen:** Aus dem Craften-Fenster lässt sich jedes Material auf den Kompass legen. Er zeigt die Gegend, in der man es zuletzt gefunden hat. Ist es dort leer, steht dabei, wann es nachwächst und wer es sonst hat. Unbekanntes zeigt nur das Gebiet und ob es nass oder trocken vorkommt.
- **Geheimes zeigt sie nie:** keine versteckten Orte, keine seltenen Vorkommen, keine Begebenheiten. Kennt die Figur einen Ort noch nicht, zeigt sie nur die Gegend, die jemand genannt hat.
- **Wartet eine Aufgabe auf etwas,** etwa auf 19 Uhr, steht das da statt einer Richtung.
- **Abschaltbar,** ohne Kommentar des Spiels.

**Die Karte** (Taste M) zeichnet sich beim Gehen. Sie zeigt eigene Zeichen, Bündel, Rastplätze und die Gegend der gewählten Aufgabe, mit dem Stift umkreist. Der Kreis hat nie das Ziel in der Mitte. Darunter steht, wohin der nächste Schritt führt („Zum Funkgerät“), nicht der Name der ganzen Aufgabe. Solange erst wenig gezeichnet ist, beginnt die Karte eine Stufe näher. Liegt es in einer Höhle, umkreist er ihren Zugang. Ist der Kompass aus, fehlt er. Gezeichnet wird nur, was die Figur wirklich gesehen hat, rund 18 Felder zur Seite und 11 nach oben und unten. Was hinter Fels liegt, bleibt weiß, sonst verriete sie verborgene Kammern. Zu zweit zeichnen beide an derselben Karte. Allein steht das Spiel still, solange sie offen ist, zu zweit läuft es weiter.

**Eigene Zeichen:** Kreuz, Fragezeichen, Stern, Anker, Luftblase, Achtung, dazu ein Wort mit höchstens 24 Zeichen. Je Feld eines, höchstens 99. **Ohne gewähltes Zeichen setzt ein Klick nichts,** die Maus ist dann eine Hand zum Verschieben. Erst wer ein Zeichen wählt, sieht es blass an der Maus, der nächste Klick setzt es, und die Hand ist wieder leer. Wer dabei zieht, verschiebt die Karte und setzt nichts. Ein gesetztes Zeichen lässt sich auf ein anderes Feld ziehen. Das Wort ist freiwillig. Beide sehen und löschen alle, auch in der Pause.

### Vorbereiten lohnt sich: die künftige Wasserlinie

**Was man vor dem Absenken tut, soll danach zählen.** Dafür muss man wissen, wie weit das Meer sinkt.

- **Eddas Kreidestrich:** Wer eine Schleuse zum ersten Mal berührt hat, sieht am Fels einen feinen Strich, wo das Wasser danach steht. Auch auf der Karte lässt er sich einblenden, neben den früheren Wasserständen.
- **Nur, wo man schon war.** Unentdecktes und Geheimes verrät der Strich nie. Bei der letzten Schleuse gibt es keinen.
- **Man sieht den Strich, nicht die Folgen.** Was dort strandet oder verloren geht, sagt er nicht.
- **Der Pegel zählt Meter über dem Grund des Riffs** und beginnt bei 28. Der Nullpunkt steht fest (`zeroY` in `content/spielwerte.json`): Was später darunter dazukommt, ändert keine Zahl. Sinkt das Meer tiefer, steht ein Minus davor.
- **Am Fels ist die Kreide dicht, über offenem Wasser nur gestrichelt.** Auf der Karte ist hell schraffiert, was danach trocken liegt. Links am Pegel steht eine zweite Marke für das Meer, denn in Mulden bleibt das Wasser höher stehen.
- **Abschaltbar.** Wer sich überraschen lassen will, wischt ihn weg: mit X an der Schleuse oder auf der Karte. Ein Schalter gilt für beides.

### Tümpel, in denen jemand wohnt

- **Jedes gestrandete Tier sieht ein wenig anders aus,** und zwar schon, bevor man sich entscheidet: eine Kerbe im Panzer, ein heller Arm, ein fehlender Stachel.
- **Gerettete ziehen in das nächste passende Wasser.** Kommt man vorbei, erkennt man sie am Merkmal. Sie erkennen einen auch.
- **Wer gekämpft hat, sieht es auch:** Das Merkmal bleibt am Stück, das man mitgenommen hat.
- Höchstens fünf Tiere je Tümpel, damit es kein Gewimmel wird. Verschwinden tut keines: Ist einer voll, ziehen sie weiter.

### Die Stufen

| | Nass | Trocken | Stimmung | Moment, den man nicht vergisst |
|---|---|---|---|---|
| **1 Riff** | Korallen, Licht, flaches Wasser | Kalkgebirge, Salz und Rost | Staunen | Das Meer sinkt zum ersten Mal am eigenen Hafen |
| **2 Algenwald** | Haushoher Tang, grünes Zwielicht, Verirren | Moor aus toten Algen, Irrlichter, Morast | Unheimlich und schön | Der Wald legt sich hin |
| **3 Wrackfeld** | Schiffe wie Häuser, Räume mit Luft, Strömung | Schrottwüste, Wind singt in Rümpfen | Abenteuer | Ein Schiff legt sich zur Ruhe, vor deinen Augen. Wie, das liegt an dir. |
| **4 Versunkener Ort** | Straßen, Laternen, eine Schule, Stille | Ruinenstadt, in der jemand gewohnt hat | Wehmut | Die Turmuhr geht wieder, in dem Moment, in dem das Wasser sie freigibt |
| **5 Tiefer Graben** | Dunkelheit, eigenes Licht, Wärme | geheim | Angst und Nähe | geheim |

### Jede Stufe bewegt sich anders

Neue Farben reichen nicht. In jeder Stufe lernt man eine neue Art, sich zu bewegen, nass und trocken:

| Stufe | Nass | Trocken |
|---|---|---|
| 1 | frei tauchen, von Luft zu Luft | klettern, wo man geschwommen ist |
| 2 | sich am Tang hochziehen, der Wald schwankt und öffnet Gassen | Bohlen über den Morast legen, zu langes Stehen sinkt ein |
| 3 | sich von Strömungen tragen lassen, durch Räume mit Luft | Wurfhaken, und der Wind schiebt |
| 4 | über Dächer und durch Fenster, eigenes Licht wählt den Weg | Seilrutschen zwischen den Häusern, Innenräume |
| 5 | geheim | geheim |

### Besondere Orte je Stufe

Sieben je Stufe, davon höchstens drei für die Hauptgeschichte. Mindestens einer ist nur nass erreichbar, einer nur trocken, einer nur nachts lesbar. Wer den bei Tag findet, sieht, dass dort noch etwas fehlt, etwa eine Schrift, die kaum zu erkennen ist.

**Alte Gebiete bleiben lohnend:** In jeder Stufe gibt es mindestens drei Stellen, die erst späteres Werkzeug öffnet, etwa ein Vorsprung für den Wurfhaken oder Gestein für die Messinghacke. Man sieht sie beim ersten Besuch. Die Messinghacke bekommt man schon im nassen Ort, damit dafür noch viel Spiel übrig ist.

1. **Riff:** Kielbogen, Lotnische, Salzfenster, Veits Glocke, das Becken des Herrn Direktor, der warme Stein, die Möwenkolonie
2. **Algenwald:** Rosas Gewächshaus, der hohle Tangbaum, die Quallenlichtung, das Bootshaus ohne See, der Kinderspielplatz, die Pilzhöhle, das stille Becken
3. **Wrackfeld:** Iljas Schiff, der Frachter mit dem Klavier, das Ankerfeld, der Leuchtturm auf der Seite, die Kombüse, die Funkerkabine, der Friedhof der Rettungsboote
4. **Ort:** Schule, Postamt, Kirche mit Uhr, Gasthaus, das Haus mit der blauen Tür, Bahnhof ohne Gleise, Kino

## 7. Abbauen, Bauen und der Hafen

- **Raster:** ein Feld ist ein Meter. Abbaubar ist nur, was heller und körniger aussieht als fester Fels.
- **Abbau:** Risse in drei Stufen, Splitter in der Farbe des Materials, ein eigener Ton je Material. Fundstücke fliegen von selbst zur Figur. Liegt hinter dem Gestein ein Hohlraum, klingt es hohl.
- **Bauen** geht überall, wo Platz ist, auch unter Wasser. Alles Gebaute lässt sich mit der Hand wieder abbauen und kommt vollständig zurück. Reichweite 6 Felder. Bauteile brauchen eine Berührung mit Boden, Wand oder einem anderen Bauteil, Statik gibt es sonst keine.
- **Vor dem Setzen sieht man, was entsteht:** Das Bauteil steht durchscheinend an seinem Platz. Geht es nicht, ist es rostrot durchgestrichen, und der Grund steht daneben: „Zu weit weg“, „Hier hält nichts“, „Da steht jemand“. Der Satz steht auf der Seite, auf der die Figur nicht steht, und verdeckt weder sie noch ein Tier.
- **Taste halten baut weiter:** eine Reihe Stege oder eine Leiter in einem Zug. Mit der Maus dorthin, wohin man zeigt, ohne sie in einer Linie vom letzten Stück weiter. Treppen, Dächer und Möbel lassen sich spiegeln.
- **Stege** lassen einen von unten durch, und mit S und Leertaste fällt man hindurch, immer eine Lage auf einmal. Eine einzelne Lage hält auch seitlich nicht auf, sonst käme man unter einen Steg in Sprunghöhe gar nicht erst darunter. Übereinander gesetzt sind Stege eine Wand. Für Wasser und Tiere bleibt jeder Steg dicht und fest.
- **Rückwände** liegen hinter der Figur und machen aus vier Wänden ein Zimmer. Es gibt sie aus jedem Wandstoff, sie sind nur fürs Auge und nie Pflicht.
- **Vorausbauen lohnt sich:** Leitern, Seile und Stege, die man unter Wasser setzt, sind nach dem Absenken der Weg durchs Gebirge. **Wegzeichen** leuchten im Dunkeln, zeigen in eine Richtung und bleiben auch trocken stehen.
- **Wasser vorbereiten:** Ein Becken über einer Stelle, an der man kämpfen will, und ein Schleusentor daran. Aufgemacht, steht unten alles kurz unter Wasser.
- **Bauen und Kämpfen:** Näher als 3 Felder an einem angreifenden Gegner kann man nichts setzen. Kommt ein Gegner 5 Sekunden lang nicht an dich heran, zieht er sich in Deckung zurück und erholt sich. Eingemauerte graben sich durch den Boden heraus und kommen daneben wieder hoch, denn Gegner zerstören nie, was du gebaut hast. In Boss-Arenen gehen nur Steg und Leiter, und ein Licht lässt sich ablegen. Stößt ein Boss gegen etwas Gebautes, löst es sich und liegt wieder in der Tasche, kaputt geht es nie. Danach kommt alles zurück in die Tasche, außer man lässt es mit Absicht dort. Was man nach dem Kampf für die Wahl braucht, darf man auf der markierten Fläche bauen und graben.
- **Bauten erinnern sich:** Was unter Wasser stand, hat trocken einen Salzrand und Muscheln.
- **Becken bauen:** Wer vor dem Absenken eine dichte Mulde baut, behält dort Wasser. Darin überleben Algen, Fische und manches Quest-Ergebnis.

### Zimmer und Einzug

Wer einziehen soll, braucht ein Zimmer: rundum geschlossen, mindestens 6 × 4 Felder, Tür, Licht, Bett. Dazu **ein persönliches Stück**, das die Person erwähnt, wenn man zuhört. Ein Schild an der Tür zeigt, was noch fehlt.

**Niemand wartet auf ein Zimmer:** Die vier Hauptfiguren schlafen bis dahin in der Stube, und die Geschichte geht sofort weiter. Sie hängt nie am Zimmerbau. Wer lieber anderswo wohnt, etwa auf dem eigenen Schiff, gilt trotzdem als eingezogen und bekommt auf Wunsch eine Kammer für Besuche.

Bewohner richten sich danach selbst weiter ein: Wäsche, Töpfe, Bilder, Gerümpel. Der Hafen wird voller und lauter.

### Ein Haus unterwegs

**Man darf überall ein eigenes Haus bauen,** so viele man will, an Land und unter Wasser. Der Hafen bleibt das Zuhause der anderen, das eigene Haus gehört dem Spieler.

- **Ab wann es zählt:** geschlossener Raum mit Tür, Licht und Bett. Dann kann man darin schlafen und nach einer Ohnmacht dort aufwachen, wenn man es so gewählt hat.
- **Mit Lager und ausgebautem Rastplatz** wird daraus ein Stützpunkt: craften, einlagern und zu jedem anderen Stützpunkt oder in den Hafen reisen.
- **Man kommt immer heim:** Wer weit draußen ist, stellt einen einfachen Rastplatz auf (3 Kalk, 1 Segeltuch). Ausgebaut führt er zurück.
- **Auf der Karte** hat jedes Haus ein eigenes Zeichen und einen Namen, den man selbst vergibt. Der Kompass kann dorthin zeigen.
- Gegner kommen nicht hinein und machen nichts kaputt. Bewohner schauen manchmal vorbei und sagen etwas dazu.
- **Nie Pflicht.**

**Der Hafen wächst in fünf Zuständen:** verlassen, bewohnt, belebt, Dorf, Zuhause. Jeder ändert Licht, Geräusche und Musik.

### Die Unterwasserbasis

**Man kann unter Wasser wohnen.** Ein geschlossener Raum unter Wasser lässt sich leerpumpen. Danach ist er trocken, und man atmet darin.

- **Raum:** rundum geschlossen, mindestens 4 × 3 Felder. Die **Pumpe** leert ihn sichtbar und hörbar in einigen Sekunden.
- **Luke:** sitzt im Boden und bleibt offen, ohne dass Wasser eindringt. So kommt man hinein und hinaus. Drinnen füllt sich die Luft wie an der Oberfläche.
- **Fenster** zeigen das echte Riff davor. Licht im Raum lockt nachts Tiere an, und manche schauen herein.
- **Ein Loch in der Wand** lässt Wasser einlaufen. Nichts geht dabei kaputt oder verloren. Abdichten, neu pumpen, fertig.
- **Tiefe:** Je tiefer, desto festere Wände braucht es. Holz und Riffblock halten in Stufe 1, Kalkwand bis Stufe 2, Eisenwand bis Stufe 3, Ziegelwand bis Stufe 4. Zu schwache Wände knarren, und der Raum lässt sich nicht leerpumpen. An der Pumpe sitzt von Anfang an ein **Manometer** mit einem Strich je Wandart. Man sieht also vor dem Bauen, was hält.
- **Undicht?** Die Pumpe zeigt die Stelle: Dort steigen Blasen auf, und das Feld blinkt. Die Anzeige an der Pumpe sagt, warum. Im tiefen Graben hält keine.
- **Einrichten** geht wie im Hafen. Ein Lager zählt auch hier beim Craften mit. Mit Bett und Rastplatz kann man hier aufwachen und hierher reisen.
- **Sinkt das Meer, steht die Basis an Land.** Sie bleibt ganz und nutzbar, mit Salzrand, Muscheln und tropfenden Wänden. Aus dem Haus im Wasser wird ein Haus auf dem Trockenen, und Bewohner sagen etwas dazu.
- **Zu zweit** gehört sie beiden.
- **Nie Pflicht:** Keine Quest und keine Schleuse verlangt eine Basis.

### Die Wasserregeln, genau

1. **Nass** ist ein Feld, das offen mit dem Meer verbunden ist oder zu einem Becken gehört. Wände, Türen und Luken halten Wasser auf.
2. **Raum:** rundum dicht, höchstens 400 Felder. Die Pumpe senkt das Wasser darin Reihe für Reihe.
3. **Trocken ist nicht dasselbe wie frisch.** Ein dichter Raum bleibt trocken, auch wenn man fort ist. Frische Luft holt die Pumpe über einen Schlauch von oben, und zwar nur, solange ein Spieler im Raum ist. Kommt man zurück, läuft sie von selbst an, darum kann man dort schlafen und aufwachen. Bewohner bleiben nie allein unter Wasser und ziehen nicht ein, auch nicht, wenn einer von zweien aufpassen würde. Das Manometer zeigt beides: „Dicht“ und „Frische Luft“.
4. **Loch in der Wand:** Unter dem Meeresspiegel läuft der Raum voll, darüber läuft er aus.
5. **Schwall:** Öffnet man ein Becken, fällt das Wasser an der Öffnung hinunter und bedeckt unten für 3 Sekunden ebenso viele Felder. Ist die Mulde unten dicht, bleibt es dort stehen.
6. **Nass wird,** wer Schwall, Guss oder Becken berührt, und zwar 15 Sekunden ab der letzten Berührung.
7. **Nachfüllen:** Regen füllt ein Becken bis zu seinem früheren Stand. Becken, die ein Kampf oder eine Quest braucht, sind spätestens nach zwei Tagen wieder voll. Schöpfen verbraucht nichts. Wohnt jemand darin, bleibt die Pumpe stehen.
8. **Wie fest eine Wand sein muss,** hängt am Gebiet, nicht am heutigen Pegel.

**Geschützt:** Orte der Geschichte und der Quests kann man weder abbauen noch zubauen, und sie laufen beim Absenken immer leer, außer eine Quest will es anders. Man erkennt sie am festen Fels. Verlangt eine Quest dort eigenes Bauen, gibt es drei Flächen: den festen Kern, eine schraffierte **Arbeitsfläche,** auf der nur zählt, was die Aufgabe braucht, und den freien Rest. Die Arbeitsfläche ist von Anfang an für Fremdes gesperrt, damit nichts im Weg steht, wenn die Quest beginnt.

**Technik zuerst:** Ferdl zeigt vorab eine kleine Probe mit einem Raum im Riff, weil Wasser bisher nur eine Oberfläche und einzelne Becken kennt.

### Der Steg wandert mit

Mit jeder Schleuse entsteht an der neuen Haltestelle des Lifts ein **unterer Steg am Wasser.** Dort angelt man, dort legen Händler und Gäste an, dort wird angetrieben, was das Meer bringt. Der alte Steg oben bleibt Terrasse und trägt die Kerben von früher.

## 8. Material

| Stufe | Nass reichlich, trocken spärlich | Immer | Nur trocken |
|---|---|---|---|
| 1 | Algenfaser | Kalk, Treibholz, Wrackblech, Segeltuch | Korallenbruch, Salz |
| 2 | Riesentang, Leuchtalge | Harz | Moorholz, Schilfstroh |
| 3 | Schwamm | Eisen, Kupferdraht, Tauwerk, Schiffsglas | Teer |
| 4 | Perlmutt | Messing, Ziegel, Stoff | Uhrwerk, Papier |
| 5 | geheim | geheim | |

**Wann man was hat:** Nach Schleuse 1 taucht man in Gebiet 2 und kämpft in Gebiet 1, und so weiter.

### Was Tiere zurücklassen und was daraus wird

**Das Tier bestimmt das Material, das Können den Bonus.** Jedes Tier gibt sicher ein Stück. Wer seine Schwäche ausnutzt **oder es rettet,** bekommt ein zweites, nie mehr. Der Bonus bleibt am Tier gemerkt, egal wer danach womit weitermacht. Zufall gibt es dabei keinen, auch keine seltenen Varianten, keine Güteklassen und nichts Besonderes für den letzten Treffer.

| Tier | Sicher | Dafür gibt es das zweite Stück |
|---|---|---|
| Salzkrabbe | Schere | Rücken treffen. Das zweite Stück ist ein Panzersplitter. |
| Kalkigel | Panzersplitter | gegen eine Wand rollen lassen |
| Spuckseestern | Giftblase | mit dem Haken von der Decke holen |
| Moorhüpfer | Sehne | bei der Landung erwischen |
| Irrlichtqualle | Giftblase | mit eigenem Licht aus dem Morast locken |
| Schlickaal | Sehne | an den Blasen erkennen und beim Auftauchen abfangen |
| Rostkrebs | Panzersplitter | hinter dem Schild treffen |
| Kabelwurm | Sehne | erkennen, bevor er zugreift |
| Laternenfisch | Tinte | selbst nass machen, damit er leuchtet |
| Schulschwarm, gilt als einer | Tinte | mehrere mit einem Angriff erwischen |
| Türsteher | Schere | durch Klopfen herauslocken. Das zweite Stück ist ein Panzersplitter. |

Die Möwenbande lässt nichts zurück als das, was sie gestohlen hat. Beim Retten kommt die Beute aus Abgelegtem: einer leeren Hülle, abgestreifter Haut, etwas aus dem Nest.

**Schon das erste Stück reicht für etwas Neues.** Es soll etwas ermöglichen, das man vorher nicht konnte (Abschnitt 9, Dinge aus Beute). Erst danach verbessert Beute, was man schon hat.

| Beute | Wofür |
|---|---|
| **Panzersplitter** | Prallkeil, Panzerjacke, erste Verbesserung für Haken, Hammer, Ruderblatt, Nietzange, Bullauge und Ankerkette |
| **Schere** | Hangklemme, erste Verbesserung für die Harpune, Scharfer Krebs, Klammern und Haken zum Einrichten |
| **Sehne** | erste Verbesserung für Schleuder, Tangsichel, Spannarmbrust und Wurfnetz, stärkere Angel |
| **Giftblase** | Spuckbalg, Köder für große Fische (1 Giftblase, 1 Algenfaser, ohne passenden Fisch bleibt er erhalten), erste Verbesserung für Spritze, Entermesser und Leuchtpistole |
| **Tinte** | Farben für Bilder und Schilder, dazu ein eigener Gegenstand in Stufe 4 |

**Bei diesen fünf Arten bleibt es,** sonst wird die Tasche voll. Bossstücke kommen dazu, die stehen in Abschnitt 11.

**Niemand muss farmen.** Verbessern kostet beim ersten Mal Material aus dem Gebiet und **1 Beute.** Für jeden Gegenstand reichen höchstens drei Begegnungen, ohne Schlafen und ohne Händler dazwischen. Was knapp wird, bekommt einen niedrigeren Preis oder eine feste Fundstelle.

**Zu zweit** fällt die Tierbeute für den Zweiten weg: Hat einer etwas gebaut oder verbessert, zahlt der andere beim ersten Mal nur die gewöhnlichen Stoffe. Das gilt auch, wenn er später dazukommt.

**Wofür etwas gut ist, erfährt man ohne Nachschlagen:** Die Tasche nennt es sofort. Neue Beute liegt beim Öffnen schon vorn, und zuerst steht, was man daraus gleich bauen kann, darunter, was noch fehlt. Im Skizzenbuch zeigt ein beobachtetes Tier seine Schwäche und seine Beute, von dort geht es mit einem Klick zum Rezept. Wer gleich kämpft oder rettet, bekommt denselben Eintrag beim Einsammeln. Zu zweit haben ihn beide. Es gibt keine Mindestzeit und keinen Bonus für Vollständigkeit.

### Der Faden: Fund, Bau, Weg

**Jedes Gebiet gibt das, womit man das nächste schafft.** Nichts liegt nur herum, und kein Weg endet ohne Fund.

| Abschnitt | Man findet | Daraus wird | Und damit |
|---|---|---|---|
| Bis Schleuse 1 | Kalk, Wrackblech, Segeltuch, Algenfaser | Hacke, Lufttasche, Halterungen | tiefer ins Riff, zur ersten Schleuse |
| Nach Schleuse 1 | Harz, Tang, Leuchtalge, erste Beute | Waffen, Eimer, Esse, Tanglunge, Netz | kämpfen im Kalkgebirge, tauchen im Algenwald |
| Nach Schleuse 2 | Eisen, Kupferdraht, Schiffsglas, Tauwerk | Kupferhelm, Wurfhaken, neue Waffen | durchs Moor, in die Schiffe hinein |
| Nach Schleuse 3 | Messing, Stoff, Perlmutt, Teer | Tiefenanzug, Messinghacke, Luftfass, Ankerkette | über die Schrottwüste, in den versunkenen Ort, zurück an alte Stellen |
| Nach Schleuse 4 | Uhrwerk, Papier, Geheimes | Schleusentor mit Uhrwerk, Bilder und Lampen, Geheimes | die Ruinenstadt, dann in den Graben |

**Regeln für Funde:** Jeder Stoff hat mindestens drei Verwendungen, eine davon für den Hafen oder einen Menschen. Jeder Umweg endet an etwas: Material, ein Stück für die Wand, ein Satz Geschichte. Was für die Geschichte wichtig ist, liegt nie in einer zufälligen Höhle. Wer neues Werkzeug hat, trifft es in derselben Stunde auf etwas, das genau danach verlangt.

### Nichts Nützliches ist je verloren

- **Was nass reichlich wächst, findet man trocken noch spärlich:** vertrocknete Algen an den Felsen, Tang im Moor, Muscheln in den Gassen. Mindestens fünf feste Stellen je Stoff, sie wachsen nach.
- **Tausch:** Alle drei Tage legt ein Händler am Hafen an. Er führt alles, was ein nützliches Rezept verlangt, **aber jeden Stoff erst, wenn man ihn selbst schon finden könnte.** Was es nur trocken gibt, führt er also erst nach der Schleuse, die das Gebiet trockenlegt. Einmal freigegeben, bleibt es so. Dasselbe gilt für Pakete, Geschenke von Tieren und alles, was angetrieben wird. So überspringt niemand eine Stufe. Mehl, Zucker und Bohnen führt er von Anfang an. Ein Stück kostet so viel wie zwei gewöhnliche Stoffe desselben Gebiets oder zwei Schleusengroschen.
- **Was nachwächst:** Pflanzen nach 2 Tagen, Vorkommen und Treibgut nach 3. Selbst Gegrabenes bleibt gegraben, und in Bauten wächst nichts hinein.
- **Mindestmengen:** Jede Welt hat von jedem Schleusenmaterial das Dreifache und von jedem Ausrüstungsmaterial das Doppelte, erreichbar und unabhängig vom Startwert. Im Koop wird die Ausrüstung für zwei gerechnet. Gezählt wird alles zusammen, was man in einem Gebiet bauen kann, nicht jedes Rezept für sich.
- **Prüfregel für Kodo:** Ein Test rechnet für jedes Rezept aus, ab welcher Schleuse man es bauen kann, auch ohne jeden Vorrat. Alles, was für ein Gebiet gedacht ist, muss dort auch gehen.
- **Vor dem Umlegen** sagt das Spiel, wenn ein nützliches Rezept offen ist, dessen Zutat danach seltener wird.

### Sammeln fühlt sich nicht überall gleich an

Das meiste baut man ab. Je Stufe verlangt mindestens ein Stoff einen eigenen Handgriff:

| Stufe | Stoff | Handgriff |
|---|---|---|
| 1 | Segeltuch | an der Kante fassen und mit der Strömung abziehen |
| 2 | Riesentang | unten durchtrennen, er steigt auf, oben einfangen. Rosa leiht beim ersten Gespräch ihre kleine Schere, lose Stiele am Waldrand reißen auch mit der Hand. |
| 2 | Harz | anritzen, weitermachen, später holen. Jede Stelle gibt 3 Stück. |
| 3 | Wrackblech am Schiff, Eisen | Nieten lösen, dann fällt die ganze Platte. Nicht darunter stehen. |
| 4 | Perlmutt | die Muschel öffnet sich nur, wenn man das Licht ausmacht und stillhält |

**Beim zwanzigsten Mal geht es schneller:** Besseres Werkzeug löst mehrere Nieten, Tangstiele oder Felder auf einmal. Grundstoffe aus alten Gebieten werden so nie zur Arbeit.

**Taschenplatz:** feste Fächer, die wachsen, siehe unten. So hat Daniel am 1.1.2027 entschieden, vorher war die Tasche unbegrenzt. **Lager** im Hafen: Alles darin zählt beim Craften mit.

### Tasche, Schnellleiste und Truhen

**Die Tasche hat Fächer, und man ordnet sie selbst** (Daniel, 1.1.2027). Alle Zahlen sind Startwerte, Kodo stimmt sie ab.

| Tasche | Fächer | Woher |
|---|---:|---|
| Umhängetasche | 24 | von Anfang an |
| Seesack | 32 | Riff, Nähtisch |
| Rückentrage | 40 | Riff oder Algenwald, Nähtisch Stufe 2 |
| später | bis 56 | eine je zwei Stufen |

- **Voll nach einem langen Ausflug,** rund 20 Minuten (Daniel, 1.1.2027). Dafür gehen Material und Bauteile bis 20 auf einen Stapel, Essen bis 10, Werkzeug, Waffen und Kleidung einzeln. Ein Testspieler misst nach, ob das stimmt.
- **Was keinen Platz braucht:** was man am Körper trägt, also auf den sechs Plätzen um die Figur, und alles, was zu einer Aufgabe, einer Schleuse oder einem Boss gehört. Davon kann man nichts verlieren und nichts wegwerfen. Waffen, Hilfsmittel und Werkzeug liegen in einem Fach, auch das, was man gerade in der Hand hat. So wandert beim Wechseln nichts durch die Tasche.
- **Umräumen wie man will:** Ding ziehen und loslassen. Auf ein leeres Fach legt es ab, auf gleiches stapelt es, auf anderes tauscht es. Umschalt-Klick schickt es dorthin, wo es hingehört: an die Figur, in die offene Truhe, zurück in die Tasche. Rechts ziehen nimmt die Hälfte. Dasselbe geht zwischen Tasche, Figur, Schnellleiste und Truhe. Was aus der Truhe auf die Schnellleiste soll, kommt dabei in die Tasche. Eigene Ordnung bleibt, auch nach dem Laden.
- **Sortieren ist ein Knopf,** keine Ansicht: Er räumt einmal auf. Was einen Stern hat, bleibt liegen.
- **Voll:** Das Spiel sagt es ruhig und rechtzeitig. Was nicht passt, bleibt liegen und verschwindet nie. Wer craftet, sieht vorher, ob Platz ist, und „so viele wie möglich“ meint nur, was hineinpasst. Ein Bündel nach einer Ohnmacht kann man in Teilen einsammeln.
- **Wegwerfen** ist möglich: hinausziehen legt das Ding vor die Füße.
- **Nichts zieht sich von selbst an.** Neue Kleidung liegt in der Tasche, mit einem Punkt. Man zieht sie auf die Figur, mit Doppelklick, Umschalt-Klick oder E. Ein Platz leuchtet, wenn etwas Passendes gezogen wird.
- **Alte Spielstände:** Passt nicht alles hinein, steht das Übrige in einer Truhe im Hafen.

Was hier steht, geht vor, falls eine Regel weiter unten noch von der unbegrenzten Tasche ausgeht.


- **C öffnet ein Fenster mit zwei Reitern:** Tasche und Craften. Die Tasche ist ein Segeltuch, das sich unter der Figur ausrollt, mit einem Fach je Platz. In der Welt bleibt die Figur zu sehen: Das Tuch hat höchstens vier Reihen und wird ab der Rückentrage breiter statt höher. Steht die Figur tiefer im Bild, hängt es oben. Wer nach einer Gruppe wie „Bauteile“ sucht, sieht sie eingefärbt. Der Anhänger am Tuch zeigt Beschreibung, Werte und wofür man das gewählte Ding braucht.
- **Was nur in etwas anderem steckt, ist Material,** auch wenn man es craftet, etwa die Halterung für die Schleuse. Bauteile sind nur Dinge, die man hinstellt.
- **Sechs Plätze um die Figur,** von Anfang an sichtbar und leer: Kopf, Brust, Beine und Füße, dazu Luft und Licht. Was wohin gehört, steht in Abschnitt 9 unter „Rüstung“.
  - *Ein Klick auf einen Platz* zeigt, was hineinpasst: zuerst, was man trägt, dann, was in der Tasche liegt, dann, was man craften könnte und was dafür fehlt. Was man noch nicht kennt, steht als „Noch unbekannt“ da.
  - *E oder Rechtsklick* zieht das Oberste an oder legt es ab. Trägt und hat man nichts, führt E zum Rezept.
  - *Nur mit Tastatur:* Vom linken Rand der Fächer geht es mit dem Pfeil nach links zu den Plätzen. X nimmt ein Ding auf, H die Hälfte, die Pfeile tragen es, X legt es ab. Entf legt es vor die Füße, Esc zurück.
- **Die Schnellleiste füllt man selbst:** Ding aus Tasche oder Craften auf einen Platz ziehen, oder darüberfahren und die Zahl drücken. Zeigt die Maus auf nichts, gilt das gewählte Ding, so geht es auch nur mit Tastatur. Entf nimmt es wieder herunter. Plätze tauscht man durch Ziehen, hinausziehen leert den Platz, das Ding bleibt in der Tasche. Platz 1 bis 3 nehmen nur Werkzeug, Nahkampf und Fernwaffe, 4 bis 9 alles, was man in die Hand nehmen, bauen oder essen kann.
- **Oben rechts steht nur, was sich zuletzt verändert hat:** Material in höchstens zwei Reihen, das Neueste zuerst. Passt nicht alles hinein, steht am Ende „…“, der Rest ist in der Tasche. Der Funk liegt nie darüber.
- **Auch im kleinen Fenster bleibt alles lesbar,** ab 1280 × 800 und in jeder Größe der Anzeige: Die Schilder neben der Schnellleiste sind so breit wie ihr Wort, die Zahl verdeckt das Ding nicht. Tastenschilder sind mindestens 12 Bildpunkte groß, Klickflächen in den Fenstern mindestens 24.
- **Neues legt sich selbst in den ersten freien Platz,** bis man die Leiste einmal selbst geordnet hat.
- **Ordnung ohne Arbeit:** Suchfeld in Tasche und Truhe. Zu zweit und an Truhen dazu: Umschalt-Klick verschiebt, Rechtsklick nimmt die Hälfte. Ein **Stern** schützt ein Ding davor, eingeräumt oder zugeworfen zu werden. Ab der dritten Truhe gibt es „In alle nahen Truhen einräumen“.
- **Die Tasche zeigt, wer du bist:** deine Figur mit allem, was sie trägt, drei Plätze links und drei rechts.
- **Zu jedem Ding stehen Werte, die man vergleichen kann:** Schaden, Tempo, Reichweite, Luft oder was es sonst tut, dazu der Unterschied zu dem, was man gerade trägt, als Pfeil und Zahl. Beim Tempo steht ein Wort, „schneller“ oder „langsamer“. Verglichen wird mit dem, was am selben Platz steckt, bei Werkzeug mit dem besten, das man hat. Bei Waffen und Werkzeug sieht man auch die Stufen der Verbesserung und was die nächste bringt.
- **„Gebraucht für“** nennt die Rezepte, in denen ein Ding steckt. Ein Klick führt dorthin.
- **Fast beisammen:** Ist links neben dem Tuch noch Platz, hängt dort ein Zettel mit bis zu zwei Rezepten oder Werkplätzen, für die am wenigsten fehlt. Ist dort keiner, stehen sie ab vier Reihen kürzer unter der Figur.
- **Am Anhänger steht immer etwas, das beim Entscheiden hilft,** auch nur mit Tastatur. Wird es eng, fällt zuerst weg, was nur nett ist, bevor man rollen muss.
- **Gewicht und Haltbarkeit gibt es nicht.** Suchen und Gruppen färben nur ein, was passt, sie verschieben nichts.
- **Neues Rezept, neues Ding:** trägt einen kleinen Punkt, bis man es angesehen hat. Ein Ding ist neu, wenn es zum ersten Mal in der Tasche liegt. Ein Rezept ist neu, sobald man es lernt (Abschnitt 9, „Wie man Rezepte bekommt“). Der Punkt steht auch am Reiter und an der Tasche oben rechts, solange dort etwas wartet.
- **Truhe:** 4 Treibholz, überall aufstellbar, so viele man will. Man gibt ihr einen Namen und eine Farbe. „Gleiches einräumen“ legt alles hinein, was dort schon liegt. Sie hat 24 Fächer und wird gebraucht, sobald man mehr sammelt, als man tragen kann. Dazu ist sie für Ordnung, fürs eigene Zuhause und zum Teilen zu zweit. Im Hafen und an Stützpunkten zählt der Inhalt beim Craften mit. Gegner lassen sie in Ruhe, und volle Truhen kann man nicht abbauen.
  - *Aufstellen:* auf festem Boden, auch unter Wasser. Leer kommt sie mit der linken Maustaste in 0,6 Sekunden zurück in die Tasche.
  - *Benutzen:* E oder Rechtsklick öffnet sie, links ihr Inhalt, rechts die Tasche. Ein Klick wählt, Umschalt-Klick oder Doppelklick legt alles davon auf die andere Seite, Rechtsklick die Hälfte. Mit Tasten: Pfeile wählen, Tab wechselt die Seite, E verschiebt, R sucht wie in der Tasche, O sortiert diese Seite, V räumt Gleiches ein, U in alle nahen Truhen, T nimmt alles, 1 bis 9 legt auf die Schnellleiste, Entf nimmt herunter, G gibt einen Stern, N geht durch Name, Farben und Rezepte. Ein Name wird nach Enter geschrieben. Der Name hat höchstens 20 Zeichen, es gibt sechs Farben. Wer weggeht, schließt sie.
  - *Alles darf hinein,* auch Werkzeug, Waffen und Kleidung. Was für Aufgaben, Schleusen oder Bosse wichtig ist, bleibt bei der Figur.
  - *Beim Craften im Hafen* zahlt zuerst die Tasche, dann die Truhen dort. Auch Werkplätze lassen sich so bezahlen.

## 9. Craften

**Werkplätze:** Hand (überall), Werkbank, Nähtisch, Küche, Esse, Werkstatt. **Man craftet sie, trägt sie und stellt sie hin, wo man will** (Daniel, 1.1.2027): im Haus, auf dem Steg, in der eigenen Basis. Nur die Werkbank steht am Anfang schon da, auch sie lässt sich versetzen.

- **Aufstellen** auf festem Boden im Trockenen, mit Vorschau und Grund, wenn es nicht geht. Abbauen gibt den Werkplatz ganz zurück, mit seiner Stufe.
- **E am Werkplatz** öffnet das Craften mit seinen Rezepten. Man muss höchstens 8 Felder weit weg stehen. Stehen mehrere beisammen, gelten alle zusammen: Eine eigene Werkstatt lohnt sich.
- **Truhen in der Nähe zählen mit,** nicht nur im Hafen.
- Zieht die passende Person ein, wird ihr Werkplatz schöner, egal wo er steht.

**Werkplätze haben Stufen.** Man baut sie am selben Platz aus, sieht es ihnen an, und jede Stufe öffnet neue Rezepte:

| Werkplatz | Stufe 1 | Stufe 2 | Stufe 3 |
|---|---|---|---|
| Werkbank | steht da: erstes Werkzeug, Halterung, Bootshaken | Riff: Eimer, Harpune, Salzhammer, Hilfsmittel | ab Stufe 2 der Welt |
| Nähtisch | Riff: Lufttasche, Seesack, Mütze, Stiefel | Riff: Jacke, Hose, Rückentrage | später |
| Küche | Riff: Suppe, Trockenfisch | später | |
| Esse | trockenes Riff: Waffen verbessern, Beschläge | später: Eisen | später |

Die Aufteilung ist ein Startwert. Preise und Reihenfolge legt Kodo im Fahrplan fest (K23).

**Am ausgebauten Rastplatz** geht weiter alles von Werkbank, Nähtisch und Küche, was man im Hafen schon gebaut hat.

Die Esse gehört schon ins trockene Riff: Dort verbessert man die ersten Waffen mit Beute aus dem Kalkgebirge. Ihr Preis braucht darum nur Stoffe aus dem Riff. Die Eisenrezepte zeigt sie erst, wenn man Eisen kennt.

### Wie man Rezepte bekommt

**Rezepte lernt man nach und nach, auf vier Wegen** (Daniel, 1.1.2027). Am Anfang kennt man nur eine Handvoll: Leiter, Steg, Spitzhacke, Truhe, Halterung.

1. **Werkplatz ausbauen:** Jede Stufe öffnet drei bis sechs Rezepte, nie einen ganzen Berg.
2. **Neues Material:** Der erste Fund eines Stoffs bringt ein bis drei Ideen dazu.
3. **Baupläne in der Welt:** in Wracks, Kisten und abgelegenen Höhlen. Sie geben Besonderes, nie etwas, ohne das man nicht weiterkommt.
4. **Gegner und Boss:** Das erste Stück Beute einer Art öffnet, was man daraus bauen kann.

- **Es kommt alle paar Minuten etwas,** nie mehr als sechs auf einmal. Ein kleiner Hinweis zeigt Bild und Namen, ohne das Spiel anzuhalten.
- **Man sieht, was noch kommt:** Schattenrisse wie bisher, dazu ein Wort, auf welchem Weg man es bekommt („Werkbank ausbauen“, „irgendwo im Wrack“).
- **Gelerntes gehört allen** in der Welt und geht nie verloren. Wer etwas schon hat, kennt auch sein Rezept, auch in alten Spielständen.
- **Der Hauptweg hängt nie an einem versteckten Fund.** Ein Test prüft das.

### Der Fahrplan durchs Riff

**Rund zwei Stunden,** bis man alle Waffen, das Werkzeug und die Kleidung des Riffs hat (Daniel, 1.1.2027). Vorher reichten dafür wenige Minuten: Alles zusammen kostete 47 Stück Material, und eine einzige Kiste gab 19.

| Zeit im Spiel | Was dazukommt | Wofür |
|---|---|---|
| 0 bis 10 Minuten | Leiter, Steg, Spitzhacke, Truhe | sich umsehen |
| 10 bis 30 | Nähtisch, Lufttasche, Laterne, erste Speise | länger und tiefer tauchen |
| 30 bis 60 | Seesack, Bootshaken, Halterungen, erste Möbel | die Schleuse |
| 60 bis 90, trocken | Werkbank 2, Eimer, Harpune, Salzhammer, Kleidung Stück für Stück | kämpfen |
| 90 bis 120 | Esse, erste Verbesserungen, Dinge aus Beute, Baupläne | der Kalkrücken |

- **Die Zeit kommt aus Wegen und Funden, nicht aus Wiederholung.** Kein Rezept verlangt mehr als 12 Stück von einem Stoff. Niemand wartet darauf, dass etwas nachwächst.
- **Dafür wächst das Riff** (Abschnitt 6). **Kisten geben weniger, dafür gibt es mehr Stellen.** Keine einzelne Fundstelle deckt ein Viertel von dem, was das ganze Riff an diesem Stoff verlangt.
- **Zwischenteile machen Stoffe wertvoller:** Seil, Brett, Blechplatte, Beschlag, Mörtel. Höchstens zwei Schritte vom Rohstoff bis zum Ding, und jedes Teil steckt in mindestens drei Rezepten.
- **Mehr, das sich lohnt:** Am 1.1.2027 gab es 41 verschiedene Dinge, Material und Bossbelohnungen mitgezählt. Ziel sind rund 80, im ganzen Spiel 150 bis 200. Neu kommt zuerst, was man benutzt, aufstellt oder anzieht. Kein Füllmaterial.
- **Vor dem ersten Gegner** hatte jeder Gelegenheit, den Bootshaken zu bauen.

### Handwerk

**Wichtiges macht man beim ersten Mal selbst, danach geht es auch per Knopf** (Daniel, 1.1.2027). Waffen, Werkzeug und Aufwertungen entstehen am Werkplatz mit ein paar Handgriffen, 10 bis 20 Sekunden lang. Leitern, Seil, Bauteile und Möbel gehen immer per Knopf.

| Werkplatz | Handgriff |
|---|---|
| Esse | Das Blech glüht. Man schlägt, solange es heiß ist und im richtigen Moment. Wird es kalt, kommt es noch einmal ins Feuer. |
| Werkbank | Stein und Holz mit ein paar gezielten Schlägen in Form bringen |
| Nähtisch | die Naht mit der Maus nachziehen |
| Küche | Zutaten frei in den Topf legen und Speisen selbst entdecken |

- **Misslingen gibt es nicht.** Material geht nie verloren, wer es nicht trifft, bekommt das normale Stück.
- **Gut gelungen** heißt: Das Stück trägt das eigene Zeichen und kann eine Kleinigkeit mehr, höchstens ein Zehntel, für jedes Ding fest vorgegeben. Zufall gibt es keinen.
- **Nachbessern geht immer,** für wenig Material. Niemand sitzt auf einem schlechten Stück fest. Einmal gut gelungen gilt auch für jedes weitere dieser Art.
- **Einmal gemacht, für immer gekonnt:** Ab dann steht der Knopf daneben.
- **Abschaltbar** in den Einstellungen. Dann geht alles per Knopf und wird das normale Stück.
- Geht mit Maus oder nur mit Tastatur, ohne schnelles Drücken. Treffer sieht, hört und spürt man.
- **Im Craftfenster** gibt es für Verbessern und Nachbessern keine eigenen Einträge: Hat man das Ding schon, steht bei seinem Rezept der nächste Schritt mit Preis und den Werten danach. Gemeint ist immer das beste eigene Stück. Gehen beide Schritte, wechselt man mit X.
- **In der Welt** stehen beim Schmieden nur die Tasten und nach jedem Schlag ein Wort: sitzt, zu früh, zu spät. Kein Balken, keine Zahl. Am Ende steht da, was besser wurde.
- **Ob ein Schlag sitzt, entscheidet der Kern,** nicht die Oberfläche, sonst stimmt es zu zweit nicht. Zu zweit kann der andere zuschauen und weiterspielen, die Welt hält nicht an. Wer angegriffen wird, hört einfach auf und macht später weiter.
- **An der Esse, genauer:** Die Figur geht von selbst an den Amboss. Der richtige Moment kommt im festen Takt, verpasst man ihn, kommt gleich ein neuer. Wird es kalt, bleiben die Schläge bis dahin. **Bezahlt wird erst beim letzten Schlag.** Wer losgeht, springt, das Stück verlegt oder getroffen wird, hört auf und hat alles noch. Truhen zählen bis zum letzten Schlag von dort, wo man angefangen hat. Ein freies Feld links der Esse genügt. Nachbessern kostet nur, wenn es gelingt. An einer Esse schmiedet immer nur einer. Solange man schmiedet, ist das Bild doppelt so nah, danach geht es zurück. Meer und Wind werden dabei leiser, damit man Hammer und Feuer näher hört, und kommen danach langsam wieder. Zu zweit sieht und hört das nur der Schmied so. „E Esse“ steht erst wieder da, wenn der Zettel mit dem Ergebnis weg ist oder man weggeht. Die Taste vom letzten Schlag tut nichts anderes, bis man sie loslässt.

### Das Fenster

**Finden statt suchen:** Die Rezepte sind in Gruppen geordnet: Werkzeug, Luft und Tauchen, Waffen, Bauteile, Einrichtung, Essen, Kleidung, Material. Jede Gruppe hat ein eigenes Zeichen und erscheint erst, wenn es darin etwas gibt. Dazu „Sofort craftbar“ ganz oben, ein Stern für eigene Lieblinge und ein **Suchfeld,** das auch Zutaten findet: Wer „Kalk“ tippt, sieht alles, wofür man Kalk braucht. Dieselben Gruppen gelten für Tasche und Lager.

**Ein Rezept lässt sich anheften:** Es steht klein am Bildschirmrand, mit dem, was noch fehlt, und verschwindet, wenn es fertig ist. H heftet das gewählte an und nimmt es wieder ab. Es ist immer nur eines, das nächste ersetzt es.

**Werkplätze sieht man im Fenster:** welche in der Nähe stehen, ihre Stufe, was die nächste kostet und was sie öffnet. Ein Klick zeigt nur seine Rezepte, rechts steht sein Ausbau, U baut ihn aus. E am Werkplatz öffnet das Craften gleich so. Alles liegt auf einer Holzplatte unter der Figur, im Stil der Truhe. Gebaut wird ein neuer Werkplatz wie jedes andere Ding, dann stellt man ihn hin.

**Man sieht, dass noch etwas kommt:** Je Gruppe stehen höchstens drei Rezepte als Schattenriss da, solange man einen Stoff dafür noch nie hatte und auf den offenen Stufen auch nicht finden kann. Beute kennt man erst, wenn man sie einmal hatte. Sie verraten weder Namen noch Zutaten und nie etwas aus der Geschichte, nur den Weg dorthin in zwei, drei Wörtern, etwa „Werkbank ausbauen“. Lernt man etwas, stehen Bild und Name kurz am Rand, ohne anzuhalten. Baupläne aus der Welt füllen solche Plätze.

**×1, ×5 und so viele wie möglich** sind sichtbare Knöpfe. Per Knopf wird sofort gecraftet, ohne Wartezeit. Liegt ein Teil der Zutaten in Truhen, steht dabei, wie viel aus der Tasche und wie viel aus dem Lager kommt. Hat eine Truhe einen Namen, steht der da.

**Zu jeder fehlenden Zutat steht da, wo man sie zuletzt gefunden hat.** Kennt man sie noch nicht, steht dort, im Gebiet welcher Schleuse es sie gibt.

 Später bringen auch Bewohner und Notizen Rezepte. Was man fast craften kann, steht oben.

### Funde und Baupläne

- **Seltene Vorkommen:** mindestens vier je Stufe, an Stellen, die mehr als die halbe Luft kosten. Man sieht sie von Weitem schimmern. Sie geben besondere Stücke zum Bauen und Einrichten und sind nie für den Hauptweg nötig.
- **Eddas Randnotizen:** Bei den ersten selbst gemachten Dingen steht im Rezeptbuch ein Satz in ihrer Schrift: „Nimm immer zwei mit. Eine fällt dir garantiert hinunter.“
- **Baupläne in der Welt:** Rund 15 Dinge an Wracks und besonderen Orten bringen ein Rezept, sobald man sie ins Skizzenbuch zeichnet.
- **Jeder Fund klingt.** Je seltener, desto länger klingt er nach. Jedes fertige Stück hat einen kurzen eigenen Ton.

### Werkzeug

| Ding | Platz | Kosten | Wirkung |
|---|---|---|---|
| Spitzhacke | Werkbank | 1 Treibholz, 2 Kalk | baut Korallenbruch ab und bricht brüchige Kalkrippen. Eine davon versperrt im nassen Riff den kürzeren der zwei Wege. |
| Eisenhacke | Esse | 4 Eisen, 2 Moorholz | baut alles bis Stufe 3 doppelt so schnell ab, dazu Ziegel. Ohne sie nimmt man die Spitzhacke. |
| Messinghacke | Werkstatt | 4 Messing, 2 Eisen | baut alles Abbaubare ab, auch die harten Adern in alten Gebieten |
| Lufttasche | Nähtisch | 2 Segeltuch, 2 Algenfaser | Luft 45 s |
| Tanglunge | Nähtisch | 4 Riesentang, 2 Harz | Luft 70 s |
| Kupferhelm | Esse | 5 Kupferdraht, 2 Schiffsglas | Luft 95 s, Licht. Gedacht für Stufe 3. |
| Tiefenanzug | Werkstatt | 6 Messing, 4 Stoff, 2 Perlmutt | Luft 120 s, verträgt Tiefe. Gedacht für Stufe 4 und 5. |
| Flossen | Nähtisch | 3 Riesentang, 1 Segeltuch | schwimmt ein Drittel schneller |
| Leuchtglas | Hand | 2 Leuchtalge, 1 Harz | Licht an der Figur. Lässt sich ablegen und wieder aufheben. |
| Wurfhaken | Esse | 3 Eisen, 3 Tauwerk | zieht zu festen Kanten, 8 Felder |
| Luftfass | Werkstatt | 8 Messing, 4 Tauwerk, 2 Schiffsglas | aufstellbare Luft, 60 s Vorrat für alle zusammen. Abbauen füllt es nicht, nur Oberfläche oder eigene Basis. Man hat eines. |
| Notluft | Nähtisch | 1 Segeltuch, 1 Harz | einmal 12 s Luft, im Hafen wieder füllen |
| Schöpfeimer | Werkbank | 1 Wrackblech, 1 Treibholz | 2 Güsse Wasser, Wurfweite 3. Füllt sich an jedem Wasser. |
| Schwamm | Hand | 1 Schwamm | vollsaugen, 6 Felder weit werfen: ein Guss Wasser. Er bleibt liegen und macht den Boden 10 Sekunden nass. Danach wieder aufheben. |
| Halterung | Werkbank | 1 Wrackblech, 1 Kalk | Teil für Schleusen |

### Dinge aus Beute

Jedes gibt es je Figur einmal, es geht nie verloren und verbraucht sich nicht. **Zuerst Hangklemme und Prallkeil,** der Spuckbalg folgt, wenn die beiden im Test wirklich benutzt werden.

| Ding | Platz | Kosten | Wirkung |
|---|---|---|---|
| **Hangklemme** | Werkbank | 1 Schere, 1 Wrackblech, 1 Algenfaser | klemmt eine Leine an einer Kante fest. **Mit Tier:** Wer es am Haken hat, macht die Leine unter den eigenen Füßen fest und hat 5 Sekunden die Hände frei, das Tier rutscht nicht zurück. Es darf an der Klemme vorbei weiter zum Wasser und auch angreifen. Zu zweit übernimmt der andere mit seinem Haken die Leine, auch wenn das Tier sich gegen den ersten noch stemmt. Umgeworfen wird es dabei nicht noch einmal. **Ohne Tier:** Man seilt sich bis zu 8 Felder ab. Nur hinunter, hinauf braucht man weiter Leitern. Durch die Salzschicht geht es nicht. Mit W hält man an, mit Springen lässt man los. Unten holt ein Ruck die Klemme nach. Hing noch ein Tier an ihr, kommt es frei, sobald man sich abseilt: Jeder hat nur eine. |
| **Prallkeil** | Werkbank | 1 Panzersplitter, 2 Kalk | aufstellen, wo man will. Für einen rollenden Igel zählt er einmal als Wand und klappt dann um. Zum Aufrichten geht man hin und bleibt eine halbe Sekunde daneben stehen, vorher lässt er sich nicht neu aufstellen. Liegt er weit weg außer Sicht, stellt man ihn einfach neu auf. Ein schwerer Schleuderschuss prallt daran ab. Andere Tiere hält er nicht auf. |
| **Spuckbalg** | Werkbank | 1 Giftblase, 1 Segeltuch, 2 Algenfaser | einen Guss aus dem Eimer einfüllen und unter eine Decke hängen. Trifft ihn ein Schuss, fällt der Guss senkrecht herunter. |

**Übungsraum, Lage 7 (`Alt + 7`):** Mit der Hangklemme kann man die Krabbe am Westhang festmachen. Rechts ist freier Boden für den Prallkeil gegen den Igel. Beide Hilfsmittel sind dabei.

**Vorgemerkt, noch nicht beauftragt.** Jedes wird erst gebaut, wenn der Weg dort danach verlangt:

- **Schere:** Tangschere, die den Stiel unten festhält oder aufsteigen lässt (Stufe 2)
- **Giftblase:** Blasenpfeife, die am Hafen pfeift, wenn eine Kammer vollläuft (mit der Unterwasserbasis), Laternenmantel, der scheue Tiere vom Weg lockt (Stufe 2)
- **Sehne:** Rückholleine für das Leuchtglas, Federriemen für höhere Sprünge und sicheres Landen im Morast (Stufe 2), Nietenfänger, der eine Platte beim Lösen festhält (Stufe 3)
- **Tinte:** Dunkelschirm, der eine Laterne nur nach einer Seite leuchten lässt, oder eine Tintenfahne, die Strömungen zeigt (Stufe 4)

### Bauteile

| Bauteil | Kosten |
|---|---|
| Leiter (2), Steg (2), Geländer (2), Treppe | je 1 bis 2 Treibholz |
| Balken (2), nur auf Arbeitsflächen | 1 Moorholz oder 2 Treibholz |
| Riffblock | 2 Korallenbruch |
| Kalkwand (2) | 1 Kalk |
| Holzwand (2), Tür | je 1 bis 2 Treibholz oder Moorholz |
| Dachstück (2) | 1 Schilfstroh, davor 1 Segeltuch |
| Eisenwand (2) | 1 Eisen |
| Ziegelwand (2) | 1 Ziegel |
| Fenster | 1 Schiffsglas, davor milchig aus 2 Salz oder klein und rund aus 2 Wrackblech |
| Laterne | 1 Wrackblech, dazu 1 Harz oder 2 Algenfaser |
| Rastplatz, einfach: ausruhen, heilen, aufwachen | 3 Kalk, 1 Segeltuch |
| Rastplatz, ausgebaut: dazu reisen, craften, Ruhe im Umkreis | dazu 6 Kalk, 3 Wrackblech, 2 Segeltuch |
| Wegzeichen (3) | 1 Kalk, leuchtend mit 1 Leuchtalge |
| Luke (Einstieg für Räume unter Wasser) | 2 Wrackblech, 1 Segeltuch |
| Pumpe (leert Räume und kleine Becken) | 3 Wrackblech, 2 Segeltuch |
| Schleusentor (hält Wasser) | 3 Wrackblech, 2 Kalk. Mit 1 Uhrwerk geht es von selbst auf, 3 bis 20 Sekunden nach dem Aufziehen. |
| Seilrutsche | 2 Tauwerk, 1 Eisen. Ilja zeigt sie an zwei Wrackmasten, in der Stadt steigt man dann von Dach zu Dach um. |

**So benehmen sie sich:**

- **Tür:** zwei Felder hoch, steht auf festem Boden. E oder Rechtsklick öffnet und schließt sie. Zu hält sie Gegner, Wasser und Licht auf, offen nur das Wasser. Solange jemand darin steht, geht sie nicht zu.
- **Geländer** braucht festen Boden, man geht davor vorbei. Wer den Boden unter Tür oder Geländer abbaut, bekommt beides mit zurück.
- **Laterne:** leuchtet 8 Felder weit, um Ecken weniger, durch Wände nicht. Nachts und in Höhlen zählt sie am meisten. Stehen mehrere beisammen, wird es weiter hell, aber nicht greller.
- **Licht am Körper** geht mit der Figur mit, im Wasser wie an Land, und hält ebenso an Wänden. Es kommt von dem, was man angezogen hat, in der Tasche leuchtet nichts. Zählt mehreres, gilt das Weiteste. Neben einer Laterne nimmt es sich zurück. Im Koop leuchtet jede Figur für alle.
- **Wegzeichen** zeigt beim Setzen dorthin, wohin die Figur schaut. E dreht es um ein Viertel. Mit der Maus muss man darauf zeigen, sonst böte jedes am Weg seine Taste an.
- **Werkplätze** stellt man auf wie eine Truhe: im Trockenen, auf festem Boden, mit Vorschau.

Die Zahl in Klammern ist die Stückzahl. In der zweiten Welle kommen **Rinne und Rohr** dazu: Damit leitet man vorhandenes Wasser aus einem Becken weiter. Neues Wasser entsteht dabei nie.

### Einrichtung

Bett, Tisch, Stuhl, Bank, Regal, Teppich, Vorhang, Bild, Ofen, Kessel, Blumenkasten, Aquarium, Schallplattenspieler, Lampe in vier Formen, Uhr, Hängematte, Vitrine, Fischständer, ein Andenken je Boss, Girlande. Jedes kostet ein bis vier Stück aus Stoffen, die es in der Stufe gerade reichlich gibt: Teppich und Hängematte aus Schilfstroh, Bilder, Girlanden und Lampenschirme aus Papier, Uhr und Plattenspieler aus Uhrwerk, Ofen und Blumenkasten aus Ziegel, Bank und Fischständer mit Teer, Kissen und Badematte aus Schwamm, Lampen aus Kupferdraht oder Leuchtalge. Jedes Stück kann mindestens eine Person mögen, und mit jedem lässt sich etwas tun, und sei es Hinsetzen.

### Rüstung

**Vier Sätze zu je vier Teilen: Kopf, Brust, Beine und Füße.** So hat es Daniel am 31.12.2026 entschieden. Man sieht jedes Teil an der Figur, der Schal bleibt. Wer lieber die eigene Kleidung zeigt, stellt das am Spiegel ein (Abschnitt 26).

| Satz | Ab | Woraus | Schutz mit allen vier Teilen |
|---|---|---|---|
| Segeltuchzeug | Riff, Nähtisch | Segeltuch, Algenfaser | 10 % |
| Ölzeug | Algenwald | Segeltuch, Harz | 15 % |
| Panzerzeug | Wrackfeld | Panzersplitter, Eisen, Tauwerk | 30 % |
| Pegelwärter-Uniform | Versunkener Ort | Stoff, Messing, Perlmutt | 40 % |

- **Die Brust schützt am meisten,** dann Beine, Kopf und Füße. Der ganze Satz schützt so viel, wie in der Tabelle steht, nie mehr.
- **Jedes Teil kann etwas Eigenes,** das man beim Spielen merkt. Ein paar Prozent Schutz allein sind kein Grund, etwas zu craften.
- **Mischen ist erlaubt und oft klug.** Einen Bonus für ganze Sätze gibt es nicht, sie sehen nur besser aus.
- **Altes bleibt nützlich:** Ein neues Teil schützt mehr, kann aber etwas anderes. Findet sich für ein Teil nichts Eigenes, wird es geändert.
- Handschuhe, Gürtel und Ringe gibt es nicht. In der Größe der Figur sähe man sie kaum.
- **Beute:** Für den ganzen Satz gilt weiter, dass höchstens drei Begegnungen reichen.

**Eigene Wirkungen der ersten beiden Sätze.** Es sind Startwerte, Kodo stimmt sie ab. Die beiden späteren Sätze bekommen ihre beim Bau der Stufe, fest sind nur: Die Panzerjacke halbiert den Rückstoß, und auf die Jacke der Uniform reagieren Bewohner.

| | Segeltuchzeug | Ölzeug |
|---|---|---|
| Kopf | Mütze: im Salzsturm sieht man weiter | Südwester: im Regen und Nebel sieht man weiter |
| Brust | Jacke: Quallen und Muränen kosten eine Sekunde weniger Luft | Jacke: Spucke schadet halb so viel |
| Beine | Hose: klettert ein Viertel schneller | Hose: Morast bremst nicht |
| Füße | Stiefel: Gegner hören einen später | Stiefel: Regen und nasser Boden bremsen nicht |

**Am Nähtisch im Riff** braucht jedes Teil eine Algenfaser. Dazu kommt Segeltuch. Der Schutz zählt je Teil, auch wenn man nur eines trägt.

| Teil | Segeltuch | Schutz | Wo man den Unterschied merkt |
|---|---:|---:|---|
| Mütze | 1 | 2 % | Vom Salzfenster aus im Salzsturm drei Felder weiter sehen |
| Jacke | 2 | 4 % | Auf dem Tauchweg zur Lotnische bei Qualle oder Muräne eine Sekunde Luft sparen |
| Hose | 2 | 3 % | An der langen Leiter im Hafenschacht 25 % schneller klettern |
| Stiefel | 1 | 1 % | Die Krabbe am Restsee hört Schritte auf sechs statt acht Feldern. Die Hörweite sinkt um ein Viertel, die Sicht bleibt gleich. |

**Anziehen und Ablegen,** seit F19:

- **Anziehen macht man selbst** (Daniel, 1.1.2027): auf die Figur ziehen, Umschalt-Klick, Doppelklick oder E. Was man ablegt, kommt in die Tasche zurück und braucht dort ein Fach. Kleidung und Waffen dürfen in Truhen.
- **Luft gibt es nur am Platz für Luft.** Wer die Lufttasche ablegt, taucht mit der eigenen Lunge. Legt man sie unter Wasser ab, reicht ihre Luft noch bis zum Auftauchen.
- **Schutz wird nicht gerundet,** sonst merkte man ein einzelnes Teil bei kleinen Treffern gar nicht.
- **Stiefel helfen beim Anschleichen:** Schaut ein Gegner her, sieht er einen so weit wie immer. Kehrt er einem den Rücken, hört er einen in Stiefeln erst auf drei Viertel der Strecke. Wer einen schon bemerkt hat, vergisst einen nicht.

**Flossen** gehören zu den Füßen und liegen neben den Stiefeln bereit. **Luft** nimmt Lufttasche, Tanglunge, Kupferhelm und Tiefenanzug auf, **Licht** das Leuchtglas.

## 10. Essen

**Essen gibt nur Vorteile. Niemand verhungert.** Ein Gericht wirkt gleichzeitig, das neue ersetzt das alte. Dauer: 5 Minuten.

- **Kein Durchessen im Kampf:** Essen dauert 1,2 Sekunden, man geht dabei langsam. Danach 12 Sekunden Pause bis zum nächsten Bissen. Die Hälfte heilt sofort, der Rest über 6 Sekunden. Wer ausweicht, bricht ab und behält das Essen.
- **Was wirkt, sieht man:** ein kleines Bild des Gerichts mit ablaufendem Ring neben der Schnellleiste, dazu die Pause bis zum nächsten Bissen am Platz des Essens.
- **Endet ein Luftbonus unter Wasser,** gilt er noch bis zum Auftauchen. Zusätzliches Leben verschwindet, ohne dass man daran umfällt.
- **Heilen, ohne eine Wirkung zu verlieren:** Trockenfisch und Barsch haben keine Wirkung und lassen die alte bestehen.

| Gericht | Zutaten | Heilt | Wirkung |
|---|---|---|---|
| Trockenfisch (3) | 1 Fisch, 1 Salz | 20 | in 0,6 s gegessen |
| Algensuppe | 2 Algenfaser, 1 Salz | 25 | Luft +10 s |
| Gebratener Barsch | 1 Barsch, 1 Salz | 40 | – |
| Moorpilzpfanne | 3 Moorpilz | 35 | im Dunkeln sehen, ohne Licht zu machen. Scheue Tiere bleiben. |
| Scharfer Krebs | 1 Schere, 1 Moorkraut | 40 | Schaden +15 % |
| Rosas Eintopf | 3 Gemüse, 1 Fisch, 1 Moorkraut | 60 | Luft +20 s, Leben +20 |
| Iljas Bordkaffee | 1 Bohnen, 1 Wasser | 5 | Tempo +15 % |
| Salzkaramell | 1 Zucker, 1 Salz | 15 | Pause nach dem Ausweichen 0,65 statt 0,8 s |
| Muschelnudeln | 3 Muscheln, 1 Mehl | 50 | Rückstoß halbiert, Strömung zieht nur halb |
| Kirtagskrapfen | 1 Mehl, 1 Zucker, 1 Ei | 30 | alle Bewohner freuen sich |
| Eddas Tee | 1 Moorkraut, 1 Wasser | 10 | man hört Verstecktes lauter |
| Alles-Eintopf | fünf beliebige essbare Dinge | 10 je verschiedener Zutat | Die erste Zutat bestimmt die Wirkung: Sie ist die eines Gerichts, in dem diese Zutat vorkommt. Man sieht sie vor dem Kochen. |

**Woher die Zutaten kommen:** Fisch vom Angeln oder mit der Harpune, Barsch nur vom Angeln, Muscheln aus Riff und Ort, Scheren von Krabben, Moorpilz und Moorkraut aus dem trockenen Moor, Gemüse von Rosa (später auch aus dem Garten), Eier aus der Möwenkolonie, Bohnen, Zucker und Mehl aus Vorratskisten der Schiffe und vom Händler. Wasser hat jede Küche.

## 11. Kampf

**Warum es Gegner gibt:** Sinkt das Meer, bleiben Tiere zurück. Salz verkrustet sie, Hitze macht sie wütend. Wir nennen sie **Gestrandete**. Sie sind keine Monster, sondern Folgen. Menschen bekämpft man nie.

### Grundregeln

- **Jeder Angriff kündigt sich an:** mindestens 0,4 Sekunden, mit Haltung, Ton und einem hellen Rand. Wer aufpasst, wird nie unfair getroffen.
- **Ausweichen:** kurzer Satz über 3 Felder, 0,3 Sekunden unverwundbar, danach 0,8 Sekunden Pause. Man kommt durch Gegner hindurch, nicht durch Wände, und fällt nicht von Kanten. Keine Ausdaueranzeige.
- **Wucht:** Treffer halten das Bild kurz an, dazu Splitter, Rückstoß, ein Ton je Panzerung. Je schwerer der Schlag, desto länger: Haken und Harpune 0,05 Sekunden, der Hammer und der Gegenschlag mit dem Ruderblatt 0,125, der letzte Treffer 0,17, mit dem Hammer 0,2. Was abprallt, hält nur 0,05 an. Stillstand, Rückstoß und Splitter beginnen im selben Bild. Ein Schlag hält das Bild nur einmal an, egal wie viele er trifft, und im Koop nur bei dem, der schlägt. Man sieht, ob ein Treffer sitzt: An der Kruste staubt es nur, und die Harpune prallt ab und überschlägt sich. Ohne Kruste spritzt es. **An der Schwachstelle** springt um den Treffer zusätzlich eine helle Schale auf, am Tag wie in der Nacht, und er klingt offen und hell. Auf der Kruste fehlt beides.
- **Gefahr leuchtet:** Was einen Angriff anzeigt oder treffen kann, dunkeln Nacht und Nebel nicht ab.
- **Höchstens drei Gegner** greifen dieselbe Figur gleichzeitig an, alle anderen lauern. Zu zweit zählt das für jeden einzeln.
- **Nichts trifft aus dem Nichts:** Kein Gegner beginnt einen Angriff von weiter weg, als der kleinste Bildschirm zeigt. Fliegt doch etwas von außen herein, leuchtet vorher der Rand in dieser Richtung. Verdeckt ein offenes Fenster die Welt, etwa die Tasche, leuchtet stattdessen dessen Kante.
- **Nach einem Treffer** ist man 0,6 Sekunden sicher. **Eine Ansage trifft jeden höchstens einmal:** Kommt aus ihr noch etwas nach, hält die Schonfrist, bis auch das vorbei ist.
- **Das Besondere: Wasser als Waffe.** Wer verkrustet ist, schluckt die Hälfte des Schadens. Es gibt zwei Wege hindurch:

  | | Nass machen | Salzhammer |
  |---|---|---|
  | Kruste | löst sich ganz auf | bricht: bei Salzkrabbe, Kalkigel und Großen nach 2 schweren Treffern, bei anderen Kleinen nach 1, bei Bossen nach 3. Der brechende Treffer zählt noch als Treffer auf die Kruste. |
  | Hält | 15 Sekunden | 8 Sekunden, dann verkrustet sie wieder |
  | Dazu | jede Art reagiert anders, siehe Tabelle | wirft um, trifft alle im Umkreis von 2 Feldern, unterbricht Angriffe |
  | Braucht | Schöpfeimer, Restsee, aufgebrochenes Becken, Regen, später die Spritze | nur Geduld und Mut |

  **Prüfregel für Kodo:** Hat man das Wasser schon dabei, ist jeder verkrustete Gegner schneller besiegt als mit dem Hammer. Muss man es erst holen, ist der Hammer schneller. In jeder Gegend mit verkrusteten Gegnern gibt es im Umkreis von 40 Feldern Wasser.
- **Der erste verkrustete Gegner** steht neben einem Restsee mit losem Randstein. Läuft das Wasser aus, sieht man, was es mit ihm macht. Niemand erklärt es.
- **Lebensbalken:** Nach dem ersten Treffer erscheint über dem Gegner ein schmaler Balken, **immer nur einer.** Das Leben ist warmes Rot. Solange die Kruste schützt, liegt sie als Salzschicht darauf: Im Wasser zerfließt sie, unter dem Hammer bekommt sie Risse und bricht weg. Ein eigener Balken für die Kruste war in den Tests unverständlich. Er zuckt bei jedem Treffer und verschwindet 5 Sekunden nach dem letzten. Keine Schadenszahlen. So hat es Daniel entschieden.
- **Man sieht den Zustand auch am Tier selbst:** Haarrisse, bevor die Kruste bricht, Tropfen und Glanz, solange es nass ist, matte Kristalle, kurz bevor sie wiederkommt. Beim Ausholen mit Eimer oder Spritze zeigt eine feine Linie die Flugbahn.
- **Heranziehen schadet Nassen nicht:** Wer nass ist, kommt am Haken ohne Schaden mit. Sonst wäre eine nasse Krabbe nach zwei Zügen besiegt, bevor sie das Wasser erreicht, und Retten ginge nicht.
- **Der schwere Haken wirft um, trocken wie nass:** Er zieht das Tier heran, es überschlägt sich sichtbar und landet auf dem Rücken. Danach liegt es rund 1 Sekunde offen, und jeder Treffer zählt als Schwachstelle, egal von wo. Doppelte Beute gibt das allein nicht, dafür muss man weiter die Schwäche der Art ausnutzen. So hat es Daniel entschieden, denn nass sah der Zug ohne Schaden wie ein Fehlschlag aus.
- **Niemand wird festgenagelt:** Wer gehalten, umgeworfen oder geblendet war, ist danach 4 Sekunden dagegen gefeit. Das gilt für Gegner. Trifft ihn der schwere Haken in dieser Zeit, stemmt er sich sichtbar dagegen und bleibt stehen.
- **Unerreichbar heißt sicher für beide:** Wird ein Gegner von einem Platz aus beschossen, an den er nicht herankommt, sucht er sofort Deckung.
- **Wenig Leben klingt anders als wenig Luft:** Der Herzschlag gehört der Luft. Wenig Leben hört man am Atem und sieht es an der Kerze.
- **Waffenwechsel** geht jederzeit, das Nachschwingen des letzten Schlags bleibt.
- **Rechnung:** Grundschaden mal Verbesserung mal Essen, dann Schwachstelle (mal 1,5), dann Kruste (mal 0,5). Gerundet wird erst beim Rest an Leben. Brand läuft einmal, ein neuer Treffer setzt ihn zurück.
- **Geworfenes lenkt ab.** Alles, was laut aufschlägt, zieht Gegner an, die einen noch nicht bemerkt haben.
- **Gegner kommen nach 3 Tagen wieder,** nie im Hafen, nie im Umkreis von 5 Feldern um einen Rastplatz, 15 um einen ausgebauten.

### Waffen

**Man trägt drei Dinge:** eine Nahkampfwaffe, eine Fernwaffe und ein **Hilfsmittel.** Ab dem Algenwald hält man ein zweites Hilfsmittel bereit und wechselt mit X, wirksam ist immer nur eines. Mit einer Waffe in der Hand benutzt die rechte Maustaste das Hilfsmittel. In der Leiste sieht man, welches es ist, wie voll und ob es bereit ist. Gewechselt wird jederzeit. **Jede Waffe hat einen schweren Angriff** durch Halten, ein Hilfsmittel nicht.

**Takt** ist die Zeit von Schlag zu Schlag. Alle Zahlen hier sind Startwerte, Kodo stimmt sie beim Spielen ab. **Nicht alles auf einmal:** Entermesser, Bullauge und Spritze lernt man an drei Orten im Wrackfeld, die Spritze zuletzt.

| Waffe | Platz | Kosten | Schaden | Takt | Reichweite | Wofür |
|---|---|---|---|---|---|---|
| Bootshaken | Werkbank | 2 Treibholz, 2 Wrackblech | 12 | 0,45 s | 3 | Schwer: heranziehen und umwerfen, auch von Decken und hinter Schilden hervor. Danach rund 1 s offen |
| Salzhammer | Werkbank | 4 Kalk, 2 Treibholz | 22 | 0,9 s | 2 | Schwer (30 Schaden, 1,2 s): bricht Krusten, wirft um |
| Harpune | Werkbank | 2 Wrackblech, 2 Algenfaser | 19 leicht, 18 schwer | 1,4 s mit Zurückholen | 10 | unter 2 Feldern halber Schaden. Schwer: hält einen Gegner 2,7 s an der Leine. Geht als einzige auch unter Wasser (Abschnitt 3) |
| Entermesser | Esse | 5 Eisen, 1 Tauwerk | 8 | 0,3 s | 1,5 | dritter Schlag doppelt, wenn alle drei in 1,2 s sitzen. Schwer (18 Schaden, 0,8 s): ein Stich, doppelt gegen alles, was gerade offen oder am Boden liegt. Stark gegen Weiches, schwach gegen Kruste |
| **Ruderblatt** | Fund im Kielbogen | – | 10 | 0,55 s | 2,5 | breiter Schlag. Schwer: stellt sich quer, fängt 0,35 s lang einen Angriff ab und schlägt mit 18 zurück. Nasse fliegen dabei doppelt so weit. Gegen den großen Schlag eines Bosses hilft es nicht. |
| **Tangsichel** | Werkbank | 3 Riesentang, 2 Wrackblech, 1 Harz | 9 | 0,35 s | 2 | Schwer (17 Schaden, 0,9 s): ein Satz 2 Felder nach vorn, schneidet im Vorbeigehen. Schützt dabei nicht. Schwach gegen Kruste |
| **Schleuder** | Werkbank | 2 Treibholz, 2 Riesentang, 1 Harz | 8 | 0,55 s | 8 | schnell, leichter Bogen, Kiesel gehen nie aus. Schwer (17 Schaden, 1,1 s, 10 Felder): prallt einmal ab, trifft also um die Ecke |
| **Nietzange** | Fund im Frachter | – | 14 | 0,65 s | 1,5 | Schwer (20 Schaden, 1,1 s): hebelt Schilde und Panzerplatten auf, die Stelle bleibt 3 s offen. Sehr kurz, nichts gegen Gruppen |
| **Spannarmbrust** | Werkstatt | 4 Messing, 3 Eisen, 2 Tauwerk | 24 | 1,6 s | 13 | gebaut aus einer Bergungswinde, der Bolzen kommt an der Leine zurück. Schwer (35 Schaden, 2,2 s): ruhig zielen, für Schwachstellen. Beim Spannen geht man langsam |
| Wurfnetz | Nähtisch | 4 Riesentang oder 4 Tauwerk | 0 | 6 s | 6 | hält bis zu drei Kleine 4 Sekunden, holt Fliegendes herunter |
| Bullauge | Esse | 1 Schiffsglas, 3 Eisen | – | – | – | Schild, halbiert Schaden von vorne. In den ersten 0,25 s prallt der Angriff ab, der Gegner steht 1,5 s offen |
| Spritze | Werkstatt | 4 Kupferdraht, 2 Tauwerk | 0 | 0,8 s | 7 | 5 Güsse, trifft alle in einer Linie. Füllt sich an jedem Wasser |
| Leuchtpistole | Esse | 3 Eisen, 2 Teer | 14, dazu 4 je Sekunde, 4 s lang | 2,5 s | 12 | erhellt, erschreckt. **Trifft sie etwas Nasses, verdampft das Wasser:** 20 Schaden im Umkreis, danach ist es trocken. Steht es noch im Becken oder im Regen, wird es gleich wieder nass. Schwer: steil nach oben, erhellt 10 s lang die Umgebung |
| Ankerkette | Werkstatt | 6 Eisen, 4 Messing | 30 | 1,2 s | 3 | trifft alle rundherum. Schwingt 0,5 s nach, da steht man offen. Schwer (26 Schaden, 1,6 s): wirft das Ende 5 Felder weit und trifft alles auf dem Weg |

**Hilfsmittel, die neu dazukommen.** Sie machen keinen Schaden und gehen nie verloren. Was man aufstellt, gibt es je Spieler einmal, und in Boss-Arenen nur auf der markierten Fläche:

| Hilfsmittel | Woher | Wofür |
|---|---|---|
| **Stolpertau** | Nähtisch, 3 Riesentang, 1 Harz | 3 Felder breit gespannt. Wer hineinläuft, liegt 1 Sekunde offen. Nasse rutschen weiter. Hilft gegen Rennende und Rollende, nicht gegen Fliegendes |
| **Rettungsring** | Fund im Bootshaus ohne See | 6 Felder weit werfen. Nasse Kleine kommen an der Leine mit, auch zwei zugleich und über Kanten. Für alle, die lieber retten |
| **Nebelhorn** | Fund im Leuchtturm auf der Seite | ein Stoß alle 8 Sekunden: Kleine weichen 2 Felder zurück, Geschosse fliegen zur Seite. Wer einen noch nicht bemerkt hat, kommt nachsehen |
| **Kippkübel** | Fund im Bahnhof ohne Gleise | am Wasser füllen, abstellen, aus 8 Feldern Entfernung an der Leine kippen: ein Schwall, 4 Felder breit |

**Moll** hängt auf Wunsch ein Glöckchen ans Stolpertau, dann hört man es auch von weit weg. Ohne ihn liegt der Bauplan in Stufe 3.

**Abfangen, genauer:** Linke Maustaste halten, nach 0,18 s steht das Ruderblatt quer. Bei der trockenen Krabbe bleiben rund 0,32 s zum Reagieren. Es fängt genau einen Angriff ab, auch Spucke, und nur von vorn. Der Gegenschlag kommt im selben Augenblick und trifft nur den Angreifer, wenn er in Reichweite ist. Der Angriff ist damit vorbei, und der Gegner steht so offen da, als hätte er danebengeschlagen. Kommt nichts, hat man umsonst gewartet und schwingt 0,35 s nach. Der zweite Angreifer trifft immer.

**Fünf Waffen und Hilfsmittel findet man, statt sie zu craften:** Ruderblatt, Nietzange, Rettungsring, Nebelhorn und Kippkübel. Jeder Fund ist sicher da, hängt nicht vom Zufall ab und bleibt nach jeder Schleuse erreichbar. Zu zweit bekommt ihn jeder. Niemand sagt, wo er liegt.

**Keine Waffe ist nur eine stärkere andere.** Kodos Probe zeigt für jede mindestens eine Lage, in der sie die beste Wahl ist. Findet sich keine, wird sie geändert.

**Verbessern,** zweimal je Waffe. **Die erste Stufe gibt es schon im trockenen Riff an der Esse** (Daniel, 1.1.2027). Auch Spitzhacke, Lufttasche und Eimer haben eine erste Stufe, damit sich nicht nur das Kämpfen lohnt:

1. **Erste Stufe:** ein Viertel mehr Schaden, bei Netz, Bullauge und Spritze stattdessen das, was hier steht, **und etwas, das man sofort in der Hand spürt.** Sie kostet Material und Beute (Abschnitt 8). Haken: greift ein Feld weiter. Hammer: holt schwer 0,1 s schneller aus. Harpune: fliegt schneller. Ruderblatt: fängt 0,05 s länger ab. Entermesser: verzeiht 0,2 s mehr zwischen den Schlägen. Sichel: springt ein Feld weiter. Schleuder: fliegt flacher. Nietzange: die Stelle bleibt eine Sekunde länger offen. Armbrust: man geht beim Spannen normal schnell. Kette: schwingt kürzer nach. Leuchtpistole: lädt schneller. Netz: fängt vier statt drei. Bullauge: lässt Angriffe 0,35 statt 0,25 s lang abprallen. Spritze: zwei Güsse mehr.
2. **Zweite Stufe:** eine von zwei neuen Eigenschaften, jederzeit umbaubar. Zum Beispiel: Harpune holt schneller zurück oder zieht stärker. Hammer wirft weiter um oder bricht Krusten länger. Spritze sprüht breiter oder fasst mehr. Dafür muss man wissen, wie es geht, und das lernt man aus der Begegnung mit einem Boss. **Es zählt nicht, wie sie ausging:** Erlegen und Heimbringen bringen verschiedenes, aber gleich viel. **Wer einen Boss auslässt, verpasst nichts für immer:** Nach der nächsten Schleuse lernt man es auch am Hafen, für mehr Beute.

Schwamm und die vier neuen Hilfsmittel bleiben, wie sie sind.

### Gestrandete

**Schaden** gilt für 100 Leben auf „Normal“. Ohne Rüstung und Heilung führt bei der Salzkrabbe der neunte Treffer zur Ohnmacht, beim Spuckseestern der zehnte und beim Kalkigel der achte. Später sind es mit passender Rüstung sieben bis zehn. Die trockenen Einzelkämpfe der sechs Übungslagen dauern 4 bis 7 Sekunden. Mit Wasser sind schon 2,5 Sekunden in Ordnung. Gegen Große sind 8 bis 15 Sekunden das Ziel.

| Stufe | Wer | Leben | Schaden | Kruste | Verhalten | Schwäche | Nass |
|---|---|---|---|---|---|---|---|
| 1 | **Salzkrabbe** | 76 | 12 | klein, 2 schwere Treffer | läuft seitlich an, kneift | Rücken | wird langsam, flieht kurz und stellt sich dann |
| 1 | **Spuckseestern** | 73 | 10 | – | klebt an Decken, spuckt im Bogen | Bootshaken holt ihn herunter | rutscht ab und fällt |
| 1 | **Kalkigel** | 72 | 14 | klein, 2 schwere Treffer | rollt bergab | prallt von Wänden ab und liegt dann offen | kann nicht mehr rollen, sticht im Stehen ringsum zu |
| 2 | **Moorhüpfer** | 28 | 10 | – | kommt zu dritt, springt | landet ungeschickt | **springt höher.** Besser trocken lassen. |
| 2 | **Irrlichtqualle** | 20 | 12 | – | schwebt, lockt mit Licht in den Morast | jedes eigene Licht: Leuchtglas, Laterne, später die Leuchtpistole | folgt dem Wasser und lässt sich weglocken |
| 2 | **Schlickaal** | 45 | 16 | groß | taucht im Morast auf und ab, verkrustet auf trockenem Boden | Blasen verraten ihn | wird weich, aber schnell |
| 3 | **Rostkrebs** | 75 | 18 | groß | trägt ein Schiffsteil als Schild | von hinten | lässt den Schild fallen |
| 3 | **Kabelwurm** | 50 | 16 | – | lauert als Tau | bewegt sich gegen den Wind | zieht sich zusammen und lässt los |
| 3 | **Möwenbande** | 12 | 4 | – | stiehlt Material und fliegt weg | gibt alles zurück, wenn man sie erwischt | kann 4 Sekunden nicht fliegen |
| 4 | **Laternenfisch auf Beinen** | 90 | 18 | klein | macht Straßenlaternen aus | nur im Licht verwundbar | leuchtet selbst |
| 4 | **Schulschwarm** | 5 je Fisch | 6 | – | viele kleine, bilden eine Gestalt | Flächenangriffe | **formt sich schneller neu** |
| 4 | **Türsteher** | 180 | 24 | groß | Hummer, der in einem Eingang wohnt | klopfen, dann kommt er heraus | öffnet die Scheren |

**Abstimmung im Übungsraum:** Mit 66 Leben reichten in der Probe nass noch vier Hakentreffer. Mit 76 Leben für die Salzkrabbe und 72 für den Kalkigel sind es mit Rücken- oder Wandtreffer fünf bis sechs leichte Hakentreffer. Von vorn braucht die nasse Krabbe sieben, denn sie schaut die Figur dabei an. Der leichte Haken braucht 0,45 Sekunden je Schlag, der schwere Hammer 1,2 Sekunden. Die Kruste lässt die Hälfte des Schadens durch und braucht zwei schwere Schläge. Mitgebrachtes Wasser bleibt der schnellste Weg. Muss man Wasser erst holen, ist der Hammer schneller. Gegen die intakte Kruste kann eine Harpune allein länger brauchen. Der Spuckseestern hat nach einem leichten Harpunentreffer aus mindestens zwei Feldern Entfernung noch 54 von 73 Leben. Mit 52 Leben lag er nach schwerem Schuss und zwei Hakentreffern in unter 3 Sekunden, weil er jetzt länger an der Leine hängt. Mit 73 reicht eine Leine nicht mehr aus: Wer nach jedem Schlag 0,35 Sekunden bis zum nächsten Druck braucht, ist in rund 4,6 Sekunden fertig. Mehr Leben geht nicht: Ab 74 braucht der Haken einen Schlag mehr, ab 77 dauert Lage 6 länger als 12 Sekunden. Mit der Harpune allein fällt er in rund 6 Sekunden, mit dem Haken allein in rund 11, denn er springt immer wieder an die Decke. Der schwere Schuss macht weiter 18 Schaden und hält das Tier 2,7 Sekunden an der Leine, das Herunterfallen zählt mit. Danach springt der Seestern mit einem einzigen Satz zurück an die Decke.

Die Probe auf „Normal“ misst wie die Ergebnisanzeige ab der ersten Ankündigung oder dem ersten Treffer. Die Dreierlage zählt bis zum letzten Gegner und hat ein eigenes Zeitfenster von 8 bis 12 Sekunden. Nachgemessen auf `444fd72` mit der Übungsraumprobe aus `tests/k8-bouts.test.ts`, Lage 1, 2, 4 und 6 noch einmal nach den Änderungen an Haken und Leine (#130). Die schwere Harpune in Lage 4 misst `src/engine/practice/star.test.ts`.

| Lage | Ausrüstung | Gemessen | Gegentreffer | Ziel |
|---|---|---|---:|---|
| 1 | Krabbe, Haken | 6,12 s | 3 | 4–7 s |
| 2 | Krabbe, Haken und Eimer | 3,60 s, 7 Hakentreffer von vorn | 1 | 2,5–7 s |
| 3 | Krabbe, Salzhammer | 4,80 s | 2 | 4–7 s |
| 4 | Seestern, Harpune und Haken | 5,37 s, mit schwerer Harpune 4,57–4,73 s | 1 | 4–7 s |
| 5 | Igel, Wand, Haken und Eimer | 3,50 s, 5 Hakentreffer | 1 | 2,5–7 s |
| 6 | Alle drei | 11,90 s | 4 | 8–12 s |

**Wasser ist der schnellste Weg und lässt den Gegner weiter angreifen.** Die Werte oben gelten für die Probe ohne Ausweichen. Mit gezieltem Ausweichen gewinnt die Figur Lage 2 in 5,32 s, Lage 5 in 6,20 s und Lage 3 in 6,53 s. In allen drei Läufen bleibt sie unverletzt.

**Lage 3 vor und nach #127.** Auf `315ee4a` vor #127 und auf `444fd72` danach stimmen in 42 Paarläufen mit gleichen Eingaben auch die Treffer und Schadensereignisse überein. Wer sofort wieder schlägt, braucht auf beiden Ständen 4,80 s und kassiert zwei Treffer. Mit jeweils 25 zusätzlichen Rechenschritten (rund 0,42 s) vor dem nächsten Schlag sind es auf beiden Ständen 6,47 s und drei Treffer. Damit lässt sich Daniels Beobachtung von rund 6,4 s und drei Treffern auch auf dem Stand vor #127 nachstellen.

**Beute:** Jeder lässt sicher ein Stück zurück, nur die Möwenbande nicht. Wer seine Schwäche ausnutzt, bekommt zwei. Der Schulschwarm greift als ein Gegner an. Die Stücke sind sofort in der Tasche. Man sieht sie trotzdem: Sie springen aus dem Tier, liegen kurz am Boden und fliegen dann zur Figur. Über der Figur steht für jedes mögliche Stück ein Platz. War mehr zu holen, bleibt einer leer, ohne zu verraten, was dort läge.

**Sie reagieren auf das, was geschieht:** Die Krabbe flieht nach dem ersten Guss etwa eine Sekunde lang seitwärts und schaut die Figur dabei an. Dann stellt sie sich und kneift, langsamer angekündigt als trocken, aber mit vollem Schaden. Rückt man ihr auf der Flucht direkt nach, hält sie früher an und schnappt nach dem Verfolger, danach flieht sie nicht mehr. Wer hinter sie kommt oder rechtzeitig ausweicht, bleibt unverletzt. Ihr Rücken zählt nur, wenn man wirklich hinter sie kommt, also nicht auf der Flucht und nicht, solange man noch halb in ihr steht. Der nasse Igel schiebt sich langsam heran, stellt die Stacheln auf und sticht nach allen Seiten zu. Hinter ihm ist man also nicht sicher, nur auf Abstand oder mit einem Satz im richtigen Augenblick. Danach kippt er um und liegt offen. Was kommt, sieht man ohne Farbe: Zum Rollen kippt er nach hinten, die Stacheln nach hinten gelegt, und es blitzt vorn. Zum Stechen steht er gerade, die Stacheln ringsum gleich lang, und es blitzt auf beiden Seiten. Trocken wechselt er nach einem Aufprall die Richtung, der Rostkrebs holt sich seinen Schild zurück. Man sieht es immer kommen. Dazu verschiedene Lagen: Höhe, Enge, Regen, Wasser daneben, zwei Arten zusammen.

### Die ersten drei, genau

Für den ersten Kampftest. Zeiten in Sekunden.

| Wer | Tempo | Reichweite | Ankündigung | Angriff | danach offen | bis zum nächsten |
|---|---|---|---|---|---|---|
| Salzkrabbe | 4 | 1,5 | 0,5 | 0,2 | 0,7 | 1,2 |
| Salzkrabbe, nass | 1,6 | 1,5 | 0,7 | 0,2 | 0,7 | 1,2 |
| Spuckseestern | 1 | 8 | 0,6 | Spucke fliegt 9 Felder je s | 0,8 | 1,8 |
| Kalkigel | rollt 9 | Berührung | 0,7 | bis zur Wand, höchstens 2 | 1,5 | 1,5 |
| Kalkigel, nass | 1,6 | 1,2 nach allen Seiten | 0,9 | 0,25 | 1 | 1,5 |

Der Schaden bleibt nass gleich. Die Flucht der Krabbe dauert 1 Sekunde, nach einem Verfolger schnappt sie frühestens nach 0,4.

| Waffe | Ausholen | trifft | Nachschwingen |
|---|---|---|---|
| Bootshaken | 0,12 | 0,1 | 0,23 |
| Bootshaken schwer | 0,4 | 0,15 | 0,35 |
| Salzhammer | 0,35 | 0,1 | 0,45 |
| Salzhammer schwer | 0,6 | 0,15 | 0,45 |
| Harpune | 0,2 | Flug 20 Felder je s | bis sie zurück ist |
| Eimer | 0,25 | 3 Felder breit | 0,25, füllen 0,5 |

**Zurückbringen statt besiegen:** Jeden kleinen Gestrandeten kann man auch retten. Nass machen, mit dem Bootshaken oder mit Licht zum nächsten Wasser bringen, fertig. Es dauert länger, **bringt dafür immer beide Stücke,** und an dieser Stelle bleibt es danach ruhig. Was man rettet, schwimmt dort weiter und legt nach drei Tagen ein Stück seiner Beute ab, das nächste erst drei Tage, nachdem man es geholt hat. Es liegt dort, wo das Tier war, und reihum ist jedes seiner Stücke dabei. Zu zweit bekommen es beide. Wer nur rettet, dem fehlt also nie ein Material. Wie man große Gestrandete heimbringt, wird vor dem Bau ihrer Stufe festgelegt. Es muss auch allein und ohne besonderen Fund gehen. So gilt im Kleinen, was bei den Bossen gilt.

Unter Wasser: Ohrenqualle, Strömungsloch, Muräne im Loch, Klappmuschel, Tintenwolke, Zitterrochen. Berührung kostet 4 bis 8 Sekunden Luft. Wie man sich wehrt, steht in Abschnitt 3.

### Bosse

**Jeder Boss hat zwei Leben.** Solange Wasser da ist, sieht man ihn friedlich: groß, ruhig, wunderschön. Nach dem Absenken ist er gestrandet. Deinetwegen.

| Stufe | Name | Nass begegnet man ihm als |
|---|---|---|
| 1 | **Der Kalkrücken** | einem Hügel, der gestern woanders war |
| 2 | **Die Lange** | einem Schatten, der länger dauert, als er sollte |
| 3 | **Der Sammler** | einem Auge im Bullauge |
| 4 | **Der Glöckner** | einem Läuten aus einer Kirche ohne Glocke |
| 5 | geheim | |

- Der erste rund 5 Minuten, die späteren bis 8. Drei Abschnitte, und jeder verlangt etwas anderes als der vorige, nicht nur mehr Tempo. Der Kampfplatz ändert sich.
- **Wer scheitert, beginnt beim zuletzt erreichten Abschnitt,** auf „Rau“ von vorn. Verlässt man die Arena, wartet der Boss. Nach 10 Sekunden legt er sich wieder hin, dann beginnt der Abschnitt von vorn. Als Niederlage zählt das nicht.
- **Die Uhr steht still,** solange man allein gegen einen Boss kämpft. Im Koop läuft sie weiter, und das Tonband nimmt den Pegeldienst auf.
- Bosse sind **nicht Pflicht für die nächste Schleuse**, stehen aber vor etwas, das man haben will.
- **Großer Balken am unteren Rand,** mit dem Namen und den drei Abschnitten. Er wird von rechts nach links leer, der laufende Abschnitt leuchtet heller. Kruste, Zucken und das verlorene Stück sehen aus wie beim Lebensbalken der Kleinen. Verlässt man die Arena, verblasst er.
- **Am Ende steht eine Wahl:** erlegen oder heimbringen. Beides hat Folgen, keine ist die richtige. Heimgebrachte sieht man in späteren Stufen wieder.
- **Beide Wege bringen gleich viel,** nur anderes: Das eine Stück bekommt man, das andere wird einem gelassen.
- **Ein Bossstück wird nie verbraucht.** Es öffnet an der Werkbank eine eigene Seite mit drei Einträgen, die es sonst nirgends gibt: zwei, die davon abhängen, ob man erlegt oder heimgebracht hat, und einen für den Hafen. Gebaut wird aus gewöhnlichen Stoffen. **Sie eröffnen etwas Neues,** statt nur mehr Schaden zu machen, und kein Weg setzt sie voraus.
- **Nichts ist für immer verpasst:** Nach der nächsten Schleuse lernt man die Einträge des anderen Wegs am Hafen nach, für 1 Beute nach Wahl. Wer den Boss ausgelassen hat, lernt dort beide Wege. Nur das Original und seine Spur in der Welt gehören zur eigenen Entscheidung. Der Händler führt keine Bossstücke.
- Nach drei Niederlagen gibt ein Bewohner einen Tipp, beim ersten Boss Veit. Ein Satz beim Aufwachen schickt einen hin, und er redet nur über das, was man schon gesehen hat. Die Antwort zum Abschnitt, in dem es weitergeht, steht oben. Auf „Rau“ ist das immer der erste. Vor der Arena steht immer ein Rastplatz.

## 12. Menschen

**NPCs sind das Herz des Hafens.** Zwölf Plätze gibt es, einer davon gehört einem Paar. Acht Menschen gehören am Ende zum Hafen, auch wenn einer davon anderswo schläft: vier Hauptfiguren und vier, die du rufst. Die anderen kommen als Gäste.

### Wie sie funktionieren

- **Tagesablauf:** Jeder hat vier Orte je nach Uhrzeit und Wetter. Um 19 Uhr kommen alle zum Haus.
- **Sie reagieren** auf Taten, Ausrüstung, Wetter, Bosse, andere Bewohner und auf das, was man ihnen verschwiegen hat.
- **Sie bemerken, was du baust:** das erste Haus, einen hohen Turm, eine Brücke, viele Lampen, einen Raum unter Wasser, Halbfertiges, etwas direkt vor ihrem Fenster. Jeder hat dazu seine eigene Meinung, und sie benutzen es auch: Sie setzen sich auf deine Bank und gehen über deine Brücke.
- **Sie reden miteinander,** auch ohne dich. Rund 40 kleine Szenen, die man belauschen kann.
- **Vertrauen** in fünf Schritten: fremd, bekannt, vertraut, befreundet, Familie. Es wächst durch Quests, Zuhören und ein passendes Geschenk pro Tag. Es sinkt nie durch Wegbleiben. **Geschenke helfen nur am Anfang.** Die letzten beiden Schritte kommen durch etwas, das man gemeinsam erlebt hat.
- **Jeder Schritt bringt etwas:** ein Rezept, eine Hilfe, eine Geschichte, zuletzt etwas sehr Persönliches.
- **Textmenge:** Hauptfiguren rund 120 Zeilen, Gerufene rund 50. Keine Zeile doppelt am selben Tag.

### Die Hauptfiguren

| Wer | Wesen | Handwerk | Mag | Mag nicht |
|---|---|---|---|---|
| **Veit**, Taucher | redet zu viel, übertreibt, ist ängstlicher, als er tut | Tauchausrüstung | Karten, Schnaps, Zuhörer | Stille |
| **Rosa**, Gärtnerin | trocken, genau, warm auf den zweiten Blick | Küche, Garten | Samen, Ordnung | wenn man „Unkraut“ sagt |
| **Ilja**, Kapitän | würdevoll, stur, höflich zu Schiffen | Bauen, Holz und Tau | Kaffee, Knoten | das Wort „Wrack“ |
| **Marta**, Lehrerin | freundlich, ausweichend, verbessert Grammatik | Karten, Funk, Lesen | Bücher, Pünktlichkeit | Fragen nach früher |

### Die Gerufenen

Einmal je Stufe hört man am Funk **zwei Menschen vom Rand**. Nur einen kann man rufen: Jede Schleuse gibt beim Öffnen einen einzigen Stromstoß her, und der reicht, um genau ein Leitfeuer für eine neue Anlegestelle zu zünden. Wer nicht gerufen wird, kommt später als Gast vorbei.

**Die Wahl entscheidet, mit wem du lebst, nie, was du kannst.** Jede Hilfe gibt es auch ohne die Person:

| Stufe | Entweder | Oder |
|---|---|---|
| 1 | **Tilde**, Schmiedin, lacht laut, trifft immer. Verbessert Waffen. | **Korbinian**, Fischer, sagt drei Wörter am Tag. Köder, Boot, Schnapsen. |
| 2 | **Dr. Anselm**, Tierarzt, behandelt auch Menschen, ungern. Heilmittel. | **Lumi**, Musikerin, stimmt alles, auch Türen. Lieder mit Wirkung. |
| 3 | **Kurt und Karla**, Händler, seit 20 Jahren zerstritten und unzertrennlich. | **Moll**, Glockengießer, schwerhörig, schreit freundlich. Fallen und Signale. |
| 4 | **Frau Habicht**, Postbeamtin, nimmt Vorschriften ernst. Pakete, Schnellreise. | **Juri**, elf Jahre, zeichnet Karten von Orten, die es geben sollte. Verstecktes. |

| Wer | Hilft bei | Ohne sie oder ihn |
|---|---|---|
| Tilde | Waffen verbessern | selbst an der Esse, eine Zutat mehr |
| Korbinian | Köder, Schnapsen | Köder craften, Schnapsen mit Veit |
| Dr. Anselm | Heilmittel | Rezepte als Notizen im Gasthaus und bei Rosa |
| Lumi | Lieder mit Wirkung | Schallplatten finden |
| Kurt und Karla | Tauschen | Händler kommen alle drei Tage als Gäste |
| Moll | Fallen, Signale | Baupläne in Stufe 3 |
| Frau Habicht | Schnellreise zwischen Briefkästen | Rastplätze können dasselbe |
| Juri | Verstecktes auf der Karte | man findet es selbst, wie immer |

Ein automatischer Test spielt alle 16 Kombinationen durch: Jedes Rezept und jede Fähigkeit bleibt erreichbar.

### Tiere im Hafen

- **Herr Direktor**, ein Fisch. Beleidigt, unersetzlich.
- **Socke**, ein Otter. Findet man im Riff. Schwimmt mit, zeigt Fundstellen, schläft auf dem Rücken. Kann nicht verletzt werden.
- **Gerettete Tiere** kommen wieder: eine behandelte Krabbe, ein befreiter Rochen, ein heimgebrachter Boss am Horizont. Sie erinnern sich, greifen nicht an und helfen manchmal.
- Möwen, eine Katze, die niemandem gehört.

### Tauschen

Bezahlt wird mit **Schleusengroschen**, altem Münzgeld vom Kanal. Man findet sie, verdient sie mit Quests oder tauscht Überzähliges. Kein Bewohner verlangt Miete, keiner zahlt welche.

## 13. Nebenquests

**21 Quests, 17 davon in einem Durchgang.** Die acht kurzen am Ende der Liste gehören den Gerufenen, davon wohnen vier bei dir. Jede hat einen Menschen, einen Gedanken und eine sichtbare Folge im Hafen. Verboten sind „Bring mir zehn“ und Quests, die nur aus Hin und Zurück bestehen. Die Quests von Dr. Anselm, Lumi, Frau Habicht und Juri kommen mit der zweiten Welle (Abschnitt 22).

**Jede Quest hat etwas Eigenes zum Tun, das in keiner anderen vorkommt.** Ein Schiff abstützen, damit es gerade strandet, ist so etwas. Reden, Hingehen und Aufheben zählen nicht. Was es jeweils ist, steht vor dem Bau in `SPIELBUCH-GEHEIM.md`, Abschnitt 5. Fällt uns nichts Eigenes ein, wird sie umgebaut, bis es stimmt.

**Keine Falle:** Geht durch das Absenken etwas verloren, sagt es vorher jemand. Gesagt wird, dass es verloren geht, nicht, wie man es rettet. Wer eine Quest verpasst, bekommt ein Nachspiel statt einer Lücke.

**Die Hauptgeschichte versteht man ohne eine einzige Nebenquest.**

| Quest | Von | Worum es geht | Dauer |
|---|---|---|---|
| Herr Direktor | – | Ein Fisch, der sich nicht versetzen lässt | ganzes Spiel |
| Ein Zug pro Tag | – | Eine Schachpartie mit jemandem, der nicht da ist | ganzes Spiel |
| Veits Rekord | Veit | Sieben Behauptungen, eine stimmt | 12 min |
| Socke | – | Etwas folgt dir unter Wasser | 6 min |
| Rosas letztes Beet | Rosa | Etwas retten, bevor man es zerstört | 12 min |
| Moorlichter | Rosa | Licht, dem man nicht folgen sollte | 8 min |
| Der Schaukelkaiser | – | Ein Spielplatz am Meeresgrund | 6 min |
| Aufrecht | Ilja | Ein Schiff soll würdevoll stranden | 15 min |
| Das Klavier | Ilja | Fünf Teile, viele falsche Töne | 12 min |
| Fracht ohne Hafen | Ilja | Papiere, die nicht zur Ladung passen | 8 min |
| Unzustellbar | Marta | Ein Postsack, 40 Jahre zu spät | 15 min |
| Fundbüro | Marta | Dinge, die jemandem fehlen | 10 min |
| Klassenfoto | Marta | 14 Kinder, 13 Namen | 8 min |
| Kein guter Stahl | Tilde | Warum sie aufgehört hat, Klingen zu machen | 8 min |
| Der Große | Korbinian | Ein Fisch, den ihm keiner glaubt | 10 min |
| Hausbesuch | Dr. Anselm | Ein Gestrandeter, der Hilfe braucht | 8 min |
| Fünf Töne | Lumi | Eine Melodie, die der Wind kennt | 8 min |
| Halbe-halbe | Kurt und Karla | Ein Streit, bei dem beide recht haben | 8 min |
| Zu laut | Moll | Eine Glocke für jemanden, der sie nicht hört | 8 min |
| Einschreiben | Frau Habicht | Eine Unterschrift, die fehlt | 8 min |
| Weißer Fleck | Juri | Ein Ort, der erst da ist, wenn man ihn zeichnet | 8 min |

Quests erscheinen als „Angefangen“ mit einem Satz. Kein Ausrufezeichen über Köpfen. Wohin die gewählte Quest führt, zeigt der Kompass (Abschnitt 6). Wer nicht weiterweiß, fragt im Hafen und bekommt einen Hinweis.

## 14. Nebenaktivitäten

Freiwillig, ohne Prozentanzeige. **Sie kommen nach und nach dazu:** nie zwei am selben Tag, und eine neue erst, wenn man die vorige ausprobiert oder bewusst liegen gelassen hat. Schnapsen, Garten, Musik, Museum, Tauchrekorde, Bergungen und Knoten gehören zur zweiten Welle (Abschnitt 22).

| Was | Ab | Wie es geht | Was es bringt |
|---|---|---|---|
| **Angeln** | Stufe 1 | Auswerfen, auf den Schwimmer achten, im Takt des Fisches ziehen. 24 Arten nach Pegel, Zeit, Wetter und Ort. | Essen, Aquarium, Geschichten |
| **Funk durchdrehen** | Stufe 1 | Frequenz suchen. Acht versteckte Sender, manche nur nachts oder bei Gewitter. Verpasstes gibt es auf Tonband, siehe Abschnitt 24. | Musik, Rätsel, kleine Hörspiele |
| **Skizzenbuch** | Stufe 1 | Stillhalten und hinsehen. 60 Tiere, Pflanzen und Orte, gezeichnet in Eddas Stil. Besondere Orte als Vorher und Nachher, siehe Abschnitt 24. | Eddas Randnotizen |
| **Schnapsen** | Stufe 1 | Das Kartenspiel zu zweit, echte Regeln, kurze Runden bis sieben. Jeder spielt anders, Veit schummelt. | Schleusengroschen, Gerede |
| **Garten** | Stufe 2 | Beete im Hafen, acht Pflanzen. Wächst in echten Spieltagen, verdorrt nie. | Kochzutaten |
| **Kochen** | Stufe 2 | Zutaten in den Topf, Neues ausprobieren. Rosa kommentiert. | Vorteile, Geschenke |
| **Hafenstube** | Stufe 1 | Abends auftischen, wer neben wem sitzt, bestimmt man selbst, siehe unten | Geschichten, Gerüchte, Aufgaben |
| **Hafen einrichten** | Stufe 1 | Möbel, Lichter, Trophäen, Girlanden | Bewohner reagieren |
| **Musik** | Stufe 3 | Klavier spielen, Platten sammeln, abends hören zu | Stimmung, Lieder mit Wirkung |
| **Tauchrekorde** | Stufe 2 | Eine Strecke zwischen zwei Felsringen, einmal getaucht, später geklettert. Im Buch laufen beide Wege gleichzeitig über dieselbe Zeichnung. Dazu Veits angebliche Zeiten. | Aushang im Hafen |
| **Bergungen** | Stufe 3 | Schwere Stücke heben, mit Auftrieb, Seilzug, zu zweit oder erst, wenn das Meer weg ist. Jeder Weg geht. | Große Stücke für Hafen und Museum |
| **Museum** | Stufe 4 | Fundstücke mit eigenen Schildern ausstellen | Besucher vom Rand |
| **Knoten** | Stufe 3 | In den Schiffen hängen Knoten, die nicht einmal Ilja kennt. Man löst sie durch Ziehen und Schieben und lernt sie dabei. | Seile, Brücken und Girlanden sehen damit anders aus |
| **Der Kirtag** | einmal je Stufe | Ein Fest nach der Schleuse, mit oder ohne Boss, der vierte erst am letzten Abend: Musik, Krapfen, Wettangeln, alle Bewohner | Der schönste Abend der Stufe |

### Begebenheiten

**Etwa jeden zweiten Tag geschieht etwas Kleines, das niemand geplant hat.** Ein Notruf am Funk, Treibgut nach dem Sturm, ein gestrandetes Tier, ein Boot, das am falschen Hafen anlegt.

- **Von Hand geschrieben:** zwölf in Stufe 1, sechs in jeder weiteren. Die Hälfte davon kommt mit der zweiten Welle. Startwert, Pegel, Wetter und Bewohner bestimmen, welche kommt und wie sie ausgeht.
- **Man kann etwas tun,** nicht nur zusehen, und jede hat mindestens zwei Ausgänge. Mindestens einer hinterlässt etwas, das man später sieht oder von dem jemand erzählt.
- **Kurz:** zwei bis fünf Minuten. **Nie Pflicht, nie eilig:** Sie wartet bis zum nächsten Morgen und kommt sonst in anderer Form wieder.
- **Nie doppelt,** solange es noch ungesehene gibt. Nie während des Pegeldiensts, eines Bosses oder des Absenkens.
- **Kein Zeichen auf der Karte, keine Liste.** Man hört oder sieht sie.

Seltene Ereignisse (Abschnitt 23) bestaunt man. In Begebenheiten greift man ein.

### Die Hafenstube

**Abends kommt auf den Tisch, was der Tag gebracht hat.** Nach dem Pegeldienst kann man in der Stube auftischen, wann immer man mag.

- **Ablauf:** Man wählt bis zu drei Gerichte aus dem, was man gefangen, gefunden und gekocht hat, und wer neben wem sitzt. Dann setzt man sich dazu.
- **Die Leute reden miteinander,** nicht nur mit dir. Wer sich nicht mag, redet anders. Lieblingsessen lockert die Zunge.
- **Gäste vom Rand** kommen manchmal herein, bringen Gerüchte und gelegentlich eine Aufgabe.
- **Kein Lokal mit Umsatz:** keine Uhr, keine Sterne, kein Bedienen im Laufschritt. Misslingt ein Gericht, wird gelacht und trotzdem gegessen.
- **Sie wächst mit:** Tische, Lampen, Bilder und Stammplätze kommen dazu. In Stufe 1 gibt es Fisch, Kaffee und Veits Meinung.
- **Der Tisch von damals** (zweite Welle): Man legt eine Seite aus dem Skizzenbuch unter die Tischplatte. Wer den Ort kennt, rückt seinen Stuhl dorthin, wo er einmal gestanden ist, und erzählt.
- **Zu zweit** tischt einer auf, während der andere erzählt oder Musik macht.

## 15. Fortschritt

- **Keine Erfahrungspunkte, keine Stufen der Figur.** Man wird besser durch Ausrüstung, Orte, Menschen und Können.
- **Schleuse je Stufe:** finden, Teile craften, instand setzen, sich verabschieden, umlegen. **Jede verlangt etwas anderes:** die erste reparieren, die zweite freischneiden, während sie stockend läuft (die große Schere dafür gibt Rosa erst dann, obwohl sie dagegen ist), die dritte unter Strom setzen, die vierte nach alten Akten einstellen.
- **Jede Stufe gibt einen eigenen Grund weiterzumachen,** auf dem Hauptweg und bevor man sich fragt, wozu.

| Schleuse | Kosten |
|---|---|
| 1 | 4 Kalk, 2 Halterungen |
| 2 | 6 Riesentang, 3 Harz, 2 Halterungen |
| 3 | 6 Eisen, 4 Tauwerk, 1 Kupferspule (findet man auf dem Hauptweg) |
| 4 | 5 Messing, 2 Perlmutt, 1 Schlüssel (kommt aus der Geschichte) |
| 5 | geheim |

- **Vor jeder Öffnung sichert das Spiel** von selbst einen eigenen Spielstand. Im Pausenmenü heißt er „Bevor das Meer sank“, mit Schleuse und Datum. Er wird nie überschrieben.
- **Vor dem Umlegen** sagt ein Bewohner von sich aus, was er davon hält. Die anderen fragt man, wenn man will. Man sieht, was unwiederbringlich verloren geht, soweit man es entdeckt hat.

**Sprachregel:** Oberfläche und Bewohner zählen „Schleusen“ hinauf, von 1 bis 5. „Stufe“ sagt im Spiel nur der Pegeldienst, ein Test achtet darauf.

### Speichern

**Das Spiel speichert immer von selbst.** Es gibt keinen Knopf dafür, nur ein kurzes, leises Zeichen, wenn es geschehen ist.

- **Drei Spielstände** am Startbildschirm, jeder mit Bild vom eigenen Hafen, „Schleusen offen: 2 von 5“ (nach dem Ende steht dort etwas anderes), Tag und Spielzeit. Anklicken, weiterspielen. Löschen fragt nach.
- **Jeder Spielstand hat seine eigenen Sicherungen** „Bevor das Meer sank“.
- **Umziehen:** Mit dem Koop-Server genügt ein kurzer Code, um am anderen Gerät weiterzuspielen. Die Datei bleibt als Notlösung, klein unter „Umziehen“.
- **„Ich stecke fest“** im Pausenmenü bringt die Figur an die letzte sichere Stelle zurück. Material, Luft und Leben ändern sich dadurch nicht. Es geht höchstens alle 5 Sekunden ein kurzes Stück den eigenen Weg zurück, also nie schneller als zu Fuß, und nicht, während ein Tier angreift. Nach einer Ohnmacht führt es nicht an den Unglücksort. Der Knopf steht klein unter den Bereichen. Geht es gerade nicht, steht der Grund darunter.
- **Nichts geht still verloren:** Das Spiel bittet den Browser, die Daten zu behalten. Klappt das Speichern nicht, steht das deutlich da. **Ohne gelungene Sicherung lässt sich keine Schleuse öffnen.**

### Nach dem Ende

Das Spiel hört nicht auf, wenn die Geschichte zu Ende ist. Nach dem Abspann wacht man im eigenen Hafen auf, in der Welt, die man gewählt hat. Bewohner leben weiter und sprechen über das, was war. Offene Quests, Angeln, Bauen und Seltenes bleiben, dazu kommen ein paar Dinge, die es nur danach gibt. Wer das andere Ende sehen will, lädt die Sicherung vor der letzten Schleuse.

### Spielzeit

| Teil | Minuten |
|---|---|
| Hauptgeschichte: Stufe 1 | 60 |
| Stufe 2 | 75 |
| Stufe 3 | 75 |
| Stufe 4 | 90 |
| Stufe 5 und Ende | 85 |
| Kampf unterwegs | 30 |
| **Nur der Hauptweg** | **415, rund 7 Stunden** |
| Bosse, freiwillig, mit Fehlversuchen | 40 |
| Nebenquests | 170 |
| **Mit allen Quests und Bossen** | **625, rund 10 Stunden** |
| Nebenaktivitäten | so lange man mag |

Das ist eine Schätzung. Gemessen wird im roten Faden (Abschnitt 22, Schritt 3a), danach stehen hier echte Zahlen. Reicht der Inhalt einer Stufe nicht, wird die Zeit kürzer und nicht der Weg länger.

## 16. Koop

Zwei Spieler, Geschwister. Alles aus `KONZEPT.md` gilt. Jeder spielt seine eigene Figur, siehe Abschnitt 26.

**Aufeinander aufpassen**

- **Unter Wasser bewusstlos:** Wem die Luft ausgeht, der sinkt 20 Sekunden lang reglos ab, höchstens 6 Felder tief. So lange hat der andere Zeit, ihn zu greifen. Ab dann zählt nur noch die Luft des Retters: Er zieht ihn mit halbem Tempo an die Oberfläche, in eine Luftglocke oder in eine Basis. Oben wacht er hustend auf, **ohne Bündel zu verlieren**.
- **An Land umgefallen:** 15 Sekunden Zeit zum Aufhelfen.
- **Luft teilen:** nahe beim anderen E halten. Wer gibt, behält immer mindestens 8 Sekunden. Aus Versehen geht es nicht.
- **Seil:** 2 Segeltuch, 2 Algenfaser, verbindet zwei Figuren auf 10 Felder. Es fängt Stürze, hält in Strömungen, und man kann den anderen heranziehen. Es schwingt, spannt sich und knarzt. Beide können es jederzeit lösen. Ein kurzer Zug daran ist ein Zeichen, das der andere spürt und hört, auch wo der Funk nicht hinreicht.

**Zusammen arbeiten**

- **Zuwerfen:** jeden Gegenstand, bis 8 Felder weit. Der andere fängt von selbst. Daneben Geworfenes bleibt liegen und geht nie verloren, auch nicht im Wasser.
- **Karte:** sechs gemeinsame Zeichen mit kurzem Wort. Dazu ein Fingerzeig in die Welt, der 10 Sekunden leuchtet.
- **Acht kurze Rufe,** mit Bild und Stimme: Hierher, Warte, Hilfe, Luft, Wasser, Angriff, Zurück, Bereit. Ein Textfeld gibt es nicht.
- **Man sieht, wie es dem anderen geht:** Leben, Luft und Richtung, dazu die Verbindung, wenn sie schlecht ist. Beim Aufhelfen und Retten sehen beide die verbleibende Zeit.
- **Zum anderen reisen:** vom Hafen oder einem ausgebauten Rastplatz zu dem Rastplatz, der ihm am nächsten ist. Mitten in die Wildnis geht es nicht, sonst wäre niemand je allein unterwegs.
- **Truhen** zeigen, wenn der andere gerade hineingreift. Beide können sie zugleich benutzen.
- **Zu zweit schöner:** schwere Dinge schneller tragen, Räuberleiter, vierhändig Klavier, sich gegenseitig porträtieren

**Gemeinsam entscheiden**

- **Alles Unumkehrbare braucht beide:** Schleusen, das Schicksal eines Bosses, die Funkwahl, das Ende und jeder Questschritt, der sich nicht zurücknehmen lässt. Jeder legt seine Hand auf den Hebel oder die Antwort, der andere sieht es. Wer loslässt, zieht zurück. Im Pegelbuch steht danach ein Eintrag mit zwei Handschriften. Es gibt keinen Zeitdruck und keine Mehrheit. Vorher sehen beide dieselbe Liste dessen, was sie zusammen wissen. Was jemand nur einem von beiden erzählt hat, steht nicht darauf. Reißt die Verbindung, zählt keine Hand.
- **Schlüsselszenen** der Geschichte beginnen erst, wenn alle Anwesenden dort sind. War einer nicht verbunden, erlebt er sie beim nächsten Einstieg nach, bevor er mitentscheidet.
- **Ist einer nicht da,** wartet die Entscheidung. Alles andere geht weiter. Wer nicht warten will, macht aus der gemeinsamen Welt eine **eigene Kopie** und spielt dort allein. Die gemeinsame bleibt, wie sie war.

**Kein Fortschritt geht verloren**

- Der Server speichert alle 5 Sekunden und sofort bei allem Wichtigen: Fund, Craften, Quest, Entscheidung, Bündel.
- Reißt die Verbindung ab, hält die Figur an, ist unverwundbar und unsichtbar für Gegner. Beim Wiederkommen steht sie dort, mit derselben Luft und demselben Leben, dazu 3 Sekunden Schonfrist. So geht nichts verloren, und niemand rettet sich durch Ausstecken.
- **Was wem gehört:** Tasche, Ausrüstung und Leben jedem selbst, Lager, Rezepte und Bossstücke beiden. Beute fällt für jeden einmal. Leben, Luft und Schaden stellt jeder für sich ein, die Regel fürs Bündel gilt für die ganze Welt.
- Fällt der Server aus, haben beide Geräte den letzten Stand und können ihn sichern.
- **Prüfregel:** Verbindung an 20 heiklen Stellen kappen, beim Werfen, Ziehen, Abstimmen, Absenken. Danach fehlt nichts, und nichts ist doppelt.

**Im Kampf:** Gegner haben 60 % mehr Leben, nicht mehr Schaden, und nur, wenn beide in der Nähe sind. Das entscheidet sich mit dem ersten Treffer und gilt für diesen Kampf. Einen Boss kann einer allein besiegen. Er bleibt ruhig liegen, bis beide gewählt haben. Einer lockt, der andere trifft den Rücken.

## 17. Schwierigkeit und Zugänglichkeit

| | Gemütlich | Normal | Rau |
|---|---|---|---|
| Schaden von Gegnern | halb | normal | mal 1,5 |
| Luft | +50 % | normal | normal |
| Bündel | alles behalten | wie beschrieben | alles Material fällt |

Jederzeit umstellbar, ohne Kommentar des Spiels. Dazu: Schriftgröße in drei Stufen, Wackeln und Blitze aus (gilt auch für Kompass, Funk, Peilung und Karte; ohne eigene Wahl gilt die Einstellung des Betriebssystems, auch wenn man sie mitten im Spiel ändert; Warnungen vor Angriffen bleiben gleich gut sichtbar), Farben für Farbfehlsichtige, alle Tasten belegbar, Untertitel für Geräusche, stärkerer Kontrast, Ton in fünf Reglern (Gesamt, Musik, Geräusche, Funk, Stimmen), dazu „leise Nacht“ ohne laute Spitzen. **Größe der Anzeige:** klein, normal und groß. Sie gilt für alle Fenster und Anzeigen, gehört zum Gerät und nicht zum Spielstand, und Bilder bleiben dabei scharf. In kleinen Fenstern wächst „groß“ nur so weit, wie Platz ist. **Weiterschlagen durch Halten** für alle, die nicht schnell klicken können, der schwere Angriff liegt dann auf einer eigenen Taste. **Gespräche und Funk nachlesen** kann man im Pausenmenü, das Neueste oben, samt den eigenen Antworten. Wer nach langer Pause weiterspielt, bekommt auf Wunsch drei Sätze: „Was bisher geschah.“ Große Tiere lassen sich weniger unheimlich zeigen. Im Prototyp genügt ein Gesamtregler, die übrigen kommen im Feinschliff.

## 18. Aussehen

- Der Stil der beiden freigegebenen Stilproben gilt für alles.
- **Eine Farbe gehört dem Menschen:** Bernstein. Lampen, das Bündel, alles Wichtige, und der Schal, solange man keine andere Farbe wählt. Sonst kommt sie nicht vor.
- **Gefahr ist kaltes, helles Weiß,** nie Bernstein und nie Rot allein. Nur Luftnot bleibt rostrot. Jede Warnung hat dazu eine eigene Form und Bewegung.
- **Rost ist braun, nicht orange.** Was zu nahe am Bernstein liegt, wird dunkler. Interaktion erkennt man an Form und kleiner Bewegung, nicht nur an der Farbe.
- **Eine Farbe je Stufe:** 1 Türkis, 2 Moosgrün, 3 Rostrot, 4 Blaugrau, 5 geheim
- **Nacht** ist kein dunkler Filter, sondern eigenes Licht: Lampen, Quallen, Sterne im Wasser, Mondkanten auf Fels und Dach. Unter Wasser ist sie dunkler als eine Dämmerung.
- **Die Welt darf dunkel sein, was sich bewegt, nie.** Figuren, Gegner, Geschosse und die Kante, auf der man steht, heben sich immer ab, bei jedem Licht: Umriss zu Hintergrund mindestens 3 zu 1. Der Umriss ist fein und nimmt die Farbe des Lichts an, keine bunte Linie. Beim Ausholen wird er kurz hell. Langer, flacher Boden darf Lücken haben und am Tag schwächer sein, Stufen und Absprungkanten nicht (Daniel, 29.12.2026).
- **Drei Ebenen:** vorne scharf und kräftig, die begehbare Welt mit klaren Kanten, dahinter weich und blass. Auf einen Blick sieht man, was Wand ist und was Raum.
- **Der Fels unter dem Boden lebt:** Schichten, Adern, Auswaschungen, alte Grundwasserlinien, hin und wieder ein Hohlraum. Die Fossilien bleiben, sie gehören zum Stil, aber keines gleicht dem anderen, und nie sind zwei gleiche im Bild. Leere bleibt, wo sie Tiefe macht. Unter der Erde rückt das Bild so, dass man mehr vom Raum sieht als vom Fels.
- **Frisch trocken sieht anders aus als lange trocken:** zuerst dunkel und glänzend, dann Pfützen, Tropfen und Schlamm, dann Salzränder.
- **Alles antwortet:** Pflanzen biegen sich beim Vorbeischwimmen, Schwärme weichen aus, nach dem Auftauchen tropft man, bei schweren Schlägen rieselt Staub.
- **Die Oberfläche gehört zur selben Welt:** dunkles Blau, schmales Messing, Elfenbein, Striche wie an einem Pegelmesser. Überschriften und Zahlen bekommen eine eigene Pixelschrift, lange Texte bleiben gut lesbar. **Tasche und Craften sind kleiner als der Rest,** damit man die Figur daneben gut sieht: Die Pixelschrift haben dort nur die Reiter und der Name des Gewählten, höchstens 24 Bildpunkte hoch. Namen, Zahlen und Abschnitte stehen in der glatten Schrift, Namen mit rund 16. Kein Text ohne dunkle Fläche dahinter. Hinweise verdecken nie die Luft, die Figur oder das Haus, und im Kampf treten sie zurück. Nur das Material oben rechts bleibt dabei voll sichtbar. **Beute meldet sich an der Figur:** kurz mit Bild, Anzahl und Namen. Oben rechts zählt dann nur die Anzahl neben dem Bild hoch, ohne eigene Textzeile. Beim Abbauen, Aufheben und Craften steht die Textzeile weiter oben rechts.
- **Gespräche:** Man steht nebeneinander und schaut einander an, nie ineinander. Wer spricht, bewegt sich. Ein kleines Bild mit zwei bis drei Gesichtern gehört dazu, und eine Pause darf eine Pause sein.
- **Die Figur** stellt man selbst zusammen (Abschnitt 26). Sie hat mindestens: Stehen, Laufen, Springen, Klettern, Schwimmen, Abbauen, Bauen, drei Angriffe, Ausweichen, Getroffen, Ohnmacht, Sitzen, Angeln, Winken.
- **Leerlauf:** Nach 20 Sekunden schaut sie aufs Meer, nach einer Minute setzt sie sich.

## 19. Klang

- **Alles hat einen Ton,** und kein Ton klingt zweimal genau gleich.
- **Jeder kurze Ton hat drei Teile:** Anschlag, Körper, Nachklang. Stein schlägt, hallt kurz und splittert nach. Holz ist dumpf, knackt und schwingt. Koralle bricht spröde und rieselt. Pflanzen rascheln, reißen und federn zurück. Lautstärke, Höhe und Abstand der Teile ändern sich jedes Mal ein wenig.
- **Schritte** klingen nie wie Abbauen. Sie sind leiser, weicher und je Boden anders.
- **Unter Wasser** klingt alles dumpf, der eigene Atem ist nah. Eintauchen und Auftauchen sind zwei eigene Momente: Druck auf den Ohren, dann Erleichterung. Warnungen vor Tieren bleiben deutlich.
- **Der Hafen** ist mit geschlossenen Augen zu erkennen: knarrender Steg, ein Seil am Mast, Wasser unter den Brettern, weit weg eine Möwe.
- **Das Absenken** hat einen Bogen: ein Schlag, fast nichts, tiefes Ächzen, das Tosen wächst, Fels bewegt sich, das Wasser zieht ab. Erst ganz zuletzt ein einziges Gurgeln wie in einer Wanne, über das man lachen darf. **Danach ist es wirklich still:** mindestens vier Sekunden deutlich leiser als jeder andere Ort im Spiel, dann erst der Funk.
- **Der Funk** ist ein Erkennungszeichen: Schalter, kurzes Rauschen, ein kleiner eigener Ton, dann die Stimme. Am Ende ein Klick und sofort Ruhe.
- **Funde, Craften und neue Rezepte** gehören zu einer Familie: Glas für Funde, Mechanik und zwei Töne fürs Craften, ein Stück der Titelmelodie für Neues.
- **Im Kampf** hat jede Waffe ein eigenes Ausholen, einen Schwung, einen Fehlschlag und einen Treffer je Material: weich, Schale, Kruste, Metall, Schild. Man hört, ob es gewirkt hat. Jeder Gegner kündigt sich mit einem eigenen Ton an, zugleich mit der sichtbaren Bewegung.
- **Wer Vorrang hat, wenn vieles zugleich klingt:** Warnung, Luft und Leben, Stimme, eigene Treffer, Gegner, Musik, Umgebung. Gleiche Töne im selben Augenblick werden zu einem.
- **Musik** hält sich zurück und reagiert auf Stufe, Tageszeit, Pegel und Gefahr. Jede Hauptfigur hat ein Motiv aus fünf Tönen. Kommen im Hafen neue Leute dazu, kommen Instrumente dazu. Sie wechseln einander ab, nie spielen alle zugleich. Bei kleinen Gegnern kommt nur ein Rhythmus dazu, erst ein Boss bekommt eigene Musik. Oft ist gar keine Musik.
- **Musik über den Tag:** Ungefähr ein Drittel der Zeit klingt etwas, sonst gehört die Welt den Geräuschen. Ein ruhiges Stück am Morgen, eines am Abend im Hafen nach dem Pegeldienst, nachts nur einzelne Töne. Unterwegs setzt ab und zu ein Stück ein, das zum Gebiet passt, und hört von selbst wieder auf. Die **Titelmelodie** bleibt selten, damit sie besonders ist.
- **Musik lässt sich ganz ausschalten,** mit einem Klick neben ihrem Regler. Dann hört man nur die Geräusche, und es fehlt nichts: Kein Hinweis und keine Warnung steckt nur in der Musik.
- **Nass und trocken** ist dieselbe Melodie, anders gespielt: nass schwebend mit viel Raum, trocken kurz, hölzern, mit Lücken.
- **Instrumente** dürfen klingen wie gebaut, nicht wie ein nachgemachtes Orchester: verstimmtes Klavier, Harmonium, gezupfte Saiten, Glas, Metall, Pfeifen.
- **Bosse hört man, bevor man sie sieht.**
- **19 Uhr:** Die Musik schweigt, bevor der Funk kommt.
- **Titelmelodie:** eine eigene Melodie, die man nachsummen und pfeifen kann, auch ganz ohne Begleitung. Anfangs hört man nur Bruchstücke: am Funk, im Wind, von Veit gepfiffen. Ganz erklingt sie erst spät. **Gewählt ist „Gute Nacht da oben“** (Daniel, 29.12.2026), ein wiegender Dreier. Noten in `src/audio/music/drafts.ts`, zum Anhören in `docs/klang/m7/`.
- **Bruchstücke im Riff:** vier Töne aus der ersten Hälfte, höchstens etwa zehn Sekunden mit Nachklang, rund dreimal am Tag. Dazwischen liegen fast drei bis fünf Minuten ohne Musik. Aus dem Funkgerät hört man sie nur in seiner Nähe, von Veit nur bei ihm, das erste Mal gleich nach dem Kennenlernen. Am Startbildschirm erklingt leise die erste Hälfte. Der Höhepunkt und der fremde Ton danach bleiben aufgehoben. Zum Anhören in `docs/klang/m7-riff/`. Freigegeben (Daniel, 29.12.2026).
- **Vorgemerkt** sind die beiden anderen Entwürfe: „Lose Planke“ für Steg und Angeln, „Der Pegel sinkt“ für die Tiefe. Beide kommen erst später ins Spiel.
- **Jede Tiefe klingt anders:** oben hell und lebendig, unten fast still.
- **Klingt Musik aus Code auch nach drei Anläufen künstlich,** entscheidet Daniel über einen anderen Weg.

### Stimmen

**Die Figuren sprechen, mit KI-Stimmen.** Das hat Daniel am 26.12.2026 entschieden.

- **Es sprechen nur die Figuren, einen Erzähler gibt es nicht.** Das hat Daniel am 29.12.2026 entschieden. Was sonst zu sagen ist, bleibt Text.
- **Vertont** werden der Pegeldienst, alle Funksprüche, die versteckten Sender und alles, was die Hauptfiguren und Bewohner sagen, auch im Alltag. Dazu kommen kurze Laute der jeweiligen Stimme: ein Brummen, ein Lachen, ein Seufzen.
- **Jede Figur hat ihre eigene Stimme.** Sie spricht Hochdeutsch, ohne Dialekt. Eine Probe mit österreichischem Sprecher hat Daniel am 29.12.2026 abgelehnt. Keine Stimme ahmt einen echten Menschen nach.
- **Der Text steht immer dabei.** Ohne Ton fehlt nichts. Stimmen und Funkrauschen haben je einen eigenen Regler.
- **Am Funk** klingt die Stimme eng und nah, mit leichtem Rauschen, je Sender verschieden gut. Verständlich bleibt sie immer.
- **Woran eine Aufnahme scheitert:** jeder Satz endet gleich, alle klingen wie Ansager, Witze werden angekündigt, der Dialekt ist aufgesetzt, Lachen und Seufzen wiederholen sich. Das Absurdeste wird am ernstesten gesagt.
- **Szenen am Stück aufnehmen,** danach zerlegen, damit einer auf den anderen antwortet.
- **Probe je Hauptfigur:** sachlich, trockener Witz, verärgert, leise, erschöpft, überrascht. Erst dann fällt die Wahl.
- **Selbst gewählte Namen werden nie gesprochen.** Zeilen mit Anrede oder für Geschwister gibt es in jeder nötigen Fassung.
- **Fertig aufgenommen, nie live erzeugt:** Das Spiel fragt keinen Dienst und schickt nichts weg. Aufnahmen laden erst, wenn sie bald gebraucht werden. Fehlt eine, läuft wie bisher das Funkgeräusch.
- **Aufgenommen wird, wenn der Text feststeht.** Eine Prüfung in `tools/` meldet Zeilen, deren Text nicht mehr zur Aufnahme passt.
- **Vor der ersten Aufnahme** entscheidet Daniel nach einer Probe über Dienst, Kosten und Stimmen. Vorher ist geklärt, ob die Dateien im öffentlichen Repo liegen dürfen. Zugangsdaten kommen nie ins Repo.
- **Keine Spoiler in Proben:** Daniel hört nur Zeilen aus dem Prototyp.

## 20. Anfang

Die ersten zehn Minuten erklären alles, ohne etwas zu erklären:

**Nach zehn Minuten weiß man auch, warum man das Meer senkt:** Eddas Stimme kommt von ganz unten, und Veit sitzt unten fest. Beides hört und sieht man, niemand hält einen Vortrag. Der Hebel im Pegelhaus hat fünf Kerben, die Peilnadel am Funkgerät zeigt hinunter. Und man ahnt, dass dabei etwas verloren geht.

1. **Die Eröffnung, rund 48 Sekunden, bewegt und ohne Erzähler:** Regen am Fenster, die Kiste mit dem Nachlass, die Uhr springt auf 19 Uhr, das Funkgerät leuchtet auf und spricht. Beim Wort „Nebel“ zieht draußen Nebel auf. Dann das Boot, dann reißt der Nebel auf, und die Kamera steht genau in der Spielansicht. Entwurf und Zeiten in `docs/entwurf/eroeffnung/`. Jederzeit überspringbar, beim Laden eines Spielstands entfällt sie. Das Boot liegt danach leer im Hafen. Sinkt das Meer, bleibt es auf dem Sims darunter liegen. Danach das Spiegelbild im Wasser (ab Schritt 3), Ankunft, das Haus. Man bewegt sich, weil man sich umsehen will.
2. Das Schachbrett lehrt Benutzen, die Kiste Einsammeln, die Leiter Craften.
3. Der erste Tauchgang ist kurz, hell und ungefährlich: durch **Eddas Becken** am Hafen.
4. **In Minute 5 bis 8 dreht man selbst am Handrad.** Das Becken läuft leer, und man geht zu Fuß, wo man eben geschwommen ist. Unten liegt etwas, das man vorher nicht gesehen hat, und ein kleines, harmloses Tier zappelt im Trockenen. Man kann das Becken wieder füllen, so oft man will. Klein und nah, ohne Kamerafahrt: Der große Ausblick gehört der ersten Schleuse. Die sieht man von hier aus in der Ferne.
   Sinkt später das Meer, kommt kein Wasser mehr nach. War das Becken voll, bleibt es ein Tümpel, sonst füllt es der Regen.
5. Um 19 Uhr, nach 8 Minuten, der Pegeldienst. Danach will man wissen, wer da spricht.
6. Den ersten Gegner trifft man erst nach dem ersten Absenken.

## 21. Was es bewusst nicht gibt

Hunger und Durst, Haltbarkeit von Werkzeug, Gewicht, Dinge in verschiedenen Größen in der Tasche, Zufallsbeute mit Farben, tägliche Aufgaben, Zeitdruck in der Hauptgeschichte, Kampf gegen Menschen, Werbung, Käufe.

## 22. Reihenfolge beim Bauen

1. **Prototyp, von Daniel am 28.12.2026 freigegeben:** Riff im Stil, Luft und Bündel, Tag und Nacht, Klang, das große Absenken. Daniel testet.
   *Aus den Ergänzungen nur drei Kleinigkeiten:* zehn Blasen, die Sicherung vor der Schleuse und die einstellbare Tageslänge zum Testen.
2. **Davor, als kleiner eigener Schritt:** die Nachbesserungen aus Daniels Test (12-Minuten-Tag, Spielstände, Kompass, der Grund fürs Absenken), dann Titelmelodie und Stimmprobe (Abschnitt 19), Lesbarkeit bei Nacht (Abschnitt 18), die zweite Fassung der Geräusche und die Oberfläche. **Ohne lesbare Nacht beginnt kein Kampftest.** Danach **Kampf im trockenen Riff:** Ausweichen, Bootshaken, Harpune, Salzhammer, drei Gegner, der Kalkrücken. Wasser gegen Hammer abstimmen. Dazu die **Karte** und mehr zum Craften schon im Riff: Nähtisch, Truhe, Wände, Tür, Geländer, Laterne und Wegzeichen, sowie Eddas Becken, die künftige Wasserlinie und die Tümpel (Abschnitte 6 und 20) und das Segeltuchzeug mit allen vier Teilen (Abschnitt 9). **Zuerst** kommen zwei Dinge ohne Grafik: der Test für die Materialkette (Abschnitt 8) und die Kampfzahlen aus Abschnitt 11 als Daten, mit einer Probe, die jede Waffe gegen jeden Gegner durchrechnet, auch voll verbessert und mit Essen. **Dann sechs Lagen spielen,** bevor der Boss dazukommt: Krabbe mit Haken, Krabbe mit Haken und Eimer, Krabbe mit schwerem Hammer, Seestern mit Harpune und Haken, Igel mit Wand und Wasser, alle drei zusammen. Beim Spielen misst das Spiel mit, wie lange ein Kampf dauert, was man benutzt und wie oft man isst. Daniel testet.
   **Aus der Prüfung vom 1.1.2027** (`docs/pruefung/`, Aufgaben in `AUFGABEN.md`) kommt dazu: vor Daniels Test des ganzen Riffs die kleinen Fehler, Nachwachsen und Zweck der Stoffe, die Belohnung nach dem Kalkrücken und klarere Treffer. **Nach dem Test zuerst Craften und Tasche, neu gedacht** (Abschnitte 8 und 9), denn Daniel fand es am 1.1.2027 zu schnell, zu dünn und zu umständlich. Danach die ersten 15 Minuten, eigene Tasten, die Grundausstattung am Startbildschirm, ein Vorversuch für Steam und die Gefahren unter Wasser aus Teil 4b.
3. **Zuerst das Ganze grob, dann zu zweit** (Reihenfolge von Daniel am 1.1.2027 entschieden):
   - **3a Der rote Faden bis zum Ende:** Die Hauptgeschichte aller Stufen wird grob begehbar gebaut, mit beiden Enden, einfacher Grafik und ohne Nebenquests. Nur das Team spielt sie, automatisch und von Hand. So zeigt sich früh, ob Tempo und Logik halten. Sie ist nie auf der öffentlichen Seite zu sehen, und **Daniel spielt sie nicht.** Er erfährt nur das Ergebnis, ohne Spoiler. Eine unabhängige Prüfung der Geschichte gehört dazu. Was dafür aus Schritt 4 nötig ist, wird nur so weit gebaut, wie die Geschichte es braucht.
   - **3b Koop im selben Riff:** alles aus Abschnitt 16, außer Klavier und Porträt. Dazu die eigene Figur in der ersten Fassung (Abschnitt 26). Daniel testet zu zweit.
4. **Leben im Hafen,** in drei Teilen. Jeder ist für sich spielbar, und nach jedem testet Daniel:
   - **4a Menschen:** Einzug, **das Haus unterwegs** mit Wänden, Tür, Dach, Bett und Lager (Abschnitt 7), Tagesablauf, Veit und die erste Funkwahl, Angeln, Tonband, Wetterglas, dazu das **Weltgedächtnis** (Abschnitt 23). **Einziehen ist ein Ereignis:** Wer kommt, geht mit seiner Kiste über den Steg, sobald man wieder im Hafen ist, und am Abend brennt sein Licht. Womit man das Zimmer einrichtet, ändert, was die Person tut, etwa ein Lieblingsplatz am Fenster. **Werkplätze wachsen** am selben Platz und sehen danach anders aus. An besonderen Orten sagt die eigene Figur einen Satz, nach dem Absenken einen anderen.
   - **4b Unter Wasser wohnen:** die **Unterwasserbasis** in der ersten Fassung (Raum, Luke, Pumpe, Fenster, Licht), Baupläne, Kommentare zu Bauten, Tiere mit Eigenleben, **wehren und jagen** mit der Harpune (Abschnitt 3)
   - **4c Erinnern und feiern:** Erinnerungswand, Skizzenbuch mit Vorher und Nachher, Wasserstände auf der Karte, die **Hafenstube**, die ersten sechs **Begebenheiten**, der erste Kirtag, die ersten zwei seltenen Ereignisse, Statistik und kleine Erfolge (Abschnitt 24), nach besonderen Tagen beim Schlafen eine Zeichnung im Skizzenbuch, nie jeden Abend, und die volle Auswahl für die eigene Figur
5. **Steht jetzt weiter vorne:** Der rote Faden ist seit dem 1.1.2027 Schritt 3a.
6. **Stufe 2, 3, 4, 5** nacheinander, in voller Qualität. Jede bringt ihre eigenen Nachwirkungen aus früheren Stufen, ihre Wiedersehen und je ein seltenes Ereignis mit, dazu ihr großes Tier, die Orte ohne Umkehr und Wände für tiefere Räume (Abschnitte 3 und 7). Ab Stufe 2 kommen dazu: **der Steg als Leiter** (an beiden Enden befestigt bleibt er nach dem Absenken als Brücke hängen, an einem Ende klappt er als Leiter hinunter) und **Senken mit zwei Wasserständen,** die man an festen Toren flutet und leert, immer von beiden Seiten erreichbar. Neue Gegner nur, wenn man sie anders bekämpfen muss als die vorigen. Nach jeder testet Daniel.
7. **Nach dem Ende:** Weiterleben im Hafen. Damit ist das Spiel ganz durchspielbar.
8. **Die zweite Welle:** alles, was unten steht, ein Teil nach dem anderen. Erst damit ist das Spiel fertig.
9. **Feinschliff:** Balancing, Tempo, Texte, Zugänglichkeit
10. **Englische Fassung:** erst wenn alle deutschen Texte fertig sind. Bis dahin genügt es, dass Texte als Daten in `content/` liegen.

### Die zweite Welle

**Nichts davon ist gestrichen, es kommt nur später.** Jeder Teil ist ein eigener Schritt, den Daniel testet:

- **Bewohner:** Dr. Anselm oder Lumi (Stufe 2), Frau Habicht oder Juri (Stufe 4), samt ihren vier Quests. Bis dahin wählt man am Funk in Stufe 1 und 3.
- **Schnapsen**
- **Garten**
- **Musik** selbst machen
- **Museum**
- **Tauchrekorde**
- **Bergungen**
- **Rinne und Rohr**
- **Knoten** und **der Tisch von damals**
- **Die zweite Hälfte der Begebenheiten:** sechs in Stufe 1, je drei in den anderen

Wer etwas aus der ersten Welle baut, lässt Platz dafür. Kommt ein Teil dazu, läuft ein alter Spielstand weiter und bekommt ihn einfach dazu. Verpasste Rufe kommen beim ersten Laden über das Tonband nach.

Jeder Schritt wird erst fertig, dann schön, dann getestet. Kein Schritt beginnt, bevor der vorige Spaß macht.

## 23. Die Welt erinnert sich

### Weltgedächtnis

Das Spiel merkt sich, was man getan hat: was, wo, an welchem Tag, bei welchem Pegel, mit wem. Dieses eine Gedächtnis speist alles andere: Gespräche, Erinnerungswand, Skizzenbuch, Wiedersehen, Epiloge.

**Regel der drei Echos.** Jede größere Entscheidung hat drei sichtbare Folgen:

1. **Sofort:** etwas ändert sich vor deinen Augen.
2. **Nach ein paar Tagen:** jemand spricht dich darauf an oder tut etwas deswegen.
3. **Mindestens eine Stufe später:** es taucht wieder auf, wenn du es fast vergessen hast.

| Ein Beispiel | Sofort | Tage später | Stunden später |
|---|---|---|---|
| Iljas Schiff gerade oder schief | es steht oder kippt | er hängt Bilder auf, passend zur Schräge | bei Sturm hört man es bis in den Hafen |

Alle anderen Folgen, auch die der Bosse, stehen im geheimen Teil, damit sie Daniel überraschen. Keine ist eine Strafe, und das Spiel sagt nie „Das wird Folgen haben“.

### Die Welt altert mit

- Wege, die man oft geht, werden ausgetreten. Stege bekommen Kerben, Lampen Ruß.
- Trockengefallene Gegenden verändern sich über Tage: erst Schlamm und zappelnde Pfützen, dann Salz, dann die ersten Pflanzen, dann Vögel.
- Jede Stufe hat ihren eigenen Tierkreislauf: Es wird gejagt, geschlafen und geputzt, auch wenn niemand zusieht.

### Seltene Ereignisse

Sie werden nie angekündigt, stehen in keiner Liste und stören weder Kampf noch Geschichte. Im Schnitt eines je Spielstunde, nie dasselbe zweimal hintereinander. Wer eines verpasst, bekommt es später wieder.

| Ereignis | Wann | Was geschieht |
|---|---|---|
| **Geisterschiff** | Nebel, nachts oder früh | Ein Schiff mit Licht fährt lautlos vorbei. Man kann hinrudern. Es ist jedes Mal ein anderes Stück davon zu sehen. |
| **Sternschnuppennacht** | klare Nacht, frühestens mit zwei Bewohnern | Alle sitzen auf dem Dach. Jeder wünscht sich etwas, du auch. Es wird nicht vergessen. |
| **Flaschenpost** | morgens nach Sturm | Treibt an, wo das Meer gerade ist. Vier Flaschen mit je drei Briefen, sie gehören zusammen. |
| **Walgesang** | tief unter Wasser, still | Man hört ihn von weit her. Bewohner sind sich uneinig, was er bedeutet. |
| **Der große Schwarm** | Dämmerung | Tausend Fische ziehen durch, die Welt wird silbern. Socke dreht durch. |
| **Meeresleuchten** | warme Nacht nach Regen | Jede Bewegung im Wasser leuchtet. |

Nach dem ersten Mal gibt es zu jedem Ereignis Gespräche, einen Ton und einen Platz an der Erinnerungswand.

## 24. Erinnerungen und Nachhören

**Vorher und Nachher.** Zwölf besondere Orte haben im Skizzenbuch eine Doppelseite: links nass, rechts trocken, vom selben Standpunkt. Man zieht mit der Maus zwischen beiden hin und her. Gezeichnet wird **deine** Welt, mit deinen Bauten. Wer einen Ort nass verpasst hat, findet links eine ältere Zeichnung von Edda. Keine Seite bleibt für immer leer.

**Die Erinnerungswand** hängt im eigenen Haus und beginnt mit einem einzigen Nagel. Nach und nach kommen Dinge dazu: eine Schuppe, ein Knopf, ein Schnapsenblatt, ein Foto vom ersten Kirtag, ein Zettel vom ersten Mal, als dich jemand aus dem Wasser gezogen hat.

- Rund 60 mögliche Stücke, etwa 30 davon in einem Durchgang. Jede Wand sieht anders aus.
- Man ordnet sie selbst an. Berühren zeigt Tag, Ort und einen Satz.
- Bewohner bleiben davor stehen und sprechen über Stücke, die mit ihnen zu tun haben.
- Im Koop hängen beide etwas auf, jeder in seiner Schalfarbe.

**Das Tonband** steht neben dem Funkgerät und nimmt mit, was man verpasst: den Pegeldienst, Stimmen der Geschichte, Rufe vom Rand. Ein Licht zeigt Neues.

- Nachhören zählt wie Zuhören. Keine Quest hängt daran, um 19 Uhr zu Hause zu sein.
- Alle Bänder bleiben, beschriftet mit Tag und Pegel.
- Versteckte Sender nimmt es erst auf, wenn man sie einmal selbst gefunden hat.
- Live klingt es besser: Beim Nachhören leiert das Band ein wenig.

### Statistik und kleine Erfolge

Eine Seite hinten im Skizzenbuch, nur im eigenen Spielstand. Sie zählt, woran man sich gern erinnert, zum Beispiel gerettete Tiere, den tiefsten Tauchgang und die Tage am Meer. Kleine Erfolge sind Randnotizen dazu.

- Nichts davon bringt einen Vorteil, zeigt Prozente oder nennt etwas, das man noch nicht kennt.
- Keine Meldung unterbricht das Spiel. Im Koop hat jeder seine eigene Seite.

## 25. Qualität vor Umfang

**Für jeden Schritt aus Abschnitt 22 gilt:**

- **Ein Viertel der Zeit gehört Details,** die in keiner Aufgabe stehen. Jeder PR mit etwas Sichtbarem nennt mindestens drei davon.
- **Alles antwortet.** Womit man etwas anstellen kann, das reagiert: Gras biegt sich, Lampen schwingen, Töpfe klappern, Pfützen spritzen, Vögel fliegen auf.
- **Nichts steht still.** Jede Ansicht hat mindestens drei Dinge, die sich von selbst bewegen, und einen Ton, der nur dort zu hören ist.
- **Glaubwürdig vor spektakulär.** Dinge haben Gewicht, Schatten und eine Geschichte. Wo ein Bett steht, hat jemand geschlafen.
- **Zwei-Minuten-Probe vor jeder Abgabe:** Zwei Minuten an einem Ort stehen und nichts tun. Wird es langweilig, fehlt etwas.

**Aufwand ist kein Grund, etwas zu streichen.** Das hat Daniel am 28.12.2026 entschieden. Dauert etwas länger, wird es verschoben und nicht gekürzt. Weg kommt nur, was nach dem Ausprobieren keinen Spaß macht, und das entscheidet Daniel. Damit die Qualität hält, entsteht immer nur ein Teil auf einmal.

## 26. Die eigene Figur

**Jeder stellt sich selbst zusammen. Es ist nur Aussehen, nie ein Vorteil.** Trefferfläche, Reichweite, Tempo und Luft sind bei allen gleich.

### Das Spiegelbild

Am Anfang sitzt man im Boot und schaut ins Wasser. Jede Auswahl wirft kleine Wellen, und wenn sich das Wasser beruhigt, sieht man sich neu. Die Figur ist dort ganzzahlig vergrößert zu sehen, dreht sich auf Wunsch und wechselt zwischen Stehen, Laufen und Schwimmen.

- **„So bleiben“** ist von Anfang an wählbar. Wer nichts ändern will, ist mit einem Druck im Spiel.
- **„Überrasch mich“** würfelt, auch einzelne Teile lassen sich festhalten. Das ist nur Auswahl und kein Zufall der Welt.
- **Später jederzeit** am Spiegel im Pegelhaus, kostenlos.
- Alles geht mit Maus oder nur mit Tastatur.
- Alte Spielstände behalten die bisherige Figur und finden den Spiegel im Haus.

### Was man wählt

| Teil | Auswahl zu Beginn |
|---|---|
| Name | bis 16 Zeichen, leer lassen geht |
| Anrede | Enkelin, Enkel oder ohne Festlegung |
| Körper | drei Staturen, zwei Größen |
| Kopf | zwölf Frisuren und Mützen, dazu Bart oder Brille |
| Kleidung | acht Jacken und Mäntel, vier Taschen |
| Schal | acht Farben, drei Muster, drei Arten zu wehen |

- **Nichts hängt an der Anrede.** Jede Statur, Frisur und Jacke steht allen offen.
- **Die Silhouette bleibt.** Man erkennt sich an Umriss, Lichtkante und Schal. Jedes Teil muss in Spielgröße im Stehen und im Laufen auf einen Blick von den anderen seiner Art zu unterscheiden sein, sonst fliegt es raus. Bart und Brille dürfen feiner sein.
- **Teile bewegen sich mit:** Mantelschöße wehen, langes Haar schwebt unter Wasser, eine Tasche schlägt beim Laufen.
- **Kleidung zum Finden:** rund zwölf weitere Stücke, von Bewohnern, aus Nebenquests und Verstecken. Jedes hat eine Herkunft in einem Satz. Keines ist nötig, keines verpasst man für immer.
- **Rüstung** ist an der Figur zu sehen. Am Spiegel lässt sich je Teil „Eigene Kleidung zeigen“ einschalten, der Schutz bleibt. Auf die Pegelwärter-Uniform reagieren Bewohner nur, wenn man sie sieht.
- **Bewohner bemerken Änderungen:** Bei einem neuen Mantel oder Schal sagt höchstens einer am Tag etwas dazu, nie abfällig.

### Schal und Bernstein

Bernstein ist die vorgegebene Schalfarbe und bleibt wählbar. Was in der Welt wichtig ist, leuchtet weiterhin bernsteinfarben, egal welchen Schal man trägt. Ein Bündel ist mit einem Band in der Schalfarbe seines Besitzers verschnürt.

Die acht Farben müssen sich in jeder Stufe, nass, trocken und nachts, vom Hintergrund abheben.

### Zu zweit

- **Jeder bringt seine Figur mit.** Sie gehört dem Spieler, nicht der Welt, liegt auf seinem Gerät, steckt im Export und gilt in jeder Welt. Kleidung, die man gefunden hat, behält man. Der Server merkt sie sich, solange es die gemeinsame Welt gibt.
- **Zwei gleiche Schalfarben gibt es nicht.** Wer später beitritt und dieselbe trägt, wählt beim Beitreten eine andere, die nächste freie ist vorgeschlagen. Das gilt nur für diese Welt.
- **Nie nur Farbe:** Tragen beide dasselbe Muster, bekommt der zweite Schal in dieser Welt zusätzlich einen hellen Saum. So unterscheidet man sich auch mit Farbfehlsichtigkeit.
- **In der eigenen Schalfarbe:** Name, Hinweis, wo der andere ist, Fingerzeig, Kartenzeichen, Stücke an der Erinnerungswand. Wichtiges in der Welt bleibt Bernstein.
- **Familienmerkmal,** freiwillig: Beide tragen dieselbe helle Haarsträhne oder denselben Knopf an der Jacke. Es gilt nur, wenn beide zustimmen.
- **Verwechselt:** Bewohner sprechen einen gelegentlich mit dem Namen des anderen an und merken es selbst. Höchstens einmal am Tag, nie bei etwas Wichtigem.
- Der Server prüft Name und jedes Teil. Unbekanntes ersetzt er durch die Vorgabe.

### Wann es kommt

| Schritt | Umfang |
|---|---|
| 1. Prototyp | nichts, die Figur bleibt wie sie ist |
| 2. Kampf im Riff | neue Bewegungen werden gleich aus Teilen gezeichnet: Körper, Kopf, Kleidung, Schal. Noch keine Auswahl. |
| 3. Koop | Spiegelbild im Boot und Spiegel im Haus mit Name, Kopf, Jacke und Schal, dazu alles unter „Zu zweit“ außer Familienmerkmal und Verwechseln |
| 4. Leben im Hafen | Anrede, Körper, Taschen, Bart und Brille, Familienmerkmal, Verwechseln, erste Kleidung zum Finden |
| 6. Stufen 2 bis 5 | je zwei bis drei Fundstücke |
