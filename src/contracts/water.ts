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
  /** Wasser, das gerade irgendwo hinuntergefallen ist und gleich versickert. Man schwimmt nicht darin, es macht nur nass. */
  readonly spills?: readonly Spill[];
  /** So standen Becken, bevor sie ausgelaufen sind. Bis dorthin füllt sie der Regen wieder. */
  readonly drained?: readonly DrainedPool[];
  /** Wo das Meer früher stand, ältester Stand zuerst. Fehlt es, ist es noch nie gesunken. */
  readonly former?: readonly FormerLevel[];
  /** Becken mit Handrad, je Rad ein Eintrag. Das Wasser selbst steht in `pools`. */
  readonly basins?: readonly BasinState[];
}

export type BasinLevel = "full" | "empty";

export interface BasinState {
  readonly wheel: ObjectId;
  /** Wohin das Rad zuletzt gedreht wurde. */
  readonly to: BasinLevel;
  /** `null`: Es läuft gerade Wasser, oder das Becken ist weder ganz voll noch ganz leer. */
  readonly stands: BasinLevel | null;
  /** So hoch steht das Wasser, solange es steigt oder fällt, mit Nachkommastellen. */
  readonly surfaceY: number;
}

export interface FormerLevel {
  readonly surfaceY: number;
  /** Letzter Tag, an dem es dort stand. */
  readonly day: number;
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

/** Schwall aus einem geöffneten Becken. */
export interface Spill {
  readonly cells: readonly TilePos[];
  readonly secondsLeft: number;
}

export interface DrainedPool extends RemnantPool {
  /** Tag, an dem es ausgelaufen ist. */
  readonly day: number;
}

/**
 * Das Manometer an der Pumpe. Wird berechnet und nie gespeichert.
 * Trocken ist nicht dasselbe wie frisch: Ein dichter Raum bleibt trocken, auch wenn niemand darin ist.
 */
export interface RoomAir {
  /** Rundum geschlossen und nicht zu groß. */
  readonly isTight: boolean;
  /** Eine Pumpe läuft, und gerade ist jemand hier. */
  readonly isFresh: boolean;
}
