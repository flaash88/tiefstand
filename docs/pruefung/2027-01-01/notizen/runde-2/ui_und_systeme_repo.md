# Tiefstand – Oberfläche und übrige Spielsysteme: Prüfung am laufenden Bau (Commit 2010739)

Stand der Prüfung: 31.12.2026 / 01.01.2027 (UTC). Geprüft wurde eine Arbeitskopie (`(Prüfumgebung)/ui/build`), das Original unter `Repo-Wurzel` blieb unverändert (`git status` leer).

**Legende.** Schwere: **Fehler** = sichtbarer Defekt, **Schwäche** = funktioniert, aber für einen Steam-Titel unter Standard, **Hinweis** = Kleinigkeit/Feinschliff. Beleg-Art: **[V]** = am laufenden Bau nachgestellt (Headless-Chrome 159, Playwright, Produktions-Build über `vite preview`), **[C]** = nur aus dem Code gelesen.
Pfad-Kürzel: `SHOTS` = `belege/bilder/`, `REPO` = Repo-Wurzel, Skripte in `belege/ui-skripte/`, Messdaten (JSON) in `(Prüfumgebung)/ui/`.

**Wie getestet wurde (wichtig für die Einordnung).**
- `npm ci --ignore-scripts` (45 Pakete, 0 Schwachstellen), `npx tsc --noEmit` und `npx tsc -p src/core/tsconfig.json`: beide Exit 0, keine Fehler. `npx vitest run`: **213 Testdateien, 3284 Tests, 0 Fehlschläge, 213 s**. `npx vite build`: Exit 0 in 0,98 s, eine Warnung (Chunk > 2000 kB).
- Gespielt wurde nur der Anfangsbereich (Pegelhaus, Steg, erster Tauchgang bis zur Ohnmacht) plus Übungsraum `?kampf`. Für Fenster mit Inhalt wurde der lokale Spielstand (`localStorage["tiefstand.spielstand"]`, Klartext-JSON) um Inventar, Ausrüstung und eine Truhe ergänzt – das ist zugleich ein Test der Lade-Robustheit.
- Auflösungen: 1280×800, 1366×768, 1920×1080, 2560×1080; zusätzlich 1280×720, 1536×864 @ DPR 1,25 (= Full HD bei 125 % Zoom), 1280×720 @ DPR 1,5 (= Full HD bei 150 %), Fenster-Resize auf 1024×600 / 800×600 / 640×480 / 3440×1440.
- Grafik lief über SwiftShader (Software-GL, 2 vCPU). **Bildraten sind deshalb nicht auf echte Grafikkarten übertragbar.**
- Kein Spoiler-Material geöffnet (`SPIELBUCH-GEHEIM.md`, `STORY.md`, Dateien mit „spoiler“ im Namen). Screenshots mit Nummern 12x/13x/s12/s13 zeigen den Funktext der Eröffnung.

---

## 1. Welche UI-Fehler und Layoutprobleme gibt es je Bildschirm und Auflösung? Welche Fenster sind untereinander uneinheitlich?

### Takeaway
Die Oberfläche ist insgesamt ungewöhnlich solide: in 4 Auflösungen × 17 Bildschirmen kein einziger JavaScript-Fehler, kein fehlgeschlagener Request, kein Text außerhalb des Bildes und kein Tastendruck, der aus einem Textfeld ins Spiel durchschlägt. Gefunden wurden **3 echte Darstellungsfehler** (alle im unteren Auflösungsbereich bzw. bei „Klein“), dazu eine Handvoll Schwächen bei Lesbarkeit und Konsistenz.

### Cited Findings

**Echte Fehler (nachgestellt)**

- **UI-01 · Fehler · [V] · Funkkasten überdeckt die Materialleiste bei 1280 px Breite.** Mit vielen Materialsorten (im Test 11) bricht die Leiste oben rechts auf 3 Zeilen um; der Funkkasten (x 360–920) liegt dann über den linken Chips der dritten Zeile. Messung per `getBoundingClientRect`: `.materials .chips x .radio: 136x24px`. Nachstellen: 1280×800, ≥ 9 Materialsorten in der Tasche, am Funkgerät „E“. Bei 1366×768 keine Überdeckung. Fix: Funkkasten rechts an `hud.chipsBottom()`/Chip-Kante begrenzen oder Chips auf 2 Zeilen deckeln. — [Screenshot](belege/bilder/s12_radio_message_deck.png); [zweiter Beleg unter Wasser](belege/bilder/137_dive_28s_deck.png); [Vergleich 1366 ohne Überdeckung](belege/bilder/s12_radio_message_hd.png); [Messskript](belege/ui-skripte/s13_dive.py)
- **UI-02 · Fehler · [V] · Aktionsschild links in der Schnellleiste schneidet „Schlagen“ zu „Schlag…“ ab** bei Fensterbreite ≤ 1340 px (Steam Deck 1280×800, 720p). Ursache: feste Breite `.plate { width: 142px }` ab `max-width: 1340px` plus `text-overflow: ellipsis`. Dauerhaft sichtbar, sobald eine Waffe in der Hand ist. Fix: Schildbreite nach Inhalt (`min-content`) oder Symbol bei ≤ 1340 px weglassen. — [Ausschnitt, 2× vergrößert](belege/bilder/crop_kampf_plate_deck.png); [ganzes Bild](belege/bilder/144_fighting_deck.png); [pc.css Zeile 186 und 203–205](src/ui/pc.css)
- **UI-03 · Fehler · [V] · „Größe der Anzeige: Klein“ verkleinert alles außer der Pixelschrift.** Bei Zoom 0,875 und DPR 1 rastet die Pixelschrift wieder auf 2 Gerätepixel ein (berechnete Schriftgröße 27,43 px statt 24 px), während Fächer und Rahmen schrumpfen. Folge: Mengenzahlen verdecken die Symbole in Leiste und Tasche fast ganz, „Abbauen“ wird zu „Abbau…“ (`scrollWidth 67 > clientWidth 63`). Nachstellen: 1280×800 oder 1280×720, Esc → Einstellungen → Klein. Fix: bei Zoom < 1 Zähler in der normalen Schrift setzen oder für `--zoomed-t2` eine kleinere Stufe erlauben. — [Ausschnitt Leiste „Klein“](belege/bilder/crop_s22_klein_hud_deckB.png); [Tasche „Klein“](belege/bilder/s24_klein_bag_deckB.png); [Rundungsregel in lettering.ts/size.ts](src/ui/size.ts); [Messdaten]((Prüfumgebung)/ui/sweep_deckB.json)

**Schwächen bei Lesbarkeit und Layout**

- **UI-04 · Schwäche · [V] · Mengenzahlen in der Schnellleiste verdecken schon bei „Normal“ etwa die Hälfte des Symbols**, bei zweistelligen Mengen mehr (Leiter „12“, Steg „10“). Man liest „F12“ bzw. „T10“ statt das Bauteil zu erkennen. Fix: Zähler kleiner (normale Schrift 12–13 px) oder Symbol nach links oben rücken. — [Ausschnitt 1280×800, Normal](belege/bilder/crop_s02_hud_deckB.png); [pc.css Zeile 60](src/ui/pc.css)
- **UI-09 · Schwäche · [V] · Pausenseite rollt ohne erkennbaren Hinweis.** Bei 1280×720 + „Groß“ liegt der Knopf „Vollbild“ unter dem Fensterrand, die Überschrift „Einstellungen“ ist oben angeschnitten; im Bild ist kein Rollbalken zu erkennen (`scrollbar-width: thin`, Spur durchsichtig). Fix: Verlauf/Pfeil am unteren Rand, wenn `scrollHeight > clientHeight`. — [Screenshot](belege/bilder/s20_gross_pause_settings_hd720.png); [ui.css Zeile 474](src/ui/ui.css)
- **UI-12 · Schwäche · [V]+[C] · Die Fließtext-Schrift wird nicht mitgeliefert.** Der Stapel lautet `ui-rounded, "Trebuchet MS", "Segoe UI", system-ui, sans-serif`; nur die Pixelschrift „Pegel“ erzeugt das Spiel selbst. Im Test löste `system-ui` zu „Inter“ auf, unter Windows wäre es Trebuchet MS, auf macOS SF Rounded. Unterschiedliche Laufweiten je System sind genau der Auslöser für Abschneider wie UI-02. Fix: eine Textschrift als WOFF2 bündeln. — [ui.css Zeile 17, 28, 37](src/ui/ui.css); [Ausgabe `fc-match`/`document.fonts` im Skript](belege/ui-skripte/s04_save.py)
- **UI-20 · Schwäche · [V] · Die Materialleiste zeigt dauerhaft jede besessene Materialsorte.** Mit den 11 Sorten des Riffs sind es bei 1280/1366 px drei Zeilen; mit jeder weiteren Stufe wird sie länger und erzeugt Konflikte wie UI-01. Fix: nur zuletzt veränderte oder angeheftete Sorten zeigen, Rest in der Tasche. — [Screenshot 1366](belege/bilder/s12_radio_message_hd.png); [hud.ts Zeile 85–96 und 134–143](src/ui/hud.ts)

**Hinweise (klein, aber belegt)**

- **UI-10 · Hinweis · [V] · Truhenname wird bei 1280 px im Kopf abgeschnitten**: aus 19 Zeichen „Überlängenprüfkiste“ wird sichtbar „Überlängenprüfkis“ (erlaubt sind 20 Zeichen). Fix: Feld breiter oder Schrift eine Stufe kleiner. — [Screenshot](belege/bilder/s10_chest_deck.png); [MAX_STORAGE_NAME = 20](src/contracts/placed.ts)
- **UI-11 · Hinweis · [V] · Der Pixelschrift fehlen Zeichen**, die Spieler in Truhennamen und Kartenwörtern tippen können: `' " & # @ * < > = [ ] _ é è á à ñ ç ” ’ — ÷ ← ↑ ↓ − ° · € § « » ½` (vorhanden sind u. a. ä ö ü ß „ “ … – × → % + / ( ) ! ? : ;). Diese Zeichen erscheinen mitten im Wort in der Systemschrift. Fix: mindestens `' " & ’ — ← ↑ ↓ −` ergänzen. — [Screenshot „Müll & Co’s »Kiste«“](belege/bilder/105_chest_name_special_chars_fhd.png); [Glyphentest im Skript](belege/ui-skripte/s04_save.py); [letters.ts](src/ui/letters.ts)
- **UI-13 · Hinweis · [V] · Kleinste Schriftgrößen:** 10 px (Tastenschilder `kbd` in Tasche/Craften bei ≤ 1366 px Breite), 10,5 px (Ziffern der Kartenzeichen), 11 px (Ziffern der Schnellleiste, „F“ am Startbildschirm); Fließtext 12–14 px, Überschriften 24–60 px. Das Steam-Deck-Minimum von 9 px ist überall eingehalten, die empfohlenen 12 px bei den Tastenschildern nicht. — [Messdaten 1280×800]((Prüfumgebung)/ui/audit_deck.json); [Messdaten 1920×1080]((Prüfumgebung)/ui/audit_fhd.json)
- **UI-14 · Hinweis · [V] · Kleine Klickziele:** Farbfelder der Truhe 18×18 px, Gruppenfilter im Craften 19×26 px (≤ 1366 px), Sortierknöpfe der Tasche 22 px hoch, „Schließen“ und „Wasserstände“ auf der Karte 16–18 px hoch. Alle haben eine Taste als Ausweg. — [Messdaten]((Prüfumgebung)/ui/sweep_deck.json)
- **UI-15 · Hinweis · [V] · Das Zeichen „Gespeichert“ überlappt bei 1280 px die Schnellleiste um 8×19 px** (`.hotbar x .saved-sign`). — [Messskript](belege/ui-skripte/s13_dive.py)
- **UI-16 · Hinweis · [V] · Unter 1080×610 bricht das Layout** (das ist die im Code genannte Mindestfläche `ROOM`): bei 1024×600 überdeckt das Craften-Fenster die Leiste, Texte laufen ineinander. Fix: im Steam-Fenster Mindestgröße 1280×720 erzwingen. — [Screenshot 1024×600](belege/bilder/119_desk_resize1024x600.png); [size.ts Zeile 11–13](src/ui/size.ts)

