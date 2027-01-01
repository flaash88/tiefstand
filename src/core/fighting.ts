import {
  STEP_SECONDS,
  type ActorId,
  type AttackAction,
  type CommandFailure,
  type Difficulty,
  type FighterAction,
  type FighterState,
  type GadgetDef,
  type GameContent,
  type GameState,
  type Hand,
  type InputFrame,
  type ItemId,
  type PlayerId,
  type PlayerState,
  type SpeciesId,
  type StrikeDef,
  type Vec2,
  type WeaponDef,
} from "../contracts";
import { blackOut } from "./blackout";
import { useUp } from "./carrying";
import { holdFast, ropeDown } from "./clamp";
import { effectsOf } from "./clothes";
import { fighterOf, gadgetOf, handOf, hurtFactorOf, isSafe, updateFighter, weaponInHand } from "./fighter";
import { EPSILON } from "./geometry";
import { hasItems } from "./inventory";
import { isSwimming, type Drive } from "./movement";
import { isInHarbor } from "./objects";
import { aimsAtWater, hasWaterNear, pour, pourPath } from "./pouring";
import { weaponOf } from "./pieces";
import { emit, findPlayer, updatePlayer, type Step } from "./step";
import { endWork } from "./workEnd";
import { aimOfFighter, counter, harpoonOf, shoot, shotPath, strikeGround, sweep } from "./striking";
import { setWedge } from "./wedge";
import type { World } from "./world";

/** So lange merkt sich die Figur einen etwas zu frühen Druck. */
const QUEUE_SECONDS = 0.25;
/** So lange trägt einen der Stoß nach einem Treffer. */
const SHOVE_SECONDS = 0.15;
/** Darunter ist das Leben knapp, als Anteil. */
const LOW_HEALTH = 0.25;

const countDown = (seconds: number) => (seconds <= STEP_SECONDS + EPSILON ? 0 : seconds - STEP_SECONDS);
/** Ganz feine Reste vom Rechnen mit Kommazahlen weg. */
const tidy = (value: number) => Math.round(value * 1e6) / 1e6;
const isDue = (elapsed: number, seconds: number) => elapsed >= seconds - EPSILON;

// ---- Vor der Bewegung ----

/** Lässt Zeiten laufen, nimmt neue Drucke an und sagt, ob etwas anderes als die eigenen Beine die Figur trägt. */
export function prepareFighter(step: Step, id: PlayerId, input: InputFrame): Drive | null {
  const fighter = fighterOf(step, id);
  const player = findPlayer(step.state, id);
  const { combat } = step.content.tuning;
  if (!fighter || !player || !combat) return null;
  const { queued = null, shove = null } = fighter;
  updateFighter(step, id, {
    graceSeconds: countDown(fighter.graceSeconds),
    dodgeCooldownSeconds: countDown(fighter.dodgeCooldownSeconds),
    eatCooldownSeconds: countDown(fighter.eatCooldownSeconds),
    boost: fighter.boost && fighter.boost.secondsLeft > STEP_SECONDS ? { ...fighter.boost, secondsLeft: fighter.boost.secondsLeft - STEP_SECONDS } : null,
    queued: queued && queued.secondsLeft > STEP_SECONDS ? { ...queued, secondsLeft: queued.secondsLeft - STEP_SECONDS } : null,
    shove: shove && shove.secondsLeft > STEP_SECONDS ? { ...shove, secondsLeft: shove.secondsLeft - STEP_SECONDS } : null,
  });
  heal(step, id);
  if (player.presence !== "here") return null;
  advanceAction(step, id, input);

  const { lastInput } = player.control;
  const press = pressed(input, lastInput, fighter.hand);
  if (press) updateFighter(step, id, { queued: { kind: press, secondsLeft: QUEUE_SECONDS } });
  if (findPlayer(step.state, id)?.fighter?.queued?.kind === "dodge") dodge(step, id, input);

  const now = fighterOf(step, id);
  if (now?.shove) return { speed: now.shove.speed, staysOnGround: false };
  if (now?.action?.kind !== "dodge") return null;
  const { distance, seconds } = combat.dodge;
  return { speed: ((now.action.direction === "right" ? 1 : -1) * distance) / seconds, staysOnGround: true };
}

