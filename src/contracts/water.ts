import type { ObjectId, TilePos } from "./world";

/**
 * Der Pegel ist eine Zahl: `surfaceY`, die y-Koordinate der Wasseroberfläche in Feldern.
 * Weil y nach unten wächst, bedeutet ein GRÖSSERER Wert einen TIEFEREN Meeresspiegel.
 *
 * Regel: Ein Feld (x,y) ist nass, wenn es offen ist, `y >= surfaceY` gilt und es über offene Felder
 * unterhalb der Oberfläche mit dem Meer verbunden ist, oder wenn es zu einem Restsee gehört.
 * Das Meer kommt vom linken und rechten Kartenrand.
 */
export interface WaterState {
  /** Aktuelle Oberfläche des Meeres. Während des Absenkens mit Nachkommastellen, sonst ganzzahlig. */
  readonly surfaceY: number;
  /** Läuft gerade ein Absenken, steht hier wohin. Sonst null. */
  readonly lowering: WaterLowering | null;
  readonly pools: readonly RemnantPool[];
}

export interface WaterLowering {
  readonly sluice: ObjectId;
  readonly fromY: number;
  readonly toY: number;
  readonly elapsedSeconds: number;
  readonly durationSeconds: number;
}

/** Restsee: beim Absenken abgeschnittenes Becken. */
export interface RemnantPool {
  readonly surfaceY: number;
  readonly cells: readonly TilePos[];
}
