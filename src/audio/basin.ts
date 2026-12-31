import { STEP_SECONDS, type GameHandle, type ObjectId, type WheelObject } from "../contracts";
import type { SoundName } from "./sounds";

type PlayAt = (name: SoundName, at: { readonly x: number; readonly y: number }, how?: { readonly gain?: number; readonly pitch?: number }) => unknown;

/** So dicht folgt ein Stück Wasser auf das andere, in Sekunden. Eines dauert anderthalb, es laufen also immer drei zugleich. */
const EVERY = 0.5;
/** Je voller das Becken, desto kürzer die Luft darüber und desto heller klingt es. So hört man, wie weit es ist. */
const [DEEP, BRIGHT] = [0.84, 1.2];

/** Handräder und ihre Becken. Das Rad klingt, wo es steht, das Wasser, wo es gerade steht. */
export function createBasinEars(game: Pick<GameHandle, "content" | "events" | "state">, playAt: PlayAt) {
  const { events } = game;
  const wheels = new Map(game.content.map.objects.filter((object): object is WheelObject => object.kind === "wheel").map((wheel) => [wheel.id, wheel]));
  /** Wie hoch das Wasser zuletzt stand, und ab wann das nächste Stück kommt. */
  const seen = new Map<ObjectId, { surfaceY: number; nextTick: number }>();
  const atWheel = (name: SoundName, id: ObjectId) => {
    const wheel = wheels.get(id);
    if (wheel) playAt(name, { x: wheel.x + 0.5, y: wheel.y + 0.5 });
  };
  const inBasin = (name: SoundName, { basin }: WheelObject, y: number, how?: { readonly gain?: number; readonly pitch?: number }) => playAt(name, { x: basin.x + basin.width / 2, y }, how);
  const stops = [
    events.on("wheelTurned", ({ wheel }) => atWheel("wheel-turn", wheel)),
    events.on("wheelStuck", ({ wheel }) => atWheel("wheel-stuck", wheel)),
    events.on("basinSettled", ({ wheel: id, to }) => {
      const wheel = wheels.get(id);
      if (wheel) inBasin(to === "empty" ? "basin-empty" : "basin-full", wheel, to === "empty" ? wheel.basin.y + wheel.basin.height : wheel.basin.y);
    }),
  ];
  return {
    /** Jedes Bild einmal, solange das Spiel läuft. */
    update() {
      const { tick, water } = game.state;
      for (const { wheel: id, to, surfaceY } of water.basins ?? []) {
        const wheel = wheels.get(id);
        if (!wheel) continue;
        const last = seen.get(id) ?? { surfaceY, nextTick: tick };
        const isRunning = last.surfaceY !== surfaceY;
        const isDue = isRunning && tick >= last.nextTick;
        seen.set(id, { surfaceY, nextTick: isDue ? tick + EVERY / STEP_SECONDS : last.nextTick });
        if (!isDue) continue;
        const full = 1 - (surfaceY - wheel.basin.y) / wheel.basin.height;
        inBasin(to === "empty" ? "basin-drain" : "basin-fill", wheel, surfaceY, { pitch: DEEP + (BRIGHT - DEEP) * full });
      }
    },
    destroy: () => stops.forEach((stop) => stop()),
  };
}