**Uneinheitlichkeiten zwischen Fenstern**

- **Schließen-Taste:** Tasche/Craften zeigen am Kreuz „C“, die Truhe „Esc“, die Karte „M“, das Pausenmenü „Esc Weiterspielen“. Esc schließt tatsächlich alle vier; nur die angezeigte Taste wechselt. — [desk.ts Zeile 169](src/ui/desk.ts); [chest.ts (closeButton mit „Esc“)](src/ui/chest.ts); [Karte](belege/bilder/40_chart_deck.png)
- **Esc im Gespräch tut nichts** (siehe UI-05 in Abschnitt 3), überall sonst schließt oder pausiert es. — [dialog.ts Zeile 20](src/ui/dialog.ts)
- **Pausieren:** Karte und Pausenmenü halten die Welt an, Tasche/Craften/Truhe und Gespräche nicht (Messung in Abschnitt 3). — [Messskript](belege/ui-skripte/s12_behaviour.py)
- **UI-29 · Hinweis · [C]+[V] · Einheiten uneinheitlich:** „30 s“, „45 s“ in Werten (`facts.units.seconds` = „{count} s“) gegen „Sek.“ (`hotbar.food.boostSeconds`), dazu „Min.“ und „Std.“. — [oberflaeche.json](content/texte/oberflaeche.json)
- **Suchfeld-Platzhalter:** „Name, Zutat“ im Craften, „Suchen“ in der Tasche – gewollt unterschiedlich, fällt aber beim Reiterwechsel auf. — [Craften](belege/bilder/63_craft_full_fhd.png); [Tasche](belege/bilder/62_bag_full_fhd.png)

**Was sauber ist (ausdrücklich geprüft)**

- **Kein Tastendurchschlag aus Textfeldern.** Im Truhennamen getippt: a, 4, 7, q, m, c, i, e, j, k, f, Leertaste, r, Tab – die Hand blieb auf Platz 1, kein Fenster ging auf oder zu, kein Vollbild; alle Zeichen standen im Feld. Im Suchfeld „wasd e“ getippt: Wert „wasd e“, Fenster blieb offen. — [Protokoll im Skript](belege/ui-skripte/s10_chest.py); [Screenshot Suche](belege/bilder/64_craft_search_typing_fhd.png)
- **Keine rohen Schlüssel oder Platzhalter sichtbar.** In allen erfassten sichtbaren Texten kam kein Muster `a.b.c` und kein unersetztes `{…}` vor. — [Textlisten je Bildschirm]((Prüfumgebung)/ui/sweep_fhd.json)
- **Rechtschreibung der Oberflächentexte:** in `oberflaeche.json` (629 Einträge) kein Tippfehler gefunden; Zahlen mit Komma („28,0 m“), Prozent mit Leerzeichen („70 %“). — [oberflaeche.json](content/texte/oberflaeche.json)
- **2560×1080:** Fenster rechts verankert, nichts gestreckt, nichts abgeschnitten. — [Screenshot](belege/bilder/s05_craft_uw.png)
- **Browser-Zoom 125 % / 150 %:** keine abgeschnittenen Elemente außer gewollten Rollbereichen. — [Messdaten 125 %]((Prüfumgebung)/ui/sweep_z125.json); [Messdaten 150 %]((Prüfumgebung)/ui/sweep_z150.json)
- **Kontrast:** auf den dunklen Fenstern keine Textstelle unter WCAG 4,5:1 (bzw. 3:1 bei großer Schrift) gemessen. Die 10 Treffer auf der Karte sind Fehlalarme des Skripts (dunkle Tinte auf gemaltem Papier, das als Bild und nicht als Hintergrundfarbe vorliegt). — [Messdaten]((Prüfumgebung)/ui/audit_fhd.json); [Karte](belege/bilder/40_chart_deck.png)
- **Abgleich mit `docs/bilder/`:** Tasche, Pausenmenü und Kampfanzeige im Bau entsprechen den Meilensteinbildern (`m22-tasche-craften/tasche-anfang-1366.webp`, `m14-kampf/wenig-leben-1366.webp`). Einzige Abweichung: der Schalter „Aus“ neben dem Musikregler (siehe UI-08). — [Sollbild Tasche](docs/bilder/m22-tasche-craften/tasche-anfang-1366.webp); [Istbild Tasche](belege/bilder/62_bag_full_fhd.png)

### Inferences
- Alle drei Fehler hängen an festen Pixelbreiten im unteren Auflösungsbereich. 1280×800 ist die Steam-Deck-Auflösung – wer dort prüft, findet sie sofort; die Entwicklung lief laut `CHECKLISTE.md` aber auf 1366×768 und 1920×1080.
- UI-01 und UI-20 haben dieselbe Wurzel: Die Materialleiste wächst ohne Obergrenze. Mit den Stufen 2–5 wird das Problem auch bei 1920 px auftreten.
- UI-03 betrifft vermutlich nur DPR 1. Bei DPR 1,25/1,5 rastet die Schrift auf andere Stufen; in den Läufen mit 125 %/150 % wurde „Klein“ ohne Abschneider gemessen.

### Gaps
- Nicht im Lauf gesehen: Schleusenfenster (`sluice.ts`), Boss-Balken, Schlafen am Bett (Skript traf stattdessen einen Fund), Koop-Anzeigen, Touch-Ansicht. Diese Teile sind nur gelesen.
- Ob echte Browser in der Pausenseite einen Rollbalken zeigen (UI-09), ist offen; im Headless-Bild war keiner zu sehen.
- „Schlagen“ bei 1366 px (Schildbreite 164 px) wurde nicht eigens nachgestellt; der Fehler ist nur für ≤ 1340 px belegt.
- Die öffentliche Fassung unter `flaash88.github.io/tiefstand/` wurde nicht gegengeprüft; der lokale Bau stammt aus demselben Commit.

---

## 2. HUD: Was wird gezeigt, fehlt etwas Wichtiges, gibt es Unruhe, lassen sich Größe und Deckkraft einstellen?

### Takeaway
Das HUD ist sparsam und gut lesbar: Pegel mit Uhr und Messlatte, Kerze als Leben, Luftblasen an der Figur, Kompassleiste, Aufgabenkasten, Materialleiste, Schnellleiste mit Maustasten-Schildern. Es tritt im Kampf und im Gespräch von selbst zurück. Einstellbar ist nur die Gesamtgröße (3 Stufen); Deckkraft, einzelne Elemente und eine Zahl fürs Leben gibt es nicht.

### Cited Findings
- **Bestandteile [V]:** links oben Messlatte + „Pegel 28,0 m“ + Uhrzeit; daneben die Kerze (Leben), sobald man verletzt ist; links der Aufgabenkasten (Titel + ein Satz); oben Mitte der Kompass („Hier irgendwo“, „31 Schritte, hinunter“); oben rechts Materialchips und drei Knöpfe (Tasche C, Karte M, Menü Esc); unten die Schnellleiste 1–9 plus Q (Essen), flankiert von zwei Schildern, die sagen, was linke und rechte Maustaste gerade tun („Abbauen“ / „Nichts“, „Hinstellen ×1“). — [HUD 1920×1080](belege/bilder/08_70s_fhd.png); [HUD mit Ausrüstung und Kerze](belege/bilder/101_hud_hurt_equipped_fhd.png)
- **Luft steht an der Figur, nicht in einer Ecke [V]:** Blasenring um die Figur; bei wenig Luft bleiben eine Blase, ein roter Marker und ein „W“-Tastenhinweis zum Auftauchen. — [Screenshot bei rund 2 s Restluft](belege/bilder/137_dive_28s_deck.png); [hud.ts Zeile 22 (Kommentar)](src/ui/hud.ts)
- **Meldungen [V]:** Fund „+6 Treibholz“ unter den Materialchips; Grund für Verweigerung über der Figur („Hier steht schon etwas“); „Gespeichert“ mit Flaschenpost unten links (höchstens einmal pro Minute, sonst nur nach wichtigen Ereignissen). — [Fundmeldung](belege/bilder/90c_after_e_fhd.png); [Baugrund](belege/bilder/86_chest_open_fhd.png); [savedsign.ts Zeile 7–10](src/ui/savedsign.ts)
- **Zurücktreten [V]+[C]:** Im Kampf werden Knöpfe, Aufgaben, Kompass auf 28 % Deckkraft gedimmt; im Gespräch verschwinden Leiste, Knöpfe und Aufgaben. — [Kampfbild](belege/bilder/144_fighting_deck.png); [pc.css Zeile 243–244](src/ui/pc.css); [ui.css Zeile 448](src/ui/ui.css)
- **UI-19 · Hinweis · [V]+[C] · Leben nur als Kerze, die Zahl nur per Maus-Überfahren oder in der Tasche** („100 Leben“). Ohne Maus (Tastatur, Steam Deck) kommt man im HUD nicht an die Zahl. Fix: Zahl als Option zuschaltbar. — [candle.ts Zeile 135](src/ui/candle.ts); [Tasche mit „100 Leben“](belege/bilder/62_bag_full_fhd.png)
- **Hover-only-Information [V]+[C]:** Name und Beschreibung der Materialchips sowie die Erklärung der Leistenplätze erscheinen als Tooltip beim Überfahren; die Leistenplätze zeigen ihn auch bei Tastaturfokus. — [Tooltip gemessen: „Nahkampf – Für die Nähe hast du noch nichts.“](belege/ui-skripte/s12_behaviour.py); [hud.ts Zeile 92](src/ui/hud.ts); [tooltip.ts Zeile 6](src/ui/tooltip.ts)
- **Einstellbarkeit [V]:** „Größe der Anzeige“ Klein/Normal/Groß = Zoom 0,875 / 1 / bis 1,25; „Groß“ wächst nur so weit, wie Platz ist (bei 1280×800 gemessen 1,185). Gespeichert je Gerät in `localStorage["tiefstand.anzeige"]`. Keine Regler für Deckkraft, keine Abschaltung einzelner HUD-Teile außer dem Kompass („Kompass ausschalten“). — [Einstellungen](belege/bilder/21_pause_settings_deck.png); [size.ts Zeile 7–13](src/ui/size.ts); [Messwert Zoom]((Prüfumgebung)/ui/sweep_deckB.log)
- **Zwei Aufgabenkästen zugleich [V]:** Sobald eine Nebenaufgabe läuft, stehen links zwei Kästen untereinander. — [Screenshot 1024×600](belege/bilder/119_desk_resize1024x600.png)
- **Ultrawide [V]:** Bei 2560×1080 liegen Pegel (ganz links) und Knöpfe/Material (ganz rechts) rund 2400 px auseinander; eine Option, das HUD zur Mitte zu rücken, gibt es nicht. — [Screenshot](belege/bilder/s05_craft_uw.png)

