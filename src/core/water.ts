import { STEP_SECONDS, type GameContent, type GameState, type MapFile, type RemnantPool, type TileChange, type WaterLowering } from "../contracts";
import { EPSILON } from "./geometry";
import { emit, type Step } from "./step";
import type { World } from "./world";

/** Ändert Kacheln und lässt das Wasser sofort darauf reagieren. Der einzige Weg, die Welt umzubauen. */
export function changeTiles(step: Step, changes: readonly TileChange[]): void {
  const before = step.worldOf(step.state);
  const merged = new Map(step.state.tileChanges.map((change) => [before.indexOf(change.x, change.y), change]));
  for (const { x, y, tile } of changes) {
    const index = before.indexOf(x, y);
    merged.delete(index);
    // Nur Abweichungen von der Karte merken, damit der Spielstand klein bleibt.
    if (before.originalAt(x, y) !== tile) merged.set(index, { x, y, tile });
  }
  step.state = { ...step.state, tileChanges: [...merged.values()] };
  flow(step, before, Math.ceil(step.state.water.surfaceY), changes);
}

/** Wie weit das Meer auf dieser Karte schon gesunken ist, von 0 bis 1 nach der tiefsten Schleuse. */
export function drynessOf({ startSurfaceY, objects }: MapFile, surfaceY: number): number {
  const deepest = Math.max(startSurfaceY, ...objects.map((object) => (object.kind === "sluice" ? object.lowersToY : 0)));
  return deepest === startSurfaceY ? 0 : (surfaceY - startSurfaceY) / (deepest - startSurfaceY);
}

/** Senkt das Meer nach dem Öffnen einer Schleuse. Danach ist die nächste geöffnete dran, die tiefer reicht. */
export function advanceWater(step: Step): void {
  const { lowering } = step.state.water;
  if (lowering) sink(step, lowering);
  else startLowering(step);
}

function startLowering(step: Step): void {
  const { state, content } = step;
  const fromY = state.water.surfaceY;
  for (const id of state.progress.openedSluices) {
    const sluice = content.map.objects.find((object) => object.id === id);
    if (sluice?.kind !== "sluice" || sluice.lowersToY <= fromY) continue;
    const durationSeconds = content.tuning.water.loweringSeconds;
    const toY = sluice.lowersToY;
    step.state = { ...state, water: { ...state.water, lowering: { sluice: id, fromY, toY, elapsedSeconds: 0, durationSeconds } } };
    emit(step, "waterLoweringStarted", { sluice: id, fromY, toY, durationSeconds });
    return;
  }
}

function sink(step: Step, lowering: WaterLowering): void {
  const { sluice, fromY, toY, durationSeconds } = lowering;
  const elapsedSeconds = lowering.elapsedSeconds + STEP_SECONDS;
  const done = elapsedSeconds >= durationSeconds - EPSILON;
  const progress = done ? 1 : elapsedSeconds / durationSeconds;
  // Kommt langsam in Gang und läuft sanft aus.
  const surfaceY = done ? toY : fromY + (toY - fromY) * progress * progress * (3 - 2 * progress);

  // Reihe für Reihe, damit jedes Becken genau an seinem Rand abgeschnitten wird.
  for (let row = Math.floor(step.state.water.surfaceY); row < Math.floor(surfaceY); row++) {
    const before = step.worldOf(step.state);
    setSurface(step, row + 1);
    flow(step, before, row + 1, [], row);
  }
  setSurface(step, surfaceY);
  step.state = { ...step.state, water: { ...step.state.water, lowering: done ? null : { ...lowering, elapsedSeconds } } };
  emit(step, "waterLevelChanged", { surfaceY, progress });
  if (done) emit(step, "waterLoweringFinished", { sluice, surfaceY });
}

/** Wie die Welt aussieht, sobald das laufende Absenken fertig ist. Damit kann die Grafik das trockene Riff vorbereiten. */
export function afterLowering(content: GameContent, worldOf: Step["worldOf"], state: GameState): GameState {
  const { lowering } = state.water;
  if (!lowering) return state;
  const step: Step = { content, worldOf, events: [], state };
  sink(step, { ...lowering, elapsedSeconds: lowering.durationSeconds });
  return step.state;
}

function setSurface(step: Step, surfaceY: number): void {
  step.state = { ...step.state, water: { ...step.state.water, surfaceY } };
}

/**
 * Was vom Meer abgeschnitten wurde, bleibt als Restsee, soweit es nicht ausläuft. Was trocken fällt, verwandelt sich.
 * `level`: Ab dieser Reihe war das Meer voll. `driedRow`: Reihe, die das Meer gerade verlassen hat.
 */
