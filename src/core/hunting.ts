import { STEP_SECONDS, type ActorAction, type GameContent, type PlayerId, type PlayerState, type SpeciesDef, type SpitState, type StrandedState, type Vec2 } from "../contracts";
import { isSafe } from "./fighter";
import { hurtPlayer } from "./fighting";
import { EPSILON } from "./geometry";
import { isInHarborAt, isInHarbor } from "./objects";
import { effectsOf } from "./clothes";
import { isSwimming, overlapsSolid } from "./movement";
import { isStandingAt, walkway } from "./paths";
import { randomAt } from "./random";
import { isLineOpen } from "./sight";
import { spitAt } from "./spit";
import { emit, type Step } from "./step";
import { attackOf, countDown, findStranded, isClinging, isRollingAttack, nameOf, speciesOf, strandedOf, updateStranded } from "./stranded";
import type { World } from "./world";

/** Wen er einmal bemerkt hat, den verliert er erst so viel weiter weg aus den Augen. */
const MEMORY = 1.5;
/** So lange weiß er noch von jemandem, den er nicht mehr sieht. Länger als er in Deckung bleibt. */
const FORGET_SECONDS = 8;
/** So weit sucht er einen Weg. */
const WAY = 14;
/** Näher als dieser Anteil seiner Reichweite kommt er zum Zuschlagen, damit ein halber Schritt zurück nicht schon genügt. */
const EAGER = 0.9;
/** So lange versucht er es, bevor er sich zurückzieht. */
const PATIENCE = 5;
/** So lange bleibt er dann in Deckung. */
export const COVER_SECONDS = 5;
/** So lange nach dem letzten Treffer beginnt er sich dort zu erholen, und zwar um diesen Anteil seines Lebens je Sekunde. */
const CALM_SECONDS = 2;
const RECOVERY = 0.1;
/** Wer gerade nicht drankommt, hält diesen Abstand. */
const LURK = 3.5;
/** So weit ist noch jemand da, für den es sich zu bewegen lohnt. Weiter weg zählt niemand mit. */
export const AWAKE = 40;
/** So weit streift er ohne Ziel um seinen Platz, und so lange überlegt er dazwischen. */
const STROLL = 2.5;
const STROLL_SECONDS = 3;
const STROLL_PACE = 0.35;
/** So hoch springt der Seestern zurück an die Decke. */
const LEAP = 9;
/** Die Schere reicht ein Stück über seinen Rücken hinaus. */
const CLAW_ABOVE = 0.6;

/** Was er in diesem Schritt mit seinen Beinen macht, in Feldern pro Sekunde, nach rechts und nach unten positiv. */
export interface Stride {
  readonly walk: number;
  readonly leap?: number;
}
const STILL: Stride = { walk: 0 };

const middleOf = ({ position: { x, y } }: Pick<StrandedState, "position">, { height }: Pick<SpeciesDef, "height">): Vec2 => ({ x, y: y - height / 2 });
const sideOf = (from: number, to: number) => (to < from ? -1 : 1);
/** Die Krabbe flieht seitwärts und schaut dabei zur Figur. Alle anderen laufen, wohin sie schauen. */
const headingOf = (actor: StrandedState) => ((actor.coverSeconds ?? 0) > 0 && actor.coverSide) || forward(actor);
const facingOf = (side: number) => (side < 0 ? "left" : "right");
const forward = ({ facing }: StrandedState) => (facing === "left" ? -1 : 1);
/** Steht jemand genau über oder unter ihm? Dann schaut er weiter, wohin er schaut, und bleibt stehen. Sonst liefe er immer hin und her. */
const isAlignedWith = ({ position }: StrandedState, x: number) => Math.abs(x - position.x) < ALIGNED;
const ALIGNED = 0.2;
const sideTo = (actor: StrandedState, x: number) => (isAlignedWith(actor, x) ? forward(actor) : sideOf(actor.position.x, x));

/** Lässt er sich gerade auf diese Figur ein? Im Hafen, im Wasser und ohnmächtig ist sie sicher vor ihm. */
function isPrey({ content, state }: Pick<Step, "content" | "state">, world: World, player: PlayerState): boolean {
  const { x, y } = player.position;
  if (player.presence !== "here" || player.blackout || !player.fighter) return false;
  return !world.isUnderWater(x, y - content.tuning.player.height / 2) && !isInHarbor(content, state, player);
}

const sees = (world: World, eye: Vec2, chest: Vec2, sight: number) => Math.hypot(chest.x - eye.x, chest.y - eye.y) <= sight && isLineOpen(world, eye, chest);

