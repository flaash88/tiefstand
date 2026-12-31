import type { GameContent, GameState, ObjectId, SpeciesDef, SpeciesId, StrandedState, TilePos, Vec2 } from "../contracts";
import { lastTile } from "./geometry";
import { overlapsSolid } from "./movement";
import { randomAt } from "./random";
import type { Step } from "./step";
import { speciesOf, strandedOf, updateStranded } from "./stranded";
import type { World } from "./world";

/** So viele wohnen höchstens in einem Tümpel, siehe SPIELBUCH.md, Abschnitt 6. */
const MOST = 5;
/** So viele Rechenschritte liegen zwischen zwei Blicken auf alle Tümpel. */
const EVERY = 60;
/** Näher an einer Figur zieht niemand um. */
const UNSEEN = 32;
/** So hoch über dem Grund kommt es an. */
const ABOVE_GROUND = 0.1;

// ---- Merkmal ----

/**
 * Sein Merkmal. Am Anfang entscheidet nur der Startwert, und alle Plätze einer Art bekommen der Reihe nach verschiedene. Kommt an
 * einem Platz nach einer Niederlage jemand Neues, sieht er anders aus als der vor ihm.
 */
export function markFor(content: GameContent, { seed, progress }: Pick<GameState, "seed" | "progress">, { spawn, species }: { readonly spawn?: ObjectId; readonly species: SpeciesId }): string | undefined {
  const { marks = [] } = speciesOf(content, { species }) ?? {};
  if (marks.length === 0) return undefined;
  const spots = content.map.objects.filter((object) => object.kind === "stranded" && object.species === species).map(({ id }) => id);
  const before = progress.encounters?.find((encounter) => encounter.spawn === spawn && encounter.outcome === "defeated")?.mark;
  const last = before === undefined ? -1 : marks.indexOf(before);
  if (last >= 0) return marks[(last + (spots.length % marks.length || 1)) % marks.length];
  const first = Math.floor(randomAt({ seed, tick: 0 }, `mark:${species}`) * marks.length);
  return marks[(first + Math.max(0, spots.indexOf(spawn ?? ""))) % marks.length];
}

/** Trägt Merkmale nach, in Ständen aus der Zeit davor oder wenn es eines nicht mehr gibt. */
export function giveMarks(step: Step): void {
  for (const actor of strandedOf(step.state)) {
    const { marks = [] } = speciesOf(step.content, actor) ?? {};
    if (actor.mark !== undefined && marks.includes(actor.mark)) continue;
    const mark = markFor(step.content, step.state, actor);
    if (mark !== actor.mark) updateStranded(step, actor.id, { mark });
  }
}

// ---- Neues Zuhause ----

/**
 * Wessen Wasser fort, zu eng oder schon voll ist, der zieht ins nächste passende. Wer zuerst da war, bleibt. Das geschieht nur, wo
 * gerade niemand hinsieht. `unwatched`: Ein Stand wird geladen, noch sieht niemand etwas.
 */
export function moveIn(step: Step, unwatched = false): void {
  const { state, content } = step;
  if (state.water.lowering || (!unwatched && state.tick % EVERY !== 0)) return;
  const { encounters = [] } = state.progress;
  const since = ({ spawn }: StrandedState) => encounters.findIndex((encounter) => encounter.spawn === spawn);
  const rescued = strandedOf(state).filter(({ isRescued }) => isRescued).toSorted((a, b) => since(a) - since(b));
  if (rescued.length === 0) return;

  const world = step.worldOf(state);
  const { pools } = state.water;
  const poolAt = ({ x, y }: TilePos) => pools.findIndex(({ cells }) => cells.some((cell) => cell.x === x && cell.y === y));
  const residents = pools.map(() => 0);
  const enter = (pool: number) => pool >= 0 && (residents[pool] = (residents[pool] ?? 0) + 1);
  const leaving: { readonly actor: StrandedState; readonly def: SpeciesDef }[] = [];
  for (const actor of rescued) {
    const def = speciesOf(content, actor);
    if (!def) continue;
    const at = tileOf(actor.position);
    const pool = poolAt(at);
    const stays = pool < 0 ? world.isWet(at.x, at.y) : (residents[pool] ?? 0) < MOST && (pools[pool]?.cells ?? []).some((cell) => placeIn(world, def, cell) !== null);
    if (!stays) leaving.push({ actor, def });
    else enter(pool);
  }

  const isWatched = (at: Vec2) => !unwatched && state.players.some(({ presence, position }) => presence !== "gone" && Math.hypot(position.x - at.x, position.y - at.y) < UNSEEN);
  for (const { actor, def } of leaving) {
    if (isWatched(actor.position)) continue;
    const free = pools.flatMap(({ cells }, pool) => ((residents[pool] ?? 0) < MOST ? cells : []));
    const at = nearest(world, def, actor.position, free);
    if (!at || isWatched(at)) continue;
    enter(poolAt(tileOf(at)));
    updateStranded(step, actor.id, { position: at, home: at, velocity: { x: 0, y: 0 } });
  }
}

const tileOf = ({ x, y }: Vec2): TilePos => ({ x: Math.floor(x), y: lastTile(y) });

/** Die nächste Stelle in einem dieser Tümpel oder im Meer. */
function nearest(world: World, def: SpeciesDef, { x, y }: Vec2, free: readonly TilePos[]): Vec2 | null {
  let best: Vec2 | null = null;
  let shortest = Infinity;
  const look = (cell: TilePos) => {
    const way = Math.hypot(cell.x + 0.5 - x, cell.y + 1 - y);
    if (way >= shortest) return;
    const at = placeIn(world, def, cell);
    if (at) [best, shortest] = [at, way];
  };
  free.forEach(look);
  world.sea().forEach((isSea, index) => isSea === 1 && look(world.tileOf(index)));
  return best;
}

/** Eine Stelle in diesem Feld, an der es ganz im Wasser ist und sich umdrehen kann. In der Salzschicht hält es keiner aus. */
function placeIn(world: World, def: SpeciesDef, { x, y }: TilePos): Vec2 | null {
  const at = { x: x + 0.5, y: y + 1 - ABOVE_GROUND };
  const fits = (to: Vec2) => {
    const corners = [-1, 1].flatMap((side) => [to.y, to.y - def.height].map((height) => ({ x: to.x + (side * def.width) / 2, y: height })));
    return !overlapsSolid(to, world, def) && corners.every((corner) => world.isUnderWater(corner.x - Math.sign(corner.x - to.x) * 1e-6, corner.y));
  };
  return y < world.saltY && fits(at) && [-1, 1].some((side) => fits({ x: at.x + side, y: at.y })) ? at : null;
}
