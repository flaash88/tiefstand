import { STEP_SECONDS, type DrainedPool, type GameContent, type GameState, type MapFile, type RemnantPool, type TileChange, type TilePos, type WaterLowering } from "../contracts";
import { EPSILON } from "./geometry";
import { emit, type Step } from "./step";
import type { World } from "./world";
import { alwaysDrains, isInZone } from "./zones";

/** So lange bleibt ein Schwall liegen, bevor er versickert, siehe SPIELBUCH.md, Abschnitt 7. */
const SPILL_SECONDS = 3;
/** Nach so vielen Tagen ist ein Becken, das ein Kampf oder eine Quest braucht, auch ohne Regen wieder voll. */
const REFILL_DAYS = 2;

/** Ändert Kacheln und lässt das Wasser sofort darauf reagieren. Der einzige Weg, die Welt umzubauen. */
export function changeTiles(step: Step, changes: readonly TileChange[]): void {
  const before = step.worldOf(step.state);
  const merged = new Map(step.state.tileChanges.map((change) => [before.indexOf(change.x, change.y), change]));
  for (const change of changes) {
    const index = before.indexOf(change.x, change.y);
    merged.delete(index);
    // Nur Abweichungen von der Karte merken, damit der Spielstand klein bleibt.
    if (before.originalAt(change.x, change.y) !== change.tile) merged.set(index, change);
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
  seep(step);
  const { lowering } = step.state.water;
  if (lowering) sink(step, lowering);
  else startLowering(step);
}

/** Lässt jeden Schwall nach seiner Zeit versickern. */
function seep(step: Step): void {
  const { spills } = step.state.water;
  if (!spills || spills.length === 0) return;
  const left = spills.map(({ cells, secondsLeft }) => ({ cells, secondsLeft: secondsLeft - STEP_SECONDS })).filter(({ secondsLeft }) => secondsLeft > EPSILON);
  setWater(step, { spills: left });
}

/** Regen füllt jedes Becken bis zu seinem früheren Stand, soweit es heute noch dicht ist. */
export function fillWithRain(step: Step): void {
  refill(step, step.state.water.drained ?? []);
}

/** Füllt mit dem neuen Tag die Becken, die ein Kampf oder eine Quest braucht. */
export function refillBasins(step: Step): void {
  const { state, content } = step;
  const basins = (content.map.zones ?? []).filter(({ kind }) => kind === "basin");
  const due = (state.water.drained ?? []).filter(
    ({ day, cells }) => state.clock.day >= day + REFILL_DAYS && cells.some((cell) => basins.some((zone) => isInZone(zone, cell))),
  );
  refill(step, due);
}

function refill(step: Step, due: readonly DrainedPool[]): void {
  if (due.length === 0) return;
  const world = step.worldOf(step.state);
  const sea = world.sea();
  const wet = new Set<number>();
  for (const { cells } of [...step.state.water.pools, ...due]) {
    for (const { x, y } of cells) {
      const index = world.indexOf(x, y);
      if (!world.holdsWater(x, y) && sea[index] === 0) wet.add(index);
    }
  }
  const pools = settle(world, [...wet]);
  setWater(step, { pools, drained: stillMissing(world, step.state.water.drained ?? [], pools) });
}

/** Was wieder ganz voll ist, muss sich niemand mehr merken. */
function stillMissing(world: World, drained: readonly DrainedPool[], pools: readonly RemnantPool[]): readonly DrainedPool[] {
  const full = cellsOf(world, pools);
  return drained.filter(({ cells }) => cells.some(({ x, y }) => !world.holdsWater(x, y) && !full.has(world.indexOf(x, y))));
}

const cellsOf = (world: World, pools: readonly Pick<RemnantPool, "cells">[]) => new Set(pools.flatMap(({ cells }) => cells.map(({ x, y }) => world.indexOf(x, y))));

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
    setWater(step, { surfaceY: row + 1 });
    flow(step, before, row + 1, [], row);
  }
  setWater(step, { surfaceY });
  setWater(step, { lowering: done ? null : { ...lowering, elapsedSeconds } });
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

