import { STEP_SECONDS, type GameContent, type GameState, type LureDef, type LureStoneState, type PlacedId, type PlayerState, type TilePos, type Vec2 } from "../contracts";
import { approach, EPSILON, firstTile, lastTile } from "./geometry";
import { overlapsSolid, RAMP_SNAP } from "./movement";
import { emit, updatePlayer, type Step } from "./step";
import { strandedOf, updateStranded } from "./stranded";
import type { World } from "./world";

const BODY = { width: 1, height: 1 } as const;
/** So schnell wird er langsamer, wenn ihn niemand schiebt. Ein Anschubser trägt ihn gut ein Feld weit. */
const ROLLING = 2.5;
/** So stark zieht es ihn eine Schräge hinunter, als Anteil der Schwerkraft mal Steigung. */
const DOWNHILL = 0.35;
/** Ab diesem Tempo schlägt er hörbar auf, und so viel davon springt er zurück. */
const LOUD = 1.5;
const BOUNCE = 0.3;
/** So weit darf die Figur schon in ihm stecken und schiebt trotzdem. Weiter drin geht sie einfach hindurch. */
const GRIP = 0.35;
const CONTACT = 2 * EPSILON;
/** So weit hält sie ihn mit ausgestreckten Armen vor sich her. */
const ARM = 0.25;
/** So schnell steigt er im Wasser. Dort bremst es ihn auch. */
const RISE = 3;
const BUOYANCY = 20;
const DRAG = 3;
/** Schneller als so nach oben hält ihn das Wasser nicht: Dann hängt er am Haken. */
const HAULED = -4;
/** So lange fliegt er am Haken, und so weit vor der Figur kommt er herunter. */
const HAUL_SECONDS = 0.55;
const BESIDE = 1;

const stonesOf = ({ placed = [] }: GameState): readonly LureStoneState[] => placed.filter((thing): thing is LureStoneState => thing.kind === "lureStone");

/** Feld, in dem seine Mitte ist. */
export const tileOfStone = ({ x, y }: Vec2): TilePos => ({ x: Math.floor(x), y: Math.floor(y - BODY.height / 2) });
export const stoneAt = ({ x, y }: TilePos): Pick<LureStoneState, "position" | "velocity"> => ({ position: { x: x + 0.5, y: y + 1 }, velocity: { x: 0, y: 0 } });

/**
 * Neben die Füße gestellt läge er halb in der Figur, und sie ginge durch ihn hindurch. Er rückt darum so weit ab, dass sie ihn gleich
 * schieben kann. Ist dort kein Platz oder kein Boden, bleibt er auf seinem Feld.
 */
export function stoneBefore({ content, state, worldOf }: Step, player: PlayerState, stone: LureStoneState): LureStoneState {
  const { x, y } = stone.position;
  const apart = x - player.position.x;
  const side = Math.abs(apart) > EPSILON ? Math.sign(apart) : player.facing === "left" ? -1 : 1;
  const near = (content.tuning.player.width + BODY.width) / 2 + ARM;
  const isLevel = Math.abs(player.position.y - y) < BODY.height;
  if (!isLevel || Math.abs(apart) >= near) return stone;
  const world = worldOf(state);
  const position = { x: player.position.x + side * near, y };
  const isFree = !overlapsSolid(position, world, BODY) && overlapsSolid({ x: position.x, y: y + CONTACT }, world, { width: 0.1, height: BODY.height });
  return isFree ? { ...stone, ...tileOfStone(position), position } : stone;
}

function updateStone(step: Step, id: PlacedId, change: Pick<LureStoneState, "position" | "velocity">): void {
  const placed = (step.state.placed ?? []).map((thing) => (thing.id === id && thing.kind === "lureStone" ? { ...thing, ...change, ...tileOfStone(change.position) } : thing));
  step.state = { ...step.state, placed };
}

function lureOf({ items }: GameContent, { item }: Pick<LureStoneState, "item">): LureDef | undefined {
  const def = items.find(({ id }) => id === item);
  return def?.kind === "fixture" ? def.lure : undefined;
}