/** Sucht sich den Nächsten, den er sieht. Wer ihm schon aufgefallen ist, bleibt es eine Weile auch hinter Fels. */
function choosePrey(step: Step, world: World, actor: StrandedState, def: SpeciesDef): PlayerState | null {
  const eye = middleOf(actor, def);
  const { height } = step.content.tuning.player;
  let nearest: PlayerState | null = null;
  let best = Infinity;
  for (const player of step.state.players) {
    if (!isPrey(step, world, player)) continue;
    const chest = { x: player.position.x, y: player.position.y - height / 2 };
    const distance = Math.hypot(chest.x - eye.x, chest.y - eye.y);
    const isKnown = actor.action.target === player.id && distance <= def.sight * MEMORY && (actor.unseenSeconds ?? 0) < FORGET_SECONDS;
    // Wer einem den Rücken kehrt, hört einen nur. Wem man schon aufgefallen ist, den täuschen leise Stiefel nicht mehr.
    const isBehind = actor.action.target !== player.id && (chest.x - eye.x) * forward(actor) < 0;
    const { hearingRangeFactor } = isBehind ? effectsOf(step.content, player, isSwimming(player, world, step.content.tuning.player)) : { hearingRangeFactor: 1 };
    const isSeen = sees(world, eye, chest, def.sight * hearingRangeFactor);
    // Wen er sieht, der geht vor.
    const rank = distance + (isSeen ? 0 : def.sight * MEMORY);
    if ((isSeen || isKnown) && rank < best) [nearest, best] = [player, rank];
  }
  return nearest;
}

/** Trifft die Schere von hier aus jemanden an dieser Stelle? Gemessen ab der Vorderkante. */
function pinches(content: GameContent, at: Vec2, side: number, def: SpeciesDef, target: Vec2, reach: number): boolean {
  const { width, height } = content.tuning.player;
  const gap = (target.x - at.x) * side - width / 2 - def.width / 2;
  const isAhead = (target.x - at.x) * side + width / 2 > 0;
  const isLevel = target.y > at.y - def.height - CLAW_ABOVE && target.y - height < at.y;
  return isAhead && gap <= reach && isLevel;
}

const touches = (content: GameContent, actor: StrandedState, def: SpeciesDef, { x, y }: Vec2) => {
  const { width, height } = content.tuning.player;
  return Math.abs(x - actor.position.x) < (width + def.width) / 2 && y > actor.position.y - def.height && y - height < actor.position.y;
};

/** Trifft es von hier aus jemanden an dieser Stelle? Die Stacheln des nassen Igels stehen nach allen Seiten, die Schere nur nach vorn. */
const reaches = (content: GameContent, at: Vec2, side: number, def: SpeciesDef, target: Vec2, reach: number) =>
  pinches(content, at, side, def, target, reach) || (def.behavior === "roll" && pinches(content, at, -side, def, target, reach));

const inPhase = (phase: ActorAction["phase"], target: string | null): ActorAction => ({ phase, elapsedSeconds: 0, target });
/** Der nächste Teil desselben Angriffs. */
const goOn = (phase: ActorAction["phase"], { target, wet = false }: ActorAction): ActorAction => ({ ...inPhase(phase, target), ...(wet && { wet }) });

/** Ist bei dieser Figur noch einer der wenigen Plätze zum Angreifen frei? */
function hasTurn(step: Step, id: string, prey: PlayerId): boolean {
  const busy = strandedOf(step.state).filter((other) => other.id !== id && other.action.target === prey && (other.action.phase === "announce" || other.action.phase === "attack"));
  return busy.length < (step.content.tuning.combat?.attackers ?? 1);
}

/** Was er als Nächstes tut. Liefert, wohin ihn seine Beine tragen. */
export function decide(step: Step, id: string, world: World): Stride {
  const actor = findStranded(step.state, id);
  const def = actor && speciesOf(step.content, actor);
  // Wer nichts sieht, tut nichts.
  if (!actor || !def || def.sight <= 0 || actor.action.phase === "down") return STILL;
  tire(step, actor);
  const { action } = actor;
  const elapsedSeconds = action.elapsedSeconds + STEP_SECONDS;
  const isOver = (seconds: number) => elapsedSeconds >= seconds - EPSILON;
  const carryOn = () => updateStranded(step, id, { action: { ...action, elapsedSeconds } });
  const attack = attackOf(def, action);

  switch (action.phase) {
    case "announce":
      if (!isOver(attack.announceSeconds)) carryOn();
      else {
        updateStranded(step, id, { action: { ...goOn("attack", action), struck: [] } });
        emit(step, "strandedAttacked", nameOf(actor));
        if (def.behavior === "cling") spit(step, actor, def);
      }
      return STILL;
    case "attack":
      return strike(step, actor, def, isOver(attack.attackSeconds), elapsedSeconds);
    case "open":
      if (isOver(attack.openSeconds)) updateStranded(step, id, { action: inPhase("idle", action.target), pauseSeconds: attack.pauseSeconds });
      else carryOn();
      return STILL;
    default:
      return roam(step, actor, def, world);
  }
}

