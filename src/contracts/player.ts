import type { ItemId, ObjectId, TilePos, Vec2 } from "./world";

export type Facing = "left" | "right";

/** Was die Figur gerade tut. Bestimmt Bewegungsregeln, Grafik und Klang. */
export type PlayerPose = "idle" | "run" | "jump" | "fall" | "climb" | "swim";

/** Gespeicherter Teil der Spielfigur. */
export interface PlayerState {
  /** Mitte der Unterkante der Figur (zwischen den Füßen). */
  readonly position: Vec2;
  /** Felder pro Sekunde, positiv nach rechts und unten. */
  readonly velocity: Vec2;
  readonly facing: Facing;
  readonly pose: PlayerPose;
  /** Restluft in Sekunden. An der Luft gleich `maxAirSeconds`. */
  readonly airSeconds: number;
  /** Höchster Luftvorrat, inklusive Boni aus Gegenständen. */
  readonly maxAirSeconds: number;
}

/** Aus dem Spielstand abgeleitete Angaben für die Anzeige. Werden nicht gespeichert. */
export interface PlayerFocus {
  /** Feld, das Abbauen oder Bauen gerade treffen würde. Die Logik wählt es, niemand muss genau tippen. */
  readonly targetTile: TilePos | null;
  /** Fortschritt des laufenden Abbaus, 0 bis 1. */
  readonly miningProgress: number;
  /** Objekt in Reichweite, mit dem `interact` etwas auslöst. */
  readonly nearbyObject: ObjectId | null;
  /** Steht die Figur im Hafen? Dann gehen auch Rezepte mit `station: "harbor"`. */
  readonly inHarbor: boolean;
  /** Bauteil, das `build` als Nächstes setzt. */
  readonly selectedPlaceable: ItemId | null;
}