### Inferences
- Wichtiges fehlt im HUD nicht; am ehesten vermisst ein neuer Spieler eine Zahl oder Skala an der Kerze, weil sie ohne Vorwissen als Dekoration durchgehen kann, bis man das erste Mal getroffen wird.
- Unruhe entsteht nur durch die Materialleiste (UI-20) und die großen Zähler in der Leiste (UI-04).

### Gaps
- Lebensbalken über Gegnern wurden im Übungsraum nicht sicher erfasst (mein Selektor fand 0 Elemente); laut `CHECKLISTE.md` sind sie „nach dem ersten Treffer“ da. Nicht bestätigt.
- HUD während des Absenkens (`sea-sinks`) nicht gesehen.

---

## 3. Menüs und Einstellungen: Was gibt es, was fehlt für eine PC/Steam-Veröffentlichung?

### Takeaway
Es gibt ein vollwertiges Pausenmenü mit fünf Bereichen und sauberer Tastaturführung, aber die Einstellungen bestehen aus genau vier Dingen: Schwierigkeit, vier Lautstärkeregler, Anzeigegröße, Vollbild. Für Steam fehlen die üblichen Standards: Einstellungen am Startbildschirm, Tastenbelegung, Sprache, Bild-/Komfortoptionen, Credits, Versionsnummer, „Spiel beenden“.

### Cited Findings

**Vorhanden [V]**
- **Startbildschirm:** Titel, drei Spielstände (Bild vom Hafen, „Schleusen offen: 0 von 5“, Tag, Spielzeit, fünf Kerben), Papierkorb je Platz, Knopf „F Vollbild“. Bedienbar mit Maus, Pfeilen/WASD, Enter/Leertaste/E, Entf, Esc. — [Erstbesuch](belege/bilder/01_start_fhd.png); [mit Stand](belege/bilder/60_start_with_save_fhd.png); [start.ts Zeile 211–236](src/ui/start.ts)
- **Pausenmenü „Kurz auftauchen“:** links „Weiterspielen (Esc)“, Bereiche Aufgabe / Nachlesen / Einstellungen / Steuerung / Spielstand, darunter „Ich stecke fest“. ARIA-Rollen `dialog`, `tablist`, `tab`, `tabpanel`, `radiogroup` sind gesetzt. — [Aufgabe](belege/bilder/40_chart_fhd.png); [Einstellungen](belege/bilder/21_pause_settings_deck.png); [Steuerung](belege/bilder/21_pause_controls_deck.png); [pause.ts Zeile 14, 72–93](src/ui/pause.ts)
- **Einstellungen:** Schwierigkeit Gemütlich/Normal/Rau (jederzeit, mit Kurzbeschreibung; eine Änderung „gilt, sobald du weiterspielst“); Ton: Gesamt, Geräusche, Funk, Musik in 10er-Schritten mit „stumm“ bei 0; Größe der Anzeige; Vollbild. — [Screenshot](belege/bilder/21_pause_settings_deck.png); [difficulty.ts](src/ui/difficulty.ts); [volume.ts Zeile 9](src/ui/volume.ts)
- **Tastaturführung im Menü [V]:** Fokusring 3 px Bernstein (`outline: solid 3px rgb(255,179,71)`); Tab läuft im Kreis und verlässt das Fenster nicht; Pfeile wechseln Bereich ↔ Inhalt und gehen durch Regler und Auswahlgruppen. — [Protokoll Tab- und Pfeilfolge](belege/ui-skripte/s12_behaviour.py); [Screenshot Fokus](belege/bilder/111_pause_keyboard_focus_fhd.png); [dom.ts keepFocusIn](src/ui/dom.ts)
- **Pausenverhalten gemessen [V]** (Uhr im HUD über je 8 s beobachtet): frei laufend 16:30→16:40 (läuft); Tasche/Craften offen 16:40→17:00 (**läuft**); Karte offen 17:00→17:00 (steht); Pausenmenü 17:00→17:00 (steht); Gespräch offen 17:00→17:20 (**läuft**); nach `blur` des Fensters 17:20→17:20 (steht, Pausenmenü wird angezeigt); nach `focus` 17:20→17:30 (läuft sofort wieder, Menü schließt sich selbst). — [Protokoll](belege/ui-skripte/s12_behaviour.py); [Screenshot nach Fokusverlust](belege/bilder/110_after_blur_fhd.png)
- **Vollbild [V]:** Taste F schaltet um (im Test `document.fullscreenElement` = true); im Vollbild wird Esc über `navigator.keyboard.lock(["Escape"])` abgefangen, wo der Browser das kann. — [Protokoll](belege/ui-skripte/s12_behaviour.py); [fullscreen.ts Zeile 5–7, 28](src/ui/fullscreen.ts)

**Fehlt oder schwach**
- **UI-05 · Schwäche · [V] · Ein Gespräch lässt sich nicht pausieren.** Esc wird vom Gespräch geschluckt, der Menüknopf ist im Gespräch ausgeblendet, und die Uhr läuft weiter (17:00→17:20 in 8 s). Wer mitten im Gespräch weg muss, kann nur das Fenster verlassen. Fix: Esc im Gespräch öffnet das Pausenmenü (oder die Welt steht im Solo während eines Gesprächs). — [dialog.ts Zeile 20 (`RESTING` enthält „Escape“)](src/ui/dialog.ts); [ui.css Zeile 448](src/ui/ui.css); [Screenshot Gespräch nach zweimal Esc unverändert](belege/bilder/73_radio_after_esc_fhd.png)
- **UI-06 · Hinweis · [V]+[C] · Tasche, Craften und Truhe halten das Spiel nicht an** – bewusst so gebaut („Es liegt neben der Figur und hält das Spiel nicht an“). Im Solo-Spiel erwarten viele das Gegenteil; eine Option dafür gibt es nicht. — [desk.ts Zeile 48](src/ui/desk.ts); [Messung oben](belege/ui-skripte/s12_behaviour.py)
- **UI-07 · Schwäche · [V] · Der Startbildschirm hat keine Einstellungen, keine Credits, keine Versionsnummer, kein „Beenden“.** Lautstärke lässt sich erst im laufenden Spiel ändern, obwohl am Titel schon Musik spielt. `package.json` nennt Version 0.1.0, angezeigt wird sie nirgends. — [Startbildschirm](belege/bilder/01_start_fhd.png); [start.ts Zeile 49](src/ui/start.ts); [package.json](package.json)
- **UI-08 · Schwäche · [V]+[C] · Der Schalter „Musik aus“ fehlt im Bau, obwohl das Sollbild ihn zeigt.** `docs/bilder/m17-schalter/aus-1366.webp` zeigt neben dem Musikregler einen Knopf „Aus“; der Klang-Teil bietet `isMusicOn`/`switchMusic` an; `src/ui/volume.ts` (46 Zeilen) ruft sie nicht auf, und in `oberflaeche.json` gibt es keinen Text dafür. `CHECKLISTE.md` führt den Punkt als offen. Fix: Knopf in `volume.ts` an `sound.switchMusic` binden. — [Sollbild](docs/bilder/m17-schalter/aus-1366.webp); [Istbild](belege/bilder/21_pause_settings_deck.png); [audio/volume.ts Zeile 48–53](src/audio/volume.ts); [contracts/modules.ts Zeile 116–121](src/contracts/modules.ts); [ui/volume.ts](src/ui/volume.ts)
- **UI-21 · Hinweis · [V]+[C] · Die Seite „Steuerung“ ist unvollständig.** Sie nennt nicht: I (Tasche), F (Vollbild), Esc (Pause), F3 (Bildrate), O (Ordnen), X (Menge), K (Fundort auf den Kompass), P (Wasserstände auf der Karte), R (am Bett), die Tasten der Truhe (Tab, E, R). — [Screenshot](belege/bilder/21_pause_controls_deck.png); [keyboard.ts Zeile 13–17, 71](src/ui/keyboard.ts); [bagPage.ts Zeile 530–538](src/ui/bagPage.ts)
- **UI-17 · Hinweis · [V] · Nach Rückkehr des Fokus läuft das Spiel ohne Zutun sofort weiter** (das beim Fokusverlust gezeigte Pausenmenü schließt sich selbst). Bei Alt-Tab mitten im Tauchgang kann das überraschen. Fix: nach Fokusverlust im Menü bleiben, bis „Weiterspielen“ gedrückt wird (als Option). — [Protokoll](belege/ui-skripte/s12_behaviour.py); [pause.ts Zeile 159–175 (`check`)](src/ui/pause.ts)
- **Nicht vorhandene Standardoptionen [C]** (im Code keine Spur, in `CHECKLISTE.md` teils unter „Im Feinschliff“ offen): Tasten selbst belegen, Sprache, Schriftgröße/Kontrast/Farben für Farbfehlsichtige, „Wackeln und Blitze aus“ als Schalter im Spiel, Untertitel für Geräusche, „Weiterschlagen durch Halten“, Halten-statt-Umschalten, Gamepad, Regler „Stimmen“ und „leise Nacht“ (das Spielbuch nennt fünf Regler, gebaut sind vier), V-Sync/Bildratenbegrenzung, Fenstermodus-Auswahl. — [CHECKLISTE.md Abschnitt „Im Feinschliff“](CHECKLISTE.md); [SPIELBUCH.md Abschnitt 17](SPIELBUCH.md); [volume.ts Zeile 9](src/ui/volume.ts)
- **Bewegungsreduktion nur über das Betriebssystem [C]:** `prefers-reduced-motion` wird in CSS, in mindestens neun UI-Modulen und beim Kamerawackeln im Kampf beachtet; einen Schalter im Spiel gibt es nicht. — [ui.css Zeile 556](src/ui/ui.css); [FightLayer.ts Zeile 121–122](src/engine/fight/FightLayer.ts)