function tire(step: Step, { id, pauseSeconds = 0, coverSeconds = 0 }: StrandedState): void {
  if (pauseSeconds > 0) updateStranded(step, id, { pauseSeconds: countDown(pauseSeconds) });
  if (coverSeconds > 0) updateStranded(step, id, { coverSeconds: countDown(coverSeconds) });
}

// ---- Angriff ----

function strike(step: Step, actor: StrandedState, def: SpeciesDef, isOver: boolean, elapsedSeconds: number): Stride {
  const attack = attackOf(def, actor.action);
  const side = forward(actor);
  // Nass sticht der Igel im Stehen zu.
  const isRolling = isRollingAttack(def, actor.action);
  if (def.behavior !== "cling") {
    for (const player of step.state.players) {
      if (actor.action.struck?.includes(player.id) || isSafe(player)) continue;
      const isHit =
        isRolling
          ? touches(step.content, actor, def, player.position)
          : reaches(step.content, actor.position, side, def, player.position, attack.reach) &&
            isLineOpen(step.worldOf(step.state), middleOf(actor, def), { x: player.position.x, y: player.position.y - step.content.tuning.player.height / 2 });
      if (!isHit) continue;
      const { damage, knockback, breaksGuard } = attack;
      const outcome = hurtPlayer(step, player.id, { by: def.id, attacker: actor.id, damage, from: actor.position, knockback, breaksGuard });
      const { action } = findStranded(step.state, actor.id) ?? actor;
      if (outcome === "caught") {
        // Der Angriff ist vorbei, auch für alle anderen, die er noch getroffen hätte.
        updateStranded(step, actor.id, { action: goOn("open", action) });
        return STILL;
      }
      if (outcome === "hurt") updateStranded(step, actor.id, { action: { ...action, struck: [...(action.struck ?? []), player.id] } });
    }
  }
  const { action } = findStranded(step.state, actor.id) ?? actor;
  // Vor dem Hafen kommt er zum Stehen.
  const isStopped = isRolling && closedTo(step)({ x: actor.position.x + (side * def.width) / 2, y: actor.position.y });
  const ends = isOver || isStopped;
  updateStranded(step, actor.id, { action: ends ? goOn("open", action) : { ...action, elapsedSeconds } });
  return isRolling && !ends ? { walk: side * (attack.speed ?? def.speed) } : STILL;
}

/** Gegen eine Wand gerollt: Er prallt ab, schaut in die andere Richtung und liegt offen. */
export function crash(step: Step, actor: StrandedState, side: -1 | 1): void {
  emit(step, "strandedCrashed", { ...nameOf(actor), side });
  updateStranded(step, actor.id, {
    action: inPhase("open", actor.action.target),
    facing: facingOf(-side),
    velocity: { x: -side * BOUNCE, y: -BOUNCE },
    isOutwitted: true,
  });
}
/** So schnell springt er zurück. */
const BOUNCE = 4;

/** So weit vor der Mitte und so weit von Decke oder Boden weg sitzt das Maul, wenn er spuckt. */
const MOUTH = { ahead: 0.8, off: 1.4 } as const;

/** Ist davor Fels oder hängt es ins Wasser, kommt es aus der Mitte. */
function mouthOf(world: World, actor: StrandedState, def: SpeciesDef): Vec2 {
  const { x, y } = actor.position;
  const middle = middleOf(actor, def);
  const mouth = { x: x + forward(actor) * MOUTH.ahead, y: isClinging(actor, def, world) ? y - def.height + MOUTH.off : y - MOUTH.off };
  // Eine offene Linie sagt nichts über das letzte Feld.
  const isFree = !world.isSolid(Math.floor(mouth.x), Math.floor(mouth.y)) && !world.isUnderWater(mouth.x, mouth.y);
  return isFree && isLineOpen(world, middle, mouth) ? mouth : middle;
}

