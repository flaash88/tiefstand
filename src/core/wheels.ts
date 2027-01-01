import { STEP_SECONDS, type BasinLevel, type BasinState, type GameContent, type GameState, type PlayerId, type WheelObject } from "../contracts";
import { clamp, EPSILON } from "./geometry";
import { emit, type Step } from "./step";
import { dryOut, poolsAt, replaced, setWater } from "./water";
import type { World } from "./world";
import { isInZone } from "./zones";

const wheelsOf = ({ map }: GameContent) => map.objects.filter((object): object is WheelObject => object.kind === "wheel");
/** So viele Rechenschritte liegen zwischen zwei Blicken auf ein Becken, das auf Regen wartet. */
const EVERY = 60;
const bottomOf = ({ basin }: WheelObject) => basin.y + basin.height;

/** Wasser kommt nur aus dem Meer, und das reicht nur bis hierher, solange es noch nie gesunken ist. */
const isFed = ({ map }: GameContent, { water }: GameState) => water.lowering === null && water.surfaceY <= map.startSurfaceY;

/** Alles Offene im Becken, das nicht ohnehin im Meer liegt, nach `World.indexOf`. */
function cellsOf(world: World, { basin }: WheelObject): number[] {
  const [tight, sea] = [world.tight(), world.sea()];
  const cells: number[] = [];
  for (let y = basin.y; y < basin.y + basin.height; y++) {
    for (let x = basin.x; x < basin.x + basin.width; x++) {
      const index = world.indexOf(x, y);
      if (world.isInside(x, y) && tight[index] === 0 && sea[index] === 0) cells.push(index);
    }
  }
  return cells;
}

/** Füllt jedes Becken, das dieser Stand noch nicht kennt. Neue Welten beginnen so, alte Stände bekommen es beim Laden dazu. */
export function fillNewBasins(step: Step): void {
  const { basins = [] } = step.state.water;
  const fresh = wheelsOf(step.content).filter(({ id }) => !basins.some(({ wheel }) => wheel === id));
  if (fresh.length === 0) return;
  for (const wheel of fresh) setLevel(step, wheel, wheel.basin.y, "full");
  setWater(step, { basins: [...basins, ...fresh.map(({ id, basin }): BasinState => ({ wheel: id, to: "full", stands: "full", surfaceY: basin.y }))] });
}

/** Zwischen zwei Fassungen des Spiels kann ein Becken anders geworden sein. */
export const fitBasins = (content: GameContent, basins: readonly BasinState[]): BasinState[] =>
  basins.flatMap((basin) => {
    const wheel = wheelsOf(content).find(({ id }) => id === basin.wheel);
    return wheel ? { ...basin, surfaceY: clamp(basin.surfaceY, wheel.basin.y, bottomOf(wheel)) } : [];
  });

/** Dreht am Rad: andersherum als zuletzt. Kommt nichts mehr nach, kann es nur noch ablassen, was da ist. */
export function turnWheel(step: Step, player: PlayerId, wheel: WheelObject): void {
  const { content, state } = step;
  const basin = state.water.basins?.find((known) => known.wheel === wheel.id);
  if (!basin) return;
  const top = surfaceIn(step.worldOf(state), wheel, basin);
  const to = isFed(content, state) ? opposite(basin.to) : top < bottomOf(wheel) && (basin.to === "full" || !isMoving(content, state, wheel, basin)) ? "empty" : null;
  if (!to) return emit(step, "wheelStuck", { player, wheel: wheel.id });
  update(step, { wheel: wheel.id, to, stands: null, surfaceY: top });
  emit(step, "wheelTurned", { player, wheel: wheel.id, to });
}

const opposite = (to: BasinLevel): BasinLevel => (to === "full" ? "empty" : "full");

/** Lässt jedes Becken weiter steigen oder fallen. */
export function advanceWheels(step: Step): void {
  const { content } = step;
  for (const basin of step.state.water.basins ?? []) {
    const wheel = wheelsOf(content).find(({ id }) => id === basin.wheel);
    if (!wheel) continue;
    if (isMoving(content, step.state, wheel, basin)) flowOn(step, wheel, basin);
    else if (step.state.tick % EVERY === 0) review(step, wheel, basin);
  }
}

