# Checkliste: Was ein Spieler für selbstverständlich hält

Diese Liste sorgt dafür, dass nichts Übliches vergessen wird. Sie stammt vom 29.12.2026, aus einer Recherche zu Vergleichsspielen und zwei unabhängigen Prüfungen. Die Regeln stehen im `SPIELBUCH.md`, die Arbeit in `AUFGABEN.md`.

**So benutzt man sie:** Wer etwas baut, setzt den Haken im selben PR. Vor jeder Freigabe durch Daniel geht Kodo alles durch, was bis zu diesem Schritt da sein soll, und probiert es im Spiel aus. Ein Haken heißt: im Spiel und ausprobiert. Die ersten Haken sind aus Code und PRs übernommen, Kodo prüft sie mit K10 nach.

## Bis zum Test der sechs Lagen

- [x] Sprung verzeiht kurz nach der Kante und vor der Landung
- [x] Pause bei Esc, beim Wechsel des Reiters und beim Verlust des Fokus
- [x] Beim Tippen ins Suchfeld bewegt sich die Figur nicht
- [x] Drei Spielstände, von selbst speichern, Sicherungen, Export und Import
- [x] Der Browser wird gebeten, die Daten zu behalten
- [x] Craften mit Gruppen, Suche, Lieblingen, fehlenden Mengen, mehreren auf einmal
- [x] Der Grund steht dort, wo man hinschaut, wenn etwas nicht geht
- [x] Figur schaut zur Maus (F12, M13)
- [x] Treffer, die man sieht und spürt: Stillstand, Rückstoß, Splitter (F12, M13)
- [x] Dasselbe mit Ton (M11, M13)
- [x] Jeder Angriff kündigt sich an, auch nachts lesbar (F12, M13)
- [x] Nach einem Treffer kurz sicher, und man sieht es (F12, M13)
- [x] Lebensbalken nach dem ersten Treffer, mit Kruste (F12, M18)
- [x] Kleine Gestrandete lassen sich ohne Schaden retten (F12)
- [x] Beute springt sichtbar heraus und fliegt zur Figur (F12)
- [x] Man sieht, ob es ein Stück war oder beide, und was sich daraus gleich bauen lässt (M21, Fenster-Teil)
- [x] Tasche als Fenster, Schnellleiste durch Ziehen und mit Zahlen (M18)

### Prüfstand K10

- **Bewegung:** Die Simulation prüft beide Sprungpuffer. Im Browser wurden die eingebauten
  Eingaben am PC geprüft. Die genauen Zeitgrenzen stammen aus dem Test mit festen Rechenschritten.
- **Pause, Craften und Spielstände:** Chromium in 1366 × 768. Escape und die Fokusbehandlung
  wurden mit Browser-Ereignissen geprüft. Suche, Gruppen, Lieblinge, Fehlgrund und Craften
  mehrerer Stücke wurden im Spiel ausprobiert. Drei Spielplätze, Autosave, Neuladen,
  Datei-Export und -Import sowie das Laden der Sicherung vor der Schleuse sind geprüft.
  Der Browser wurde beim Start um dauerhaften Speicher gebeten.
- **Kampf:** Die sechs Lagen liefen in der Simulation bis zum Ergebnis durch. Zeitfenster,
  Treffermengen und die Krustenprobe stehen im Spielbuch, Abschnitt 11. Bootshaken und
  schwerer Hammer behalten ihren ursprünglichen Takt. Der Weg an den drei Gestrandeten
  vorbei bis zu Veit wurde geprüft.
- **Ruderblatt:** Fund mit E und Abfangen im Übungsraum in Chromium mit vorbereiteter Position geprüft.
  Die Simulation prüft beide Pegel, den persönlichen Fund zu zweit und die Reaktion nach 0,27 Sekunden.
- **Tasche:** In Chromium bei 1366 × 768 wurden Reiterwechsel, Suche und das Belegen der
  Schnellleiste mit Maus und Zahlen geprüft.
- **Wege:** Die geprüften Rifftauchgänge lassen auch mit acht Sekunden Umweg mindestens
  8 Sekunden Luft. Im kurzen Gang bleiben 8,02 Sekunden, wenn man mit der Spitzhacke die
  Kalkrippe im selben Tauchgang öffnet, die Schleuse benutzt und außen auftaucht. Am
  äußeren Riffhang bleiben 17,25 Sekunden.

## Bis zum Test des ganzen Riffs