/** Wo die Spucke losfliegt und wohin, wenn er jetzt spuckt. Danach richtet sich auch das Zeichen am Bildrand. */
export function spitFrom({ tuning }: GameContent, world: World, actor: StrandedState, def: SpeciesDef, target: PlayerState): Pick<SpitState, "position" | "velocity"> {
  const position = mouthOf(world, actor, def);
  const middle = { x: target.position.x, y: target.position.y - tuning.player.height / 2 };
  return { position, velocity: spitAt(position, middle, def.attack.speed ?? def.speed) };
}

function spit(step: Step, actor: StrandedState, def: SpeciesDef): void {
  const target = step.state.players.find(({ id }) => id === actor.action.target);
  if (!target) return;
  const shot: SpitState = {
    id: `${actor.id}-${step.state.tick}`,
    kind: "spit",
    actor: actor.id,
    species: actor.species,
    ...spitFrom(step.content, step.worldOf(step.state), actor, def, target),
    flown: 0,
  };
  step.state = { ...step.state, projectiles: [...(step.state.projectiles ?? []), shot] };
}

// ---- Dazwischen ----

function roam(step: Step, before: StrandedState, def: SpeciesDef, world: World): Stride {
  const { id } = before;
  const actor = findStranded(step.state, id) ?? before;
  const prey = choosePrey(step, world, actor, def);
  if ((prey?.id ?? null) !== actor.action.target) updateStranded(step, id, { action: inPhase("idle", prey?.id ?? null) });
  const isHanging = isClinging(actor, def, world);
  const isStanding = isStandingAt(world, def, actor.position);
  // In der Luft geht es dorthin weiter, wohin er lief. Der Seestern fällt gerade hinunter.
  if (!isStanding && !isHanging) {
    if (prey && actor.coverSide) watch(step, actor, def, prey);
    return actor.velocity.x === 0 && def.behavior !== "cling" ? { walk: headingOf(actor) * paceOf(actor, def) } : STILL;
  }

  if (def.behavior === "cling" && !isHanging && actor.wetSeconds === 0) {
    const back = climbBack(step, actor, def, world);
    if (back) return back;
  }
  if (!prey) {
    settleDown(step, actor);
    return follow(step, actor, def, world, isHanging) ?? stroll(step, actor, def, world);
  }
  if (actor.lured) updateStranded(step, id, { lured: null });
  const chest = { x: prey.position.x, y: prey.position.y - step.content.tuning.player.height / 2 };
  const unseenSeconds = sees(world, middleOf(actor, def), chest, def.sight) ? 0 : (actor.unseenSeconds ?? 0) + STEP_SECONDS;
  if (unseenSeconds !== (actor.unseenSeconds ?? 0)) updateStranded(step, id, { unseenSeconds });

  const can = reachFrom(step, actor, def, world, prey, isHanging);
  const unreachedSeconds = can.reaches ? 0 : (actor.unreachedSeconds ?? 0) + STEP_SECONDS;
  const wasJustHit = actor.hitAtTick !== undefined && step.state.tick - actor.hitAtTick <= 1;
  // Ein Sprung zählt noch nicht als unerreichbarer Platz.
  const isFirmlyThere = prey.pose !== "jump" && prey.pose !== "fall";
  const givesUp = unreachedSeconds >= PATIENCE || (wasJustHit && !can.reaches && isFirmlyThere);
  if (givesUp) updateStranded(step, id, { coverSeconds: COVER_SECONDS, coverSide: 0, unreachedSeconds: 0 });
  else if (unreachedSeconds !== (actor.unreachedSeconds ?? 0)) updateStranded(step, id, { unreachedSeconds });
  const isReady = can.now && (actor.pauseSeconds ?? 0) === 0;
  if (givesUp || (actor.coverSeconds ?? 0) > 0) {
    if (givesUp || !isReady || !isCornered(actor, def) || !hasTurn(step, id, prey.id)) return hide(step, actor, def, world, prey, isHanging);
    // Wer ihr auf der Flucht im Nacken sitzt, den schnappt sie. Danach flieht sie nicht mehr.
    updateStranded(step, id, { coverSeconds: 0 });
  }

  const side = sideTo(actor, prey.position.x);
  turn(step, actor, side);
  const isWet = actor.wetSeconds > 0;
  // Nass kann der Igel nicht rollen.
  const isUnable = def.behavior === "roll" && isWet && !def.wetAttack;
  if (isReady && !isUnable) {
    if (hasTurn(step, id, prey.id)) {
      const action = { ...inPhase("announce", prey.id), ...(isWet && { wet: true }) };
      updateStranded(step, id, { action });
      emit(step, "strandedAnnounced", { ...nameOf(actor), seconds: attackOf(def, action).announceSeconds });
    }
    return STILL;
  }
  if (can.now || isUnable || can.stays || isAlignedWith(actor, prey.position.x)) return STILL;
  return advanceBy(step, actor, def, world, side, isHanging);
}

