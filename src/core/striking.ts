import {
  STEP_SECONDS,
  type AttackDef,
  type FighterAction,
  type GameContent,
  type GameState,
  type HarpoonState,
  type PlayerId,
  type PlayerState,
  type ShotDef,
  type StrandedState,
  type StrikeDef,
  type Vec2,
  type WeaponDef,
} from "../contracts";
import { aimPoint, bossTargets, hitBoss } from "./bossHits";
import { findBoss } from "./bossState";
import { boostOf, handOf, updateFighter } from "./fighter";
import { clamp, stickDirection } from "./geometry";
import { hasItems } from "./inventory";
import { isLineOpen } from "./sight";
import { haulStones } from "./lureStones";
import { emit, findPlayer, type Step } from "./step";
import { findStranded, isClinging, isCrusted, knockDown, letLoose, nameOf, settle, speciesOf, strandedOf, updateStranded, getUp, isSteady } from "./stranded";
import type { World } from "./world";

/** So weit nach beiden Seiten des Ziels trifft ein Schlag, als Kosinus des Winkels: rund 60 Grad. */
const SWEEP = 0.5;
/** Beim breiten Schlag ist es alles vor der Figur. */
const WIDE_SWEEP = 0;
/** Wer so nah steht, wird auch schräg getroffen. */
const TOUCH = 0.5;
/** Auf diesen Abstand holt einen der Haken heran, von Mitte zu Mitte. */
const PULLED_TO = 1.2;
/** So viel vom Zurückholen dauert das Heranziehen. */
const PULL_SHARE = 0.4;
/** Halbe Dicke eines Geschosses. */
const SHOT_RADIUS = 0.15;
/** In so kleinen Stücken fliegt es, damit es durch nichts hindurchrutscht. */
const SHOT_STRIDE = 0.1;
/** So lange dauert der Rückweg mindestens, auch wenn der Takt schon um ist. */
const MIN_RETURN_SECONDS = 0.25;
/** Unter 1 kommt sie langsam los und wird zur Hand hin schneller. */
const RETURN_EASE = 0.6;

/** Halbe Breite des hohlen Steins. */
const STONE_RADIUS = 0.5;
/** Steht bei den Getroffenen, sobald dieser Schlag einen Stein geholt hat. */
const HAULED = "stone";

const lengthOf = ({ x, y }: Vec2) => Math.hypot(x, y);

function directionTo(from: Vec2, to: Vec2): Vec2 | null {
  const way = { x: to.x - from.x, y: to.y - from.y };
  const length = lengthOf(way);
  return length < 0.01 ? null : { x: way.x / length, y: way.y / length };
}

/** Umriss eines Gestrandeten. Wer eine unbekannte Art hat, ist ein Punkt. */
function boxOf(content: GameContent, actor: StrandedState) {
  const { width = 0, height = 0 } = speciesOf(content, actor) ?? {};
  const { x, y } = actor.position;
  return { left: x - width / 2, right: x + width / 2, top: y - height, bottom: y, middle: { x, y: y - height / 2 } };
}

/** Abstand eines Punkts vom Umriss, 0 darin. */
export function gapToStranded(content: GameContent, from: Vec2, actor: StrandedState): number {
  const { left, right, top, bottom } = boxOf(content, actor);
  return Math.hypot(from.x - clamp(from.x, left, right), from.y - clamp(from.y, top, bottom));
}

/** Kommt ein Schlag von hier an ihn heran? Fels dazwischen schützt ihn. */
const isReached = (content: GameContent, world: World, from: Vec2, actor: StrandedState, reach: number) =>
  !actor.isRescued && gapToStranded(content, from, actor) <= reach && isLineOpen(world, from, boxOf(content, actor).middle);

/**
 * Wohin Waffe und Hilfsmittel zeigen, mit Länge 1. Mit freiem Zielpunkt dorthin. Sonst auf den Nächsten vor der Figur, und ist
 * dort niemand, geradeaus oder nach `moveY`.
 */
