import { STEP_SECONDS, type GameHandle, type PlacedId } from "../contracts";
import type { SoundName } from "./sounds";

type PlayAt = (name: SoundName, at: { readonly x: number; readonly y: number }, how?: { readonly gain?: number }) => unknown;

/** So lange klingt es noch. Wer in dieser Zeit wieder anstößt, hört keinen zweiten Anschlag darüber. In Sekunden. */
const STILL_RINGING = 0.9;
/** Gleich noch einmal klingt es leiser, bis nur ein Hauch bleibt. Wer am Hafen hin und her geht, soll es nicht satthaben. */
const AGAIN = 0.6;
const FAINTEST = 0.3;
/** Nach so vielen Sekunden Ruhe klingt es auch nach dem leisesten Mal wieder wie beim ersten. */
const RESTED = 20;

/** Andenken klingen, wo sie stehen. Jeder in der Nähe hört sie. */
export function createSpoilEars(game: Pick<GameHandle, "events" | "state">, playAt: PlayAt) {
  const rung = new Map<PlacedId, { readonly tick: number; readonly gain: number }>();
  const stop = game.events.on("mementoRung", ({ placed, x, y }) => {
    const { tick } = game.state;
    const last = rung.get(placed);
    const rest = last ? (tick - last.tick) * STEP_SECONDS : Infinity;
    if (rest < STILL_RINGING) return;
    const gain = last ? Math.max(FAINTEST, Math.min(1, last.gain * AGAIN + rest / RESTED)) : 1;
    rung.set(placed, { tick, gain });
    playAt("memento-ring", { x: x + 0.5, y: y + 0.5 }, { gain });
  });
  return { destroy: stop };
}