/** Flieht sie schon lang genug, um nach dem zu schnappen, der ihr nachrückt? */
const isCornered = ({ wetSeconds, coverSeconds = 0 }: StrandedState, { wetFlight }: SpeciesDef): boolean =>
  wetSeconds > 0 && wetFlight !== undefined && coverSeconds <= wetFlight.seconds - wetFlight.snapAfterSeconds + EPSILON;

/** Vergisst, was ihn aufgehalten hat. */
function settleDown(step: Step, { id, unreachedSeconds = 0, unseenSeconds = 0 }: StrandedState): void {
  if (unreachedSeconds > 0 || unseenSeconds > 0) updateStranded(step, id, { unreachedSeconds: 0, unseenSeconds: 0 });
}

function turn(step: Step, actor: StrandedState, side: number): void {
  if (forward(actor) !== side) updateStranded(step, actor.id, { facing: facingOf(side) });
}

const paceOf = ({ wetSeconds }: StrandedState, { speed, wetSpeedFactor = 1 }: SpeciesDef) => speed * (wetSeconds > 0 ? wetSpeedFactor : 1);

interface Reach {
  /** Kann er von hier aus zuschlagen? */
  readonly now: boolean;
  /** Käme er überhaupt an die Figur heran? */
  readonly reaches: boolean;
  /** Er wartet lieber, wo er ist. */
  readonly stays: boolean;
}

function reachFrom(step: Step, actor: StrandedState, def: SpeciesDef, world: World, prey: PlayerState, isHanging: boolean): Reach {
  const { content } = step;
  const { position } = actor;
  const target = prey.position;
  const side = sideTo(actor, target.x);
  const chest = { x: target.x, y: target.y - content.tuning.player.height / 2 };
  const eye = middleOf(actor, def);
  const isWet = actor.wetSeconds > 0;
  const reach = attackOf(def, { wet: isWet }).reach * EAGER;
  if (def.behavior === "cling") {
    const now = Math.hypot(chest.x - eye.x, chest.y - eye.y) <= def.attack.reach && isLineOpen(world, eye, chest);
    return { now, reaches: now, stays: !isHanging };
  }
  const isClosed = closedTo(step);
  if (def.behavior === "roll" && !(isWet && def.wetAttack)) {
    const isThere = (at: Vec2) => touches(content, { ...actor, position: at }, def, target);
    const canGet = (climbs: boolean) => isThere(position) || some(walkway(world, def, position, side, WAY, isClosed, climbs), isThere);
    // Er rollt nur, wo keine Stufe im Weg ist, und nur, was man auch kommen sieht. Sonst läuft er erst näher heran.
    const isNear = Math.hypot(chest.x - eye.x, chest.y - eye.y) <= def.sight;
    return { now: isNear && canGet(false) && isLineOpen(world, eye, chest), reaches: canGet(true), stays: false };
  }
  const now = reaches(content, position, side, def, target, reach) && isLineOpen(world, eye, chest);
  const canReach =
    now ||
    some(walkway(world, def, position, side, WAY, isClosed), (at) => reaches(content, at, side, def, target, reach) && isLineOpen(world, middleOf({ position: at }, def), chest));
  const gap = Math.abs(target.x - position.x) - def.width / 2;
  return { now, reaches: canReach, stays: gap < LURK && !isAmongFirst(step, actor, target) };
}

/** Gehört er zu den Nächsten, die herandürfen? Alle anderen lauern. */
function isAmongFirst(step: Step, actor: StrandedState, target: Vec2): boolean {
  const own = Math.abs(actor.position.x - target.x);
  const nearer = strandedOf(step.state).filter(
    (other) => other.id !== actor.id && other.action.target === actor.action.target && !other.isRescued && Math.abs(other.position.x - target.x) < own,
  );
  return nearer.length < (step.content.tuning.combat?.attackers ?? 1);
}

function some(way: Iterable<Vec2>, isIt: (at: Vec2) => boolean): boolean {
  for (const at of way) if (isIt(at)) return true;
  return false;
}

/** In den Hafen geht keiner. */
const closedTo = ({ content, state }: Step) => (at: Vec2) => isInHarborAt(content, state, { x: at.x, y: at.y - EPSILON });