function pressed(input: InputFrame, last: InputFrame, hand: Hand): NonNullable<NonNullable<FighterState["queued"]>["kind"]> | null {
  if (input.dodge && !last.dodge) return "dodge";
  if (hand === "tool") return null;
  if (input.mine && !last.mine) return "attack";
  return input.build && !last.build ? "gadget" : null;
}

/** Im Hafen heilt man von selbst, am Rastplatz beim Ausruhen, sonst nur, was vom Essen noch kommt. */
function heal(step: Step, id: PlayerId): void {
  const player = findPlayer(step.state, id);
  const { combat } = step.content.tuning;
  if (!player?.fighter || !combat || player.blackout) return;
  const { health, maxHealth, healing } = player.fighter;
  const share = healing ? Math.min(1, STEP_SECONDS / healing.secondsLeft) : 0;
  const eaten = healing ? healing.amount * share : 0;
  const pace = player.resting || player.sleep ? combat.restHealPerSecond : isInHarbor(step.content, step.state, player) ? combat.harborHealPerSecond : 0;
  const resting = pace * STEP_SECONDS;
  if (eaten + resting === 0) return;
  const rest = healing && { amount: healing.amount - eaten, secondsLeft: healing.secondsLeft - STEP_SECONDS };
  const isOver = !rest || rest.secondsLeft <= EPSILON;
  const healed = health + eaten + resting;
  updateFighter(step, id, {
    health: Math.min(maxHealth, isOver ? tidy(healed) : healed),
    healing: isOver ? null : rest,
  });
}

/** Beginnt, was gedrückt wurde, sobald es geht. Erst nach der Bewegung, damit das Ziel von eben gilt. */
function start(step: Step, id: PlayerId): void {
  const player = findPlayer(step.state, id);
  const { queued, action = null } = player?.fighter ?? {};
  if (!player || !queued) return;
  // Die Hand mit der Klemme ist auch frei, solange der Haken noch nachschwingt.
  if (queued.kind === "gadget" && action?.kind !== "dodge" && holdFast(step, player)) return updateFighter(step, id, { queued: null });
  if (action) return;
  const world = step.worldOf(step.state);
  if (isSwimming(player, world, step.content.tuning.player) || player.pose === "climb") return;
  if (queued.kind === "attack") windUp(step, player);
  if (queued.kind === "gadget") useGadget(step, player, world);
}

/** Ausweichen unterbricht Ausholen, Essen, Füllen und das Warten auf die Harpune, aber kein Nachschwingen. */
function isInterruptible(step: Step, action: FighterAction | null): boolean {
  if (!action) return true;
  if (action.kind === "attack") return action.phase === "windup" || isWaitingForShot(step, action);
  return action.kind === "pour" ? action.phase === "windup" : action.kind !== "dodge";
}

function isWaitingForShot({ content }: Pick<Step, "content">, { weapon, phase }: AttackAction): boolean {
  const def = content.items.find((item) => item.id === weapon);
  return phase === "strike" && def?.kind === "weapon" && def.light.kind === "shot";
}

function dodge(step: Step, id: PlayerId, { moveX }: InputFrame): void {
  const player = findPlayer(step.state, id);
  if (!player?.fighter) return;
  const { pose, facing, fighter } = player;
  // Nur mit festem Boden unter den Füßen, und am Meeresgrund auch dort nicht.
  if (isSwimming(player, step.worldOf(step.state), step.content.tuning.player)) return;
  if (fighter.dodgeCooldownSeconds > 0 || !(pose === "idle" || pose === "run") || !isInterruptible(step, fighter.action)) return;
  const back = facing === "right" ? "left" : "right";
  const direction = moveX === 0 ? back : moveX > 0 ? "right" : "left";
  if (moveX !== 0) updatePlayer(step, id, { facing: direction });
  updateFighter(step, id, { action: { kind: "dodge", elapsedSeconds: 0, direction }, queued: null });
  emit(step, "playerDodged", { player: id });
}

function windUp(step: Step, player: PlayerState): void {
  const { id } = player;
  const weapon = weaponInHand(step.content, player);
  if (!weapon || (weapon.light.kind === "shot" && harpoonOf(step.state, id))) return;
  const action: FighterAction = { kind: "attack", weapon: weapon.id, phase: "windup", heavy: false, isReleased: false, aim: aimNow(step, id, weapon.light.reach), struck: [], elapsedSeconds: 0 };
  updateFighter(step, id, { action, queued: null });
  emit(step, "attackWoundUp", { player: id, weapon: weapon.id });
}