function flow(step: Step, before: World, level: number, changes: readonly TileChange[], driedRow?: number): void {
  const seaBefore = before.sea();
  const after = step.worldOf(step.state);
  const sea = after.sea();
  const { width, height } = after;

  /** Felder, in denen noch Wasser steht, jeweils mit der Oberfläche ihres Sees. */
  const water = new Map<number, number>();
  const keep = (x: number, y: number, surfaceY: number) => {
    const index = after.indexOf(x, y);
    if (!after.isSolid(x, y) && sea[index] === 0) water.set(index, surfaceY);
  };
  for (const { surfaceY, cells } of step.state.water.pools) {
    for (const { x, y } of cells) keep(x, y, surfaceY);
  }
  if (driedRow !== undefined || changes.some(({ x, y }) => after.isSolid(x, y))) {
    for (let index = Math.max(0, level) * width; index < width * height; index++) {
      if (seaBefore[index] === 1 && sea[index] === 0) keep(index % width, Math.floor(index / width), level);
    }
  }
  // Ein aufgebrochenes Feld läuft voll, wenn es an einen See grenzt und nicht über dessen Oberfläche liegt.
  for (const { x, y } of changes) {
    if (!before.isSolid(x, y)) continue;
    const surfaces = neighbors(x, y).map((next) => water.get(after.indexOf(next.x, next.y)) ?? Infinity);
    const surfaceY = Math.min(...surfaces);
    if (surfaceY <= y) keep(x, y, surfaceY);
  }

  const pools = settle(after, [...water.keys()]);
  if (pools.length > 0 || step.state.water.pools.length > 0) step.state = { ...step.state, water: { ...step.state.water, pools } };
  dryOut(step, [...water.keys()], driedRow);
}

/** Senkt jedes Becken so weit, dass nichts mehr ausläuft. Wasser wird dabei nie mehr, was wegläuft, versickert. */
function settle(world: World, wet: readonly number[]): readonly RemnantPool[] {
  const { width } = world;
  const rowOf = (index: number) => Math.floor(index / width);
  const pools: RemnantPool[] = [];
  const open = connected(world, wet);
  for (let basin = open.pop(); basin; basin = open.pop()) {
    const surfaceY = basin.reduce((top, index) => Math.min(top, rowOf(index)), Infinity);
    const inside = new Set(basin);
    const leaks = basin.some((index) => {
      const x = index % width;
      // Am Kartenrand beginnt das offene Meer.
      if (x === 0 || x === width - 1) return true;
      return neighbors(x, rowOf(index)).some(
        (next) => next.y >= surfaceY && !world.isSolid(next.x, next.y) && !inside.has(world.indexOf(next.x, next.y)),
      );
    });
    if (leaks) open.push(...connected(world, basin.filter((index) => rowOf(index) > surfaceY)));
    else pools.push({ surfaceY, cells: basin.toSorted((a, b) => a - b).map((index) => ({ x: index % width, y: rowOf(index) })) });
  }
  // Feste Reihenfolge, damit gleiche Welten gleiche Spielstände ergeben.
  const first = ({ cells: [cell] }: RemnantPool) => (cell ? world.indexOf(cell.x, cell.y) : 0);
  return pools.toSorted((a, b) => first(a) - first(b));
}

/** Teilt Felder in zusammenhängende Gruppen. */
function connected(world: World, cells: readonly number[]): number[][] {
  const left = new Set(cells);
  const groups: number[][] = [];
  for (const start of cells) {
    if (!left.delete(start)) continue;
    const group = [start];
    for (const index of group) {
      for (const { x, y } of neighbors(index % world.width, Math.floor(index / world.width))) {
        if (world.isInside(x, y) && left.delete(world.indexOf(x, y))) group.push(world.indexOf(x, y));
      }
    }
    groups.push(group);
  }
  return groups;
}

function dryOut(step: Step, wasWet: readonly number[], driedRow: number | undefined): void {
  const world = step.worldOf(step.state);
  const { surfaceY } = step.state.water;
  const candidates = new Set<number>();
  if (driedRow !== undefined && driedRow >= 0 && driedRow < world.height) {
    for (let x = 0; x < world.width; x++) candidates.add(world.indexOf(x, driedRow));
  }
  for (const index of wasWet) {
    const x = index % world.width;
    const y = Math.floor(index / world.width);
    if (world.isWet(x, y)) continue;
    candidates.add(index);
    for (const next of neighbors(x, y)) if (world.isInside(next.x, next.y)) candidates.add(world.indexOf(next.x, next.y));
  }

  const dried: TileChange[] = [];
  for (const index of candidates) {
    const x = index % world.width;
    const y = Math.floor(index / world.width);
    const tile = world.defAt(x, y)?.whenDry;
    if (tile !== undefined && y < surfaceY && !world.isInPool(x, y)) dried.push({ x, y, tile });
  }
  if (dried.length > 0) changeTiles(step, dried);
}

const neighbors = (x: number, y: number) => [
  { x: x - 1, y },
  { x: x + 1, y },
  { x, y: y - 1 },
  { x, y: y + 1 },
];
