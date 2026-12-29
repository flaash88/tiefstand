# Tiefstand

Browserspiel: Du senkst das Meer Stufe für Stufe ab und kletterst morgen durch das Riff, in dem du gestern getaucht bist.

**Spielen:** https://flaash88.github.io/tiefstand/ (immer der Stand von `main`)

Was das Spiel ist, steht in [KONZEPT.md](KONZEPT.md), die Geschichte in [STORY.md](STORY.md) (Achtung, Spoiler), wer was baut in [AUFGABEN.md](AUFGABEN.md), wie wir arbeiten in [AGENTS.md](AGENTS.md).

## Entwickeln

Braucht Node 22.12 oder neuer.

| Befehl | Zweck |
|---|---|
| `npm ci` | Abhängigkeiten installieren |
| `npm run dev` | Spiel lokal starten |
| `npm run build` | Typen prüfen und nach `dist/` bauen |
| `npm run lint` | Regeln prüfen |
| `npm test` | Tests ausführen |

## Aufbau

| Ordner | Inhalt |
|---|---|
| `src/contracts/` | Gemeinsame Typen und Ereignisse. Alle anderen Teile reden nur darüber miteinander. |
| `src/core/` | Spiellogik ohne Browser, als Simulation in festen Schritten |
| `src/engine/` | Darstellung mit Phaser, Laden der Inhalte |
| `src/ui/`, `src/art/`, `src/audio/` | Bedienung, Grafik, Klang |
| `content/` | Alle Inhalte als Daten, Formate in [content/README.md](content/README.md) |

## Wo dockt was an?

`src/main.ts` startet das Spiel und verbindet die Teile. Wer einen Teil baut, ersetzt nur die Datei in seinem Ordner:

| Teil | Datei | Vertrag |
|---|---|---|
| Steuerung, Anzeige, Funkgerät | `src/ui/index.ts` | `MountUi` in `contracts/modules.ts` |
| Klang | `src/audio/index.ts` | `MountAudio` in `contracts/modules.ts` |
| Grafik | `src/art/index.ts` | `ArtProvider` in `contracts/art.ts` |
| Inhalte | `content/` | `contracts/content.ts` |

UI und Klang bekommen einen `GameHandle` (`contracts/game.ts`): Zustand lesen, auf Ereignisse hören, Befehle geben.
Befehle wirken im nächsten Rechenschritt. Geht einer nicht, kommt das Ereignis `commandRejected` mit dem Grund.
Für die Maus meldet die UI in `InputSource.pointer` nur, wo der Zeiger steht. Die Engine macht daraus den Zielpunkt in der
Welt. Verlässt der Zeiger das Fenster (`pointerleave`), meldet die UI `null`, sonst bliebe das Ziel am Rand hängen.
Liegt unter dem Zielpunkt etwas Benutzbares, steht es als `aimedObject` in `focusOf`.
Was in einem Gespräch gerade zur Wahl steht, liefert `visibleChoices` in `src/core/dialogs.ts`.

Mit `npm run dev` liegt das laufende Spiel als `session` in der Browserkonsole. So lässt sich alles ausprobieren, wofür
es noch keine Knöpfe gibt, zum Beispiel `session.dispatch({ type: "craft", recipe: "ladder" })`. Solange die Konsole den
Fokus hat, steht das Spiel. Der Befehl wirkt nach dem Klick zurück ins Spiel.

## Wie läuft ein Schritt?

`createSimulation(content)` in `src/core/simulation.ts` enthält die Regeln und merkt sich nichts:

```
step(Zustand, { Eingaben und Befehle mit Spieler-ID }) → { neuer Zustand, Ereignisse }
```

- **Reihenfolge:** Befehle, dann ein Spieler nach dem anderen (`players.ts`), Wasser (`water.ts`), Bündel (`bundles.ts`), Wesen (`actors.ts`), Uhr (`clock.ts`), zuletzt Quests, Gespräche und Funk (`story.ts`).
- **Allein** treibt `src/core/soloSession.ts` die Simulation im Browser an.
- **Im Koop** (F5) läuft dieselbe Simulation auf dem Server.
- **Wasser:** Das Meer ergibt sich aus dem Pegel und der Verbindung zum linken oder rechten Kartenrand. Nur Restseen
  stehen Feld für Feld im Zustand. Wer Kacheln ändert, nimmt `changeTiles` aus `water.ts`, sonst merkt das Wasser nichts.
  Welche Restseen dicht sind, rechnet `settle` in `basins.ts`, und zwar nur für die, an denen sich gerade etwas ändert.
- **Schwall und Regen:** Bricht ein Becken auf, verteilt `spill` in `water.ts` sein Wasser nach unten. Was keinen Halt findet,
  liegt drei Sekunden in `water.spills`. Den früheren Stand merkt sich `water.drained`, `fillWithRain` füllt bis dorthin auf.