/** Nach welcher Seite die Figur ihn schiebt, 0: gar nicht. Steht er an, geht sie durch ihn hindurch, damit er niemandem den Weg versperrt. */
export function pushSide(content: GameContent, world: World, player: PlayerState, { position }: LureStoneState): -1 | 0 | 1 {
  const { width, height } = content.tuning.player;
  const { moveX } = player.control.lastInput;
  const side = moveX > 0 ? 1 : moveX < 0 ? -1 : 0;
  if (side === 0 || player.presence !== "here" || player.blackout || player.talk || player.fighter?.action || player.pose === "climb" || player.pose === "jump" || player.pose === "fall") return 0;
  const gap = (position.x - player.position.x) * side - (width + BODY.width) / 2 - ARM;
  const isLevel = player.position.y > position.y - BODY.height + 0.2 && player.position.y - height < position.y - 0.2;
  if (!isLevel || gap > CONTACT * 10 || gap < -GRIP) return 0;
  const isStopped = overlapsSolid({ x: position.x + side * 0.02, y: position.y }, world, BODY) && !canLift(world, position, side);
  return isStopped ? 0 : side;
}

/** Hilft ihm eine Schräge auf den Absatz? */
function canLift(world: World, { x, y }: Vec2, side: number): boolean {
  const ledge = firstTile(y);
  return y - ledge <= RAMP_SNAP && world.rampTop(x, y - CONTACT, y + CONTACT) !== null && !overlapsSolid({ x: x + side * 0.02, y: ledge }, world, BODY);
}

/** Diesen schiebt die Figur gerade. */
export const pushedBy = (content: GameContent, state: GameState, world: World, player: PlayerState): LureStoneState | null =>
  stonesOf(state).find((stone) => pushSide(content, world, player, stone) !== 0) ?? null;

/** Rollt, fällt und schwimmt. Wer ruhig liegt, kostet fast nichts. */
export function rollStones(step: Step): void {
  for (const stone of stonesOf(step.state)) roll(step, stone);
}

function roll(step: Step, stone: LureStoneState): void {
  const { content } = step;
  const lure = lureOf(content, stone);
  const { gravity, maxFallSpeed, width } = content.tuning.player;
  const world = step.worldOf(step.state);
  let { x, y } = stone.position;
  let { x: vx, y: vy } = stone.velocity;
  const pusher = lure && step.state.players.map((player) => ({ player, side: pushSide(content, world, player, stone) })).find(({ side }) => side !== 0);
  const isHauled = vy < HAULED;
  const isWet = !isHauled && world.isUnderWater(x, y - BODY.height / 2);
  // Oben schwimmt er, halb im Wasser.
  const isAfloat = !isHauled && !isWet && world.isUnderWater(x, y - 0.1);
  const slopeTop = world.rampTop(x, y - CONTACT, y + CONTACT);
  const isStanding = vy >= 0 && (slopeTop !== null || overlapsSolid({ x, y: y + CONTACT }, world, BODY));
  const slope = slopeTop === null || overlapsSolid({ x, y: y + CONTACT }, world, BODY) ? 0 : slopeOf(world, x, slopeTop);
  if (!pusher && vx === 0 && vy === 0 && slope === 0 && (isAfloat || (isStanding && !isWet))) return;

  if (pusher && lure) vx = pusher.side * Math.max(lure.pushSpeed, vx * pusher.side);
  else if (isStanding || isWet || isAfloat) vx = approach(vx + slope * gravity * DOWNHILL * STEP_SECONDS, 0, slope === 0 ? (isWet || isAfloat ? DRAG : ROLLING) * STEP_SECONDS : 0);
  let isStruck = false;
  const fromX = x;
  x += vx * STEP_SECONDS;
  if (isStanding) {
    const top = world.rampTop(x, y - RAMP_SNAP, y + RAMP_SNAP);
    if (top !== null && (top < y || !overlapsSolid({ x, y: y + CONTACT }, world, BODY)) && !overlapsSolid({ x, y: top }, world, BODY)) y = top;
    else if (overlapsSolid({ x, y }, world, BODY) && canLift(world, { x: fromX, y }, Math.sign(vx))) y = firstTile(y);
  }
  if (overlapsSolid({ x, y }, world, BODY)) {
    x = vx > 0 ? lastTile(x + BODY.width / 2) - BODY.width / 2 : firstTile(x - BODY.width / 2) + 1 + BODY.width / 2;
    // Am Haken steigt er noch, dann rutscht er an der Kante hoch und kommt oben weiter.
    isStruck = Math.abs(vx) >= LOUD && vy >= 0;
    if (vy >= 0) vx = isStruck && !pusher ? -vx * BOUNCE : 0;
  }

  const fromY = y;
  if (isWet) vy = approach(vy, -RISE, BUOYANCY * STEP_SECONDS);
  else if (isAfloat) vy = approach(vy, 0, BUOYANCY * STEP_SECONDS);
  else if (isStanding && (world.rampTop(x, y - CONTACT, y + CONTACT) !== null || overlapsSolid({ x, y: y + CONTACT }, world, BODY))) vy = 0;
  else vy = Math.min(vy + gravity * STEP_SECONDS, maxFallSpeed);
  y += vy * STEP_SECONDS;
  const slant = vy > 0 ? world.rampTop(x, fromY - Math.abs(x - fromX) - CONTACT, y + CONTACT) : null;
  const caught = slant !== null && !overlapsSolid({ x, y: slant }, world, BODY) ? slant : null;
  if (caught !== null || (vy !== 0 && overlapsSolid({ x, y }, world, BODY))) {
    const isLanding = vy > 0;
    y = caught ?? (isLanding ? lastTile(y) : firstTile(y - BODY.height) + 1 + BODY.height);
    if (isLanding && vy >= LOUD) isStruck = true;
    vy = isLanding && vy > LOUD * 4 ? -vy * BOUNCE : 0;
  }
  updateStone(step, stone.id, { position: { x, y }, velocity: { x: vx, y: vy } });

  if (pusher) {
    // Wer schiebt, geht nur so schnell wie der Stein.
    const edge = x - pusher.side * ((width + BODY.width) / 2 + ARM);
    const { position, velocity } = pusher.player;
    const isFree = !overlapsSolid({ x: edge, y: position.y }, world, content.tuning.player);
    if ((position.x - edge) * pusher.side > 0 && isFree) updatePlayer(step, pusher.player.id, { position: { x: edge, y: position.y }, velocity: { x: vx, y: velocity.y } });
  }
  const at = { x, y };
  if (isStruck && lure && !isWet && !isAfloat && !world.isUnderWater(x, y - 0.1)) strike(step, stone, lure, at);
}