function useGadget(step: Step, player: PlayerState, world: World): void {
  const { id, fighter } = player;
  const gadget = gadgetOf(step.content, player);
  if (!fighter || !gadget) return;
  if (gadget.use.kind === "clamp") return ropeDown(step, player, gadget.id, gadget.use);
  if (gadget.use.kind === "wedge") return setWedge(step, player, gadget.id, gadget.use);
  const { charges, reach } = gadget.use;
  const left = fighter.charges[gadget.id] ?? 0;
  const canFill = left === 0 ? hasWaterNear(step.content, world, player, reach) : left < charges && aimsAtWater(step.content, world, player, reach);
  if (canFill) updateFighter(step, id, { action: { kind: "fill", gadget: gadget.id, elapsedSeconds: 0 }, queued: null });
  else if (left > 0) {
    updateFighter(step, id, { action: { kind: "pour", gadget: gadget.id, phase: "windup", aim: aimNow(step, id, reach), elapsedSeconds: 0 }, queued: null });
  } else {
    updateFighter(step, id, { queued: null });
    emit(step, "gadgetEmpty", { player: id, gadget: gadget.id });
  }
}

function aimNow(step: Step, id: PlayerId, reach: number): Vec2 {
  const player = findPlayer(step.state, id);
  return player ? aimOfFighter(step.content, step.state, step.worldOf(step.state), player, reach) : { x: 1, y: 0 };
}

// ---- Was gerade läuft ----

/** Zählt weiter und beendet, was ohne die neue Stelle der Figur auskommt. Schläge und Güsse kommen nach der Bewegung. */
function advanceAction(step: Step, id: PlayerId, input: InputFrame): void {
  const fighter = fighterOf(step, id);
  const { combat } = step.content.tuning;
  if (!fighter?.action || !combat) return;
  const elapsedSeconds = fighter.action.elapsedSeconds + STEP_SECONDS;
  const action: FighterAction =
    fighter.action.kind === "attack" && fighter.action.phase === "windup"
      ? { ...fighter.action, elapsedSeconds, isReleased: fighter.action.isReleased || !input.mine }
      : { ...fighter.action, elapsedSeconds };
  updateFighter(step, id, { action });
  const { content } = step;
  if (action.kind === "dodge" && isDue(elapsedSeconds, combat.dodge.seconds)) {
    updateFighter(step, id, { action: null, dodgeCooldownSeconds: combat.dodge.cooldownSeconds });
  }
  if (action.kind === "eat") {
    const food = content.items.find((item) => item.id === action.food);
    if (food?.kind !== "food") updateFighter(step, id, { action: null });
    else if (isDue(elapsedSeconds, food.eatSeconds)) swallow(step, id, food.id);
  }
  if (action.kind === "fill") {
    const gadget = content.items.find((item) => item.id === action.gadget);
    if (gadget?.kind !== "gadget" || gadget.use.kind !== "pour") updateFighter(step, id, { action: null });
    else if (isDue(elapsedSeconds, gadget.use.fillSeconds)) {
      updateFighter(step, id, { action: null, charges: { ...fighter.charges, [gadget.id]: gadget.use.charges } });
      emit(step, "gadgetFilled", { player: id, gadget: gadget.id });
    }
  }
}

function swallow(step: Step, id: PlayerId, item: ItemId): void {
  const player = findPlayer(step.state, id);
  const { combat } = step.content.tuning;
  const food = step.content.items.find((candidate) => candidate.id === item);
  const paid = player && useUp(player, [{ item, count: 1 }]);
  if (!player?.fighter || !combat || food?.kind !== "food" || !paid) return updateFighter(step, id, { action: null });
  const { health, maxHealth, boost } = player.fighter;
  updatePlayer(step, id, paid);
  updateFighter(step, id, {
    action: null,
    health: Math.min(maxHealth, tidy(health + food.heals / 2)),
    healing: { amount: food.heals / 2, secondsLeft: combat.eating.healSeconds },
    eatCooldownSeconds: combat.eating.cooldownSeconds,
    boost: food.boost ? { food: item, secondsLeft: food.boost.seconds } : boost,
  });
  emit(step, "foodEaten", { player: id, food: item });
}

