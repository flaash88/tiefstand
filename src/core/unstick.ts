import type { CommandFailure, PlayerId, PlayerState, Vec2 } from "../contracts";
import { isStuckAt, isSwimming } from "./movement";
import { isStandingAt } from "./paths";
import { wakingPlace } from "./resting";
import { countDown, isThreatened } from "./stranded";
import { emit, findPlayer, updatePlayer, type Step } from "./step";
import { endWork } from "./workEnd";

/** So weit liegen die gemerkten Stationen auseinander, in Feldern, und so viele sind es höchstens. */
const SPACING = 4;
export const TRAIL_LENGTH = 24;
/** Näher lohnt sich das Zurückbringen nicht. */
const WORTHWHILE = 2.5;
/** So lange geht es danach nicht wieder. Zu Fuß ist man immer schneller, also taugt es nicht zum Reisen. */
const PAUSE = 5;

const gap = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * Merkt sich den Weg der Figur ohne Umwege: Kommt sie in die Nähe einer Station zurück, ist alles danach vergessen. So bleibt der Rand
 * des Lochs auch dann gemerkt, wenn sie unten lange hin und her läuft.
 */
export function leaveTrail(step: Step, id: PlayerId): void {
  const player = findPlayer(step.state, id);
  if (!player) return;
  if (player.unstickSeconds) updatePlayer(step, id, { unstickSeconds: countDown(player.unstickSeconds) });
  const { trail = [], position, pose } = player;
  if (pose === "jump" || pose === "fall") return;
  const known = trail.findIndex((at) => gap(at, position) < SPACING);
  if (known === trail.length - 1 && known >= 0) return;
  updatePlayer(step, id, { trail: known >= 0 ? trail.slice(0, known + 1) : [...trail, position].slice(-TRAIL_LENGTH) });
}

/** Bringt die Figur zur jüngsten Station zurück, an der sie jetzt noch stehen oder schwimmen kann. */
export function unstick(step: Step, player: PlayerState): CommandFailure | null {
  const { id, position: from, trail = [] } = player;
  if (player.unstickSeconds || player.talk || player.fighter?.action || isThreatened(step.state, id)) return "notReady";
  const { player: tuning } = step.content.tuning;
  const world = step.worldOf(step.state);
  const isGood = (at: Vec2) =>
    gap(at, from) >= WORTHWHILE &&
    !isStuckAt(at, world, tuning) &&
    (isStandingAt(world, tuning, at) || world.isClimbable(Math.floor(at.x), Math.floor(at.y - 0.1)) || isSwimming({ ...player, position: at }, world, tuning));
  const station = trail.findLastIndex(isGood);
  const to = trail[station] ?? wakingPlace(step, player);
  updatePlayer(step, id, {
    position: to,
    velocity: { x: 0, y: 0 },
    pose: "idle",
    trail: trail.slice(0, station + 1),
    unstickSeconds: PAUSE,
    resting: null,
    control: { ...player.control, jumpBufferSeconds: 0, mining: null, building: null },
  });
  endWork(step, id, "left");
  emit(step, "playerUnstuck", { player: id, from, to });
  return null;
}