/** Ein Stück zu dieser Seite, wenn es dort weitergeht. */
function advanceBy(step: Step, actor: StrandedState, def: SpeciesDef, world: World, side: number, isHanging: boolean, pace = 1): Stride {
  const { position } = actor;
  if (isHanging) {
    const ahead = { x: position.x + side * 0.1, y: position.y };
    const edge = ahead.x + (side * def.width) / 2;
    const hasHold = world.isSolid(Math.floor(edge), Math.floor(position.y - def.height - 0.1)) && !overlapsSolid(ahead, world, def);
    if (!hasHold) return STILL;
  } else {
    if (walkway(world, def, position, side, 0.5, closedTo(step)).next().done) return STILL;
    if (isCrowded(step, actor, def, side)) return STILL;
  }
  return go(step, actor, def, side, pace);
}

function go(step: Step, actor: StrandedState, def: SpeciesDef, side: number, pace = 1): Stride {
  turn(step, actor, side);
  return { walk: side * paceOf(actor, def) * pace };
}

/** Steht ihm dort schon ein anderer im Weg? */
const isCrowded = (step: Step, { id, position }: StrandedState, { width }: SpeciesDef, side: number): boolean =>
  strandedOf(step.state).some((other) => {
    const way = (other.position.x - position.x) * side;
    return other.id !== id && !other.isRescued && way > 0.05 && way < width / 2 && Math.abs(other.position.y - position.y) < 1;
  });

/** Zum nächsten Platz, den die Figur nicht sieht. Gibt es keinen, einfach fort von ihr. Dort erholt er sich. */
function hide(step: Step, actor: StrandedState, def: SpeciesDef, world: World, prey: PlayerState, isHanging: boolean): Stride {
  const eye = { x: prey.position.x, y: prey.position.y - step.content.tuning.player.height / 2 };
  watch(step, actor, def, prey);
  const isHidden = (at: Vec2) => !isLineOpen(world, eye, middleOf({ position: at }, def));
  if (isHidden(actor.position)) {
    const { tick } = step.state;
    const isCalm = actor.hitAtTick === undefined || (tick - actor.hitAtTick) * STEP_SECONDS > CALM_SECONDS;
    if (isCalm && actor.health < def.health) updateStranded(step, actor.id, { health: Math.min(def.health, actor.health + def.health * RECOVERY * STEP_SECONDS) });
    return STILL;
  }
  const away = sideOf(eye.x, actor.position.x);
  const wayTo = (side: number) => {
    // Zwei Stellen nebeneinander, sonst liefe er über eine zu schmale hinaus und kehrte um. Direkt vor einer Wand genügt eine.
    let found: number | null = null;
    for (const at of closely(world, def, actor.position, side, walkway(world, def, actor.position, side, WAY, closedTo(step)))) {
      const isCover = isHidden(at);
      const way = Math.abs(at.x - actor.position.x);
      if (isCover && (found !== null || at.isLast)) return found ?? way;
      found = isCover ? way : null;
    }
    return Infinity;
  };
  // An der Figur vorbei nur, wenn es dort viel näher ist.
  const [back, past] = isHanging ? [Infinity, Infinity] : [wayTo(away), wayTo(-away) * 2];
  const wanted = past < back ? -away : away;
  // Bewegt sich die Figur, wechselt die bessere Seite womöglich in jedem Schritt. Er bleibt darum kurz bei seiner.
  const { tick } = step.state;
  const hasJustTurned = actor.coverTurnedAtTick !== undefined && (tick - actor.coverTurnedAtTick) * STEP_SECONDS < DECIDED_SECONDS;
  const side = hasJustTurned ? headingOf(actor) : wanted;
  const isWayKnown = side === wanted && Math.min(back, past) < Infinity;
  const stride = !isWayKnown ? advanceBy(step, actor, def, world, side, isHanging) : isCrowded(step, actor, def, side) ? STILL : go(step, actor, def, side);
  if (stride.walk !== 0 && side !== headingOf(actor)) updateStranded(step, actor.id, { coverTurnedAtTick: tick });
  if (stride.walk !== 0 && isSideways(def)) updateStranded(step, actor.id, { coverSide: side < 0 ? -1 : 1 });
  watch(step, actor, def, prey);
  return stride;
}

const isSideways = (def: SpeciesDef) => def.behavior === "scuttle";

/** Wer seitwärts flieht, lässt die Figur dabei nicht aus den Augen, auch nicht im Fallen. */
function watch(step: Step, actor: StrandedState, def: SpeciesDef, prey: PlayerState): void {
  const now = findStranded(step.state, actor.id);
  if (isSideways(def) && now) turn(step, now, sideTo(actor, prey.position.x));
}