export function aimOfFighter(content: GameContent, state: GameState, world: World, player: PlayerState, reach: number): Vec2 {
  const { aim, moveY } = player.control.lastInput;
  const hand = handOf(player, content);
  const forward = player.facing === "right" ? 1 : -1;
  if (aim) return directionTo(hand, aim) ?? { x: forward, y: 0 };
  const [nearest] = strandedOf(state)
    .filter((actor) => (actor.position.x - hand.x) * forward > 0 && isReached(content, world, hand, actor, reach))
    .toSorted((a, b) => gapToStranded(content, hand, a) - gapToStranded(content, hand, b));
  const vertical = stickDirection(moveY);
  if (nearest) return directionTo(hand, boxOf(content, nearest).middle) ?? { x: forward, y: 0 };
  const [boss] = bossTargets(content, state, hand, reach).map((target) => aimPoint(target, hand)).filter((at) => (at.x - hand.x) * forward > 0);
  if (boss && vertical === 0) return directionTo(hand, boss) ?? { x: forward, y: 0 };
  return vertical === 0 ? { x: forward, y: 0 } : { x: 0, y: vertical };
}

/** Trifft der Schlag Fels? Der schwere, der rundherum wirkt, geht vor den Füßen in den Boden. */
export function strikeGround(step: Step, id: PlayerId, { weapon, heavy, aim }: Extract<FighterAction, { kind: "attack" }>, { reach, around }: StrikeDef): void {
  const player = findPlayer(step.state, id);
  if (!player) return;
  const world = step.worldOf(step.state);
  const hand = handOf(player, step.content);
  const [column, row] = [Math.floor(hand.x + (player.facing === "right" ? 1 : -1)), Math.floor(player.position.y + SHOT_STRIDE)];
  const at = around
    ? { x: column + 0.5, y: player.position.y }
    : (shotPath(world, hand, aim, reach + SHOT_STRIDE).at(-1) ?? hand);
  const beyond = around ? { x: column, y: row } : { x: Math.floor(at.x + aim.x * SHOT_STRIDE), y: Math.floor(at.y + aim.y * SHOT_STRIDE) };
  if (world.isSolid(beyond.x, beyond.y)) emit(step, "groundStruck", { player: id, weapon, heavy, at, tile: world.tileAt(beyond.x, beyond.y) });
}

/** Trifft alle in Reichweite, die dieser Schlag noch nicht getroffen hat, und liefert, wen er bisher traf. */
export function sweep(step: Step, id: PlayerId, action: Extract<FighterAction, { kind: "attack" }>, attack: StrikeDef): readonly string[] {
  const player = findPlayer(step.state, id);
  if (!player) return action.struck;
  const { content } = step;
  const world = step.worldOf(step.state);
  const hand = handOf(player, content);
  const struck = [...action.struck];
  for (const actor of strandedOf(step.state)) {
    if (struck.includes(actor.id) || !isReached(content, world, hand, actor, attack.reach)) continue;
    const way = directionTo(hand, boxOf(content, actor).middle);
    const isAhead = !way || way.x * action.aim.x + way.y * action.aim.y >= (attack.wide ? WIDE_SWEEP : SWEEP);
    if (!attack.around && !isAhead && gapToStranded(content, hand, actor) > TOUCH) continue;
    struck.push(actor.id);
    hitStranded(step, player, actor, attack, { weapon: action.weapon, heavy: action.heavy, factor: 1 });
  }
  if (attack.pulls) {
    const isHit = (at: Vec2) => {
      const way = directionTo(hand, at);
      const gap = lengthOf({ x: at.x - hand.x, y: at.y - hand.y }) - STONE_RADIUS;
      return gap <= attack.reach && (!way || gap <= TOUCH || way.x * action.aim.x + way.y * action.aim.y >= SWEEP) && isLineOpen(world, hand, at);
    };
    if (!struck.includes(HAULED)) struck.push(...(haulStones(step, player, isHit).length > 0 ? [HAULED] : []));
  }
  for (const target of bossTargets(content, step.state, hand, attack.reach)) {
    if (struck.includes(target.id)) continue;
    // Er ist so groß, dass man auf die nächste Stelle an ihm zeigt, nicht auf seine Mitte.
    const at = aimPoint(target, hand);
    const way = directionTo(hand, at);
    if (way && !attack.around && way.x * action.aim.x + way.y * action.aim.y < SWEEP && lengthOf({ x: at.x - hand.x, y: at.y - hand.y }) > TOUCH) continue;
    if (!isLineOpen(world, hand, at)) continue;
    struck.push(target.id);
    hitBoss(step, id, target.id, attack, { weapon: action.weapon, heavy: action.heavy, strength: strengthOf(content, player, attack, 1), isHard: target.isHard });
  }
  return struck;
}