- **Fest ist nicht dicht:** Ob eine Kachel die Figur aufhält, sagt `isSolid`, ob sie Wasser aufhält, `holdsWater`.
- **Geschützte Orte** stehen als `zones` in der Karte (`zones.ts`), die Salzschicht als `saltY` (`salt.ts`). Ob ein Raum dicht und
  seine Luft frisch ist, beantwortet `airAt` in `rooms.ts`.
- **Zufall** kommt nur aus `randomAt(Zustand, Zweck)` in `random.ts`. Bilder und Klänge dürfen weiter würfeln, wie sie wollen.
- **Wer Kacheln von Hand ändert,** gibt den Tag mit (`TileChange.day`). Daran hängen Nachwachsen und die Frage, was gebaut ist.
- **Funde und Kosten:** Wer etwas findet, bekommt es über `gather`, bezahlt wird mit `useUp`, beide in `bundles.ts`. Sonst weiß
  das Spiel nicht, was bei einer Ohnmacht liegen bleibt.
- **Neue Regeln** dürfen nichts außerhalb von `GameState` ablegen, sonst laufen Spielstand und Koop auseinander.

## Karte

- **Feste Koordinaten:** Das Riff behält seine für immer. Was links davon oder darüber dazukommt, zählt negativ. Wo die Welt
  beginnt, sagen `left` und `top`, `width` und `height` sind ihre rechte und untere Kante. Wer Felder durchnummeriert, nimmt
  `indexOf` und `tileOf` der Welt. Wer sehr viele auf einmal braucht, nimmt `solids()`, `tight()` oder `sea()`.
- **Abschnitte:** Jede Datei in `content/karten/` ist einer und zählt ab ihrer eigenen Ecke. Mit `x` und `y` sagt sie, wo sie in
  der Welt liegt. Ein neuer kommt in `MORE_SECTIONS` in `src/engine/content.ts`, `joinSections` (`src/core/sections.ts`) setzt alle
  zusammen und meldet Lücken, Überschneidungen und doppelte Kennungen. Darüber sind 30 Reihen Himmel.
- **Das Meer muss überall hinkommen:** Es füllt sich vom linken und rechten Rand der ganzen Welt. Trennt eine Insel zwei Abschnitte,
  braucht es unter ihr einen offenen Gang, und zwar tiefer als die letzte Schleuse. Sonst ist es dahinter trocken, oder dort bleibt
  nach dem Absenken ein See stehen. Ein Test in `testWorld.test.ts` prüft, ob an der Oberfläche überall Wasser ist.
- **Übungsraum:** `?kampf` hinter der Adresse öffnet einen kleinen Raum mit sechs Kämpfen gegen die Gestrandeten. Alt und 1 bis 6
  wählt den Kampf, R beginnt ihn neu, N macht Nacht. Nach jedem Kampf steht oben, wie lange er gedauert hat, wie oft man
  getroffen wurde und was man benutzt hat. Er fängt bei jedem Öffnen neu an und berührt keinen Spielstand. Solange `content/`
  noch keine Kampfwerte hat, kommen sie aus `src/engine/practice/raum.json`.
- **Testkarte:** `?testkarte` hinter der Adresse zeigt das Riff in einer Welt, so groß wie die fertige: 1248 × 330 Felder. Die
  Schleuse kostet dort nichts. Sie fängt bei jedem Öffnen neu an. Die Sicherungen vor der Schleuse gelten bis dahin, die echten
  Spielstände bleiben unberührt.

## Speichern

- **Wann:** alle 10 Sekunden, wenn sich etwas getan hat, und immer, wenn man das Spiel verlässt (`src/engine/presence.ts`).
  Solange niemand am Spiel sitzt, steht es. Eine selbst eingelegte Pause (`setPaused`) bleibt davon unberührt.
- **Wo:** in der IndexedDB `tiefstand`, gepackt, mit einem kleinen Kopf je Stand für die Liste (`src/engine/saveStore.ts`).
  Der laufende Stand liegt zusätzlich ungepackt im `localStorage`, weil nur der sofort schreibt, wenn der Reiter zugeht:
  `tiefstand.spielstand` für Platz 1, dahinter `.2` und `.3`. Beim nächsten Start zählt der jüngere von beiden.
- **Drei Plätze:** `SaveSlots` (`contracts/modules.ts`) listet, öffnet und löscht sie, `src/engine/saves.ts` steckt dahinter.
  Der Stand aus der Zeit davor wird samt Sicherungen Platz 1.
- **Startbildschirm:** Exportiert `src/ui/index.ts` ein `mountStart`, steht er vor dem Spiel. Bei `null` geht es gleich ins
  zuletzt gespielte Spiel. Lädt sich die Seite selbst neu, geht es ohne ihn weiter (`src/engine/resume.ts`).
- **Bevor das Meer sank:** Vor jeder Schleusenöffnung entsteht eine Sicherung, die nie überschrieben wird. Bis sie liegt, steht
  das Spiel für ein paar Bilder. **Ohne Sicherung öffnet die Schleuse nicht**, dann kommt `commandRejected` mit `notStored`.
