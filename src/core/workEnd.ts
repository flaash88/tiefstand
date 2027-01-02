import type { GameEventMap, PlayerId } from "../contracts";
import { emit, findPlayer, updatePlayer, type Step } from "./step";

/** Hammer weg. Wer dabei noch eine Taste hält, schlägt damit nicht gleich auf etwas anderes ein. */
export function layDown(step: Step, id: PlayerId): void {
  const player = findPlayer(step.state, id);
  if (player) updatePlayer(step, id, { handiwork: null, control: { ...player.control, untilReleased: true } });
}

/** Hört mit dem Handwerk auf. Bezahlt war noch nichts, also ist alles Material noch da. */
export function endWork(step: Step, id: PlayerId, reason: GameEventMap["workStopped"]["reason"]): void {
  if (!findPlayer(step.state, id)?.handiwork) return;
  layDown(step, id);
  emit(step, "workStopped", { player: id, reason });
}