const strengthOf = (content: GameContent, player: PlayerState, { damage }: AttackDef, factor: number) => damage * factor * (boostOf(content, player)?.damageFactor ?? 1);

/** Das sitzt an dieser Waffe, sobald man es bei sich hat. */
export const fittingOf = ({ items }: GameContent, { inventory }: Pick<PlayerState, "inventory">, weapon: string) =>
  items.find((item) => item.kind === "tool" && item.fits?.weapon === weapon && (inventory.counts[item.id] ?? 0) > 0);

/** So viel weiter wirft diese Waffe damit. */
function throwFactorOf(content: GameContent, player: PlayerState, weapon: string): number {
  const fitting = fittingOf(content, player, weapon);
  return (fitting?.kind === "tool" && fitting.fits?.throwFactor) || 1;
}

interface Blow {
  readonly weapon: string;
  readonly heavy: boolean;
  /** Zum Beispiel halber Schaden der Harpune aus der Nähe. */
  readonly factor: number;
  readonly isCounter?: boolean;
}

/** Der Gegenschlag nach dem Abfangen trifft nur den Angreifer, und nur, wenn er nah genug ist. Meldet, ob er traf. */
export function counter(step: Step, id: PlayerId, attacker: string, weapon: string, attack: StrikeDef): boolean {
  const player = findPlayer(step.state, id);
  const actor = findStranded(step.state, attacker);
  if (player && findBoss(step.state, attacker)) return counterBoss(step, player, attacker, weapon, attack);
  if (!player || !actor || !isReached(step.content, step.worldOf(step.state), handOf(player, step.content), actor, attack.reach)) return false;
  // Der Weg wächst mit dem Quadrat des Tempos, weil er gleichmäßig ausrutscht.
  const throwFactor = actor.wetSeconds > 0 ? Math.sqrt(attack.counters?.wetThrowFactor ?? 1) : 1;
  hitStranded(step, player, actor, { ...attack, knockback: attack.knockback * throwFactor }, { weapon, heavy: true, factor: 1, isCounter: true });
  return true;
}

function counterBoss(step: Step, player: PlayerState, attacker: string, weapon: string, attack: StrikeDef): boolean {
  const target = bossTargets(step.content, step.state, handOf(player, step.content), attack.reach).find(({ id }) => id === attacker);
  if (!target) return false;
  hitBoss(step, player.id, attacker, attack, { weapon, heavy: true, strength: strengthOf(step.content, player, attack, 1), isHard: target.isHard });
  return true;
}

