import type { InventoryState } from "./inventory";
import type { ItemId, TilePos } from "./world";

export type PlacedId = string;

/**
 * Ein aufgestelltes Ding mit eigenem Zustand. Alles ohne Zustand bleibt eine gewöhnliche Kachel.
 * Es gehört allen, steht in einem offenen Feld, und sein Boden lässt sich nicht wegbauen, solange es dort steht.
 */
export type PlacedState = PumpState | StorageState | RestPlaceState;
export type PlacedKind = PlacedState["kind"];

interface PlacedBase extends TilePos {
  readonly id: PlacedId;
  /** Das kommt beim Abbauen zurück in die Tasche. */
  readonly item: ItemId;
}

/** Leert den Raum, in dem sie steht, und holt danach frische Luft, siehe `RoomAir`. */
export interface PumpState extends PlacedBase {
  readonly kind: "pump";
  readonly isRunning: boolean;
}

/** Gemeinsames Lager. */
export interface StorageState extends PlacedBase {
  readonly kind: "storage";
  readonly inventory: InventoryState;
}

/** Hier kann man aufwachen. */
export interface RestPlaceState extends PlacedBase {
  readonly kind: "restPlace";
  /** Ausgebaut hält er Gegner weiter fern. */
  readonly isUpgraded: boolean;
}
