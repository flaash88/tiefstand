import type { InventoryState } from "./inventory";
import type { ItemId, PlayerId, TilePos } from "./world";

export type PlacedId = string;

/**
 * Ein aufgestelltes Ding mit eigenem Zustand. Alles ohne Zustand bleibt eine gewöhnliche Kachel.
 * Es gehört allen, steht in einem offenen Feld, und sein Boden lässt sich nicht wegbauen, solange es dort steht.
 */
export type PlacedState = PumpState | StorageState | RestPlaceState | WedgeState;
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

/** Prallkeil. Er steht nur da: `item` bleibt in der Tasche von `owner`, und stellt der ihn woanders hin, verschwindet er hier. */
export interface WedgeState extends PlacedBase {
  readonly kind: "wedge";
  readonly owner: PlayerId;
  /** Aufrecht zählt er für jeden, der rollt, einmal als Wand. Danach liegt er flach, bis jemand neben ihm steht. */
  readonly isFlat: boolean;
  /** So lange steht schon jemand neben dem umgeklappten, siehe `WedgeDef.raiseSeconds`. */
  readonly raisingSeconds: number;
}

/** Hier kann man aufwachen. */
export interface RestPlaceState extends PlacedBase {
  readonly kind: "restPlace";
  /** Ausgebaut hält er Gegner weiter fern. */
  readonly isUpgraded: boolean;
}
