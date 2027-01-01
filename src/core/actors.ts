import type { StrandedState } from "../contracts";
import { wearOff } from "./clamp";
import { lastTile } from "./geometry";
import { crash, decide, isForgotten, swim } from "./hunting";
import type { Step } from "./step";
import { findStranded, isCrusted, isRollingAttack, letLoose, move, recover, settle, soak, speciesOf, strandedOf, updateStranded, weather } from "./stranded";
import { hitWedge } from "./wedge";
import type { World } from "./world";

/** Lässt alle Gestrandeten einen Schritt weitermachen. */
export function advanceActors(step: Step): void {
  const stranded = strandedOf(step.state);
  if (stranded.length === 0) return;
  const world = step.worldOf(step.state);
  const splashed = new Set((step.state.water.spills ?? []).flatMap(({ cells }) => cells.map(({ x, y }) => world.indexOf(x, y))));
  for (const actor of stranded) advanceStranded(step, actor, world, splashed);
}

/** Trocknen, aufstehen, entscheiden, bewegen. Wer dabei ins Wasser kommt, ist gerettet. */
function advanceStranded(step: Step, before: StrandedState, world: World, splashed: ReadonlySet<number>): void {
  const { id } = before;
  const def = speciesOf(step.content, before);
  if (def && before.isRescued) {
    if (!swim(step, before, def, world)) move(step, before, def, world, { walk: 0 }, false);
    return;
  }
  const [x, y] = [Math.floor(before.position.x), lastTile(before.position.y)];
  const isInWater = world.isWet(x, y);
  if (isInWater || splashed.has(world.indexOf(x, y))) soak(step, before);
  else weather(step, before);

  const actor = findStranded(step.state, id);
  if (!def || !actor) return;
  if (isInWater) return settle(step, actor, "rescued");
  if (isForgotten(step, actor)) return goHome(step, actor, def.health);

  wearOff(step, actor);
  recover(step, actor);
  const travel = decide(step, id, world);
  const next = findStranded(step.state, id);
  if (!next) return;
  const isRolling = next.action.phase === "attack" && isRollingAttack(def, next.action);
  const side = move(step, next, def, world, travel, !isRolling);
  const now = findStranded(step.state, id);
  if (!isRolling || !now) return;
  const met = side || hitWedge(step, next.position.x, now, def);
  if (met !== 0) crash(step, now, met);
}

/** Niemand ist in der Nähe: Er ist wieder dort, wo er hingehört, und wie neu. */
function goHome(step: Step, actor: StrandedState, health: number): void {
  const { home, position } = actor;
  letLoose(step, actor);
  const isHome = position.x === home.x && position.y === home.y && actor.health === health && actor.action.phase === "idle" && isCrusted(actor) === (actor.crust !== null);
  if (isHome) return;
  updateStranded(step, actor.id, {
    position: home,
    velocity: { x: 0, y: 0 },
    health,
    wetSeconds: 0,
    crust: actor.crust && { hits: 0, brokenSeconds: 0 },
    action: { phase: "idle", elapsedSeconds: 0, target: null },
    isOutwitted: false,
    coverSeconds: 0,
    coverSide: 0,
    pauseSeconds: 0,
    unreachedSeconds: 0,
    unseenSeconds: 0,
    pull: null,
    hooked: null,
    leash: null,
    lured: null,
  });
}
