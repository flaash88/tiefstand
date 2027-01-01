/** Werkplätze, an denen man craftet: welche gerade gelten, welchen man öffnet und wie man ihn ausbaut. Siehe SPIELBUCH.md, Abschnitt 9. */
import {
  WORKBENCH,
  type BenchDef,
  type CommandFailure,
  type GameCommand,
  type GameContent,
  type GameState,
  type ItemId,
  type PlacedId,
  type PlacedState,
  type PlayerState,
  type StationId,
  type StationInReach,
  type StationState,
  type TilePos,
} from "../contracts";
import { gapTo, isInHarbor, isInHarborAt, middleDistance } from "./objects";
import { benchOf, standingOn } from "./placed";
import { canReachTo } from "./sight";
import { emit, type Step } from "./step";
import { pay } from "./storage";
import type { World } from "./world";

export const benchesOf = ({ placed = [] }: Pick<GameState, "placed">): readonly StationState[] => placed.filter((thing): thing is StationState => thing.kind === "station");

/** Ein Werkplatz, der hier steht, höchstens so weit ausgebaut, wie es geht. */
export const stationAt = ({ id, item, bench }: { readonly id: PlacedId; readonly item: ItemId; readonly bench: BenchDef }, { x, y }: TilePos, level: number): StationState => ({
  id,
  item,
  kind: "station",
  station: bench.station,
  x,
  y,
  width: bench.width,
  level: Math.min(Math.max(1, level), bench.upgrades.length + 1),
});

/** Gibt es ihn zum Hinstellen? Sonst steht er fest im Haus. */
const isMovable = ({ items }: GameContent, station: StationId): boolean => items.some((item) => item.kind === "fixture" && item.bench?.station === station);

/** Abstand der Figur zum nächsten Feld, auf dem es steht. */
const gapToThing = ({ tuning }: GameContent, player: PlayerState, thing: PlacedState): number => Math.min(...standingOn(thing).map((at) => gapTo(player, at, tuning.player)));

/** Nah genug, damit es beim Craften zählt. */
const isAround = (content: GameContent, player: PlayerState, thing: PlacedState): boolean => gapToThing(content, player, thing) <= (content.tuning.stationReach ?? content.tuning.player.reach);

/** Was fest im Haus steht: Aufgebautes, und die Werkbank, solange man sie nicht hinstellen kann. */
const fixedIn = (content: GameContent, { progress }: GameState): readonly StationId[] => [...(isMovable(content, WORKBENCH) ? [] : [WORKBENCH]), ...(progress.stations ?? [])];

/** So weit ist dieser Werkplatz irgendwo in der Welt ausgebaut. 0: Er steht nirgends. */
export function bestLevel(content: GameContent, state: GameState, station: StationId): number {
  return Math.max(fixedIn(content, state).includes(station) ? 1 : 0, ...benchesOf(state).map((bench) => (bench.station === station ? bench.level : 0)));
}

/** Alle Werkplätze, die für diese Figur gerade gelten, jeder einmal. Mehrere beisammen gelten zusammen. */
export function stationsInReach(content: GameContent, state: GameState, player: PlayerState): readonly StationInReach[] {
  const best = new Map<StationId, StationInReach>();
  const count = (found: StationInReach) => {
    if (found.level > (best.get(found.station)?.level ?? 0)) best.set(found.station, found);
  };
  const benches = benchesOf(state);
  for (const bench of benches) if (isAround(content, player, bench)) count({ station: bench.station, level: bench.level, placed: bench.id });
  const isResting = (state.placed ?? []).some((thing) => thing.kind === "restPlace" && thing.isUpgraded && isAround(content, player, thing));
  if (isResting) {
    // Dort gilt alles aus dem Hafen, was ohne Feuer auskommt: die Werkbank und was fest im Haus steht.
    const isHome = (bench: StationState) => bench.station === WORKBENCH && isInHarborAt(content, state, { x: bench.x + 0.5, y: bench.y + 0.5 });
    for (const { station, level } of benches.filter(isHome)) count({ station, level, placed: null });
  }
  if (isResting || isInHarbor(content, state, player)) for (const station of fixedIn(content, state)) count({ station, level: 1, placed: null });
  return [...best.values()].map((found) => (found.placed === null ? withStanding(content, player, benches, found) : found));
}

/** Zählt ein besserer von woanders, steht vielleicht trotzdem einer hier, den man ausbauen kann. */
function withStanding(content: GameContent, player: PlayerState, benches: readonly StationState[], found: StationInReach): StationInReach {
  const [nearest] = benches
    .filter((bench) => bench.station === found.station && isAround(content, player, bench))
    .toSorted((a, b) => gapToThing(content, player, a) - gapToThing(content, player, b));
  return nearest ? { ...found, standing: { placed: nearest.id, level: nearest.level } } : found;
}

export interface NearbyBench {
  readonly bench: StationState;
  readonly isAimed: boolean;
  /** Wie bei `NearbyStorage`, zum nächsten Feld des Werkplatzes. */
  readonly distance: number;
}

/** Der Werkplatz, dessen Craften `interact` öffnet: worauf man zeigt, sonst der nächste. */
export function nearbyBench(content: GameContent, state: GameState, world: World, player: PlayerState): NearbyBench | null {
  const { player: tuning } = content.tuning;
  const { aim } = player.control.lastInput;
  const isAimed = (at: TilePos) => aim !== undefined && Math.floor(aim.x) === at.x && Math.floor(aim.y) === at.y;
  const [first] = benchesOf(state)
    .flatMap((bench) => {
      const fields = standingOn(bench);
      if (!fields.some((at) => gapTo(player, at, tuning) <= tuning.reach && canReachTo(world, player, at, tuning))) return [];
      return [{ bench, isAimed: fields.some(isAimed), distance: Math.min(...fields.map((at) => middleDistance(player, at, tuning))) }];
    })
    .toSorted((a, b) => Number(b.isAimed) - Number(a.isAimed) || a.distance - b.distance);
  return first ?? null;
}

/** Baut ihn am selben Platz aus. Es genügt, so nah zu stehen wie zum Craften. */
export function upgradeStation(step: Step, player: PlayerState, { placed, level }: Extract<GameCommand, { type: "upgradeStation" }>): CommandFailure | null {
  const { content, state } = step;
  const bench = benchesOf(state).find(({ id }) => id === placed);
  const upgrades = bench && benchOf(content, bench.item)?.upgrades;
  if (!bench || !upgrades) return "unknownId";
  if (!isAround(content, player, bench)) return "wrongPlace";
  if (level <= bench.level) return "alreadyDone";
  const next = upgrades[level - 2];
  if (!next) return "unknownId";
  if (level !== bench.level + 1) return "notReady";
  if (!pay(step, player.id, next.cost)) return "missingItems";
  step.state = { ...step.state, placed: (step.state.placed ?? []).map((thing) => (thing.id === placed ? { ...bench, level } : thing)) };
  emit(step, "stationUpgraded", { player: player.id, placed, station: bench.station, level });
  return null;
}