### Inferences
- Die Grundlage ist da (Rollen, Fokusführung, Regler), es fehlt Breite. Der Aufwand für UI-07 und UI-08 ist klein; Tastenbelegung und Gamepad sind die großen Brocken (Abschnitt 6).
- UI-05 ist der einzige Punkt in diesem Abschnitt, der im Alltag wirklich stört, weil er alle drei Auswege zugleich versperrt (Esc, Knopf, Stillstand).

### Gaps
- Ob die Schwierigkeit beim Start eines neuen Spiels gewählt werden soll, ist im Spielbuch nicht festgelegt; im Bau geht es nur im Pausenmenü.
- Verhalten beim echten Reiterwechsel (`visibilitychange`) wurde nicht eigens ausgelöst, nur `blur`/`focus`; `CHECKLISTE.md` führt beides als geprüft.

---

## 4. Onboarding: Wie sehen die ersten 15 Minuten aus, welche Hinweise kommen wann, ist der Grund fürs Absenken in der Oberfläche sichtbar?

### Takeaway
Der Einstieg ist ruhig und ohne Textwände: überspringbare Eröffnung, dann stehen Ziel und nächster Schritt sofort im Aufgabenkasten, der Kompass zeigt Richtung und Entfernung, Tastenhinweise erscheinen nur, wenn man zögert. Nach dem ersten Funkkontakt nennt der Aufgabentext Ziel **und** Grund fürs Absenken. Zwei im Spielbuch geplante Lernschritte (kleines Becken selbst leeren, künftige Wasserlinie) sind noch nicht im Bau.

### Cited Findings
- **Ablauf gemessen [V]:** Start → Enter auf „Neues Spiel“ → Ladeanzeige „Moment. Das Meer läuft noch ein.“ → Eröffnungsfilm mit Untertiteln, „Überspringen Esc“ oben rechts, Dauer rund 45–50 s → HUD blendet ein, Spielzeit 16:30. Ein Spieltag dauert 12 Minuten (40 Spielminuten in 20 s gemessen). — [Ladeanzeige](belege/bilder/02_after_enter_1500ms_fhd.png); [Eröffnung](belege/bilder/04_intro_10s_fhd.png); [erstes Spielbild](belege/bilder/08_70s_fhd.png); [Zeitmessung im Skript](belege/ui-skripte/s02_flow.py)
- **Erste Sekunde im Spiel [V]:** Aufgabenkasten mit Titel und einem Satz, wohin es geht; Kompass „Hier irgendwo“; über dem nächsten Ding „E Ansehen“; nach kurzem Stehen die Tasten „A“ und „D“ links und rechts der Figur. — [Screenshot 1280×800](belege/bilder/11_hud_deck.png)
- **Tastenhinweise nach Zögern [C]:** acht Handgriffe in fester Rangfolge – auftauchen, tauchen, klettern, springen, laufen, abbauen, bauen, craften – mit Wartezeiten von 0 bis 2,2 s; gezeigt wird „nur eine Taste, nie ein Satz“, einmal gelernt kommt sie nie wieder; gemerkt in `localStorage["tiefstand.gelernt"]`. — [lessons.ts Zeile 3–21](src/ui/lessons.ts); [gespeicherter Wert „move“ im Test]((Prüfumgebung)/ui/ls_dump.json)
- **Grund fürs Absenken in der Oberfläche [V]:** Nach dem ersten Funkkontakt wechselt der Aufgabentext auf Ziel + Grund + Ort in einem Kasten, der Kompass auf „31 Schritte, hinunter“, und die Karte umkreist die Gegend mit einem Wort für den nächsten Schritt. Derselbe Text steht im Pausenmenü unter „Aufgabe“ und auf der Karte rechts. — [HUD nach Funkkontakt](belege/bilder/77_6s_later_fhd.png); [Karte mit Kreis](belege/bilder/40_chart_deck.png); [Pausenmenü Aufgabe](belege/bilder/40_chart_fhd.png)
- **Kompass lässt nahe am Ziel los [V]:** Innerhalb der Nähe steht nur „Hier irgendwo“ bzw. „Hier irgendwo, weiter unten“. — [Textprotokoll](belege/ui-skripte/s13_dive.py); [SPIELBUCH.md „Kompass und Karte“](SPIELBUCH.md)
- **Erster Tauchgang [V]:** Beim ersten Eintauchen erscheint einmal „Das ist alles, was du dabeihast.“ am Blasenring; 30 s Luft ohne Hilfsmittel; bei Luftmangel Tastenhinweis „W“. — [Screenshot](belege/bilder/101_hud_hurt_equipped_fhd.png); [Tauchbild](belege/bilder/137_dive_28s_deck.png)
- **Ohnmacht statt Tod [V]:** Nach rund 30 s unter Wasser wird das Bild dunkel (gemessen `--dark` 0,82 → 1), man wacht im Pegelhaus auf, die Uhr springt etwa zweieinhalb Stunden vor (18:30 → rund 20:50), und ein kurzer Satz steht im Bild. — [Protokoll](belege/ui-skripte/s13_dive.py); [nach dem Aufwachen](belege/bilder/138_wake_0_deck.png); [blackout.ts](src/ui/blackout.ts)
- **UI-18 · Hinweis · [V] · Der Aufwach-Satz steht nur wenige Sekunden und sagt nicht, was liegen blieb.** Im ersten Bild nach dem Aufwachen (rund 2–4 s danach) war er schon nicht mehr sichtbar; eine Zusammenfassung („Bündel liegt dort, Kompass zeigt hin“) gibt es nicht, nur den Kompass-Eintrag „Dein Bündel“. Fix: Satz länger stehen lassen oder unter „Nachlesen“ ablegen. — [Screenshot](belege/bilder/138_wake_0_deck.png); [oberflaeche.json `compass.bundle`](content/texte/oberflaeche.json)
- **Wo ein neuer Spieler hängen kann [V]+[C]:** (a) Die Kerze als Lebensanzeige erklärt sich erst beim ersten Treffer (UI-19). (b) Dass Tasche und Craften die Welt nicht anhalten, merkt man erst, wenn die Uhr weiterläuft (UI-06). (c) „Rechts: Benutzen oder bauen“ – mit einem Bauteil in der Hand löst ein Rechtsklick auf ein Ding dessen Gespräch aus, nicht das Bauen; im Test mehrfach ungewollt passiert. (d) Scrollbare Listen ohne deutlichen Rollbalken. — [Protokoll Rechtsklick öffnet Gespräch](belege/ui-skripte/s08_build.py); [index.ts `rightAction`](src/ui/index.ts)
- **Noch nicht im Bau, aber fürs Onboarding geplant [C]:** „In Minute 5 bis 8 leert man selbst ein kleines Becken“, „Künftige Wasserlinie in der Welt und auf der Karte“ – beide in `CHECKLISTE.md` offen (beschlossen am 31.12.2026). — [CHECKLISTE.md „Vor dem großen Absenken“](CHECKLISTE.md); [SPIELBUCH.md Abschnitt 20](SPIELBUCH.md)

### Inferences
- Ziel und Grund sind in der Oberfläche dreifach sichtbar (Kasten, Pausenmenü, Karte). Das ist für die Frage „weiß der Spieler, warum er das Meer senkt?“ ausreichend – sofern er das Funkgerät benutzt, und genau dorthin führt die erste Aufgabe.
- Der geplante Beckenschritt würde die Kernmechanik früher erfahrbar machen; bis dahin erlebt man das Absenken erst an der ersten Schleuse.

### Gaps
- Die volle erste Viertelstunde wurde nicht durchgespielt (skriptgesteuert nur bis Funkkontakt, Steg, erster Tauchgang, Ohnmacht). Ladder-Craften, Schleusenreparatur und das erste Absenken sind nicht im Lauf gesehen.
- Ob die Eröffnung ohne `OffscreenCanvas` sauber entfällt, ist nur gelesen (`intro.ts` Zeile 45).

---

## 5. Speichern und Laden: Plätze, Autosave-Anzeige, Rückfragen, kaputte oder alte Stände, Export/Import, Speicherfehler

### Takeaway
Das ist der stärkste Teil des Projekts. Alles, was geprüft wurde, verhielt sich richtig: drei Plätze, Autosave alle 10 s und beim Verlassen, doppelte Ablage (IndexedDB + localStorage), verständliche Meldungen bei kaputten und „zu neuen“ Ständen, Export/Import mit Rückfrage, deutliche Warnung, wenn der Browser nichts speichern lässt.

