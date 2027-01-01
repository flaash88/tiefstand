import {
  STEP_SECONDS,
  type ActorAction,
  type ActorId,
  type GameContent,
  type GameState,
  type ItemStack,
  type SpeciesAttack,
  type SpeciesDef,
  type StrandedState,
  type TilePos,
  type Vec2,
} from "../contracts";
import { bossesOf } from "./bossState";
import { gather } from "./bundles";
import { approach, EPSILON, firstTile, lastTile } from "./geometry";
import { ledgeSnap, overlapsSolid, RAMP_SNAP } from "./movement";
import { emit, updateProgress, type Step } from "./step";
import type { World } from "./world";

/** So lange bleibt nass, was Schwall, Guss oder Becken berührt hat, siehe SPIELBUCH.md, Abschnitt 7. */
const WET_SECONDS = 15;
/** So schnell kommt ein Gestoßener wieder zum Stehen, in Feldern pro Sekunde im Quadrat. */
export const FRICTION = 30;
/** So nah an der Decke klebt er noch. */
const CLING = 2 * EPSILON;
/** An der Klemme vorbei hüpft er noch über eine Stufe, an die Decke kommt er nicht. */
const PAST_CLIMB = 1.5;

export const speciesOf = ({ species = [] }: GameContent, { species: id }: Pick<StrandedState, "species">): SpeciesDef | undefined =>
  species.find((def) => def.id === id);

/** Wie dieser Angriff zählt. Nass begonnen, gilt bis zum Ende, was `wetAttack` sagt. */
export const attackOf = ({ attack, wetAttack }: Pick<SpeciesDef, "attack" | "wetAttack">, { wet = false }: Pick<ActorAction, "wet">): SpeciesAttack => (wet ? { ...attack, ...wetAttack } : attack);

/** Ist dieser Angriff ein Rollen? Nass begonnen, sticht der Igel im Stehen zu. */
export const isRollingAttack = ({ behavior }: Pick<SpeciesDef, "behavior">, { phase, wet }: Pick<ActorAction, "phase" | "wet">): boolean =>
  behavior === "roll" && (phase === "announce" || phase === "attack") && !wet;

/** Schützt die Kruste gerade? Nässe löst sie auf, schwere Treffer brechen sie, beides nur für eine Weile. */
export const isCrusted = ({ crust, wetSeconds }: StrandedState): boolean => crust !== null && crust.brokenSeconds === 0 && wetSeconds === 0;

export const strandedOf = ({ actors = [] }: GameState): readonly StrandedState[] =>
  actors.filter((actor): actor is StrandedState => actor.kind === "stranded");

export const findStranded = (state: GameState, id: ActorId): StrandedState | undefined => strandedOf(state).find((actor) => actor.id === id);

export function updateStranded(step: Step, id: ActorId, change: Partial<StrandedState>): void {
  const actors = (step.state.actors ?? []).map((actor) => (actor.id === id && actor.kind === "stranded" ? { ...actor, ...change } : actor));
  step.state = { ...step.state, actors };
}

/** Hat es gerade jemand auf diese Figur abgesehen? Dann ist es hier nicht sicher. */
export const isThreatened = (state: GameState, id: string): boolean => 
  strandedOf(state).some(({ action, isRescued }) => !isRescued && action.target === id) || bossesOf(state).some(({ mode, hunts }) => mode === "fighting" && hunts.includes(id));

/** Kann hier gerade nichts gebaut werden, weil jemand angreift? */
export const isContested = (state: GameState, { x, y }: Vec2, radius: number): boolean =>
  strandedOf(state).some(
    ({ action, position }) => (action.phase === "announce" || action.phase === "attack") && Math.hypot(position.x - x - 0.5, position.y - y - 0.5) < radius,
  );

/** Ragt jemand in dieses Feld? */
export const holdsStranded = (content: GameContent, state: GameState, { x, y }: TilePos): boolean =>
  strandedOf(state).some((actor) => {
    const { width = 0, height = 0 } = speciesOf(content, actor) ?? {};
    const { position } = actor;
    return x + 1 > position.x - width / 2 + EPSILON && x < position.x + width / 2 - EPSILON && y + 1 > position.y - height + EPSILON && y < position.y - EPSILON;
  });

export const nameOf = ({ id, species, position }: StrandedState) => ({ actor: id, species, at: position });