/** Wohin es an dieser Stelle bergab geht, als Steigung: nach rechts positiv. */
function slopeOf(world: World, x: number, top: number): number {
  const [left, right] = [-0.05, 0.05].map((side) => world.rampTop(x + side, top - 0.2, top + 0.2) ?? top);
  return left === undefined || right === undefined ? 0 : (right - left) / 0.1;
}

/** Der Aufschlag lockt alle in der Nähe, die noch niemanden bemerkt haben. */
function strike(step: Step, { id }: LureStoneState, { hearing, seconds }: LureDef, at: Vec2): void {
  emit(step, "lureStoneStruck", { placed: id, at });
  for (const actor of strandedOf(step.state)) {
    if (actor.isRescued || actor.action.target !== null || actor.action.phase !== "idle") continue;
    if (Math.hypot(actor.position.x - at.x, actor.position.y - at.y) <= hearing) updateStranded(step, actor.id, { lured: { x: at.x, secondsLeft: seconds } });
  }
}

/** Der Haken holt ihn im Bogen zurück. */
export function haulStones(step: Step, player: PlayerState, isHit: (at: Vec2) => boolean): readonly PlacedId[] {
  const { gravity } = step.content.tuning.player;
  const world = step.worldOf(step.state);
  const hauled = stonesOf(step.state).filter(({ position: { x, y } }) => isHit({ x, y: y - BODY.height / 2 }));
  for (const { id, position } of hauled) {
    const side = position.x < player.position.x ? -1 : 1;
    // Neben die Figur, aber nicht wieder über die Kante.
    const lands = (x: number) => overlapsSolid({ x: x - BODY.width / 4, y: player.position.y + CONTACT }, world, { width: BODY.width / 2, height: 0.5 }) && !overlapsSolid({ x, y: player.position.y }, world, BODY);
    const x = [side, 0, -side].map((to) => player.position.x + to * BESIDE).find(lands) ?? player.position.x;
    const way = { x: x - position.x, y: player.position.y - position.y };
    updateStone(step, id, { position, velocity: { x: way.x / HAUL_SECONDS, y: Math.min(HAULED - 1, way.y / HAUL_SECONDS - (gravity * HAUL_SECONDS) / 2) } });
  }
  return hauled.map(({ id }) => id);
}
