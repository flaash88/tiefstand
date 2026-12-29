import {
  STEP_SECONDS,
  type ActorId,
  type GameContent,
  type GameState,
  type SpeciesDef,
  type StrandedState,
  type Vec2,
} from "../contracts";
import { gather } from "./bundles";
import { approach, clamp, EPSILON, firstTile, lastTile } from "./geometry";
import { overlapsSolid } from "./movement";
import { emit, updateProgress, type Step } from "./step";
import type { World } from "./world";

/** So lange bleibt nass, was Schwall, Guss oder Becken berührt hat, siehe SPIELBUCH.md, Abschnitt 7. */
const WET_SECONDS = 15;
/** So schnell kommt ein Gestoßener wieder zum Stehen, in Feldern pro Sekunde im Quadrat. */
export const FRICTION = 30;
/** So nah an der Decke klebt er noch. */
const CLING = 2 * EPSILON;

export const speciesOf = ({ species = [] }: GameContent, { species: id }: Pick<StrandedState, "species">): SpeciesDef | undefined =>
  species.find((def) => def.id === id);

/** Schützt die Kruste gerade? Nässe löst sie auf, schwere Treffer brechen sie, beides nur für eine Weile. */
export const isCrusted = ({ crust, wetSeconds }: StrandedState): boolean => crust !== null && crust.brokenSeconds === 0 && wetSeconds === 0;

export const strandedOf = ({ actors = [] }: GameState): readonly StrandedState[] =>
  actors.filter((actor): actor is StrandedState => actor.kind === "stranded");

export const findStranded = (state: GameState, id: ActorId): StrandedState | undefined => strandedOf(state).find((actor) => actor.id === id);

export function updateStranded(step: Step, id: ActorId, change: Partial<StrandedState>): void {
  const actors = (step.state.actors ?? []).map((actor) => (actor.id === id && actor.kind === "stranded" ? { ...actor, ...change } : actor));
  step.state = { ...step.state, actors };
}

export const nameOf = ({ id, species, position }: StrandedState) => ({ actor: id, species, at: position });

export const wetSecondsOf = ({ tuning }: GameContent): number => tuning.combat?.crust.wetSeconds ?? WET_SECONDS;

/** Wasser trifft ihn: Die Kruste löst sich, und er bleibt eine Weile nass. */
export function soak(step: Step, actor: StrandedState): void {
  const wetSeconds = wetSecondsOf(step.content);
  if (actor.wetSeconds === wetSeconds) return;
  if (actor.wetSeconds === 0) emit(step, "strandedSoaked", nameOf(actor));
  if (isCrusted(actor)) emit(step, "crustChanged", { ...nameOf(actor), change: "dissolved" });
  updateStranded(step, actor.id, { wetSeconds });
}

/** Wirft um, holt herunter oder hält fest, wenn er nicht gerade dagegen gefeit ist. Meldet, ob es gewirkt hat. */
export function knockDown(step: Step, actor: StrandedState): boolean {
  if ((actor.steadySeconds ?? 0) > 0) return false;
  if (actor.action.phase !== "down") emit(step, "strandedDowned", nameOf(actor));
  updateStranded(step, actor.id, { action: { phase: "down", elapsedSeconds: 0, target: null } });
  return true;
}

/** Besiegt oder gerettet: Er ist weg oder friedlich, und jeder bekommt seine Beute. */
export function settle(step: Step, actor: StrandedState, outcome: "defeated" | "rescued"): void {
  emit(step, "strandedSettled", { ...nameOf(actor), outcome });
  const pieces = actor.isOutwitted ? 2 : 1;
  for (const { id, presence } of step.state.players) {
    if (presence === "gone") continue;
    for (const { item, count } of speciesOf(step.content, actor)?.drops ?? []) {
      const stack = { item, count: count * pieces };
      gather(step, id, stack);
      emit(step, "itemCollected", { player: id, ...stack, source: "loot" });
    }
  }
  if (actor.spawn !== undefined) {
    const { encounters = [] } = step.state.progress;
    const others = encounters.filter(({ spawn }) => spawn !== actor.spawn);
    updateProgress(step, { encounters: [...others, { spawn: actor.spawn, outcome, day: step.state.clock.day }] });
  }
  if (outcome === "rescued") updateStranded(step, actor.id, { isRescued: true, action: { phase: "idle", elapsedSeconds: 0, target: null } });
  else step.state = { ...step.state, actors: (step.state.actors ?? []).filter(({ id }) => id !== actor.id) };
}

const countDown = (seconds: number) => (seconds <= STEP_SECONDS + EPSILON ? 0 : seconds - STEP_SECONDS);

/** Lässt trocknen, verkrusten, fallen und wieder aufstehen. */
export function advanceStranded(step: Step, before: StrandedState, world: World, splashed: ReadonlySet<number>): void {
  const [x, y] = [Math.floor(before.position.x), lastTile(before.position.y)];
  if (splashed.has(world.indexOf(x, y)) || world.isWet(x, y)) soak(step, before);
  else weather(step, before);

  const def = speciesOf(step.content, before);
  const actor = findStranded(step.state, before.id);
  if (!def || !actor) return;
  recover(step, actor);
  const next = findStranded(step.state, before.id);
  if (next) move(step, next, def, world);
}

function weather(step: Step, actor: StrandedState): void {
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
function recover(step: Step, actor: StrandedState): void {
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

/** Stöße und Schwerkraft. Wer ruhig steht, kostet nichts. */
function move(step: Step, actor: StrandedState, def: SpeciesDef, world: World): void {
  const { gravity, maxFallSpeed } = step.content.tuning.player;
  const isHeld = isClinging(actor, def, world);
  const isBlocked = (at: Vec2) => overlapsSolid(at, world, def);
  const isStanding = isBlocked({ x: actor.position.x, y: actor.position.y + CLING });
  let { x, y } = actor.position;
  let { x: vx, y: vy } = actor.velocity;
  if ((isHeld || isStanding) && vx === 0 && vy === 0) return;

  x += vx * STEP_SECONDS;
  vx = approach(vx, 0, FRICTION * STEP_SECONDS);
  if (isBlocked({ x, y })) {
    const isRight = x > actor.position.x;
    x = isRight ? lastTile(x + def.width / 2) - def.width / 2 : firstTile(x - def.width / 2) + 1 + def.width / 2;
    vx = 0;
  }
  if (isHeld) vy = 0;
  else {
    vy = clamp(vy + gravity * STEP_SECONDS, -maxFallSpeed, maxFallSpeed);
    y += vy * STEP_SECONDS;
    if (isBlocked({ x, y })) {
      y = vy > 0 ? lastTile(y) : firstTile(y - def.height) + 1 + def.height;
      vy = 0;
    }
  }
  updateStranded(step, actor.id, { position: { x, y }, velocity: { x: vx, y: vy } });
}