### Cited Findings
- **Plätze und Anzeige [V]:** drei Plätze; belegter Platz zeigt Bild, „Schleusen offen: 0 von 5“, „Tag 1, eben erst angekommen“. Löschen per Papierkorb oder Entf fragt nach („Löschen? Dieser Hafen ist dann weg, mit allen Sicherungen.“ – „Doch nicht“ / „Löschen“), der Fokus landet auf „Doch nicht“. — [Rückfrage](belege/bilder/157_delete_ask_fhd.png); [nach dem Löschen](belege/bilder/158_deleted_fhd.png)
- **Autosave [C]+[V]:** alle 10 000 ms, wenn sich etwas getan hat, und bei jedem Verlassen; Anzeige „Gespeichert“ mit Flasche höchstens einmal pro Minute, nach Schleuse/Aufgabenschritt/Entscheidung sofort. — [main.ts Zeile 24, 113](src/main.ts); [savedsign.ts](src/ui/savedsign.ts); [Anzeige im Bild unten links](belege/bilder/90a_after_place_attempts_fhd.png)
- **Pausenmenü „Spielstand“ [V]:** „Das Spiel merkt sich von selbst, wo du warst.“ – „Zum Startbildschirm“, klein darunter „Umziehen“ und „Neu anfangen“. „Neu anfangen“ fragt nach („Ganz von vorn? …“). „Zum Startbildschirm“ speichert und lädt die Seite neu, ohne Rückfrage. — [Ruhezustand](belege/bilder/150_saves_rest_fhd.png); [Rückfrage Neu anfangen](belege/bilder/155_start_over_ask_fhd.png); [zurück am Start](belege/bilder/156_to_start_fhd.png)
- **Export [V]:** „Umziehen → Datei mitnehmen“ lädt `tiefstand-2027-01-01.json` herunter (1814 Bytes am Spielanfang), Klartext-JSON mit `game`, `version: 5`, `savedAt`, `state`; danach steht „Eingepackt. Liegt bei deinen Downloads: tiefstand-2027-01-01.json“. — [Screenshot](belege/bilder/152_saves_exported_fhd.png); [exportierte Datei]((Prüfumgebung)/ui/export_tiefstand-2027-01-01.json)
- **Import [V]:** Datei wählen → Rückfrage mit Datum der Datei („Diese Datei ist vom 1. Jänner 2027 um 00:01. Was du gerade spielst, ist dann weg.“); Esc verneint die Frage und lässt das Menü offen. Eine kaputte Datei ergibt „Das ist kein Spielstand. Oder es war einmal einer.“ — [Rückfrage](belege/bilder/153_import_ask_fhd.png); [kaputte Datei](belege/bilder/154_import_garbage_fhd.png)
- **Alte Fassung [V]:** Ein Stand mit `version: 1` (statt 5) lädt ohne Meldung ins Spiel. — [Screenshot](belege/bilder/161_after_enter_old_v1_fhd.png); [core/saves.ts Zeile 79–91](src/core/saves.ts)
- **Zu neue Fassung [V]:** `version: 99` → am Platz steht „Dieser Spielstand ist seiner Zeit voraus. Lade die Seite neu und versuch es noch einmal.“ mit „Gut“. — [Screenshot](belege/bilder/161_after_enter_newer_fhd.png)
- **Beschädigt [V]:** fehlendes `state` oder zerstörte Spielerliste → „Dieser Spielstand geht nicht auf. Fängst du hier neu an, legt ihn das Spiel beiseite.“ mit „Doch nicht“ / „Hier neu anfangen“; der kaputte Stand wird nicht still überschrieben. — [Screenshot](belege/bilder/161_after_enter_missing_state_fhd.png); [zweiter Fall](belege/bilder/161_after_enter_garbled_players_fhd.png)
- **Doppelte Ablage trägt [V]:** Zerstört man nur die localStorage-Kopie (`{kaputt`), lädt das Spiel unauffällig aus der IndexedDB. Erst wenn beide weg sind, kommt die Meldung „geht nicht auf“. — [localStorage kaputt, lädt trotzdem](belege/bilder/163_ls_garbage_after_enter_fhd.png); [beides kaputt](belege/bilder/165_all_garbage_after_enter_fhd.png)
- **Speicher verweigert (privates Fenster / Kontingent) [V]:** Mit `localStorage.setItem` → `QuotaExceededError` und `indexedDB.open` → `SecurityError` startet das Spiel trotzdem; nach wenigen Sekunden steht im Bild „Speichern klappt nicht – Geh noch nicht. Hier kannst du dein Spiel retten.“, und das Pausenmenü öffnet direkt „Spielstand“ mit „Datei mitnehmen“ als Hauptknopf. In der Konsole nur Warnungen, kein Fehler. — [Warnung im Spiel](belege/bilder/167_nostorage_play_fhd.png); [Pausenmenü](belege/bilder/168_nostorage_pause_fhd.png); [saves.ts (UI) Zeile 59, 200–206](src/ui/saves.ts)
- **Weitere Sicherungen [C]:** vor jeder Schleusenöffnung eine nie überschriebene Sicherung („Bevor das Meer sank“), ohne gelungene Sicherung öffnet die Schleuse nicht; `navigator.storage.persist()` wird beim Spielstart erbeten; zwei offene Reiter überschreiben sich nicht. — [README.md Abschnitt „Speichern“](README.md); [main.ts Zeile 96](src/main.ts)
- **UI-28 · Hinweis · [V]+[C] · Datums- und Zahlenformat sind fest auf `de-AT` gesetzt** – daher „1. Jänner 2027“. Für ein deutsches Publikum wäre „Januar“ erwartbar; bei einer Übersetzung muss das Gebietsschema an einer Stelle hängen. — [ui/saves.ts Zeile 21](src/ui/saves.ts); [views.ts Zeile 54](src/ui/views.ts); [facts.ts Zeile 33–34](src/ui/facts.ts)
- **UI-34 · Hinweis · [V] · Die Exportdatei ist unverschlüsseltes, unsigniertes JSON.** Inventar, Leben und Truhen ließen sich im Test per Texteditor setzen und wurden klaglos geladen. Für ein Solo-Spiel unkritisch, für Koop und Steam-Erfolge später relevant. — [Einschleusung im Skript](belege/ui-skripte/lib2.py); [geladener Stand mit 29 Gegenständen](belege/bilder/62_bag_full_fhd.png)

### Inferences
- Für Steam ändert sich der Speicherort (IndexedDB im eingebetteten Browser liegt im Profilordner der Hülle). Steam Cloud braucht echte Dateien; die vorhandene Export-/Importlogik ist dafür die passende Grundlage.
- Ein händischer „Speichern“-Knopf fehlt bewusst (Spielbuch: „Es gibt keinen Knopf dafür“). Die Flasche erscheint aber höchstens einmal pro Minute – wer das Spiel schließen will, hat keine Bestätigung „jetzt ist gespeichert“, außer er geht über „Zum Startbildschirm“.

### Gaps
- Sicherungen „Bevor das Meer sank“ und das Zurückkehren dorthin wurden nicht im Lauf gesehen (keine Schleuse geöffnet).
- Verhalten bei zwei gleichzeitig offenen Reitern nicht nachgestellt.
- Der Start-Eintrag blieb im Fall „beides kaputt“ als belegter Platz mit „Tag 1“ stehen, obwohl nichts Lesbares mehr da war; woher diese Kopfzeile in dem Moment kam, wurde nicht weiter untersucht.

---

## 6. Eingabe: vollständige Tastenbelegung, Konflikte, Bedienbarkeit nur mit Maus oder nur mit Tastatur, Umbelegen, Gamepad

### Takeaway
Die Tastatur- und Mausbedienung ist durchdacht und kollisionsarm (alles über `event.code`, also unabhängig vom Tastaturlayout; Strg/Alt bleiben frei). Nur mit Tastatur lässt sich praktisch alles bedienen. Es gibt aber **kein Umbelegen und kein Gamepad** – beides ist für Steam und erst recht fürs Steam Deck Pflichtprogramm.

### Cited Findings
- **Tastenbelegung im Spiel [C]:** A/D/W/S oder Pfeile = laufen, klettern, tauchen; Leertaste = springen; J = abbauen/zuschlagen, K = bauen/Hilfsmittel; E = benutzen; Umschalt links/rechts oder Doppeltipp A A / D D = ausweichen; 1–9 (auch Ziffernblock) = Platz der Schnellleiste; Q = essen; C = Tasche/Craften (zuletzt offener Reiter), I = Tasche, B = Tasche; M = Karte; F = Vollbild; Esc = Fenster zu bzw. Pause; F3 = Bildrate; R am Bett = zur anderen Zeit schlafen. Maus: links halten = abbauen/schlagen (kurz leicht, lang schwer), rechts = benutzen oder bauen bzw. Hilfsmittel, Rad = Platz wechseln. — [keyboard.ts Zeile 6–17, 60–93](src/ui/keyboard.ts); [index.ts Zeile 229](src/ui/index.ts); [display.ts Zeile 5, 70](src/engine/display.ts)
- **In Tasche/Craften [C]:** Tab = Reiter wechseln; Pfeile = wählen; E/Enter = craften bzw. in die Hand; 1–9 = auf die Leiste legen; Entf/Rück = herunternehmen; G = Liebling; H = anheften; X = Menge; K = Fundort auf den Kompass; O = ordnen; R = suchen; N = nächster Knopf. — [desk.ts (handleKey, ab Zeile 216)](src/ui/desk.ts); [craftPage.ts Zeile 628–646](src/ui/craftPage.ts); [bagPage.ts Zeile 530–538](src/ui/bagPage.ts)
- **Karte, Truhe, Gespräch, Schleuse [C]:** Karte: WASD/Ziehen = verschieben, + − /Rad = Maßstab, Leertaste = zur Figur, 1–6 = Zeichen, E/Enter = setzen, Entf = löschen, P = Wasserstände, Esc/M = zu. Truhe: Tab = Seite, E = umlegen, R = Gleiches einräumen. Gespräch: E/Leertaste/Enter = weiter, 1–9 = Antwort, Pfeile/WASD = Antwort markieren. Schleuse: E = Hauptknopf, 1/2 = Rückfrage. — [chart.ts Zeile 712–737](src/ui/chart.ts); [chest.ts Zeile 253–266](src/ui/chest.ts); [dialog.ts Zeile 16–20, 124–150](src/ui/dialog.ts); [sluice.ts Zeile 102–127](src/ui/sluice.ts)
- **Mehrfachbelegungen (kontextgetrennt, keine echte Kollision gefunden) [C]:** R = suchen (Fenster) / schlafen (Bett) / Gleiches einräumen (Truhe) / neu beginnen (Übungsraum); K = bauen (Welt) / Fundort merken (Fenster); E = benutzen / craften / umlegen / weiter; 1–9 = Leiste / auf Leiste legen / Antwort / Kartenzeichen. — [dieselben Dateien wie oben](src/ui/desk.ts)
- **UI-22 · Hinweis · [V]+[C] · B tut am PC dasselbe wie I** (öffnet die Tasche, schließt sie beim zweiten Druck); ein eigener Bauen-Reiter existiert nur in der Touch-Tasche. Im Test: C → I wechselt zur Tasche, B schließt das Fenster. Fix: B streichen oder auf „Bauteile“ in der Tasche springen lassen. — [desk.ts Zeile 209–213](src/ui/desk.ts); [Protokoll `32_after_b`]((Prüfumgebung)/ui/audit_fhd.json)
- **UI-23 · Hinweis · [C] · Zwei im Spielbuch genannte Tasten gibt es noch nicht:** L (Tauchlicht an/aus) und X außerhalb des Fensters (zweites Hilfsmittel). In `keyboard.ts` kommt weder `KeyL` noch ein Welt-`KeyX` vor. — [SPIELBUCH.md Abschnitt 2](SPIELBUCH.md); [keyboard.ts](src/ui/keyboard.ts)
- **UI-31 · Hinweis · [C]+[V] · F schaltet das Vollbild um** und liegt direkt neben E, R und D. Üblich sind F11 oder Alt+Enter; ein versehentlicher Wechsel mitten im Spiel ist wahrscheinlich. — [keyboard.ts Zeile 82](src/ui/keyboard.ts); [Messung Vollbild nach F](belege/ui-skripte/s12_behaviour.py)
- **UI-24 · Schwäche · [C] · Tasten lassen sich nicht umbelegen, und die Belegung ist über viele Stellen verstreut:** Konstanten in `keyboard.ts`, eigene `code ===`-Abfragen in `desk.ts`, `craftPage.ts`, `bagPage.ts`, `chart.ts`, `chest.ts`, `sluice.ts`, `dialog.ts`, `pause.ts`, `start.ts`; die angezeigten Tastennamen stehen getrennt davon in `oberflaeche.json` (`*.keys.*`, `chart.key`, `prompt.key` …) und teils fest im Code („Esc“, „F“). Das Spielbuch verspricht „jede Taste ist umlegbar“, `CHECKLISTE.md` führt „Tasten selbst belegen (M5)“ als offen. Fix: eine zentrale Tabelle Aktion → Taste → Anzeigename, aus der Abfragen und Schilder lesen. — [keyboard.ts Zeile 6–17](src/ui/keyboard.ts); [oberflaeche.json](content/texte/oberflaeche.json); [pause.ts Zeile 56](src/ui/pause.ts); [CHECKLISTE.md „Bis zum Test zu zweit“](CHECKLISTE.md)
- **UI-25 · Schwäche · [C] · Gamepad ist abgeschaltet und nirgends vorbereitet.** Phaser läuft mit `input: { keyboard: false, mouse: false, touch: false, gamepad: false }`; im ganzen `src/` gibt es keinen Aufruf von `navigator.getGamepads`. `AUFGABEN.md` führt „Gamepad (Mira, Ferdl)“ unter „Vorgemerkt, noch ohne Termin“, `CHECKLISTE.md` unter „Im Feinschliff“. — [engine.ts Zeile 41–42](src/engine/engine.ts); [AUFGABEN.md Zeile 589–592](AUFGABEN.md)
- **Nur Tastatur [V]:** Startbildschirm, Pausenmenü (Tab und Pfeile), Tasche/Craften, Truhe (Tab → Pfeil → E legte im Test einen Stapel um), Karte, Gespräche sind ohne Maus bedienbar. In der Welt zielt das Spiel selbst, sobald Pfeile/J/K benutzt werden (`AUTO_AIM`). — [Truhe per Tastatur](belege/bilder/107_chest_keyboard_move_fhd.png); [keyboard.ts Zeile 17](src/ui/keyboard.ts)
- **Nur Maus [V]+[C]:** Fenster lassen sich über die drei Knöpfe oben rechts öffnen, Craften/Truhe/Karte sind klickbar; laufen und springen gehen nur über Tasten – ein reines Mausspiel ist nicht möglich (für das Genre üblich). — [HUD-Knöpfe](belege/bilder/11_hud_deck.png); [index.ts (input.read)](src/ui/index.ts)
- **Was die DOM-Oberfläche für Controller-Fokus bräuchte [C]:** (1) Gamepad-Abfrage, die dieselben `InputSource`-Felder füllt wie Tastatur und Daumenstick; (2) Tastenschilder aus einer Quelle, damit Glyphen je Eingabegerät wechseln können (heute feste `kbd`-Texte); (3) Zielen per rechtem Stick – die Selbstzielung für Tastaturspieler ist die naheliegende Basis; (4) Bildschirmtastatur für die drei Textfelder (Truhenname, Kartenwort, Suche); (5) Tooltips, die heute nur teilweise auf Fokus reagieren, durchgängig an Fokus binden; (6) sichtbarer Rollhinweis in Listen. Günstig: Pfeilnavigation, Fokusfalle (`keepFocusIn`) und Bestätigen/Abbrechen sind in allen Fenstern schon vorhanden. — [contracts (InputSource) genutzt in index.ts](src/ui/index.ts); [dom.ts](src/ui/dom.ts); [tooltip.ts](src/ui/tooltip.ts)

