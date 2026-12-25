import type { GameContent } from "./content";
import type { GameEvents } from "./events";
import type { PlayerFocus } from "./player";
import type { GameState } from "./save";
import type { ItemId, ObjectId, RadioMessageId, RecipeId, WorldView } from "./world";

/** Was Fenster und Funkgerät auslösen. Laufende Bewegung kommt über `InputFrame`. */
export type GameCommand =
  | { readonly type: "craft"; readonly recipe: RecipeId }
  /** Bauteil für `InputFrame.build` wählen, `null` legt es weg. */
  | { readonly type: "selectPlaceable"; readonly item: ItemId | null }
  | { readonly type: "repairSluice"; readonly sluice: ObjectId }
  /** Unumkehrbar. Die UI fragt vorher nach. */
  | { readonly type: "openSluice"; readonly sluice: ObjectId }
  /** Das Funkgerät hat einen Spruch ausgelöst: merken und `radioMessageReceived` senden. */
  | { readonly type: "receiveMessage"; readonly message: RadioMessageId }
  | { readonly type: "setPaused"; readonly paused: boolean };

export type CommandFailure =
  | "missingItems"
  | "wrongPlace"
  | "alreadyDone"
  /** Vorbedingung fehlt, zum Beispiel Schleuse noch nicht repariert. */
  | "notReady"
  | "unknownId"
  /** Vertrag steht, Spiellogik dafür fehlt noch. */
  | "notImplemented";

export type CommandResult = { readonly ok: true } | { readonly ok: false; readonly reason: CommandFailure };

/**
 * Das laufende Spiel, wie UI, Grafik und Klang es sehen: lesen, zuhören, Befehle geben.
 * `state`, `focus` und `paused` immer frisch vom Handle lesen, nicht zwischenspeichern.
 */
export interface GameHandle {
  readonly content: GameContent;
  readonly state: GameState;
  readonly focus: PlayerFocus;
  readonly world: WorldView;
  readonly paused: boolean;
  readonly events: GameEvents;
  dispatch(command: GameCommand): CommandResult;
}