/** Ein Treffer: Grundschaden mal Essen, dann Schwachstelle, dann Kruste. Gerundet wird erst der Rest an Leben. */
function hitStranded(step: Step, player: PlayerState, actor: StrandedState, attack: AttackDef, { weapon, heavy, factor, isCounter }: Blow): void {
  const { combat } = step.content.tuning;
  const def = speciesOf(step.content, actor);
  if (!combat || !def) return;
  const side = Math.sign(actor.position.x - player.position.x) || (player.facing === "right" ? 1 : -1);
  // Wer noch halb in ihm steht, ist nicht hinter ihm.
  const isBehind = (actor.position.x - player.position.x) * (actor.facing === "right" ? 1 : -1) >= def.width / 2;
  const isLying = actor.action.phase === "down" || (def.behavior === "roll" && actor.action.phase === "open");
  // Vom schweren Haken umgeworfen liegt jeder offen da.
  const weakSpot = (def.weakness === "back" ? isBehind : isLying) || actor.action.isExposed === true;
  const crusted = isCrusted(actor);
  const strength = strengthOf(step.content, player, attack, factor);
  const pulls = attack.kind === "strike" && attack.pulls === true;
  // Das zweite Stück bringt nur die eigene Schwäche. Beim Igel ist es die Wand, siehe `crash`.
  const isOutwitted = def.behavior === "scuttle" ? isBehind : def.behavior === "cling" && pulls && !isSteady(actor) && isClinging(actor, def, step.worldOf(step.state));
  // Hält es noch die Klemme eines anderen, übernimmt man mit dem Haken seine Leine. Dagegen stemmt es sich nicht.
  const takesOver = pulls && actor.leash != null && actor.leash.player !== player.id;
  // Nasse zieht der Haken nur. So bringt man sie lebend zum Wasser.
  const isCarried = pulls && actor.wetSeconds > 0;
  const damage = isCarried ? 0 : strength * (weakSpot ? combat.weakSpotFactor : 1) * (crusted ? combat.crust.damageFactor : 1);
  const health = Math.max(0, Math.round(actor.health - damage));
  const isLast = health === 0;

  emit(step, "strandedHit", { ...nameOf(actor), player: player.id, weapon, heavy, damage: actor.health - health, crusted, weakSpot, isLast, ...(pulls && !isLast && { tug: isSteady(actor) && !takesOver ? "braced" : "pulled" }), ...(isCounter && { isCounter }) });
  updateStranded(step, actor.id, { health, isOutwitted: actor.isOutwitted || isOutwitted, hitAtTick: step.state.tick });
  const hit = findStranded(step.state, actor.id);
  if (!hit) return;
  if (isLast) return settle(step, hit, "defeated");
  // Wer getroffen wird, weiß, von wem.
  if (hit.action.target === null && hit.action.phase === "idle") updateStranded(step, actor.id, { action: { ...hit.action, target: player.id } });

  // Der Weg wächst mit dem Quadrat des Tempos, weil er gleichmäßig ausrutscht.
  const throwFactor = attack.kind === "strike" && attack.knocksDown && !isSteady(actor) ? Math.sqrt(throwFactorOf(step.content, player, weapon)) : 1;
  updateStranded(step, actor.id, { velocity: { x: side * attack.knockback * throwFactor, y: hit.velocity.y } });
  if (attack.kind !== "strike") return;
  if (attack.breaksCrust && crusted) crack(step, hit, def.crustHits ?? 1);
  const falls = (attack.knocksDown || attack.pulls) && knockDown(step, findStranded(step.state, actor.id) ?? hit);
  if (!attack.pulls || !(falls || takesOver)) return;
  if (takesOver) letLoose(step, hit);
  const { action } = findStranded(step.state, actor.id) ?? hit;
  updateStranded(step, actor.id, { ...(falls && { action: { ...action, isExposed: true } }), hooked: { player: player.id, secondsLeft: combat.downSeconds } });
  const way = player.position.x + side * PULLED_TO - actor.position.x;
  // Im Augenblick des Treffers zuckt er nur. Heran geht es, während die Figur den Haken zurückholt.
  const pull = { waitSeconds: attack.activeSeconds, seconds: attack.recoverSeconds * PULL_SHARE, way };
  if (way * side < 0) updateStranded(step, actor.id, { pull, velocity: { x: 0, y: hit.velocity.y } });
}

function crack(step: Step, actor: StrandedState, needed: number): void {
  if (!actor.crust) return;
  const hits = actor.crust.hits + 1;
  const isBroken = hits >= needed;
  const brokenSeconds = isBroken ? (step.content.tuning.combat?.crust.brokenSeconds ?? 0) : 0;
  updateStranded(step, actor.id, { crust: { hits, brokenSeconds } });
  emit(step, "crustChanged", { ...nameOf(actor), change: isBroken ? "broken" : "cracked" });
}

// ---- Harpune ----