### Inferences
- Weil alle Fenster bereits vollständig per Tastatur laufen, ist der Weg zum Gamepad kürzer als bei einer mausgebundenen DOM-Oberfläche: Es fehlt die Eingabeschicht, nicht die Navigation.
- Ohne UI-24 (zentrale Tabelle) wird Umbelegen teuer, weil jede der rund zehn Dateien einzeln angefasst werden muss. Das sollte vor dem Gamepad kommen.

### Gaps
- Nicht geprüft: Verhalten auf AZERTY/QWERTZ in der Praxis (aus dem Code folgt Lage-Treue durch `event.code`, die angezeigten Buchstaben bleiben aber QWERTY-Namen).
- Ausweichen per Doppeltipp und die Kampf-Eingaben wurden nur kurz im Übungsraum benutzt, nicht vermessen.

---

## 7. Klang und Rückmeldung aus Sicht der Oberfläche

### Takeaway
Spielereignisse sind dicht vertont (über 60 Ereignisse haben einen Klang, darunter Craften, Einsammeln, Truhe, Bauen, Essen). Reine Oberflächenklänge für Überfahren, Klicken, Fenster auf/zu und für Fehlmeldungen gibt es dagegen nicht. Lautstärke hat vier Regler; beim Fokusverlust verstummt der Ton mit der Pause.

### Cited Findings
- **Vertonte Ereignisse [C]:** Der Klang-Teil hört auf über 60 Spielereignisse, u. a. `itemCrafted`, `itemCollected`, `itemsStored`, `itemsTaken`, `storageOpened`, `tileBuilt`, `tileMined`, `foodEaten`, `fixtureBuilt`, `stationBuilt`, `playerHurt`, `playerBlackedOut`, `playerWokeUp`, `gamePaused`, `gameResumed`. — [src/audio (Ereignisliste per grep)](src/audio/index.ts)
- **Keine eigenen UI-Klänge [C]:** Die Oberfläche kennt nur `sound.radio(...)`, `sound.opening(...)` und `setVolume`; es gibt keinen Aufruf für Überfahren, Klick, Reiterwechsel, Fenster auf/zu oder Ablehnung („Dafür fehlt dir etwas.“). `commandRejected` und `tileTurnBlocked` erzeugen nur Text über der Figur. — [contracts/modules.ts Zeile 111–133](src/contracts/modules.ts); [index.ts (commandRejected-Behandlung)](src/ui/index.ts)
- **Regler [V]:** Gesamt 70 %, Geräusche 100 %, Funk 100 %, Musik 80 % als Ausgangswerte; beim Verstellen erklingt laut Vertrag eine kurze Probe; die Stellung merkt sich das Gerät. — [Screenshot](belege/bilder/21_pause_settings_deck.png); [contracts/modules.ts Zeile 112–115](src/contracts/modules.ts)
- **Stumm bei Pause/Fokusverlust [C]:** Der Klang-Teil hört auf `gamePaused`/`gameResumed`; fällt die Lautheit auf 0, wird der `AudioContext` nach dem Ausblenden angehalten. Beim Fokusverlust hält die Sitzung an (gemessen: Uhr steht). — [audio/index.ts Zeile 222–223](src/audio/index.ts); [Messung Fokusverlust](belege/ui-skripte/s12_behaviour.py)
- **UI-27 · Hinweis · [V] · Beim ersten Aufruf ist der Startbildschirm stumm, bis eine Taste oder ein Klick kommt**; der Browser meldet „The AudioContext was not allowed to start“. In einer Steam-Hülle lässt sich das per Autoplay-Freigabe abstellen. — [Konsolenausgabe im Lauf ohne Autoplay-Flag](belege/ui-skripte/s17_nowebgl.py)
- **Musik [C]:** Titelmusik am Startbildschirm (`mountTitleMusic`), im Spiel Stücke je Tageszeit/Ort; „Musik aus“ ist im Klang-Teil fertig, in der Oberfläche nicht angebunden (UI-08). — [main.ts Zeile 85](src/main.ts); [audio/volume.ts](src/audio/volume.ts)
- **Sichtbare Rückmeldung [V]:** Knöpfe haben einen `down`-Zustand, Chips „hüpfen“ beim Zuwachs, Ablehnungen stehen dort, wo man hinschaut (im Fenster unter dem Knopf, in der Welt über der Figur). — [Grund über der Figur](belege/bilder/86_chest_open_fhd.png); [dom.ts onTap](src/ui/dom.ts)

### Inferences
- Das Fehlen von Klick-/Fensterklängen ist bei diesem ruhigen Stil vertretbar, aber ein leiser Ton für „geht nicht“ fehlt spürbar, weil Ablehnungen sonst nur gelesen werden können.

### Gaps
- Gehört wurde nichts (Headless mit `--mute-audio`). Übergänge zwischen Musikstücken, Lautheit und die „kurze Probe“ beim Regler sind nur aus Code und Vertrag belegt.

---

## 8. Robustheit: Fehlerbehandlung, fehlendes WebGL, Ladeanzeige, Ladezeit, Paketgröße, Speicher, niedrige Bildraten

### Takeaway
Im Normalbetrieb lief alles fehlerfrei, auch ohne WebGL. Die Lücke liegt im Ausnahmefall: Es gibt keinen globalen Fehlerfänger und keinen Absturzbildschirm – ein unerwarteter Laufzeitfehler ließe das Spiel stumm stehen.