function setWater(step: Step, change: Partial<GameState["water"]>): void {
  step.state = { ...step.state, water: { ...step.state.water, ...change } };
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
    if (after.holdsWater(x, y) || sea[index] !== 0) return;
    // Geschützte Orte laufen leer, was auch immer jemand ringsum gebaut hat.
    if (driedRow !== undefined && alwaysDrains(step.content.map, { x, y })) return;
    water.set(index, surfaceY);
  };
  const poolsBefore = step.state.water.pools;
  for (const { surfaceY, cells } of poolsBefore) {
    for (const { x, y } of cells) keep(x, y, surfaceY);
  }
  if (driedRow !== undefined || changes.some(({ x, y }) => after.holdsWater(x, y))) {
    for (let index = Math.max(0, level) * width; index < width * height; index++) {
      if (seaBefore[index] === 1 && sea[index] === 0) keep(index % width, Math.floor(index / width), level);
    }
  }
  const volume = water.size;
  // Ein aufgebrochenes Feld läuft voll, wenn es an einen See grenzt und nicht über dessen Oberfläche liegt.
  const openings: Opening[] = [];
  for (const { x, y } of changes) {
    if (!before.holdsWater(x, y) || after.holdsWater(x, y)) continue;
    const surfaces = neighbors(x, y).map((next) => water.get(after.indexOf(next.x, next.y)) ?? Infinity);
    const surfaceY = Math.min(...surfaces);
    if (surfaceY > y) continue;
    keep(x, y, surfaceY);
    openings.push({ at: { x, y }, surfaceY });
  }

  const pools = settle(after, [...water.keys()]);
  if (pools.length > 0 || step.state.water.pools.length > 0) setWater(step, { pools });
  spill(step, poolsBefore, volume, openings);
  dryOut(step, [...water.keys()], driedRow);
}

interface Opening {
  readonly at: TilePos;
  /** Oberfläche des Beckens, das hier angebrochen ist. */
  readonly surfaceY: number;
}

/**
 * Was durch eine Öffnung aus einem Becken läuft, fällt hinunter und bedeckt unten ebenso viele Felder. In einer dichten Mulde
 * bleibt es stehen, sonst versickert es bald. `poolsBefore` standen vor dem Öffnen da und hatten zusammen `volume` Felder.
 */
function spill(step: Step, poolsBefore: readonly RemnantPool[], volume: number, openings: readonly Opening[]): void {
  const [lowest] = openings.toSorted((a, b) => b.at.y - a.at.y);
  const world = step.worldOf(step.state);
  const kept = cellsOf(world, step.state.water.pools);
  const lost = volume - kept.size;
  if (!lowest || lost <= 0) return;

  const covered = pour(world, kept, lowest.at, lost, Math.min(...openings.map(({ surfaceY }) => surfaceY)));
  const pools = settle(world, [...kept, ...covered]);
  const standing = cellsOf(world, pools);
  const seeping = covered.filter((index) => !standing.has(index)).toSorted((a, b) => a - b);
  const { spills = [], drained = [] } = step.state.water;
  const remembered = cellsOf(world, drained);
  const emptied = poolsBefore.filter(({ cells }) => cells.some(({ x, y }) => !remembered.has(world.indexOf(x, y))));
  setWater(step, {
    pools,
    ...(seeping.length > 0 && {
      spills: [...spills, { cells: seeping.map((index) => ({ x: index % world.width, y: Math.floor(index / world.width) })), secondsLeft: SPILL_SECONDS }],
    }),
    drained: stillMissing(world, [...drained, ...emptied.map((pool) => ({ ...pool, day: step.state.clock.day }))], pools),
  });

  const inside = cellsOf(world, poolsBefore);
  const cells = lost - covered.filter((index) => inside.has(index)).length;
  if (cells > 0) emit(step, "waterSpilled", { at: lowest.at, cells });
}

/**
 * Lässt `count` Felder Wasser an einer Stelle los: Es fällt, breitet sich am Boden aus und steigt erst, wenn darunter alles voll
 * ist, höchstens bis `top`. Erreicht es das Meer oder den Kartenrand, ist der Rest fort. Liefert die bedeckten Felder.
 */
function pour(world: World, standing: ReadonlySet<number>, from: TilePos, count: number, top: number): number[] {
  const { width } = world;
  const sea = world.sea();
  const covered: number[] = [];
  const seen = new Set<number>();
  const fallen = new Set<number>();
  /** Je Reihe, was als Nächstes nass werden kann. Das tiefste zuerst. */
  const rows: number[][] = Array.from({ length: world.height }, () => []);
  const reach = (x: number, y: number) => {
    const index = world.indexOf(x, y);
    if (y < top || world.holdsWater(x, y) || standing.has(index) || seen.has(index)) return false;
    seen.add(index);
    rows[y]?.push(index);
    return true;
  };
  reach(from.x, from.y);
  while (covered.length < count) {
    const index = rows.findLast((row) => row.length > 0)?.shift();
    if (index === undefined) break;
    const x = index % width;
    const y = Math.floor(index / width);
    if (x === 0 || x === width - 1 || sea[index] === 1) break;
    if (!fallen.has(index)) {
      fallen.add(index);
      if (reach(x, y + 1)) {
        // Kommt erst wieder dran, wenn darunter alles voll ist.
        rows[y]?.unshift(index);
        continue;
      }
    }
    covered.push(index);
    reach(x - 1, y);
    reach(x + 1, y);
    reach(x, y - 1);
  }
  return covered;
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
        (next) => next.y >= surfaceY && !world.holdsWater(next.x, next.y) && !inside.has(world.indexOf(next.x, next.y)),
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
