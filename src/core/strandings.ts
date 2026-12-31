import { type GameContent, type GameState, type SpeciesDef, type StrandedObject, type StrandedState, type Vec2 } from "../contracts";
import { EPSILON } from "./geometry";
import { isInHarborAt, isPresent } from "./objects";
import { overlapsSolid } from "./movement";
import type { Step } from "./step";
import { markFor } from "./reunion";
import { strandedOf } from "./stranded";

/** So viele Rechenschritte liegen zwischen zwei Blicken auf die Karte. */
const EVERY = 60;
/** Näher an einer Figur strandet niemand. Man soll ihn finden, nicht auftauchen sehen. */
const UNSEEN = 32;

const spotsIn = ({ map }: GameContent) => map.objects.filter((object): object is StrandedObject => object.kind === "stranded");

/**
 * Setzt jeden auf seinen Platz, der heute dort liegt. `unwatched`: Die Welt beginnt gerade, oder ein Stand wird geladen, noch
 * sieht niemand etwas. Sinkt das Meer, bleibt er liegen, wo das Wasser abläuft. Auch das darf man sehen.
 */
export function strand(step: Step, unwatched?: "start" | "loaded"): void {
  const isLowering = step.state.water.lowering !== null;
  if (!unwatched && !isLowering && step.state.tick % EVERY !== 0) return;
  const { content, state } = step;
  const spots = spotsIn(content);
  if (spots.length === 0) return;
  const distance = unwatched === "start" ? () => 0 : unwatched || isLowering ? ({ sight }: SpeciesDef) => sight : () => UNSEEN;
  const here = new Set(strandedOf(state).map(({ spawn }) => spawn));
  const fresh = spots.flatMap((spot) => (!here.has(spot.id) && isDue(content, state, spot) ? (createStranded(step, spot, distance) ?? []) : []));
  if (fresh.length > 0) step.state = { ...state, actors: [...(state.actors ?? []), ...fresh] };
}

/** Wer besiegt wurde, kommt nach ein paar Tagen wieder. Wer gerettet ist, hat hier nichts mehr verloren. */
function isDue({ tuning }: GameContent, state: GameState, spot: StrandedObject): boolean {
  if (!isPresent(state, spot)) return false;
  const before = state.progress.encounters?.find(({ spawn }) => spawn === spot.id);
  if (!before) return true;
  return before.outcome === "defeated" && state.clock.day - before.day >= (tuning.combat?.returnDays ?? Infinity);
}

function createStranded(step: Step, spot: StrandedObject, distanceFor: (def: SpeciesDef) => number): StrandedState | null {
  const { content, state } = step;
  const world = step.worldOf(state);
  const def = content.species?.find(({ id }) => id === spot.species);
  if (!def || world.isWet(spot.x, spot.y) || isQuiet(content, state, spot)) return null;
  // Wer an der Decke klebt, hängt oben im Feld, alle anderen stehen unten.
  const y = def.behavior === "cling" && world.isSolid(spot.x, spot.y - 1) ? spot.y + def.height + EPSILON : spot.y + 1;
  const home: Vec2 = { x: spot.x + 0.5, y };
  if (overlapsSolid(home, world, def)) return null;
  const distance = distanceFor(def);
  if (state.players.some(({ presence, position }) => presence !== "gone" && Math.hypot(position.x - home.x, position.y - home.y) < distance)) return null;
  const mark = markFor(content, state, { spawn: spot.id, species: def.id });
  return {
    id: spot.id,
    kind: "stranded",
    species: def.id,
    spawn: spot.id,
    position: home,
    velocity: { x: 0, y: 0 },
    facing: "left",
    home,
    health: def.health,
    wetSeconds: 0,
    crust: def.crustHits === undefined ? null : { hits: 0, brokenSeconds: 0 },
    action: { phase: "idle", elapsedSeconds: 0, target: null },
    ...(mark !== undefined && { mark }),
  };
}

/** Im Hafen und rund um Rastplätze bleibt es ruhig. */
function isQuiet(content: GameContent, state: GameState, { x, y }: StrandedObject): boolean {
  const radius = content.tuning.combat?.quietRadius;
  if (isInHarborAt(content, state, { x: x + 0.5, y: y + 0.5 })) return true;
  return (state.placed ?? []).some(
    (thing) => thing.kind === "restPlace" && radius !== undefined && Math.hypot(thing.x - x, thing.y - y) <= (thing.isUpgraded ? radius.upgradedRestPlace : radius.restPlace),
  );
}