### Cited Findings
- **Fehlerfrei im Test [V]:** In allen Läufen (über 25 Sitzungen, 8 Fenstergrößen) 0 JavaScript-Fehler, 0 fehlgeschlagene Requests; einzige Konsolenmeldungen: Treiberhinweis „GPU stall due to ReadPixels“ (Software-GL), die AudioContext-Warnung und die gewollten Warnungen bei verweigertem Speicher. — [Sweep-Protokolle]((Prüfumgebung)/ui/sweep_fhd.log); [Protokoll 1280×800]((Prüfumgebung)/ui/sweep_deck.log)
- **UI-26 · Schwäche · [C] · Kein globaler Fehlerfänger, kein Absturzbildschirm, keine Behandlung von `webglcontextlost`.** Im ganzen `src/` gibt es weder `window.onerror` noch `unhandledrejection`; Fehlerbehandlung existiert nur punktuell (Speichern, Maler-Worker, Eröffnungsfilm, Bild laden). Fix: ein Fänger, der einen Hinweisbildschirm mit „Spielstand als Datei mitnehmen“ und „Neu laden“ zeigt. — [grep-Ergebnis: einzige `error`-Listener](src/engine/landscape/painter.ts); [intro.ts Zeile 67](src/ui/intro.ts); [main.ts (kein Fänger)](src/main.ts)
- **Ohne WebGL [V]:** Mit `--disable-gpu --disable-3d-apis` (WebGL nachweislich aus) startet das Spiel über den Canvas-Weg (`Phaser.AUTO`), Eröffnung und Spiel laufen, das Bild sieht gleich aus. — [Screenshot](belege/bilder/182_nowebgl_play.png); [engine.ts Zeile 34](src/engine/engine.ts)
- **Ladeanzeige [V]+[C]:** Blasen und ein Satz; sichtbar erst, wenn das Warten spürbar wird (rund 800 ms), Tasten, die eine Welt brauchen, werden so lange geschluckt. — [Screenshot](belege/bilder/02_after_enter_1500ms_fhd.png); [loading.ts Zeile 17–27](src/ui/loading.ts)
- **UI-35 · Hinweis · [V] · Paketgröße:** `dist/` 2,8 MB in 5 Dateien: `index-*.js` 2 556 kB (gzip 775 kB), `painter.worker` 188 kB, `render.worker` 84 kB, `film.worker` 83 kB, `index.html` 0,7 kB. Keine Bild-, Ton- oder Schriftdateien – Grafik, Klang und Pixelschrift entstehen zur Laufzeit. Einzige Build-Warnung: Chunk größer als 2000 kB. — [Build-Ausgabe (nachvollziehbar mit `npx vite build`)]((Prüfumgebung)/ui/build/dist/index.html); [vite.config.ts](vite.config.ts)
- **Ladezeiten lokal [V]:** Startbildschirm mit Spielständen 0,11 s nach dem Laden (DOMContentLoaded 287 ms); neues Spiel bis „Welt sichtbar“ 3,9 s (Software-GL, 2 Kerne). — [Messskript](belege/ui-skripte/s16_perf.py)
- **Bildzeiten (nur Software-GL!) [V]:** 1920×1080: im Mittel 32–39 ms pro Bild (rund 24–33 fps laut F3-Anzeige), 95 %-Wert 33–50 ms, längstes Bild 117 ms (beim Öffnen der Karte); bei 1024×600 zeigte F3 60 fps. — [Messskript mit Ausgabe](belege/ui-skripte/s16_perf.py); [F3-Anzeige im Bild](belege/bilder/119_desk_resize1024x600.png)
- **Speicher über rund 2,5 Minuten [V]:** JS-Heap 222 MB nach dem Start, Anstieg auf 290 MB beim Durchschwimmen, danach Rückgang auf rund 250 MB – kein stetiges Wachstum. DOM-Knoten der Oberfläche 1112, nach erstem Öffnen von Tasche und Karte 1375, danach gleichbleibend. — [Messskript](belege/ui-skripte/s16_perf.py)
- **Feste Rechenschritte [C]:** Die Simulation läuft in festen Schritten (`STEP_SECONDS`), die Darstellung getrennt; Eingaben zählen mindestens 80 ms, damit ein kurzer Tipp zwischen zwei Bildern nicht verloren geht. — [actions.ts Zeile 7–11](src/ui/actions.ts); [README.md „Wie läuft ein Schritt?“](README.md)
- **Pro Bild viele DOM-Zugriffe [C]:** `refresh()` ruft je Bild rund 30 Aktualisierungen auf, mehrere davon lesen `getBoundingClientRect`. Im Test ohne Auffälligkeit, bei schwachen Geräten ein möglicher Kostenpunkt. — [index.ts (Funktion `refresh`)](src/ui/index.ts)
- **Browser-Voraussetzungen [C]:** Build-Ziel ES2023; Eröffnung braucht `OffscreenCanvas` (sonst entfällt sie); Esc-Sperre im Vollbild nur, wo `navigator.keyboard.lock` existiert; Node ≥ 22.12 zum Bauen. — [vite.config.ts](vite.config.ts); [intro.ts Zeile 45](src/ui/intro.ts); [package.json](package.json)

### Inferences
- 250–290 MB Heap sind für ein 2D-Spiel spürbar, aber stabil; sie stammen vermutlich aus den zur Laufzeit gemalten Landschaftsblöcken. Mit der geplanten Weltgröße (1248 × 330 Felder) sollte das auf echter Hardware nachgemessen werden.
- Weil nichts als Datei vorliegt, ist die Erstladung klein (rund 870 kB übertragen), die Rechenlast beim Start dafür höher.

### Gaps
- Keine Messung auf echter Grafikhardware, auf dem Steam Deck, in Firefox oder Safari.
- Verhalten bei sehr niedrigen Bildraten (unter 15 fps) und beim Verlust des WebGL-Kontexts nicht nachgestellt.
- `oxlint` wurde nicht ausgeführt (nicht im Auftrag genannt).

---

## 9. Code-Qualität der Oberfläche

### Takeaway
Der UI-Code ist sauber geschnitten, durchgehend kommentiert und frei von TODO/FIXME. Texte liegen fast vollständig in `oberflaeche.json`. Schwachpunkte sind strukturell: kein automatischer Test der DOM-Fenster, sehr viele feste Pixelwerte im CSS, verstreute Tastenabfragen und ein Rest Touch-Code, der laut Checkliste gar nicht mehr gewollt ist.

### Cited Findings
- **Umfang [V]:** `src/ui/` enthält 93 Module und 48 Testdateien (plus `opening/`), zusammen mit 6 CSS-Dateien rund 19 600 Zeilen; CSS allein 1655 Zeilen. Gebaut wird ohne Framework über kleine Helfer (`el`, `button`, `onTap`, `setText`, `keepFocusIn`). — [dom.ts](src/ui/dom.ts); [Verzeichnis](src/ui/index.ts)
- **Gemeinsame Bausteine statt Kopien [C]:** ein Tooltip für alles, ein `onTap` für Maus/Finger/Tastatur, eine Fokusfalle, ein Rahmenstil (`.framed`), Tasche und Craften teilen `Page`/`PageTools`, Truhe nutzt denselben Fensterstil (`side desk chest`). — [tooltip.ts](src/ui/tooltip.ts); [desk.ts Zeile 113–124](src/ui/desk.ts); [ui.css Zeile 75–78](src/ui/ui.css)
- **Keine TODO/FIXME/HACK-Kommentare [V]:** Suche über `src/` und `content/` ohne Treffer; kein `alert`/`confirm`/`prompt`; `console.warn/error` nur an 12 Stellen für Speicher-, Schrift- und Worker-Fehler. — [saves.ts (engine) Zeile 121–144](src/engine/saves.ts)
- **Texte im Code [V]:** Sichtbare deutsche Sätze stehen bis auf Ausnahmen in `content/texte/`. Fest im Code: Tastennamen „Esc“ und „F“, die Bildraten-Anzeige („fps · max … ms“), Fehlermeldungen in `throw new Error(...)`. — [pause.ts Zeile 56](src/ui/pause.ts); [fullscreen.ts Zeile 20](src/ui/fullscreen.ts); [display.ts Zeile 65](src/engine/display.ts)
- **UI-30 · Hinweis · [C] · Grammatik je Gegenstand liegt in der UI-Textdatei:** `hotbar.noneOf` hat Einträge für zehn Gegenstands-IDs („Keine/Keines in der Tasche.“); neue Bauteile fallen auf „Keiner in der Tasche.“ zurück. Sätze werden außerdem an mehreren Stellen aus Teilen zusammengesetzt (`${words.stage} ${stage}, ${words.day} ${day}`). Für eine spätere Übersetzung ist das ein Risiko. — [oberflaeche.json `hotbar.noneOf`](content/texte/oberflaeche.json); [ui/saves.ts Zeile 121–126, 170](src/ui/saves.ts)
- **CSS [V]:** 1203 feste `px`-Angaben gegenüber 746 Variablen-Verwendungen; Umbrüche an festen Breiten (1200, 1340, 1500, 1700, 1899 px) und Höhen (700, 800, 900 px). Stapelreihenfolge fast ganz über die DOM-Reihenfolge, nur 5 `z-index`-Angaben – dadurch keine Stapelkonflikte gefunden. — [pc.css Zeile 196–210](src/ui/pc.css); [desk.css](src/ui/desk.css)
- **UI-32 · Hinweis · [V] · 47 von 93 UI-Modulen haben keine eigene Testdatei** – darunter alle großen DOM-Fenster (`bag`, `bagPage`, `craftPage`, `desk`, `chart`, `chest`, `dialog`, `hotbar`, `hud`, `pause`, `saves`, `start`, `sluice`, `radio`). Getestet ist die Logik dahinter (`views`, `recipes`, `slots`, `lessons` …). In `package.json` gibt es weder jsdom noch Playwright; ein Browserskript liegt separat unter `tests/prototyp_browser.py`. Die drei Fehler aus Abschnitt 1 sind genau von der Art, die nur ein Bildschirmtest findet. — [package.json](package.json); [tests/](tests/prototyp-testanleitung.md)
- **UI-33 · Hinweis · [C] · Touch-Steuerung steckt noch im Code, obwohl die Checkliste sie ausschließt.** `touch.ts`, `stick.ts`, `rotate.ts`, die Touch-Tasche (`bag.ts`) und `data-controls="touch"`-Regeln werden mitgebaut; `CHECKLISTE.md` nennt unter „Mit Absicht nicht“ ausdrücklich „Handysteuerung“. Für den PC-Bau toter Pfad. — [index.ts (useTouch, createStick, createActionPad)](src/ui/index.ts); [CHECKLISTE.md letzte Zeile](CHECKLISTE.md)
- **Barrierefreiheit im Markup [V]+[C]:** `button()` setzt immer `aria-label`; Rollen für Dialog, Reiter, Auswahlgruppen, `role="status"`/`alert`, `aria-live` im Gespräch, ein unsichtbarer Volltext für Funksprüche (`p.spoken`); im Test kein Knopf ohne Namen (die vier Regler sind per `<label for>` benannt). — [dom.ts Zeile 17–22](src/ui/dom.ts); [Messdaten `unnamed`]((Prüfumgebung)/ui/audit_fhd.json)

### Inferences
- Die Architektur („Anzeige liest nur den Zustand, Eingaben sind für alle Geräte dieselben“) trägt Gamepad und Umbelegen gut – sobald die Tastentabelle zentral liegt.
- Ein kleiner Bildschirmtest (drei Auflösungen, fünf Fenster, Prüfung auf `scrollWidth > clientWidth` und Überdeckungen) hätte UI-01 bis UI-03 gefangen; die Skripte aus dieser Prüfung lassen sich dafür verwenden.

### Gaps
- Toter Code wurde nicht werkzeuggestützt gesucht (kein `knip`/`ts-prune`), nur der Touch-Pfad ist aufgefallen.
- Die Git-Geschichte stand nicht zur Verfügung (flacher Klon), daher keine Aussage, ob der Musikschalter je in `main` war.

---

## 10. Welche UI-Punkte in CHECKLISTE.md und AUFGABEN.md sind offen, und welche sind falsch markiert?

### Takeaway
Die abgehakten UI-Punkte, die sich im Lauf prüfen ließen, stimmen. Zwei Abweichungen: Ein offener Punkt ist im Bau schon weitgehend da (Figur, Ausrüstung, „Brauchst du für“, Sortieren), und ein offener Punkt hat bereits ein Sollbild und die halbe Umsetzung (Musik aus).