export const wetSecondsOf = ({ tuning }: GameContent): number => tuning.combat?.crust.wetSeconds ?? WET_SECONDS;

/** Wasser trifft ihn: Die Kruste löst sich, und er bleibt eine Weile nass. */
export function soak(step: Step, actor: StrandedState): void {
  const wetSeconds = wetSecondsOf(step.content);
  if (actor.wetSeconds === wetSeconds) return;
  if (actor.wetSeconds === 0) emit(step, "strandedSoaked", nameOf(actor));
  if (isCrusted(actor)) emit(step, "crustChanged", { ...nameOf(actor), change: "dissolved" });
  updateStranded(step, actor.id, { wetSeconds });
  if (actor.wetSeconds === 0) startle(step, actor);
}

/** Was der erste Guss mit ihm macht: Der eine sucht Schutz, der andere fällt, der dritte kann nicht mehr rollen. */
function startle(step: Step, actor: StrandedState): void {
  const def = speciesOf(step.content, actor);
  const { phase, target } = actor.action;
  if (!def || actor.isRescued || phase === "down") return;
  if (def.behavior === "scuttle") {
    updateStranded(step, actor.id, { coverSeconds: def.wetFlight?.seconds ?? 0, coverSide: 0, ...(phase === "announce" && { action: { phase: "idle", elapsedSeconds: 0, target } }) });
  }
  if (isRollingAttack(def, actor.action)) updateStranded(step, actor.id, { action: { phase: "open", elapsedSeconds: 0, target } });
  if (def.behavior === "cling" && isClinging(actor, def, step.worldOf(step.state))) {
    updateStranded(step, actor.id, { action: { phase: "down", elapsedSeconds: 0, target: null } });
    emit(step, "strandedDowned", nameOf(actor));
  }
}

/** Lag er eben erst? Dann ist er noch dagegen gefeit. */
export const isSteady = ({ steadySeconds = 0 }: Pick<StrandedState, "steadySeconds">): boolean => steadySeconds > 0;

/**
 * Wirft um, holt herunter oder hält fest, wenn er nicht gerade dagegen gefeit ist. Wer schon liegt, bleibt deshalb nicht länger
 * liegen. Meldet, ob es gewirkt hat.
 */
export function knockDown(step: Step, actor: StrandedState): boolean {
  if (isSteady(actor)) return false;
  if (actor.action.phase === "down") return true;
  emit(step, "strandedDowned", nameOf(actor));
  updateStranded(step, actor.id, { action: { phase: "down", elapsedSeconds: 0, target: null } });
  return true;
}

/** Die Hangklemme gibt ihn frei. */
export function letLoose(step: Step, { id, leash }: StrandedState): void {
  if (!leash) return;
  updateStranded(step, id, { leash: null });
  emit(step, "clampLoosened", { player: leash.player, gadget: leash.gadget, at: leash.at });
}

/** Besiegt oder gerettet: Er ist weg oder friedlich, und jeder bekommt seine Beute. */
export function settle(step: Step, actor: StrandedState, outcome: "defeated" | "rescued"): void {
  emit(step, "strandedSettled", { ...nameOf(actor), outcome });
  letLoose(step, actor);
  const def = speciesOf(step.content, actor);
  const mark = actor.mark !== undefined && { mark: actor.mark };
  const at = { x: actor.position.x, y: actor.position.y - (def?.height ?? 0) / 2 };
  for (const { id, presence } of step.state.players) {
    if (presence === "gone") continue;
    for (const stack of def ? lootOf(def, actor.isOutwitted === true || outcome === "rescued") : []) {
      gather(step, id, stack);
      emit(step, "itemCollected", { player: id, ...stack, source: "loot", at, ...mark });
    }
  }
  if (actor.spawn !== undefined) {
    const { encounters = [] } = step.state.progress;
    const others = encounters.filter(({ spawn }) => spawn !== actor.spawn);
    updateProgress(step, { encounters: [...others, { spawn: actor.spawn, outcome, day: step.state.clock.day, ...mark }] });
  }
  if (outcome === "rescued") updateStranded(step, actor.id, { isRescued: true, home: actor.position, hooked: null, action: { phase: "idle", elapsedSeconds: 0, target: null } });
  else step.state = { ...step.state, actors: (step.state.actors ?? []).filter(({ id }) => id !== actor.id) };
}

