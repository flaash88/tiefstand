import type { GameContent, MementoState, PlayerState } from "../contracts";
import { emit, type Step } from "./step";
import { reachesInto } from "./fittings";

const touches = ({ tuning }: GameContent, player: PlayerState | undefined, thing: MementoState): boolean =>
  player?.presence === "here" && !player.blackout && reachesInto(player.position, thing, tuning.player);

/** Ein Andenken klingt, sobald jemand es streift, und dann erst wieder, wenn er weg war. `before`: wo alle eben noch waren. */
export function ringMementos(step: Step, before: readonly PlayerState[]): void {
  for (const thing of step.state.placed ?? []) {
    if (thing.kind !== "memento") continue;
    for (const player of step.state.players) {
      const was = before.find(({ id }) => id === player.id);
      if (!touches(step.content, player, thing) || touches(step.content, was, thing)) continue;
      emit(step, "mementoRung", { player: player.id, x: thing.x, y: thing.y, placed: thing.id, from: (was ?? player).position.x < thing.x + 0.5 ? -1 : 1 });
    }
  }
}
