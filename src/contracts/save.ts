import type { InventoryState } from "./inventory";
import type { PlayerState } from "./player";
import type { WaterState } from "./water";
import type { MapId, ObjectId, RadioMessageId, TileId, TilePos, VoiceId } from "./world";

/** Bei jeder Änderung an `GameState` erhöhen und eine Umwandlung vom alten Stand schreiben. */
export const SAVE_VERSION = 1;

/** Abweichung von der Karte aus content/. `tile: null` bedeutet abgebaut. */
export interface TileChange extends TilePos {
  readonly tile: TileId | null;
}

export interface ProgressState {
  readonly repairedSluices: readonly ObjectId[];
  readonly openedSluices: readonly ObjectId[];
  readonly collectedPickups: readonly ObjectId[];
  readonly foundVoices: readonly VoiceId[];
  /** Bereits empfangene Funksprüche, ältester zuerst. */
  readonly receivedMessages: readonly RadioMessageId[];
}

/** Der ganze Spielzustand. Enthält nur, was sich ohne Verlust als JSON schreiben lässt. */
export interface GameState {
  readonly mapId: MapId;
  readonly playSeconds: number;
  readonly player: PlayerState;
  readonly inventory: InventoryState;
  readonly water: WaterState;
  readonly tileChanges: readonly TileChange[];
  readonly progress: ProgressState;
}

/** Inhalt des Browser-Speichers und der Exportdatei. */
export interface SaveGame {
  readonly game: "tiefstand";
  readonly version: number;
  /** Zeitpunkt als ISO-8601-Text. */
  readonly savedAt: string;
  readonly state: GameState;
}
