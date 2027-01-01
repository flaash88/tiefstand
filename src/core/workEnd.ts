import type { GameEventMap, PlayerId } from "../contracts";
import { emit, findPlayer, updatePlayer, type Step } from "./step";

/** Hört mit dem Handwerk auf. Bezahlt war noch nichts, also ist alles Material noch da. */
export function endWork(step: Step, id: PlayerId, reason: GameEventMap["workStopped"]["reason"]): void {
  if (!findPlayer(step.state, id)?.handiwork) return;
  updatePlayer(step, id, { handiwork: null });
  emit(step, "workStopped", { player: id, reason });
}