export const harpoonOf = ({ projectiles = [] }: GameState, id: PlayerId): HarpoonState | undefined =>
  projectiles.find((shot): shot is HarpoonState => shot.kind === "harpoon" && shot.player === id);

export function shoot(step: Step, player: PlayerState, weapon: WeaponDef, heavy: boolean, aim: Vec2, { speed }: ShotDef): void {
  const shot: HarpoonState = {
    id: `${player.id}-${step.state.tick}`,
    kind: "harpoon",
    player: player.id,
    weapon: weapon.id,
    heavy,
    position: handOf(player, step.content),
    velocity: { x: aim.x * speed, y: aim.y * speed },
    flown: 0,
    isReturning: false,
    caught: null,
    outSeconds: 0,
    hasHit: false,
  };
  step.state = { ...step.state, projectiles: [...(step.state.projectiles ?? []), shot] };
}

function updateShot(step: Step, id: string, change: Partial<HarpoonState> | null): void {
  const projectiles = (step.state.projectiles ?? []).flatMap((shot) => {
    if (shot.id !== id || shot.kind !== "harpoon") return [shot];
    return change ? [{ ...shot, ...change }] : [];
  });
  step.state = { ...step.state, projectiles };
}

/** Lässt sie fliegen, halten und zurückkommen. */
export function advanceHarpoon(step: Step, before: HarpoonState): void {
  const player = findPlayer(step.state, before.player);
  const weapon = step.content.items.find(({ id }) => id === before.weapon);
  const attack = weapon?.kind === "weapon" ? weapon[before.heavy ? "heavy" : "light"] : undefined;
  // Wer sie weglegt, holt auch die Leine nicht mehr ein: Die Harpune liegt dann schon vor den Füßen.
  const isOwned = player !== undefined && hasItems(player.inventory, { item: before.weapon, count: 1 });
  if (!isOwned || player.presence === "gone" || player.blackout || attack?.kind !== "shot") return endShot(step, before);

  const outSeconds = (before.outSeconds ?? 0) + STEP_SECONDS;
  const shot = { ...before, outSeconds };
  updateShot(step, shot.id, { outSeconds });
  if (shot.caught !== null) return holdLeash(step, shot, attack);
  if (shot.isReturning) return bringBack(step, shot, attack, handOf(player, step.content));
  fly(step, shot, attack, player);
}

/** Zeit vom Abschuss, bis sie wieder in der Hand ist. */
const outTime = ({ cycleSeconds, windupSeconds }: ShotDef) => cycleSeconds - windupSeconds;

function turnBack(step: Step, { id, outSeconds = 0 }: HarpoonState, attack: ShotDef): void {
  updateShot(step, id, { isReturning: true, caught: null, velocity: { x: 0, y: 0 }, outSeconds: Math.min(outSeconds, outTime(attack) - MIN_RETURN_SECONDS) });
}

function fly(step: Step, shot: HarpoonState, attack: ShotDef, player: PlayerState): void {
  const world = step.worldOf(step.state);
  const way = Math.min(attack.speed * STEP_SECONDS, attack.reach - shot.flown);
  const strides = Math.max(1, Math.ceil(way / SHOT_STRIDE));
  const speed = lengthOf(shot.velocity) || 1;
  const unit = { x: shot.velocity.x / speed, y: shot.velocity.y / speed };
  let { position } = shot;
  for (let i = 0; i < strides; i++) {
    const next = { x: position.x + (unit.x * way) / strides, y: position.y + (unit.y * way) / strides };
    if (world.isSolid(Math.floor(next.x), Math.floor(next.y))) {
      updateShot(step, shot.id, { position });
      emit(step, "projectileLanded", { projectile: "harpoon", at: position, on: "ground" });
      return turnBack(step, shot, attack);
    }
    position = next;
    const target = strandedOf(step.state).find((actor) => !actor.isRescued && gapToStranded(step.content, position, actor) <= SHOT_RADIUS);
    if (target) {
      updateShot(step, shot.id, { position, hasHit: true });
      return strikeWithShot(step, shot, attack, player, target, position);
    }
    const [boss] = bossTargets(step.content, step.state, position, SHOT_RADIUS);
    if (boss) {
      updateShot(step, shot.id, { position, hasHit: true });
      emit(step, "projectileLanded", { projectile: "harpoon", at: position, on: "boss" });
      hitBoss(step, player.id, boss.id, attack, { weapon: shot.weapon, heavy: shot.heavy, strength: strengthOf(step.content, player, attack, closeFactor(step, attack, player, position)), isHard: boss.isHard });
      return turnBack(step, shot, attack);
    }
  }
  const flown = shot.flown + way;
  updateShot(step, shot.id, { position, flown });
  if (flown >= attack.reach - 0.001) turnBack(step, shot, attack);
}