### Cited Findings
- **Abgehakt und im Lauf bestätigt [V]:** „Pause bei Esc … und beim Verlust des Fokus“; „Beim Tippen ins Suchfeld bewegt sich die Figur nicht“; „Drei Spielstände, von selbst speichern … Export und Import“; „Craften mit Gruppen, Suche, Lieblingen, fehlenden Mengen, mehreren auf einmal“; „Der Grund steht dort, wo man hinschaut“; „Tasche als Fenster, Schnellleiste … mit Zahlen“; „Gespräche und Funk nachlesen“; „Ich stecke fest“; „Karte mit … eigenen Zeichen“; „Größe der Anzeige: klein, normal, groß“; „Truhe allein: aufstellen, füllen, Gleiches einräumen, Name und Farbe, im Hafen daraus craften“. — [CHECKLISTE.md](CHECKLISTE.md); [Craften aus Truhe („Tasche 40, … 3“)](belege/bilder/s05_craft_uw.png); [Truhe](belege/bilder/105_chest_name_special_chars_fhd.png)
- **UI-36 · Hinweis · [V] · Offen markiert, im Bau aber sichtbar vorhanden:** „Figur und Ausrüstung in der Tasche, ‚Gebraucht für‘, Sortieren (M22, M23)“ – die Tasche zeigt die Figur mit vier Plätzen (Kopf, Schultern, Luft, Licht), „100 Leben / 45 s Luft“, Sortierung Gruppe/Neu/Name/Menge mit Taste O; das Sollbild zeigt zusätzlich „Brauchst du für“. Vermutlich fehlt nur ein Rest aus M23 (große Figur mit Kleidung). — [Istbild](belege/bilder/62_bag_full_fhd.png); [Sollbild](docs/bilder/m22-tasche-craften/tasche-anfang-1366.webp); [CHECKLISTE.md „Tasche und Craften“](CHECKLISTE.md)
- **Offen, mit Sollbild und halber Umsetzung [V]+[C]:** „‚Musik aus‘ neben dem Regler (M17)“ – siehe UI-08. — [Sollbild](docs/bilder/m17-schalter/aus-1366.webp); [CHECKLISTE.md](CHECKLISTE.md)
- **Offen und im Bau tatsächlich nicht vorhanden [C]+[V]:** sechs Kleidungsplätze (gebaut: vier), künftige Wasserlinie samt Schalter, Becken in Minute 5–8, „Tasten selbst belegen“, alle Koop-Anzeigen, Skizzenbuch/Lexikon, „Was bisher geschah“, Statistik und kleine Erfolge, Schriftgröße/Kontrast/Farben, „Wackeln und Blitze aus“, Untertitel für Geräusche, „Weiterschlagen durch Halten“, Gamepad, englische Fassung. — [CHECKLISTE.md](CHECKLISTE.md); [Tasche mit vier Plätzen](belege/bilder/62_bag_full_fhd.png)
- **AUFGABEN.md [C]:** Die Datei führt keine Haken je Aufgabe (der Stand steckt in den PRs). UI-Aufgaben der laufenden Runde 5b: M15, M16, M17, M19, M21, M22, M23, M24, M25; ohne Termin vorgemerkt: „Gamepad (Mira, Ferdl)“. M5 („Tasten selbst belegen“) hängt am Koop-Schritt. — [AUFGABEN.md Zeile 5–15, 395–475, 589–592](AUFGABEN.md)
- **Widerspruch zwischen Papier und Bau [C]:** Das Spielbuch nennt fünf Tonregler und „leise Nacht“, gebaut sind vier Regler; es nennt L (Tauchlicht) und „jede Taste ist umlegbar“, beides fehlt. — [SPIELBUCH.md Abschnitt 2 und 17](SPIELBUCH.md); [volume.ts Zeile 9](src/ui/volume.ts)

### Inferences
- Die Checkliste ist verlässlich genug, um danach zu planen; die zwei Abweichungen sind Pflegefehler, keine versteckten Lücken.
- „Tasten selbst belegen“ ist an den Koop-Schritt gebunden, wird aber für eine Solo-Veröffentlichung auf Steam ebenso gebraucht – die Zuordnung sollte überdacht werden.

### Gaps
- Nicht jeder abgehakte Punkt wurde nachgestellt (Kampf-Feinheiten, Bauvorschau mit Halten, Boss-Balken, Schlafen).

---

## 11. „Alles Übrige“: Was ein fertiges Spiel dieser Art üblicherweise hat

### Takeaway
Von 24 üblichen Bausteinen sind 11 vorhanden, 6 teilweise, 7 fehlen (davon 5 bereits eingeplant). Die größten Lücken für Steam: Tastenbelegung, Gamepad, Einstellungen/Credits/Version/Beenden am Titel, Sprachwahl, Erfolge.

### Cited Findings

| Baustein | Stand | Beleg |
|---|---|---|
| Titelbildschirm | **vorhanden** | [Screenshot](belege/bilder/01_start_fhd.png) |
| Spielstände (3 Plätze) | **vorhanden** | [Screenshot](belege/bilder/60_start_with_save_fhd.png) |
| Autosave mit Anzeige | **vorhanden** | [savedsign.ts](src/ui/savedsign.ts) |
| Pausenmenü | **vorhanden** (nicht im Gespräch, UI-05) | [Screenshot](belege/bilder/40_chart_fhd.png) |
| Schwierigkeit | **vorhanden** (3 Stufen, jederzeit; nicht bei Spielbeginn wählbar) | [Screenshot](belege/bilder/21_pause_settings_deck.png) |
| Tutorial | **vorhanden** (Tastenhinweise bei Zögern) | [lessons.ts](src/ui/lessons.ts) |
| Karte | **vorhanden** (zeichnet sich selbst, 6 Zeichen, Wasserstände) | [Screenshot](belege/bilder/40_chart_deck.png) |
| Aufgabenliste + Kompass | **vorhanden** | [Screenshot](belege/bilder/77_6s_later_fhd.png) |
| Meldungen | **vorhanden** (Funde, Gründe, Gespeichert) | [Screenshot](belege/bilder/90c_after_e_fhd.png) |
| Ladezustand | **vorhanden** | [Screenshot](belege/bilder/02_after_enter_1500ms_fhd.png) |
| Rückfrage vor Löschen / Neu anfangen / Import | **vorhanden** | [Screenshot](belege/bilder/155_start_over_ask_fhd.png) |
| Einstellungen | **teilweise** (Schwierigkeit, 4 Regler, Größe, Vollbild; nur im Spiel, nicht am Titel) | [Screenshot](belege/bilder/21_pause_settings_deck.png) |
| Barrierefreiheit | **teilweise** (Anzeigegröße, OS-Bewegungsreduktion, ARIA, Tastaturbedienung; Rest geplant) | [CHECKLISTE.md](CHECKLISTE.md) |
| Fotosensibilität | **teilweise** (Wackeln folgt der Systemeinstellung; kein Schalter, kein Warnhinweis) | [FightLayer.ts Zeile 121](src/engine/fight/FightLayer.ts) |
| Fenster/Vollbild | **teilweise** (F und Knopf; keine Auflösungs-/V-Sync-Wahl, Mindestgröße nicht erzwungen) | [fullscreen.ts](src/ui/fullscreen.ts) |
| Fehlerzustände | **teilweise** (Speicherfehler vorbildlich; kein Absturzbildschirm, UI-26) | [Screenshot](belege/bilder/168_nostorage_pause_fhd.png) |
| Lexikon/Tagebuch | **teilweise** („Nachlesen“ für Gespräche und Funk; Skizzenbuch geplant) | [CHECKLISTE.md „Mit dem Leben im Hafen“](CHECKLISTE.md) |
| Tastenbelegung ändern | **fehlt, geplant** (M5) | [CHECKLISTE.md](CHECKLISTE.md) |
| Gamepad | **fehlt, geplant** (ohne Termin) | [engine.ts Zeile 42](src/engine/engine.ts) |
| Sprachwahl | **fehlt, geplant** (Englisch erst nach Fertigstellung) | [CHECKLISTE.md „Wenn das Spiel fertig ist“](CHECKLISTE.md) |
| Erfolge | **fehlt, geplant** (klein, im Skizzenbuch, ohne Meldung) | [SPIELBUCH.md „Statistik und kleine Erfolge“](SPIELBUCH.md) |
| Statistik | **fehlt, geplant** | [SPIELBUCH.md](SPIELBUCH.md) |
| Credits / Versionsnummer | **fehlt** (nicht geplant gefunden) | [start.ts Zeile 49](src/ui/start.ts) |
| Spiel beenden / Rückfrage beim Beenden | **fehlt** (im Browser unnötig, in einer Steam-Hülle nötig; „Zum Startbildschirm“ speichert ohne Rückfrage) | [Screenshot](belege/bilder/150_saves_rest_fhd.png) |

- **Figur-Erstellung [C]:** im Bau nicht vorhanden; das Spielbuch plant sie in Abschnitt 26 („Die eigene Figur“), `AUFGABEN.md` als M6 im Koop-Schritt. — [SPIELBUCH.md Abschnitt 26](SPIELBUCH.md); [AUFGABEN.md (M6)](AUFGABEN.md)
- **Übungsraum [V]:** `?kampf` öffnet einen Raum mit sechs Lagen (Alt+1–6), R neu, N Nacht; nach dem Kampf steht eine Auswertung (Dauer, Treffer, Fehlschläge, kassierte Treffer, benutzte Waffen) im Bild. Ein Entwicklerwerkzeug, kein Menüpunkt für Spieler. — [Screenshot mit Auswertung](belege/bilder/148_later_deck.png); [README.md „Übungsraum“](README.md)
- **„Ich stecke fest“ [V]+[C]:** klein unter den Bereichen im Pausenmenü, mit Erklärung „Bringt dich ein Stück zurück.“; gesperrt mit Grund, solange ein Tier jagt, ein Gespräch läuft oder es eben erst benutzt wurde. — [Screenshot](belege/bilder/40_chart_fhd.png); [stuck.ts Zeile 10–14](src/ui/stuck.ts)
- **Bildraten-Anzeige [V]:** F3 zeigt „31 fps · max 33 ms · 1920 × 1080“ unten links, merkt sich die Wahl. — [Messung](belege/ui-skripte/s12_behaviour.py); [display.ts](src/engine/display.ts)

### Inferences
- Reihenfolge nach Nutzen für eine Steam-Seite: (1) UI-01 bis UI-03 beheben und Mindestfenstergröße festlegen, (2) Einstellungen, Version, Credits, Beenden an den Titel, (3) Esc im Gespräch, (4) zentrale Tastentabelle → Umbelegen → Gamepad, (5) globaler Fehlerfänger, (6) Textschrift bündeln, (7) Komfortschalter (Wackeln/Blitze, Musik aus, Zahl an der Kerze), (8) Erfolge/Statistik und Sprachwahl wie geplant.
- Die bewusst ausgeschlossenen Dinge (Hunger, Haltbarkeit, begrenzte Tasche, Schadenszahlen, Zoom) sind Designentscheidungen und keine Lücken.

### Gaps
- Anforderungen einer konkreten Steam-Hülle (Electron, Tauri o. Ä.), Steam Cloud, Steam Input und die Deck-Verifizierung wurden hier nicht recherchiert; das liegt bei den Web-Rechercheuren.
- Nicht gesehen und deshalb ohne Urteil: Schleusenfenster, Boss-Balken, Schlafansicht, Funkfenster mit Frequenzskala, Koop.
