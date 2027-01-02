import type { Moment, PixelImage, PlayerLook } from "./art";
import type { MapFile, MapObject } from "./content";
import type { Facing } from "./player";
import type { Condition } from "./story";
import type { MapId, ObjectId, TileId } from "./world";

/** Kantenlänge eines Geländeblocks in Feldern. */
export const BLOCK_TILES = 8;
/** So viele Felder ringsum kennt die Grafik beim Malen eines Blocks. Weiter darf nichts in ihn hineinragen. */
export const BLOCK_BORDER = 6;

/**
 * Alles, was ein Block zum Malen braucht: seine Felder und der Rand ringsum, zeilenweise von oben links. Jede Liste hat
 * (BLOCK_TILES + 2 * BLOCK_BORDER)² Einträge. Neben und unter der Karte setzen sich ihre Randfelder fort, darüber ist alles offen.
 */
export interface TerrainPatch {
  /** Linkes oberes Feld des Blocks in der Karte, ohne Rand. Muster nach Weltkoordinaten malen, dann passen Nachbarn zusammen. */
  readonly column: number;
  readonly row: number;
  readonly tiles: readonly (TileId | null)[];
  /** Meeresspiegel vor dem ersten Absenken, in Feldern der Karte. Dort bleibt am trockenen Fels eine Salzkante. */
  readonly startSurfaceY: number;
  /**
   * Wie hoch das Wasser über der Oberkante des Felds steht, in Feldern. 0: Die Oberfläche liegt genau an der Oberkante.
   * -1: trocken. Gilt auch für Fels unter dem Meeresspiegel und am Ufer von Restseen. Nass oder trocken entscheidet sich
   * also je Feld: Nach dem Absenken steht im Restsee noch Wasser, daneben nicht.
   */
  readonly waterAbove: Float32Array;
  /** Direkte Sonne, schräg von links oben, 0 bis 1. Fels wirft Schatten. Wie viel das Wasser schluckt, rechnet die Grafik selbst. */
  readonly sun: Float32Array;
  /** Helligkeit ringsum, 0 bis 1. Fällt in Höhlen und in den Fels hinein ab. Auch hier ist das Wasser nicht eingerechnet. */
  readonly ambient: Float32Array;
  /** Legt die Engine `TerrainBlock.shade` in den Schleier? Nur setzen, wo es auch gezeichnet wird. Fehlt es, malt die Grafik das Dunkel fest in `back` und `front`. */
  readonly takesShade?: boolean;
}

/** Alle Bilder messen BLOCK_TILES * TILE_SIZE Pixel im Quadrat. `null`: Da ist nichts zu sehen. */
export interface TerrainBlock {
  /** Hinter Kulissen, Objekten und Figuren: Rückwände von Höhlen. Wo sie durchsichtig ist, sieht man die Hintergrundebenen. */
  readonly back: PixelImage | null;
  /** Fels, Bretter, Leitern und Bewuchs. */
  readonly front: PixelImage | null;
  /**
   * Das Dunkel der Kalkhöhlen, halb durchsichtig, auch am hellen Tag. Liegt im Schleier vor Figuren und Objekten wie die Nacht, und jede
   * Lampe öffnet es. Was dahinter ist, ist dann hell gemalt. Um gesetzte Laternen ist es schon heller, sie stecken in `ambient`.
   * Beim Absenken wird es wie `back` und `front` an der Wasserlinie zwischen beiden Fassungen geschnitten. Kommt nur mit `takesShade`.
   * Fehlt es, ist hier nichts dunkel.
   */
  readonly shade?: PixelImage;
}

/**
 * Eine breite Ebene hinter oder vor der Welt: Himmel, Felsnadeln, ferne Riffe, Lichtbahnen, Nebel. Sie hängt an `anchor`
 * und wiederholt sich seitlich. Alle Längen in Bildpunkten der Welt.
 */
