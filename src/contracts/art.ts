import type { MapObject, TileDef } from "./content";
import type { LandscapeArt } from "./landscape";
import type { PlayerPose } from "./player";

/**
 * Grafik ist reine Pixelberechnung: Die Funktionen liefern Bilddaten, die Engine macht Texturen daraus.
 * Dadurch lässt sich Grafik ohne Browser testen. Gleiche Eingabe muss gleiche Pixel ergeben.
 */
export interface PixelImage {
  readonly width: number;
  readonly height: number;
  /** RGBA, 4 Bytes pro Pixel, zeilenweise von oben links. Länge: width * height * 4. */
  readonly data: Uint8ClampedArray<ArrayBuffer>;
}

/** Jede Kachel gibt es in so vielen Varianten, damit Flächen nicht gleichförmig wirken. */
export const TILE_VARIANTS = 4;

/** Zustand eines Objekts, soweit er das Bild ändert. */
export type ObjectCondition = "default" | "repaired" | "opened";

export interface PlayerLook {
  /** Platz in `GameState.players`, 0 bis MAX_PLAYERS - 1. Dieselbe Person sieht auf jedem Gerät gleich aus. */
  readonly slot: number;
  /** Ist das die eigene Figur auf diesem Gerät? */
  readonly local: boolean;
  /** Die Luft wird knapp, siehe `airLow`: Die Figur greift sich an den Hals. */
  readonly breathless?: boolean;
}

/** Was Licht und Farben der Welt bestimmt. */
export interface Moment {
  /** Läuft beim Absenken von 0 (nass) bis 1 (trocken). */
  readonly dryness: number;
  /** Siehe `ClockState.minuteOfDay`. */
  readonly minuteOfDay: number;
}

/** Farben als 0xRRGGBB. */
export interface Atmosphere {
  readonly sky: number;
  readonly water: number;
  /** Deckkraft des Wassers vor der Welt, 0 bis 1. Mit `landscape` nur eine dünne Schicht, dort ist Nasses schon so gemalt. */
  readonly waterAlpha: number;
}

export interface ArtProvider {
  /**
   * TILE_SIZE x TILE_SIZE Pixel. `wet`: Das Feld liegt unter dem Meeresspiegel, auch bei festen Feldern.
   * `variant` läuft von 0 bis TILE_VARIANTS - 1.
   */
  drawTile(tile: TileDef, wet: boolean, variant: number): PixelImage;
  /** Einzelbilder einer Bewegung, Blick nach rechts, alle gleich groß. Füße stehen mittig auf der Unterkante. */
  drawPlayer(pose: PlayerPose, look: PlayerLook): readonly PixelImage[];
  /** Steht mittig auf der Unterkante des Feldes. `null`: Dieses Objekt ist unsichtbar. */
  drawObject(object: MapObject, condition: ObjectCondition): PixelImage | null;
  /** Bündel nach einer Ohnmacht, steht mittig auf der Unterkante. Den Schein ringsum legt die Engine dazu. Fehlt es, zeigt sie ein eigenes. */
  drawBundle?(): PixelImage;
  atmosphere(moment: Moment): Atmosphere;
  /** Gewachsenes Gelände, Hintergrund, Kulissen und Teilchen. Fehlt es, zeigt die Engine einzelne Kacheln. */
  readonly landscape?: LandscapeArt;
}