/** Hier bleibt das Wasser stehen. Versiegt es beim Füllen, wird nur noch die angefangene Reihe voll. */
const targetOf = (content: GameContent, state: GameState, wheel: WheelObject, { to, surfaceY }: BasinState) =>
  to === "empty" ? bottomOf(wheel) : isFed(content, state) ? wheel.basin.y : Math.floor(surfaceY);

const isMoving = (content: GameContent, state: GameState, wheel: WheelObject, basin: BasinState) => targetOf(content, state, wheel, basin) !== basin.surfaceY;

function flowOn(step: Step, wheel: WheelObject, basin: BasinState): void {
  const target = targetOf(step.content, step.state, wheel, basin);
  const way = (wheel.basin.height / wheel.seconds) * STEP_SECONDS;
  const isDone = Math.abs(target - basin.surfaceY) <= way + EPSILON;
  const surfaceY = isDone ? target : basin.surfaceY + Math.sign(target - basin.surfaceY) * way;
  if (Math.floor(surfaceY) !== Math.floor(basin.surfaceY)) setLevel(step, wheel, Math.floor(surfaceY), basin.to);
  update(step, { ...basin, surfaceY });
  if (!isDone) return;
  review(step, wheel, { ...basin, surfaceY });
  const stands = standingIn(step.worldOf(step.state), wheel);
  if (stands === basin.to) emit(step, "basinSettled", { wheel: wheel.id, to: stands });
}

function update(step: Step, basin: BasinState): void {
  setWater(step, { basins: (step.state.water.basins ?? []).map((known) => (known.wheel === basin.wheel ? basin : known)) });
}

/** Die Oberfläche, wie sie gerade ist. Steht das Wasser still, zählt, was wirklich da ist: Es kann ausgelaufen sein, oder es hat geregnet. */
function surfaceIn(world: World, wheel: WheelObject, { surfaceY }: BasinState): number {
  if (!Number.isInteger(surfaceY)) return surfaceY;
  const first = cellsOf(world, wheel).map(world.tileOf).find(({ x, y }) => world.isWet(x, y));
  return first?.y ?? bottomOf(wheel);
}

/** Im Becken steht jetzt ab dieser Reihe Wasser, soweit es dicht ist. Beim Füllen kommt es dazu, beim Leeren wird es nur weniger. */
function setLevel(step: Step, wheel: WheelObject, row: number, to: BasinLevel): void {
  const world = step.worldOf(step.state);
  const { pools } = step.state.water;
  const cells = cellsOf(world, wheel);
  const inBasin = cells.map(world.tileOf);
  const touched = to === "full" ? poolsAt(world, pools, cells, (at) => isInZone(wheel.basin, at)) : new Set(pools.filter((pool) => pool.cells.some((at) => isInZone(wheel.basin, at))));
  const standing = [...touched].flatMap((pool) => pool.cells).filter((at) => !isInZone(wheel.basin, at) || at.y >= row);
  const wet = new Set(standing.map(({ x, y }) => world.indexOf(x, y)));
  if (to === "full") for (const { x, y } of inBasin) if (y >= row) wet.add(world.indexOf(x, y));
  setWater(step, { pools: replaced(world, pools, touched, [...wet]) });
  if (to === "empty") dryOut(step, [...touched].flatMap((pool) => pool.cells.map(({ x, y }) => world.indexOf(x, y))), undefined);
}

/** Wie das Becken wirklich dasteht. Es kann ausgelaufen sein, oder es hat geregnet. */
function standingIn(world: World, wheel: WheelObject): BasinLevel | null {
  const cells = cellsOf(world, wheel).map(world.tileOf);
  const wet = cells.filter(({ x, y }) => world.isInPool(x, y)).length;
  return wet === 0 ? "empty" : wet === cells.length ? "full" : null;
}

/** Hält fest, wie das Becken dasteht. Kommt nichts mehr nach und ist es nicht voll, füllt es irgendwann der Regen, siehe SPIELBUCH.md, Abschnitt 20. */
function review(step: Step, wheel: WheelObject, basin: BasinState): void {
  const world = step.worldOf(step.state);
  const stands = standingIn(world, wheel);
  if (stands !== basin.stands) update(step, { ...basin, stands });
  const { drained = [] } = step.state.water;
  if (stands === "full" || isFed(step.content, step.state) || drained.some(({ cells }) => cells.some((at) => isInZone(wheel.basin, at)))) return;
  setWater(step, { drained: [...drained, { surfaceY: wheel.basin.y, cells: cellsOf(world, wheel).map(world.tileOf), day: step.state.clock.day }] });
}