- **Was sich nicht laden lässt:** `play` nennt den Grund und lässt den Stand liegen. Erst wer dort neu anfängt, legt ihn beiseite.
  Klappt das Speichern nirgends, kommt einmal `saveFailed`.
- **Zwei Reiter:** Wer zurückkommt, übernimmt, was im anderen gespielt wurde. Die Datenbank nimmt einen Stand nur an, wenn der
  Reiter den kennt, den er ersetzt. Ein geleerter Platz hinterlässt dort einen Vermerk, damit ein offener Reiter ihn nicht wieder füllt.
- **Bild vom Hafen:** entsteht höchstens einmal in der Minute beim Speichern, wenn der Hafen gerade ganz zu sehen ist.
- **Umziehen, zurückkehren, neu anfangen:** Die UI bekommt dafür `SaveControls`. In der Entwicklung liegt dasselbe als `saves` in
  der Konsole, die Plätze als `slots`.
- **Inhalte ändern:** Alte Stände laden weiter. Was es nicht mehr gibt, fällt weg, und wer im Fels stecken würde, steht
  wieder im Hafen (`src/core/saves.ts`). Wächst die Welt, bleibt alles, wo es ist.
- **Zufallshöhlen:** Der Stand merkt sich, nach welcher Fassung sie entstanden sind (`caveVersion`). Wer ihre Regeln ändert, erhöht
  `CAVE_VERSION` und lässt die alten daneben stehen, sonst lägen in alten Welten plötzlich andere Gänge.
- **`GameState` ändern:** `SAVE_VERSION` erhöhen und alte Stände in `readSave` umwandeln.

## Landschaft

- **Schalter:** Liefert `src/art/` ein `landscape` (`contracts/landscape.ts`), zeichnet `src/engine/landscape/` gewachsenes
  Gelände, Ebenen, Kulissen und Teilchen. Fehlt es oder gibt `drawBlock` `null` zurück, stehen dort einzelne Kacheln.
- **Malen:** passiert in Web Workern (`src/painter.worker.ts`), das Spiel läuft dabei weiter. Nach dem Abbauen bleibt das
  alte Bild stehen, bis das neue fertig ist. Beim Laden verdeckt ein Vorhang die Welt, bis der Ausschnitt fertig ist.
- **Absenken:** Es gibt zwei Fassungen, die Welt vorher und die Welt danach (`phases.ts`). Über der Wasserlinie zeigt die
  Engine die trockene, darunter die nasse. Deshalb wird währenddessen nicht laufend neu gemalt. Die trockene entsteht zu Beginn
  einmal, je Bild eine Reihe, und wird nur neu gerechnet, wenn jemand gräbt oder baut.
- **Nur der Ausschnitt:** Gelände und Licht werden für die Blöcke im Bild und einen ringsum gerechnet (`terrain.ts`, `light.ts`).
  Was mehr als sechs Blöcke entfernt ist, gibt seinen Speicher wieder frei.
- **Kamera in Höhlen:** `caveCamera.ts` verschiebt das Bild nach oben oder unten, bis möglichst viel offener Raum zu sehen ist.
  Die Füße bleiben dabei zwischen 30 und 78 % der Bildhöhe.
- **Abschnitte:** Kulissen fragt die Engine für jeden Abschnitt einzeln ab. Eine Ebene mit `section` gibt es nur dort.
- **Kleines Bild:** Alles bis zum Gelände entsteht in der Größe der Welt, ein Bildpunkt je Pixel, bei Full HD also 641 × 361.
  Ein Shader (`enlarge.ts`) vergrößert es ganzzahlig und mischt die Ebenen im selben Durchgang dahinter. Jede Ebene und die
  Kamera behalten ihre eigene Verschiebung in echten Bildpunkten, darum gleitet alles. Figuren, Kulissen und Objekte vor dem
  Gelände und das Wasser kommen danach in voller Größe darüber (`Stage.ts`). Ohne WebGL entsteht alles in voller Größe.
- **Kosten:** Jede Ebene hinter dem Gelände wird für jeden Bildpunkt gelesen, an dem man sie sieht. Sind es mehr
  als sieben, entsteht alles in voller Größe wie ohne WebGL. Am teuersten sind große Flächen davor, denn sie werden einzeln darübergelegt.

## Tageslänge ausprobieren

`?tag=9`, `?tag=12` oder `?tag=15` hinter der Adresse macht den Spieltag so viele Minuten lang. Ohne Angabe gilt
`content/spielwerte.json`. Der Spielstand bleibt derselbe, man kann also jederzeit wechseln.

## Bildrate

F3 blendet sie unten links ein und aus, am Handy hilft `?bildrate` hinter der Adresse. Gezeigt werden Bilder pro Sekunde,
das längste Bild der letzten Sekunde und die Auflösung in echten Bildpunkten.