- [x] Durch Stege fallen und von unten hindurchspringen (F15)
- [x] Bauvorschau mit Grund, Halten baut weiter (F15, M19)
- [x] Rezept anheften, Punkt an Neuem (M19)
- [x] Wirkung vom Essen mit Restzeit, Füllstand am Hilfsmittel (M19)
- [x] Zeichen am Rand, bevor etwas von außen trifft (M19)
- [x] Großer Balken für den Boss (M16)
- [x] Gespräche und Funk nachlesen (M19)
- [x] „Ich stecke fest“ (F15, M19)
- [x] Karte mit Bündeln und eigenen Zeichen, Schlafen (F14, M15)
- [x] Erste gefundene Waffe: das Ruderblatt (F15, M19, K10)
- [x] Hangklemme und Prallkeil in Lage 7 benutzt, Beuterezepte mit leerem Lager geprüft (K11)
- [x] „Musik aus“ neben dem Regler (M17, M27)

### Vor dem großen Absenken, von Daniel am 31.12.2026 beschlossen

- [ ] In Minute 5 bis 8 leert man selbst ein kleines Becken und kann es wieder füllen (F18, M24, K13)
- [x] Künftige Wasserlinie in der Welt und auf der Karte, abschaltbar (F18, M24)
- [x] Gerettete Tiere erkennt man am Tümpel wieder (F18, M24)
- [x] Vorbereitung unter Wasser hilft danach an mindestens drei Stellen (K13)

### Kleidung, von Daniel am 31.12.2026 beschlossen

- [x] Sechs Plätze um die Figur: Kopf, Brust, Beine, Füße, Luft, Licht (F19, M25)
- [ ] Vier Teile aus Segeltuch schon im Riff, jedes mit eigener Wirkung und an der Figur zu sehen (F19, M25, K14)

### Tasche und Craften, von Daniel am 31.12.2026 gewünscht

- [x] Werte und Vergleich mit dem, was man trägt (F17, M22)
- [x] Figur und Ausrüstung in der Tasche, „Brauchst du für“, Sortieren (M22, M23)
- [x] Werkplätze im Fenster, Schattenrisse für Unbekanntes, ×1, ×5 und Max als Knöpfe (M22)
- [x] Nähtisch, Wände, Tür, Geländer, Laterne und Wegzeichen lassen sich bauen und benutzen (F17, erster Teil)
- [x] Truhe allein: aufstellen, füllen, Gleiches einräumen, Name und Farbe, im Hafen daraus craften (F17, zweiter Teil)
- [x] Rastplatz und Truhe lassen sich aus Tasche und Leiste in die Hand nehmen und hinstellen (F17, zweiter Teil)
- [x] 21 Rezepte im Riff, mit Nähtisch und Truhe (F17, M23, K12)
- [x] Tasche mit Fächern: ziehen, stapeln, tauschen, teilen, sortieren, zwischen Tasche, Figur, Leiste und Truhe (F27, M40)
- [ ] Kleidung zieht man selbst an (F27, M40)
- [ ] Werkplätze lassen sich hinstellen, versetzen und ausbauen (F28, M40, M41)
- [ ] Rezepte lernt man nach und nach, rund zwei Stunden durchs Riff (K23, F28, K25)
- [ ] Werkzeug und Waffen aufwerten, erste Stufe (F29)
- [x] Auf der Karte entsteht kein Zeichen aus Versehen (M38)
- [x] Neues Spiel: durchgehend dunkel, bis die Eröffnung läuft (M38)
- [ ] Schmieden von Hand, abschaltbar, ohne dass je Material verloren geht (F29, M40, M41)
- [ ] Kalkhöhlen mit abbaubarem Fels, nass und trocken (K24, M41)

### Aus der Prüfung vom 1.1.2027

