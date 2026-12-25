import { IDLE_INPUT, type GameHandle, type InputFrame, type ObjectId, type Vec2 } from "../contracts";
import { ownPlayer } from "./views";

const USE: InputFrame = { ...IDLE_INPUT, interact: true };
/** So viele Rechenschritte darf es dauern, bis die Figur steht. Wer länger fällt, wollte etwas anderes. */
const PATIENCE = 45;

/** Benutzt ein bestimmtes Ding über einen Knopf im Fenster. */
export interface Recall {
  call(object: ObjectId): void;
  cancel(): void;
  /** Einmal pro Bild, vor `input`. */
  update(): void;
  /** Gilt statt Tasten und Maus, solange der Aufruf läuft. */
  input(): InputFrame | null;
}

/**
 * „Benutzen“ trifft immer das nächste Ding, und das sucht die Spiellogik erst, nachdem sich die Figur bewegt hat. Damit
 * ein Knopf nur sein Ding trifft, bleibt die Figur zuerst stehen. Steht sie, ändert der nächste Schritt nichts mehr.
 */
export function createRecall(game: Pick<GameHandle, "state" | "localPlayer" | "focusOf">): Recall {
  let running: { readonly object: ObjectId; readonly since: number; tick: number; at: Vec2; isUsing: boolean } | null = null;

  return {
    call(object) {
      const { tick } = game.state;
      running = { object, since: tick, tick, at: ownPlayer(game).position, isUsing: false };
    },
    cancel() {
      running = null;
    },
    update() {
      const { tick } = game.state;
      if (!running || tick === running.tick) return;
      const { position } = ownPlayer(game);
      const isStill = position.x === running.at.x && position.y === running.at.y;
      if (running.isUsing || tick - running.since > PATIENCE) running = null;
      else if (!isStill) running = { ...running, tick, at: position };
      else if (game.focusOf(game.localPlayer).nearbyObject === running.object) running = { ...running, tick, isUsing: true };
      else running = null;
    },
    input: () => running && (running.isUsing ? USE : IDLE_INPUT),
  };
}
