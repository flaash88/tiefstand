import { STEP_SECONDS, type InputFrame, type PlayerId, type PlayerState } from "../contracts";
import { worksWithTool } from "./fighter";
import { EPSILON } from "./geometry";
import { nearbyFitting } from "./fittings";
import { aimedObject } from "./objects";
import { findPlayer, updatePlayer, type Step } from "./step";
import { isThreatened } from "./stranded";
import { isInDialog } from "./talks";

/** So lange schaut die Figur noch zu einer Maus, die ruht. */
const LOOK_SECONDS = 3;
/** So weit muss die Maus seitlich neben der Figur stehen, in Feldern. Näher bleibt die Blickrichtung, sonst zappelt sie. */
const TURN_DISTANCE = 0.75;

/**
 * Dreht die Figur nach der Bewegung zur Maus. Ruht die Maus ohne Gegner oder fehlt sie, bleibt es bei der Laufrichtung. `before`:
 * wie die Figur vor der Bewegung stand. Angriffe und Güsse drehen sie danach selbst, bei ihnen zählt, wohin sie gehen.
 */
export function look(step: Step, before: PlayerState, input: InputFrame): void {
  const { id } = before;
  const player = findPlayer(step.state, id);
  if (!player || player.presence !== "here") return;
  const lookSeconds = lookLeft(step, player, input);
  if (lookSeconds !== (player.control.lookSeconds ?? 0)) updatePlayer(step, id, { control: { ...player.control, lookSeconds } });
  const { aim } = input;
  // Beim Ausweichen zählt, wohin es geht, auch mit gehaltener Maustaste.
  if (!aim || player.fighter?.action?.kind === "dodge") return;

  const side = aim.x - player.position.x;
  const isWorking = (input.mine || input.build) && worksWithTool(player);
  const turnsAt = isWorking ? step.content.tuning.player.width / 2 : TURN_DISTANCE;
  if (!isWorking && (lookSeconds === 0 || !isFreeToLook(step, id, player))) return;
  // Wer arbeitet, schaut hin. Direkt über oder unter der Figur bleibt die Blickrichtung.
  if (Math.abs(side) > turnsAt) updatePlayer(step, id, { facing: side > 0 ? "right" : "left" });
  else if (!isWorking) updatePlayer(step, id, { facing: before.facing });
}

function lookLeft({ content, state, worldOf }: Step, player: PlayerState, input: InputFrame): number {
  if (!input.aim) return 0;
  const world = worldOf(state);
  const isUsing = input.interact && (aimedObject(content, state, world, player) !== null || nearbyFitting(content, world, player)?.isAimed);
  if (input.aimMoved || input.mine || input.build || isUsing) return LOOK_SECONDS;
  const before = player.control.lookSeconds ?? 0;
  // Wer im Kampf ruhig auf einen Gegner zielt, dreht ihm nicht plötzlich den Rücken zu.
  if (before > 0 && isThreatened(state, player.id)) return LOOK_SECONDS;
  const left = before - STEP_SECONDS;
  return left > EPSILON ? left : 0;
}

/** Beim Schwimmen, auf der Leiter und im Gespräch zählt die Maus nicht, solange man nicht arbeitet. Am Meeresgrund steht und geht man wie an Land. */
const isFreeToLook = ({ state }: Step, id: PlayerId, player: PlayerState) => player.pose !== "climb" && player.pose !== "swim" && !isInDialog(state, id);
