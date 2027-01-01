import { STEP_SECONDS, type GameHandle, type PlacedId, type TilePos } from "../contracts";
import type { SoundName } from "./sounds";
import { LESSON_SECONDS } from "./spoilSounds";

type PlayAt = (name: SoundName, at: { readonly x: number; readonly y: number }, how?: { readonly gain?: number }) => unknown;
type Play = (name: SoundName, how?: { readonly direct?: "world" }) => unknown;

/** So lange klingt es noch. Wer in dieser Zeit wieder anstößt, hört keinen zweiten Anschlag darüber. In Sekunden. */
const STILL_RINGING = 0.9;
/** Gleich noch einmal klingt es leiser, bis nur ein Hauch bleibt. Wer am Hafen hin und her geht, soll es nicht satthaben. */
const AGAIN = 0.6;
const FAINTEST = 0.3;
/** Nach so vielen Sekunden Ruhe klingt es auch nach dem leisesten Mal wieder wie beim ersten. */
const RESTED = 20;

/** Ein Anstoß oder der letzte kleine Hüpfer klingt so laut. Springt der Stein noch einmal hoch, war es ein Sturz und der ist lauter. */
const NUDGE = 0.65;
/** Mit so viel Schwung nach oben, in Feldern pro Sekunde, ist es der lauteste. */
const HARDEST_BOUNCE = 3;

const middle = ({ x, y }: TilePos) => ({ x: x + 0.5, y: y + 0.5 });

/** Was nach einem Boss bleibt, klingt, wo es steht. Jeder in der Nähe hört es. Gelerntes gilt für alle, darum hören es alle gleich. */
export function createSpoilEars(game: Pick<GameHandle, "events" | "state">, playAt: PlayAt, play: Play) {
  const { events } = game;
  const rung = new Map<PlacedId, { readonly tick: number; readonly gain: number }>();
  let learnedAt = -Infinity;
  const stops = [
    events.on("mementoRung", ({ placed, x, y }) => {
      const { tick } = game.state;
      const last = rung.get(placed);
      const rest = last ? (tick - last.tick) * STEP_SECONDS : Infinity;
      if (rest < STILL_RINGING) return;
      const gain = last ? Math.max(FAINTEST, Math.min(1, last.gain * AGAIN + rest / RESTED)) : 1;
      rung.set(placed, { tick, gain });
      playAt("memento-ring", middle({ x, y }), { gain });
    }),
    events.on("lureStoneStruck", ({ placed, at }) => {
      const stone = (game.state.placed ?? []).find(({ id }) => id === placed);
      const bounce = stone?.kind === "lureStone" ? Math.max(0, -stone.velocity.y) : 0;
      playAt("lure-strike", at, { gain: NUDGE + (1 - NUDGE) * Math.min(1, bounce / HARDEST_BOUNCE) });
    }),
    events.on("tiltStepTipped", (step) => playAt("tilt-tip", middle(step))),
    events.on("tiltStepStuck", (step) => playAt("tilt-stuck", middle(step))),
    events.on("tiltStepRaised", (step) => playAt("tilt-raise", middle(step))),
    events.on("lessonLearned", () => {
      learnedAt = game.state.tick;
      play("lesson", { direct: "world" });
    }),
  ];
  return {
    /** Wer etwas lernt, bekommt im selben Augenblick sein Stück. Das klingt erst nach der Melodie, in so vielen Sekunden. */
    giftDelay: () => (game.state.tick === learnedAt ? LESSON_SECONDS : 0),
    destroy: () => stops.forEach((stop) => stop()),
  };
}