/** So lange bleibt er auf dem Weg zur Deckung bei der Seite, für die er sich entschieden hat. */
const DECIDED_SECONDS = 0.5;

/**
 * Derselbe Weg in feinen, festen Stellen, bis dicht an die Stufe oder Wand davor. Von überall auf dem Weg aus sind es dieselben.
 * Sonst fände er einen Platz von hier aus, einen Schritt weiter nicht mehr, und kehrte immer wieder um.
 */
function* closely(world: World, def: SpeciesDef, from: Vec2, side: number, way: Iterable<Vec2>): Generator<Vec2 & { readonly isLast?: boolean }, void> {
  const fits = (at: Vec2) => !overlapsSolid(at, world, def) && isStandingAt(world, def, at);
  const between = function* (start: Vec2, { x: end, y }: Vec2): Generator<Vec2, void> {
    for (let i = Math.floor((start.x * side) / FINE + EPSILON) + 1; i * FINE <= end * side + EPSILON; i++) {
      const x = i * FINE * side;
      // Solange er unten Platz hat, ist er noch nicht auf der Stufe.
      const at = [{ x, y: start.y }, { x, y }].find(fits);
      if (at) yield at;
    }
  };
  let last = from;
  for (const at of way) {
    yield* between(last, at);
    last = at;
  }
  // Nur vor einer Wand geht es noch ein Stück weiter, nicht vor Wasser, Löchern oder dem Hafen.
  const end = { x: last.x + side * WALL, y: last.y };
  if (!overlapsSolid(end, world, def) || !walkway(world, def, last, side, WALL, () => false).next().done) return;
  const rest = [...between(last, end)];
  for (const [i, at] of rest.entries()) yield { ...at, isLast: i === rest.length - 1 };
}
/** Abstand der Stellen. */
const FINE = 0.1;
/** So weit vor einer Wand hört ein Weg höchstens auf. */
const WALL = 0.5;

/** Der Seestern springt vom Boden zurück an die Decke, wenn eine in der Nähe ist. */
function climbBack(step: Step, actor: StrandedState, def: SpeciesDef, world: World): Stride | null {
  const { x, y } = actor.position;
  const ceiling = ceilingAbove(world, def, { x, y });
  if (ceiling !== null) return { walk: 0, leap: Math.sqrt(2 * step.content.tuning.player.gravity * (y - def.height - ceiling + 0.3)) };
  for (const side of [sideOf(x, actor.home.x), -sideOf(x, actor.home.x)]) {
    if (some(walkway(world, def, { x, y }, side, WAY, closedTo(step)), (at) => ceilingAbove(world, def, at) !== null)) return advanceBy(step, actor, def, world, side, false);
  }
  return null;
}

/** Unterkante der Decke über ihm. */
function ceilingAbove(world: World, def: SpeciesDef, { x, y }: Vec2): number | null {
  const column = Math.floor(x);
  for (let row = Math.floor(y - def.height - EPSILON); row > y - def.height - LEAP; row--) {
    if (world.isSolid(column, row)) return overlapsSolid({ x, y: row + 1 + def.height + EPSILON }, world, def) ? null : row + 1;
  }
  return null;
}

/** Dem Klang nach, und dort wartet er, bis er ihn vergessen hat. */
function follow(step: Step, actor: StrandedState, def: SpeciesDef, world: World, isHanging: boolean): Stride | null {
  const { lured } = actor;
  if (!lured) return null;
  const secondsLeft = countDown(lured.secondsLeft);
  updateStranded(step, actor.id, { lured: secondsLeft === 0 ? null : { x: lured.x, secondsLeft } });
  const way = lured.x - actor.position.x;
  return Math.abs(way) <= (def.width + 1) / 2 ? STILL : advanceBy(step, actor, def, world, Math.sign(way), isHanging, LURED_PACE);
}
const LURED_PACE = 0.7;

/** Ohne Ziel: heim, und dort ein wenig hin und her. */
function stroll(step: Step, actor: StrandedState, def: SpeciesDef, world: World): Stride {
  const isHanging = isClinging(actor, def, world);
  if (def.behavior === "cling") return STILL;
  const home = actor.home.x - actor.position.x;
  if (Math.abs(home) > STROLL) return advanceBy(step, actor, def, world, Math.sign(home), isHanging, STROLL_PACE * 2);
  const turnOf = Math.floor((step.state.tick * STEP_SECONDS) / STROLL_SECONDS);
  const mood = randomAt({ seed: step.state.seed, tick: turnOf }, `stroll-${actor.id}`);
  if (mood < 0.5) return STILL;
  const side = mood < 0.75 ? -1 : 1;
  // Am Rand bleibt er stehen, sonst dreht er dort in jedem Schritt um.
  const isLeaving = Math.abs(home - side * paceOf(actor, def) * STROLL_PACE * STEP_SECONDS) > STROLL;
  return isLeaving ? STILL : advanceBy(step, actor, def, world, side, isHanging, STROLL_PACE);
}

