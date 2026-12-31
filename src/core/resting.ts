import type { GameContent, GameState, InputFrame, PlayerId, PlayerState, RestPlaceState, Vec2 } from "../contracts";
import { secure } from "./bundles";
import { clamp } from "./geometry";
import { isSwimming, overlapsSolid } from "./movement";
import { isPresent, spawnPoint } from "./objects";
import { canReachTo } from "./sight";
import { emit, findPlayer, updatePlayer, type Step } from "./step";
import { isThreatened } from "./stranded";
import type { World } from "./world";

const restPlacesOf = ({ placed = [] }: GameState) => placed.filter((thing): thing is RestPlaceState => thing.kind === "restPlace");

/** Der nächste Rastplatz, an dem sich die Figur jetzt ausruhen kann. Solange es jemand auf sie abgesehen hat, keiner. */
export function nearbyRestPlace(content: GameContent, state: GameState, world: World, player: PlayerState): RestPlaceState | null {
  const { player: tuning } = content.tuning;
  if (!player.fighter || isThreatened(state, player.id) || isSwimming(player, world, tuning)) return null;
  const { x, y } = player.position;
  const gapTo = (thing: RestPlaceState) => Math.hypot(x - clamp(x, thing.x, thing.x + 1), y - clamp(y, thing.y, thing.y + 1));
  const [nearest] = restPlacesOf(state)
    .filter((thing) => gapTo(thing) <= tuning.reach && canReachTo(world, player, thing, tuning))
    .toSorted((a, b) => gapTo(a) - gapTo(b));
  return nearest ?? null;
}

/** Die Figur setzt sich hin, heilt und wacht künftig hier auf. */
export function rest(step: Step, id: PlayerId, { id: restPlace }: RestPlaceState): void {
  updatePlayer(step, id, { resting: restPlace, restPlace });
  emit(step, "restPlaceUsed", { player: id, restPlace });
  const player = findPlayer(step.state, id);
  if (player) secure(step, player);
}

const isIdle = ({ moveX, moveY, jump, mine, build, dodge = false, interact }: InputFrame, last: InputFrame) =>
  moveX === 0 && moveY === 0 && !jump && !mine && !build && !dodge && !(interact && !last.interact);

/** Ruhen und Schlafen enden mit der ersten Bewegung, einem Treffer oder wenn es ein Gegner auf einen abgesehen hat. */
export function keepResting(step: Step, before: PlayerState, input: InputFrame): void {
  const { id, resting, sleep } = before;
  if (!resting && !sleep) return;
  const place = sleep?.in ?? resting;
  const isThere = restPlacesOf(step.state).some((thing) => thing.id === place) || step.content.map.objects.some((object) => object.kind === "bed" && object.id === place && isPresent(step.state, object));
  const isShaken = Boolean(before.fighter?.shove ?? before.fighter?.action) || Boolean(before.blackout);
  if (!isThere || isShaken || !isIdle(input, before.control.lastInput) || isThreatened(step.state, id)) updatePlayer(step, id, { resting: null, sleep: null });
}

/** Wo diese Figur nach einer Ohnmacht aufwacht: an ihrem letzten Rastplatz, wenn er noch steht und frei ist, sonst im Hafen. */
export function wakingPlace(step: Step, { restPlace }: PlayerState): Vec2 {
  const { map, tuning } = step.content;
  const place = restPlacesOf(step.state).find(({ id }) => id === restPlace);
  if (!place) return spawnPoint(map);
  const world = step.worldOf(step.state);
  const at = { x: place.x + 0.5, y: place.y + 1 };
  const isFree = !overlapsSolid(at, world, tuning.player) && !world.isUnderWater(at.x, at.y - tuning.player.height / 2);
  return isFree ? at : spawnPoint(map);
}
