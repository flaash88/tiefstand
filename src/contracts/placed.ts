import type { InventoryState } from "./inventory";
import type { ItemId, PlayerId, StationId, TilePos, Vec2 } from "./world";

export type PlacedId = string;

/**
 * Ein aufgestelltes Ding mit eigenem Zustand. Alles ohne Zustand bleibt eine gewöhnliche Kachel.
 * Es gehört allen, steht in einem offenen Feld, und sein Boden lässt sich nicht wegbauen, solange es dort steht.
 */
export type PlacedState = PumpState | StorageState | RestPlaceState | WedgeState | TiltStepState | LureStoneState | MementoState | StationState;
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

/** Farben einer Truhe. Die erste gilt, solange niemand eine gewählt hat. */
export const STORAGE_COLORS = ["wood", "rust", "amber", "moss", "teal", "plum"] as const;
export type StorageColor = (typeof STORAGE_COLORS)[number];
export const MAX_STORAGE_NAME = 20;

/** Gemeinsames Lager: eine Truhe. Abbauen lässt sie sich nur leer. */
export interface StorageState extends PlacedBase {
  readonly kind: "storage";
  readonly inventory: InventoryState;
  /** Fehlt er, hat ihr noch niemand einen gegeben. */
  readonly name?: string;
  readonly color?: StorageColor;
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

/**
 * Steg an einer Wand. (x,y) ist das Feld an der Wand, von dort reicht er `fields` Felder weit. Man steht auf der Oberkante dieser Reihe.
 * Tritt jemand auf die äußere Hälfte, kippt er zur Rampe. Unten stellt man ihn zurück.
 */
export interface TiltStepState extends PlacedBase {
  readonly kind: "tiltStep";
  /** Dorthin reicht er von der Wand aus, 1 ist rechts. */
  readonly side: -1 | 1;
  readonly fields: 1 | 2 | 3;
  /** So viele Felder liegt sein Ende tiefer als die Wandseite. 0: Er liegt flach. */
  readonly drop: number;
}

/** Hohler Stein, den man vor sich herschiebt. (x,y) ist das Feld, in dem seine Mitte gerade ist. */
export interface LureStoneState extends PlacedBase {
  readonly kind: "lureStone";
  /** Mitte der Unterkante. */
  readonly position: Vec2;
  readonly velocity: Vec2;
}

/** Werkplatz zum Hinstellen. (x,y) ist sein linkes unteres Feld, wie breit er ist, steht in `width`. */
export interface StationState extends PlacedBase {
  readonly kind: "station";
  readonly station: StationId;
  /** So breit wie `BenchDef.width`, beim Laden nachgezogen. Fehlt es, ein Feld. */
  readonly width?: number;
  /** Ab 1. Beim Abbauen geht sie in `PieceState.upgrades` mit in die Tasche. */
  readonly level: number;
}

/** Andenken an einen Boss. Es klingt, wenn es jemand berührt, siehe `mementoRung`. */
export interface MementoState extends PlacedBase {
  readonly kind: "memento";
}