/** Das zweite Stück. */
export const bonusOf = ({ drops, bonus = drops }: SpeciesDef): readonly ItemStack[] => bonus;

/** Was er zurücklässt, jede Sorte einmal. Das zweite Stück gibt es für die Schwäche oder fürs Retten, nie für beides. */
function lootOf(def: SpeciesDef, hasBonus: boolean): ItemStack[] {
  const counts = new Map<string, number>();
  for (const { item, count } of hasBonus ? [...def.drops, ...bonusOf(def)] : def.drops) counts.set(item, (counts.get(item) ?? 0) + count);
  return [...counts].map(([item, count]) => ({ item, count }));
}

export const countDown = (seconds: number) => (seconds <= STEP_SECONDS + EPSILON ? 0 : seconds - STEP_SECONDS);

/** Lässt trocknen und wieder verkrusten. */
export function weather(step: Step, actor: StrandedState): void {
  const { crust } = actor;
  const wetSeconds = countDown(actor.wetSeconds);
  const brokenSeconds = countDown(crust?.brokenSeconds ?? 0);
  if (wetSeconds === actor.wetSeconds && brokenSeconds === (crust?.brokenSeconds ?? 0)) return;
  // Ist die Kruste wieder ganz, braucht es wieder alle Treffer.
  const change = { wetSeconds, crust: crust && { hits: crust.brokenSeconds > 0 && brokenSeconds === 0 ? 0 : crust.hits, brokenSeconds } };
  updateStranded(step, actor.id, change);
  if (actor.wetSeconds > 0 && wetSeconds === 0) emit(step, "strandedDried", nameOf(actor));
  if (!isCrusted(actor) && isCrusted({ ...actor, ...change })) emit(step, "crustChanged", { ...nameOf(actor), change: "returned" });
}

/** Wer liegt, steht nach einer Weile auf und ist danach eine Zeit lang dagegen gefeit. An der Leine wartet er, bis sie loslässt. */
export function recover(step: Step, actor: StrandedState): void {
  const { combat } = step.content.tuning;
  if (!combat) return;
  const { action, steadySeconds = 0 } = actor;
  if (steadySeconds > 0) updateStranded(step, actor.id, { steadySeconds: countDown(steadySeconds) });
  if (action.phase !== "down") return;
  const isLeashed = step.state.projectiles?.some((shot) => shot.kind === "harpoon" && shot.caught === actor.id) ?? false;
  const elapsedSeconds = action.elapsedSeconds + STEP_SECONDS;
  if (isLeashed || elapsedSeconds < combat.downSeconds - EPSILON) updateStranded(step, actor.id, { action: { ...action, elapsedSeconds } });
  else getUp(step, actor);
}

export function getUp(step: Step, { id }: StrandedState): void {
  const steadySeconds = step.content.tuning.combat?.steadySeconds ?? 0;
  updateStranded(step, id, { action: { phase: "idle", elapsedSeconds: 0, target: null }, steadySeconds });
}

/** Klebt er gerade an der Decke? Nass oder umgeworfen hält ihn nichts. */
export const isClinging = ({ position, wetSeconds, action }: StrandedState, { behavior, height }: SpeciesDef, world: World): boolean =>
  behavior === "cling" && wetSeconds === 0 && action.phase !== "down" && world.isSolid(Math.floor(position.x), Math.floor(position.y - height - CLING));

/** Was ihn in diesem Schritt trägt: eigene Beine, ein Stoß, der Haken und die Schwerkraft. */
export interface Travel {
  /** Felder pro Sekunde, nach rechts positiv. */
  readonly walk: number;
  /** Anfangstempo eines Sprungs nach oben. */
  readonly leap?: number;
}