/** Wer weit weg von allen ist, ist schon wieder zu Hause und erholt, wenn jemand kommt. */
export function isForgotten({ state }: Step, { position }: StrandedState): boolean {
  return state.players.every((player) => player.presence === "gone" || Math.hypot(player.position.x - position.x, player.position.y - position.y) > AWAKE);
}

// ---- Gerettet ----

const SWIM_SPEED = 0.8;
/** So tief unter der Oberfläche schwimmt er am liebsten. */
const SWIM_DEPTH = 0.25;

/** So weit entfernt es sich von seiner Stelle. */
const ROAM = 4;
/** So nah kommt jemand, den es wiedererkennt. */
const GREETS = 7;
/** Näher muss es nicht heran. */
const BESIDE = 1;

/** Wer ihm gerade am nächsten ist und es sehen kann. Es weiß noch, wer ihm geholfen hat. */
function friendOf({ state, content }: Step, actor: StrandedState, def: SpeciesDef, world: World): Vec2 | null {
  const eye = middleOf(actor, def);
  const chests = state.players
    .filter(({ presence, blackout }) => presence === "here" && !blackout)
    .map(({ position }) => ({ x: position.x, y: position.y - content.tuning.player.height / 2 }))
    // Es reckt sich auch über den Rand, sonst verlöre es jeden aus den Augen, der einen Schritt zurücktritt.
    .filter((chest) => Math.hypot(chest.x - eye.x, chest.y - eye.y) <= GREETS && [0, 1].some((up) => isLineOpen(world, { x: eye.x, y: eye.y - up }, chest)));
  return chests.toSorted((a, b) => Math.abs(a.x - eye.x) - Math.abs(b.x - eye.x))[0] ?? null;
}

/** Schwimmt gemächlich hin und her und kommt herüber, wenn jemand da ist. Ist kein Wasser mehr da, liegt er ruhig, wo er ist. */
export function swim(step: Step, actor: StrandedState, def: SpeciesDef, world: World): boolean {
  const { x, y } = actor.position;
  if (!world.isUnderWater(x, y - EPSILON * 10)) return false;
  const fits = (at: Vec2, side: number) =>
    !overlapsSolid(at, world, def) && world.isUnderWater(at.x + (side * def.width) / 2, at.y - def.height / 2);
  const friend = friendOf(step, actor, def, world);
  const away = x - actor.home.x;
  let side = friend ? sideOf(x, friend.x) : forward(actor);
  const wayOf = (to: number) => ({ x: x + to * SWIM_SPEED * STEP_SECONDS, y });
  const isBlocked = (to: number) => !fits(wayOf(to), to);
  const isLeaving = Math.abs(away) > ROAM && Math.sign(away) === side;
  if (!friend && (isLeaving || isBlocked(side))) {
    // Liegt zwischen ihm und seiner Gegend eine Wand, ist die Gegend jetzt hier.
    if (Math.abs(away) > ROAM && (isBlocked(side) || isBlocked(-side))) updateStranded(step, actor.id, { home: actor.position });
    // Beim Eintauchen passt noch keine Seite, dann bleibt er bei seiner.
    if (!isBlocked(-side)) side = -side;
  }
  const isWaiting = friend !== null && (isLeaving || Math.abs(friend.x - x) < BESIDE);
  const next = !isWaiting && fits(wayOf(side), side) ? wayOf(side) : { x, y };
  // Er hält sich knapp unter der Oberfläche, solange der Grund es zulässt.
  const isTooHigh = !world.isUnderWater(x, y - def.height - SWIM_DEPTH);
  const deeper = { x: next.x, y: y + (isTooHigh ? 1 : -1) * SWIM_SPEED * 0.4 * STEP_SECONDS };
  const canRise = isTooHigh || world.isUnderWater(x, deeper.y - def.height - SWIM_DEPTH);
  const position = canRise && !overlapsSolid(deeper, world, def) ? deeper : next;
  updateStranded(step, actor.id, { position, velocity: { x: 0, y: 0 }, facing: facingOf(side) });
  return true;
}