/** Wer isst, geht langsam. */
export function paceOf({ tuning }: GameContent, { fighter }: PlayerState): number {
  return fighter?.action?.kind === "eat" ? (tuning.combat?.eating.speedFactor ?? 1) : 1;
}

// ---- Nach der Bewegung ----

/** Zielt, schlägt zu und schüttet, von dort, wo die Figur jetzt steht. */
export function act(step: Step, id: PlayerId): void {
  start(step, id);
  const player = findPlayer(step.state, id);
  const action = player?.fighter?.action;
  if (!player || !action) return;
  if (isSwimming(player, step.worldOf(step.state), step.content.tuning.player) && action.kind !== "dodge") return updateFighter(step, id, { action: null });
  if (action.kind === "attack") attack(step, id, action);
  if (action.kind === "pour") pourOut(step, player, action);
}

function face(step: Step, id: PlayerId, aim: Vec2): void {
  // Fast senkrecht bleibt die Blickrichtung.
  if (Math.abs(aim.x) > 0.1) updatePlayer(step, id, { facing: aim.x > 0 ? "right" : "left" });
}

function attack(step: Step, id: PlayerId, before: AttackAction): void {
  const fighting = findPlayer(step.state, id);
  const weapon = fighting && weaponOf(step.content, fighting.inventory, before.weapon);
  if (!weapon) return updateFighter(step, id, { action: null });
  let action = before;
  if (action.phase === "windup") {
    action = { ...action, aim: aimNow(step, id, weapon.light.reach) };
    const heavy = !action.isReleased && isDue(action.elapsedSeconds, weapon.heavy.windupSeconds);
    if (heavy || (action.isReleased && isDue(action.elapsedSeconds, weapon.light.windupSeconds))) {
      action = { ...action, phase: "strike", heavy, elapsedSeconds: 0 };
      emit(step, "attackSwung", { player: id, weapon: weapon.id, heavy });
      const player = findPlayer(step.state, id);
      const shot = weapon[heavy ? "heavy" : "light"];
      if (player && shot.kind === "shot") shoot(step, player, weapon, heavy, action.aim, shot);
    }
  }
  face(step, id, action.aim);
  const def = weapon[action.heavy ? "heavy" : "light"];
  // Ein Schuss ist vorbei, wenn das Geschoss zurück ist.
  if (def.kind === "shot" || action.phase === "windup") return updateFighter(step, id, { action });

  if (action.phase === "strike") {
    if (isDue(action.elapsedSeconds, def.activeSeconds)) {
      if (action.struck.length === 0) emit(step, "attackMissed", { player: id, weapon: weapon.id, heavy: action.heavy });
      action = { ...action, phase: "recover", elapsedSeconds: 0 };
    } else if (def.counters) {
      // Wer sich quer stellt, wartet auf den Angriff. Was dann geschieht, steht bei `hurtPlayer`.
      return updateFighter(step, id, { action });
    } else {
      const struck = sweep(step, id, action, def);
      // Nur im ersten Augenblick, sonst hagelt es Funken.
      if (action.elapsedSeconds === 0 && struck.length === 0) strikeGround(step, id, action, def);
      action = { ...action, struck };
    }
  } else if (isDue(action.elapsedSeconds, def.recoverSeconds)) return updateFighter(step, id, { action: null });
  updateFighter(step, id, { action });
}

function pourOut(step: Step, player: PlayerState, action: Extract<FighterAction, { kind: "pour" }>): void {
  const { id, fighter } = player;
  const gadget = step.content.items.find((item) => item.id === action.gadget);
  if (gadget?.kind !== "gadget" || gadget.use.kind !== "pour" || !fighter) return updateFighter(step, id, { action: null });
  const { use } = gadget;
  if (action.phase === "recover") {
    face(step, id, action.aim);
    if (isDue(action.elapsedSeconds, use.recoverSeconds)) updateFighter(step, id, { action: null });
    return;
  }
  const aim = aimNow(step, id, use.reach);
  face(step, id, aim);
  if (!isDue(action.elapsedSeconds, use.windupSeconds)) return updateFighter(step, id, { action: { ...action, aim } });
  updateFighter(step, id, {
    action: { ...action, aim, phase: "recover", elapsedSeconds: 0 },
    charges: { ...fighter.charges, [gadget.id]: Math.max(0, (fighter.charges[gadget.id] ?? 0) - 1) },
  });
  pour(step, player, gadget.id, use, pourPath(step.worldOf(step.state), step.content, handOf(player, step.content), aim, aimDistance(step.content, player, use.reach), use.reach));
}

