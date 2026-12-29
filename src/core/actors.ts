import { STEP_SECONDS, type ActorState, type StrandedState } from "../contracts";
import { EPSILON, lastTile } from "./geometry";
import type { Step } from "./step";
import type { World } from "./world";

/** So lange bleibt nass, was Schwall, Guss oder Becken berührt hat, siehe SPIELBUCH.md, Abschnitt 7. */
const WET_SECONDS = 15;

/** Schützt die Kruste gerade? Nässe löst sie auf, schwere Treffer brechen sie, beides nur für eine Weile. */
export const isCrusted = ({ crust, wetSeconds }: StrandedState): boolean => crust !== null && crust.brokenSeconds === 0 && wetSeconds === 0;

/** Lässt trocknen und verkrusten. Bewegung und Angriffe kommen mit dem Kampf. */
export function advanceActors(step: Step): void {
  const { actors, water } = step.state;
  if (!actors || actors.length === 0) return;
  const world = step.worldOf(step.state);
  const splashed = new Set((water.spills ?? []).flatMap(({ cells }) => cells.map(({ x, y }) => world.indexOf(x, y))));
  const next = actors.map((actor) => (actor.kind === "stranded" ? weather(actor, world, splashed) : actor));
  if (next.some((actor, index) => actor !== actors[index])) step.state = { ...step.state, actors: next satisfies readonly ActorState[] };
}

function weather(actor: StrandedState, world: World, splashed: ReadonlySet<number>): StrandedState {
  const [x, y] = [Math.floor(actor.position.x), lastTile(actor.position.y)];
  const wetSeconds = splashed.has(world.indexOf(x, y)) || world.isWet(x, y) ? WET_SECONDS : countDown(actor.wetSeconds);
  const { crust } = actor;
  const brokenSeconds = countDown(crust?.brokenSeconds ?? 0);
  if (wetSeconds === actor.wetSeconds && brokenSeconds === (crust?.brokenSeconds ?? 0)) return actor;
  // Ist die Kruste wieder ganz, braucht es wieder alle Treffer.
  return { ...actor, wetSeconds, crust: crust && { hits: crust.brokenSeconds > 0 && brokenSeconds === 0 ? 0 : crust.hits, brokenSeconds } };
}

const countDown = (seconds: number) => (seconds <= STEP_SECONDS + EPSILON ? 0 : seconds - STEP_SECONDS);