/** Aus der Nähe richtet sie weniger aus. */
function closeFactor({ content }: Step, { close }: ShotDef, player: PlayerState, at: Vec2): number {
  const hand = handOf(player, content);
  return close !== undefined && lengthOf({ x: at.x - hand.x, y: at.y - hand.y }) < close.within ? close.factor : 1;
}

function strikeWithShot(step: Step, shot: HarpoonState, attack: ShotDef, player: PlayerState, target: StrandedState, at: Vec2): void {
  emit(step, "projectileLanded", { projectile: "harpoon", at, on: "stranded" });
  const factor = closeFactor(step, attack, player, at);
  hitStranded(step, player, target, attack, { weapon: shot.weapon, heavy: shot.heavy, factor });
  const hit = findStranded(step.state, target.id);
  if (attack.leashSeconds === undefined || !hit || !knockDown(step, hit)) return turnBack(step, shot, attack);
  updateShot(step, shot.id, { caught: target.id, velocity: { x: 0, y: 0 } });
}

/** Hält den Getroffenen fest, bis die Leine loslässt. Danach ist er eine Weile dagegen gefeit. */
function holdLeash(step: Step, shot: HarpoonState, attack: ShotDef): void {
  const caught = shot.caught === null ? undefined : findStranded(step.state, shot.caught);
  // Gerettete schwimmen frei, und wen eine andere Leine schon losgelassen hat, den hält auch diese nicht mehr.
  if (!caught || caught.isRescued || caught.action.phase !== "down") return turnBack(step, shot, attack);
  updateShot(step, shot.id, { position: boxOf(step.content, caught).middle });
  if (caught.action.elapsedSeconds < (attack.leashSeconds ?? 0)) return;
  getUp(step, caught);
  turnBack(step, shot, attack);
}

function bringBack(step: Step, shot: HarpoonState, attack: ShotDef, hand: Vec2): void {
  const { outSeconds = 0, position } = shot;
  const left = outTime(attack) - outSeconds;
  if (left <= 0.001) return endShot(step, shot);
  const share = (left / (left + STEP_SECONDS)) ** RETURN_EASE;
  const next = { x: hand.x + (position.x - hand.x) * share, y: hand.y + (position.y - hand.y) * share };
  updateShot(step, shot.id, { position: next, velocity: { x: (next.x - position.x) / STEP_SECONDS, y: (next.y - position.y) / STEP_SECONDS } });
}

function endShot(step: Step, { id, player, weapon, heavy, hasHit }: HarpoonState): void {
  updateShot(step, id, null);
  if (!hasHit) emit(step, "attackMissed", { player, weapon, heavy });
  const action = findPlayer(step.state, player)?.fighter?.action;
  if (action?.kind === "attack" && action.weapon === weapon && action.phase !== "windup") updateFighter(step, player, { action: null });
}

/** So weit käme die Harpune gerade. */
export function shotPath(world: World, hand: Vec2, aim: Vec2, reach: number): readonly Vec2[] {
  const path = [hand];
  for (let way = SHOT_STRIDE; way <= reach; way += SHOT_STRIDE) {
    const at = { x: hand.x + aim.x * way, y: hand.y + aim.y * way };
    if (world.isSolid(Math.floor(at.x), Math.floor(at.y))) break;
    path.push(at);
  }
  return path;
}