function aimDistance(content: GameContent, player: PlayerState, reach: number): number {
  const { aim } = player.control.lastInput;
  const hand = handOf(player, content);
  return aim ? Math.hypot(aim.x - hand.x, aim.y - hand.y) : reach;
}

/** Wohin fliegt, wofür die Figur gerade ausholt? */
export function trajectoryOf(content: GameContent, state: GameState, world: World, player: PlayerState): readonly Vec2[] | null {
  const action = player.fighter?.action;
  if (!action || !("phase" in action) || action.phase !== "windup") return null;
  const hand = handOf(player, content);
  if (action.kind === "pour") {
    const gadget = gadgetOf(content, player);
    if (gadget?.use.kind !== "pour") return null;
    const { reach } = gadget.use;
    return pourPath(world, content, hand, aimOfFighter(content, state, world, player, reach), aimDistance(content, player, reach), reach);
  }
  const weapon = weaponInHand(content, player);
  if (weapon?.light.kind !== "shot") return null;
  return shotPath(world, hand, aimOfFighter(content, state, world, player, weapon.light.reach), weapon.light.reach);
}

// ---- Getroffen werden ----

export interface Injury {
  readonly by: SpeciesId;
  /** Wer angreift. Er kann schon fort sein, wenn sein Geschoss ankommt. */
  readonly attacker: ActorId;
  readonly damage: number;
  /** Von hier kommt der Stoß. */
  readonly from: Vec2;
  readonly knockback: number;
  readonly breaksGuard?: boolean;
  /** So lange kann aus derselben Ansage noch etwas nachkommen, etwa Steine. Bis dahin ist die Figur sicher, denn eine Ansage trifft nur einmal. */
  readonly trailSeconds?: number;
}

/** Hält die Figur gerade etwas quer, das diesen Angriff abfängt? Von hinten hilft es nicht. */
function guardAgainst(content: GameContent, { position, facing, fighter, inventory }: PlayerState, { from, breaksGuard }: Injury): { weapon: ItemId; strike: StrikeDef } | null {
  const action = fighter?.action;
  if (breaksGuard || action?.kind !== "attack" || action.phase !== "strike") return null;
  const strike = weaponOf(content, inventory, action.weapon)?.[action.heavy ? "heavy" : "light"];
  if (strike?.kind !== "strike" || !strike.counters) return null;
  const ahead = (from.x - position.x) * (facing === "right" ? 1 : -1);
  return ahead >= -content.tuning.player.width / 2 ? { weapon: action.weapon, strike } : null;
}

/** Fängt den Angriff ab und schlägt zurück. Danach schwingt die Figur nach und ist wieder zu treffen. */
function catchAttack(step: Step, id: PlayerId, { by, attacker, from }: Injury, { weapon, strike }: { weapon: ItemId; strike: StrikeDef }): void {
  const action = findPlayer(step.state, id)?.fighter?.action;
  if (action?.kind !== "attack") return;
  emit(step, "attackCaught", { player: id, weapon, by, from });
  const isStruck = counter(step, id, attacker, weapon, strike);
  updateFighter(step, id, { action: { ...action, phase: "recover", elapsedSeconds: 0, struck: isStruck ? [attacker] : [] } });
}