export interface LayerDef {
  readonly id: string;
  /** Vor den Figuren oder ganz hinten. Innerhalb davon gilt die Reihenfolge der Liste, von hinten nach vorn. */
  readonly inFront: boolean;
  /**
   * Woran die Ebene hängt. `sea`: an der Meeresoberfläche, sie sinkt mit ihr, etwa Nebel und Lichtbahnen. `start`: am Pegel
   * vor dem ersten Absenken. So bleibt Fels stehen und taucht auf, wenn das Meer fällt. Fehlt es, gilt `sea`.
   */
  readonly anchor?: "sea" | "start";
  /** Die Engine schneidet die Ebene an der Meeresoberfläche ab, wie sie gerade steht, auch bei `anchor: "start"`. */
  readonly visible: "aboveSea" | "belowSea" | "everywhere";
  /** Abstand der Oberkante zum Pegel aus `anchor`, nach unten positiv, solange dieser in der Bildmitte liegt. */
  readonly offsetY: number;
  /** Wie stark die Ebene der Welt folgt: 0 steht still, 1 klebt an ihr. */
  readonly followX: number;
  readonly followY: number;
  /** Zieht von selbst nach rechts, in Bildpunkten pro Sekunde. */
  readonly driftX?: number;
  /**
   * Gehört nur zu diesem Abschnitt der Karte: Die Ebene beginnt an seinem linken Rand und endet an seinem rechten, statt sich über
   * die ganze Welt zu wiederholen. Für alles, was nach den Feldern einer Karte gemalt ist. Geht nur mit `inFront`.
   */
  readonly section?: MapId;
}

/** Wo etwas zwischen Gelände und Figuren steht. */
export type Place = "behindTerrain" | "behindFigures" | "beforeFigures";

/** Kulisse mit fester Stelle in der Welt: Haus, Laterne, Pegellatte, Quallen. Zum Ansehen, die Spiellogik kennt sie nicht. */
export interface SceneryDef {
  readonly id: string;
  /** Mitte der Unterkante, in Feldern. Nachkommastellen sind erlaubt. */
  readonly x: number;
  readonly y: number;
  readonly place: Place;
  /** Einzelbilder pro Sekunde. Fehlt es, steht das erste Bild still. */
  readonly framesPerSecond?: number;
  /** Nur zu sehen, solange das Feld an dieser Stelle nass oder trocken ist. */
  readonly only?: "wet" | "dry";
  /** Nur zu sehen, solange alle Bedingungen gelten, wie bei Kartenobjekten. Zwei Fassungen mit `not` lösen einander ab. */
  readonly when?: readonly Condition[];
  /** Nur zu sehen, solange diese Person in diese Richtung schaut. Im Gespräch dreht sie sich zur Figur um. */
  readonly gaze?: { readonly object: ObjectId; readonly facing: Facing };
  /** Schwimmt auf dem Meer und sinkt mit ihm. `y` zählt dann ab der Oberfläche. */
  readonly floats?: boolean;
  /** Pendelt sanft um seine Stelle. Ausschlag in Feldern. */
  readonly sway?: { readonly x: number; readonly y: number; readonly seconds: number };
  /**
   * Hängt am Becken dieses Handrads. `surface`: Die Oberkante des Bilds liegt auf dem Wasser und sinkt mit ihm. Was dabei unter die
   * Stelle geriete, an der das volle Becken endet, fällt weg. `turn`: Die Einzelbilder laufen einmal durch, während es sich leert,
   * und zurück, während es sich füllt. Das erste gilt für voll, das letzte für leer.
   */
  readonly basin?: { readonly wheel: ObjectId; readonly shows: "surface" | "turn" };
}

export interface ParticleDef {
  readonly id: string;
  /** `water` und `air`: schwebt überall im Bild, wo Wasser oder Luft ist. `breath`: Blasen von Figuren unter Wasser. */
  readonly source: "water" | "air" | "breath";
  /** Bei `water` und `air` je 100 Felder im Bild, bei `breath` je Sekunde und Figur. */
  readonly amount: number;
  /** Geschwindigkeit in Bildpunkten pro Sekunde. Jedes Teilchen weicht um bis zu `spread` davon ab. */
  readonly velocityX: number;
  readonly velocityY: number;
  readonly spread: number;
  readonly lifeSeconds: number;
}

/** Wohin die liegende Figur schwimmt. Blick immer nach rechts, die Engine spiegelt. */
export type SwimHeading = "level" | "up" | "down";

/**
 * Die Welt im Stil der Probe aus PR #19. Von hinten nach vorn: Himmel, hintere Ebenen, `back`, Kulissen und Objekte hinter
 * dem Gelände, `front`, Kulissen und Objekte, Figuren, Teilchen, Kulissen davor, eine dünne Schicht Wasser, `shade`, vordere
 * Ebenen.
 *
 * Alle `draw…` sind reine Berechnungen aus reinen Daten: gleiche Eingabe, gleiche Pixel, kein `document`, nichts gemerkt.
 * So kann die Engine nebenher malen, ohne dass das Spiel ruckelt.
 */
