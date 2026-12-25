import type { MapObjectKind, TileDef } from "./content";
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

/** Farben als 0xRRGGBB. */
export interface Atmosphere {
  readonly sky: number;
  readonly water: number;
  /** Deckkraft des Wassers über der Welt, 0 bis 1. */
  readonly waterAlpha: number;
}

export interface ArtProvider {
  /**
   * TILE_SIZE x TILE_SIZE Pixel. `wet`: Das Feld liegt unter dem Meeresspiegel, auch bei festen Feldern.
   * `variant` läuft von 0 bis TILE_VARIANTS - 1.
   */
  drawTile(tile: TileDef, wet: boolean, variant: number): PixelImage;
  /** Einzelbilder einer Bewegung, Blick nach rechts, alle gleich groß. Füße stehen mittig auf der Unterkante. */
  drawPlayer(pose: PlayerPose): readonly PixelImage[];
  /** Steht mittig auf der Unterkante des Feldes. `null`: Dieses Objekt ist unsichtbar. */
  drawObject(kind: MapObjectKind, condition: ObjectCondition): PixelImage | null;
  /** `dryness` läuft beim Absenken von 0 (nass) bis 1 (trocken). */
  atmosphere(dryness: number): Atmosphere;
}