/** Trifft eine Figur, wenn sie gerade zu treffen ist. `caught`: Sie hat den Angriff abgefangen. */
export function hurtPlayer(step: Step, id: PlayerId, injury: Injury): "hurt" | "caught" | "missed" {
  const { by, damage: strength, from, knockback, trailSeconds = 0 } = injury;
  const player = findPlayer(step.state, id);
  const { combat } = step.content.tuning;
  // Im Hafen ist man sicher, auch vor einem Angriff, der draußen begonnen hat.
  if (!player?.fighter || !combat || isSafe(player) || isInHarbor(step.content, step.state, player)) return "missed";
  const guard = guardAgainst(step.content, player, injury);
  if (guard) {
    catchAttack(step, id, injury, guard);
    return "caught";
  }
  const { health: before, maxHealth } = player.fighter;
  const { protectionPercent } = effectsOf(step.content, player, isSwimming(player, step.worldOf(step.state), step.content.tuning.player));
  // Nicht auf ganze Leben gerundet: Sonst wäre ein einzelnes Teil gegen kleine Treffer wertlos.
  const health = Math.max(0, tidy(before - strength * hurtFactorOf(step.content, player) * (1 - protectionPercent / 100)));
  const side = player.position.x < from.x ? -1 : 1;
  updateFighter(step, id, {
    health,
    graceSeconds: Math.max(combat.graceSeconds, trailSeconds),
    shove: knockback > 0 ? { speed: side * knockback, secondsLeft: SHOVE_SECONDS } : null,
  });
  emit(step, "playerHurt", { player: id, by, damage: tidy(before - health), health, from });
  endWork(step, id, "hurt");
  const low = maxHealth * LOW_HEALTH;
  if (before >= low && health < low && health > 0) emit(step, "healthLow", { player: id, health });
  if (health === 0) blackOut(step, id, "health");
  return "hurt";
}

// ---- Befehle ----

export function equip(step: Step, player: PlayerState, id: ItemId): CommandFailure | null {
  const fighter = fighterOf(step, player.id);
  if (!fighter) return "notImplemented";
  const item = step.content.items.find((candidate) => candidate.id === id);
  if (item?.kind !== "weapon" && item?.kind !== "gadget") return "unknownId";
  if (!hasItems(player.inventory, { item: id, count: 1 })) return "missingItems";
  const slot = item.kind === "weapon" ? item.slot : "gadget";
  if (fighter.equipment[slot] === id) return null;
  updateFighter(step, player.id, { equipment: { ...fighter.equipment, [slot]: id }, ...letGo(step, fighter) });
  return null;
}

/** Neues kommt gleich an seinen Platz, wenn dort noch nichts ist. */
export function fillEmptySlot(step: Step, id: PlayerId, item: WeaponDef | GadgetDef): void {
  const fighter = fighterOf(step, id);
  const slot = item.kind === "weapon" ? item.slot : "gadget";
  if (fighter?.equipment[slot] === null) updateFighter(step, id, { equipment: { ...fighter.equipment, [slot]: item.id } });
}

export function takeInHand(step: Step, player: PlayerState, hand: Hand): CommandFailure | null {
  const fighter = fighterOf(step, player.id);
  if (!fighter) return "notImplemented";
  if (hand !== "tool" && fighter.equipment[hand] === null) return "missingItems";
  if (hand !== fighter.hand) updateFighter(step, player.id, { hand, ...letGo(step, fighter) });
  return null;
}

/** Beim Wechseln endet das Ausholen, und die Leine der Harpune läuft allein weiter. Nachschwingen bleibt. */
const letGo = (step: Step, { action }: FighterState): Partial<FighterState> => {
  const isLoose = action !== null && (action.kind === "attack" || action.kind === "pour") && isInterruptible(step, action);
  return isLoose ? { action: null, queued: null } : { queued: null };
};

export function eat(step: Step, player: PlayerState, id: ItemId): CommandFailure | null {
  const fighter = fighterOf(step, player.id);
  if (!fighter) return "notImplemented";
  if (step.content.items.find((item) => item.id === id)?.kind !== "food") return "unknownId";
  if (!hasItems(player.inventory, { item: id, count: 1 })) return "missingItems";
  const world = step.worldOf(step.state);
  if (fighter.action || fighter.eatCooldownSeconds > 0 || isSwimming(player, world, step.content.tuning.player)) return "notReady";
  updateFighter(step, player.id, { action: { kind: "eat", food: id, elapsedSeconds: 0 } });
  return null;
}

export function setDifficulty(step: Step, player: PlayerState, difficulty: Difficulty): CommandFailure | null {
  const fighter = fighterOf(step, player.id);
  if (!fighter) return "notImplemented";
  if (!Object.hasOwn(step.content.tuning.combat?.difficulties ?? {}, difficulty)) return "unknownId";
  if (fighter.difficulty === difficulty) return null;
  updateFighter(step, player.id, { difficulty });
  emit(step, "difficultyChanged", { player: player.id, difficulty });
  return null;
}