export interface LandscapeArt {
  /**
   * Malt einen Block. Kommt beim Annähern, nach jedem Abbauen oder Bauen in der Nähe und vor dem Absenken noch einmal für
   * den Zustand danach. Ziel: unter 20 ms, damit ein abgebautes Feld sofort verschwindet.
   * `null`: Dafür gibt es noch kein Bild, die Engine nimmt für diesen Block die einzelnen Kacheln.
   */
  drawBlock(patch: TerrainPatch): TerrainBlock | null;

  /** Von hinten nach vorn. Mehr als sieben hinter dem Gelände gehen auch, kosten aber viel Bildrate. */
  readonly layers: readonly LayerDef[];
  drawLayer(id: string): PixelImage;
  /** Deckkraft einer Ebene, 0 bis 1. Wird jedes Bild gefragt. Damit blenden nass und trocken oder Tag und Abend ineinander. */
  layerAlpha(id: string, moment: Moment): number;

  /** Bewegte Kante des Meeres. Die Engine legt sie nur dorthin, wo offenes Wasser an Luft grenzt. */
  drawSurface(): SurfaceArt;

  /**
   * Kommt für jeden Abschnitt der Karte einmal, `x` und `y` zählen ab dessen linker oberer Ecke. Die Kennungen müssen über alle
   * Abschnitte hinweg verschieden sein. Auf derselben Stufe steht weiter vorn, was später in der Liste kommt.
   */
  scenery(map: MapFile): readonly SceneryDef[];
  /** Einzelbilder, alle gleich groß. */
  drawScenery(id: string): readonly PixelImage[];
  /** Wo ein Objekt der Karte steht. Die Schleuse etwa steckt im Fels, die Kiste steht davor. */
  placeOf(object: MapObject): Exclude<Place, "beforeFigures">;

  readonly particles: readonly ParticleDef[];
  /** Verschiedene Formen, jedes Teilchen nimmt eine davon. */
  drawParticle(id: string): readonly PixelImage[];

  /**
   * Einzelbilder der liegenden Figur, alle gleich groß. Die Bildmitte liegt auf der Mitte der Trefferfläche. Die Figur darf
   * länger sein als diese: Ist zu wenig Platz, zeigt die Engine die aufrechte Haltung aus `drawPlayer("swim")`.
   */
  drawSwimmer(heading: SwimHeading, look: PlayerLook): readonly PixelImage[];
  /**
   * Freiwillig: Zwischenbilder von der liegenden zur aufrechten Haltung. Fehlt es, springt die Figur von einer in die andere.
   * Rückwärts abgespielt legt sie sich wieder hin.
   *
   * `heading` ist die Richtung, in der sie zuletzt lag oder gleich liegen wird. Beim Aufsetzen also nicht die aus der
   * Geschwindigkeit: Die ist am Boden schon 0. Unterwegs kann sie weiter nach vorn reichen als liegend. Ist dort Fels, darf
   * die Engine Bilder überspringen.
   */
  drawSwimTurn?(heading: SwimHeading, look: PlayerLook): SwimTurn;
}

export interface SwimTurn {
  /**
   * So groß wie die Bilder aus `drawSwimmer` und wie dort mit der Bildmitte auf der Mitte der Trefferfläche. Das liegende und
   * das aufrechte Bild an den Enden gehören nicht dazu. Danach passen `swim`, `idle` und `run`.
   *
   * Anzahl und Tempo sind für alle Richtungen und auch bei knapper Luft gleich, dasselbe Bild ist überall gleich weit. So kann
   * die Engine mittendrin umkehren oder in eine andere Reihe wechseln.
   */
  readonly frames: readonly PixelImage[];
  readonly framesPerSecond: number;
}

export interface SurfaceArt {
  /** Einzelbilder, alle gleich groß. Jedes wiederholt sich seitlich ohne Naht. */
  readonly frames: readonly PixelImage[];
  readonly framesPerSecond: number;
  /** Bildzeile, die auf der Meeresoberfläche liegt. Darüber ist Platz für Wellen und Gischt. */
  readonly line: number;
}