/** Bewegt ihn um einen Schritt und meldet, auf welcher Seite er gegen etwas Festes lief. Wer ruhig steht, kostet nichts. */
export function move(step: Step, actor: StrandedState, def: SpeciesDef, world: World, { walk, leap }: Travel, climbs: boolean): -1 | 0 | 1 {
  const { gravity, maxFallSpeed } = step.content.tuning.player;
  const { pull = null, leash } = actor;
  const isHeld = isClinging(actor, def, world);
  const isBlocked = (at: Vec2) => overlapsSolid(at, world, def);
  const isOnRamp = world.rampTop(actor.position.x, actor.position.y - CLING, actor.position.y + CLING) !== null;
  const isStanding = isOnRamp || isBlocked({ x: actor.position.x, y: actor.position.y + CLING });
  let { x, y } = actor.position;
  let { x: vx, y: vy } = actor.velocity;
  if ((isHeld || isStanding) && vx === 0 && vy === 0 && walk === 0 && leap === undefined && !pull) return 0;

  const isPulled = pull !== null && pull.waitSeconds <= EPSILON;
  const drive = isPulled ? pull.way / Math.max(pull.seconds, STEP_SECONDS) : vx === 0 ? walk : vx;
  let bumped: -1 | 0 | 1 = 0;
  x += drive * STEP_SECONDS;
  if (!isPulled) vx = approach(vx, 0, FRICTION * STEP_SECONDS);
  const ramp = isStanding && drive !== 0 && vy >= 0 && leap === undefined ? world.rampTop(x, y - RAMP_SNAP, y + RAMP_SNAP) : null;
  const ledge = firstTile(y);
  if (ramp !== null && (ramp < y || !isBlocked({ x, y: y + CLING })) && !isBlocked({ x, y: ramp })) y = ramp;
  else if (isOnRamp && vy >= 0 && isBlocked({ x, y }) && y - ledge <= ledgeSnap(def) && !isBlocked({ x, y: ledge })) y = ledge;
  if (drive !== 0 && isBlocked({ x, y })) {
    // Vor einer Stufe macht er einen Satz hinauf, sonst geht es hier nicht weiter.
    if (climbs && isStanding && walk !== 0) vy = -Math.sqrt(2 * gravity * STEP_HOP);
    bumped = drive > 0 ? 1 : -1;
    x = bumped > 0 ? lastTile(x + def.width / 2) - def.width / 2 : firstTile(x - def.width / 2) + 1 + def.width / 2;
    vx = 0;
  }
  if (leap !== undefined) vy = -leap;
  if (isHeld && vy >= 0) vy = 0;
  else {
    // Nur der Fall hat ein Höchsttempo. Gekappt käme der Seestern nicht mehr bis zur Decke.
    vy = Math.min(vy + gravity * STEP_SECONDS, maxFallSpeed);
    const fromY = y;
    y += vy * STEP_SECONDS;
    const caught = vy > 0 ? world.rampTop(x, fromY - CLING, y + CLING) : null;
    if (caught !== null && !isBlocked({ x, y: caught })) [y, vy] = [caught, 0];
    else if (isBlocked({ x, y })) {
      y = vy > 0 ? lastTile(y) : firstTile(y - def.height) + 1 + def.height;
      vy = 0;
    }
  }
  let way = 0;
  if (leash) {
    // Die Leine hält ihn nur zurück. Fallen, näher kommen und an der Klemme vorbei zum Wasser kann er immer.
    const isPast = (at: number) => (at - leash.at.x) * leash.side <= 0;
    const distance = (at: Vec2) => Math.hypot(at.x - leash.at.x, at.y - leash.at.y);
    const longest = Math.max(leash.length, distance(actor.position)) + EPSILON;
    const isTooHigh = isPast(actor.position.x) ? y < leash.at.y - PAST_CLIMB : distance({ x: actor.position.x, y }) > longest;
    if (y < actor.position.y && isTooHigh) [y, vy] = [actor.position.y, 0];
    if (!isPast(x) && distance({ x, y: Math.min(y, actor.position.y) }) > longest) [x, vx] = [actor.position.x, 0];
    way = Math.min(leash.length, distance({ x, y }));
  }
  updateStranded(step, actor.id, { position: { x, y }, velocity: { x: vx, y: vy }, ...(leash && { leash: { ...leash, length: way } }), ...(pull && { pull: isPulled && bumped !== 0 ? null : pullOn(pull) }) });
  return bumped;
}
/** So hoch springt er vor einer Stufe. */
const STEP_HOP = 1.15;

function pullOn({ waitSeconds, seconds, way }: NonNullable<StrandedState["pull"]>): StrandedState["pull"] {
  if (waitSeconds > EPSILON) return { waitSeconds: countDown(waitSeconds), seconds, way };
  const left = countDown(seconds);
  return left === 0 ? null : { waitSeconds: 0, seconds: left, way: way * (left / seconds) };
}