- [x] Kein abgeschnittenes Wort und kein verdeckter Kasten ab 1280 × 800, ein Test schaut nach (M26, K15)
- [x] Esc öffnet die Pause auch im Gespräch (M27)
- [x] Die Seite „Steuerung“ nennt jede Taste (M27)
- [x] Mit einem Bauteil in der Hand baut der Rechtsklick (M27)
- [x] Der erste Pegeldienst kommt nach dem ersten Tauchgang (F20)
- [x] Algen nach zwei Tagen und Vorkommen nach drei, ohne die geöffnete Kalkrippe zu schließen (K16)
- [ ] Loses Treibgut nach drei Tagen wieder anspülen (K16, #193)
- [x] Belohnung und Tipp beim Kalkrücken (F21, M31)
- [x] Treffer an der Schwachstelle erkennt man im Bild (F22, M31)
- [x] Nie zwei Treffer aus einer Ansage (F22, K17)
- [x] Wackeln und Blitze lassen sich abschalten (F22, M27)

## Vor der ersten Fassung, die Fremde spielen

- [ ] Nach zehn Minuten sagt ein Fremder in einem Satz, warum er das Meer senkt (M29, K20)
- [ ] Nach einer Ohnmacht steht da, was wo liegt (M30)
- [ ] Einstellungen, Mitwirkende und Version am Startbildschirm (M33)
- [ ] Ein Absturz zeigt einen Ausweg, und der Spielstand bleibt (F23, M33)
- [ ] Töne für die Oberfläche, Funk nie doppelt und nie mitten in der Gefahr (M34)
- [ ] Tasten selbst belegen (M32)
- [ ] Zu lange Zeilen am Funk meldet ein Test (K19)
- [ ] Gefahren unter Wasser abseits des Hauptwegs (F25, K21, M35)

## Bis zum Test zu zweit

- [ ] Raumcode, jederzeit beitreten, trennen und wiederkommen ohne Verlust (F5, K4)
- [ ] Leben, Luft, Richtung und Verbindung des anderen (F5, M5)
- [ ] Acht Rufe, Fingerzeig, gemeinsame Zeichen auf der Karte (F5, M5)
- [ ] Zuwerfen, Luft teilen, Retten, Aufhelfen mit sichtbarer Zeit (F5, M5)
- [ ] Zum Rastplatz beim anderen reisen (F5)
- [ ] Truhen: Umschalt-Klick, schützen, zusammen benutzen (F5, M5)
- [ ] Man sieht, wenn der andere in eine Truhe greift (F5, M5)
- [ ] Kein Ding lässt sich verdoppeln, auch nicht bei gleichzeitigem Craften (K4)
- [ ] Das eigene Spiel läuft weiter, wenn der andere den Reiter wechselt (F5, K4)

## Mit dem Leben im Hafen

Die Aufgaben dazu entstehen mit Schritt 4.

- [ ] Rückwände, Bauteile spiegeln, Haus unterwegs
- [x] In alle nahen Truhen einräumen (M40)
- [ ] Zutat auf den Kompass legen
- [ ] Skizzenbuch als Lexikon
- [ ] „Was bisher geschah“ nach langer Pause
- [ ] Statistik und kleine Erfolge im Skizzenbuch, nur im eigenen Spielstand (Teil 4c)

## Mit den Stufen 2 bis 4

- [ ] Zweites Hilfsmittel mit X, sobald es das Netz gibt
- [ ] Stufe 2: Wurfnetz, Tangsichel, Schleuder, Stolpertau, Rettungsring
- [ ] Stufe 3: Entermesser, Bullauge, Spritze, Schwamm, Leuchtpistole, Nietzange, Nebelhorn
- [ ] Stufe 4: Ankerkette, Spannarmbrust, Kippkübel
- [ ] Zweite Verbesserung und die Rezepte aus Bossstücken auch ohne Boss erreichbar

## Im Feinschliff

- [x] Größe der Anzeige: klein, normal, groß
- [ ] Schriftgröße, Kontrast, Farben für Farbfehlsichtige
- [ ] Untertitel für Geräusche, alle Tonregler
- [ ] Weiterschlagen durch Halten
- [ ] Große Tiere weniger unheimlich
- [ ] Gamepad

## Wenn das Spiel fertig ist

- [ ] Ein Mensch mit Deutsch als Muttersprache hat alle Texte gelesen, auch die geheimen, und nur dem Team geantwortet
- [ ] Englische Fassung. Erst danach, sonst wird jeder geänderte Text doppelt übersetzt.

## Von Daniel entschieden am 31.12.2026

- Statistik und kleine Erfolge: ja, klein, mit dem Leben im Hafen.
- Englische Fassung: ja, aber erst nach dem Feinschliff.
- „Weiterschlagen durch Halten“ bleibt im Feinschliff. „Wackeln und Blitze aus“ ist seit dem 1.1.2027 vorgezogen.

## Mit Absicht nicht

Hunger als Strafe, Haltbarkeit, begrenzte Tasche, Gewicht, Zufallsbeute mit Farben, Schadenszahlen, Konten, Käufe, tägliche Aufgaben, Handysteuerung, Textchat, Reisen mitten in die Wildnis zum anderen, Zoom (größere Bildschirme zeigen mehr Welt).
