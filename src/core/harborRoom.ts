/** Wo im Hafen noch Platz für etwas ist, das die Figur nicht selbst hinstellt. */
import { WORKBENCH, type FixtureDef, type GameContent, type GameState, type ItemId, type SlotStack, type TilePos } from "../contracts";
import { benchesOf, stationAt } from "./benches";
import { isInHarborAt, occupiesTile, spawnPoint } from "./objects";
import { benchOf, holdsPlaced, reachesPlaced, spread, standingOn } from "./placed";
import type { World } from "./world";

export function unusedId(name: string, others: readonly { readonly id: string }[]): string {
  let number = 0;
  while (others.some(({ id }) => id === `${name}-${number}`)) number++;
  return `${name}-${number}`;
}

const isFree = (content: GameContent, state: GameState, world: World, { x, y }: TilePos): boolean =>
  world.isInside(x, y) &&
  world.tileAt(x, y) === null &&
  world.isSolid(x, y + 1) &&
  !reachesPlaced(state, { x, y }) &&
  !content.map.objects.some((object) => object.x === x && object.y === y && occupiesTile(state, object));

interface Room {
  /** So viele Felder nach rechts sind frei. */
  readonly width?: number;
  /** Diese Felder bleiben für etwas anderes frei. */
  readonly without?: readonly TilePos[];
}

/** Ein freies Feld auf festem Boden im Hafen, so nah wie möglich an der Stelle, an der man aufwacht. */
export function harborTile(content: GameContent, state: GameState, world: World, { width = 1, without = [] }: Room = {}): TilePos | null {
  const spawn = spawnPoint(content.map);
  const tiles: TilePos[] = [];
  for (const harbor of content.map.objects) {
    if (harbor.kind !== "harbor") continue;
    for (let y = harbor.y; y < harbor.y + harbor.height; y++) for (let x = harbor.x; x < harbor.x + harbor.width; x++) tiles.push({ x, y });
  }
  const hasRoom = (at: TilePos) => spread(at, width).every(({ x, y }) => isInHarborAt(content, state, { x: x + 0.5, y: y + 0.5 }) && isFree(content, state, world, { x, y }) && !without.some((kept) => kept.x === x && kept.y === y));
  // Bett und Werkbank sind breiter als ihr Feld. Dazwischen steht etwas nur, wenn sonst nirgends Platz ist.
  const neighbors = ({ x, y }: TilePos) =>
    [x - 1, x + width].filter((side) => content.map.objects.some((object) => object.y === y && object.x === side && occupiesTile(state, object))).length;
  const distance = (at: TilePos) => Math.abs(at.x + width / 2 - spawn.x) + 3 * Math.abs(at.y + 1 - spawn.y) + 1000 * neighbors(at);
  return tiles.filter(hasRoom).toSorted((a, b) => distance(a) - distance(b))[0] ?? null;
}

/** Legt etwas dorthin, wo man aufwacht. */
export function layAtSpawn(content: GameContent, state: GameState, left: readonly SlotStack[]): GameState {
  let drops = state.drops ?? [];
  for (const stack of left) drops = [...drops, { id: unusedId(`kept-${state.tick}`, drops), position: spawnPoint(content.map), stack }];
  return { ...state, drops };
}

/** Liegt es irgendwo in der Welt: in einer Tasche, einer Truhe oder lose? */
function isSomewhere({ players, placed = [], drops = [] }: GameState, item: ItemId): boolean {
  const shelves = placed.flatMap((thing) => (thing.kind === "storage" ? [thing.inventory] : []));
  return [...players.map(({ inventory }) => inventory), ...shelves].some(({ counts }) => (counts[item] ?? 0) > 0) || drops.some(({ stack }) => stack.item === item);
}

/**
 * Passt ein Werkplatz nach einem Update nicht mehr an seinen Ort, kommt er in den Hafen. Ist auch dort kein Platz, liegt er mit
 * seiner Stufe da, wo man aufwacht.
 */
export function withRoomForBenches(content: GameContent, before: GameState, world: World): GameState {
  let state = before;
  for (const thing of benchesOf(before)) {
    const { placed = [] } = state;
    const rest = { ...state, placed: placed.filter(({ id }) => id !== thing.id) };
    // Ein Stein darf auf ihn rollen. Deshalb rückt er nicht weg.
    const fixed = { ...rest, placed: rest.placed.filter(({ kind }) => kind !== "lureStone") };
    const fits = standingOn(thing).every((at) => world.isInside(at.x, at.y) && !world.isSolid(at.x, at.y) && !holdsPlaced(fixed, at));
    if (fits || !benchOf(content, thing.item)) continue;
    const at = harborTile(content, rest, world, { width: thing.width });
    const upgrades = thing.level - 1;
    state = at
      ? { ...state, placed: placed.map((other) => (other.id === thing.id ? { ...thing, ...at } : other)) }
      : layAtSpawn(content, rest, [{ item: thing.item, count: 1, ...(upgrades > 0 && { piece: { upgrades } }) }]);
  }
  return state;
}

const workbenchOf = ({ items }: GameContent) => items.find((item): item is FixtureDef => item.kind === "fixture" && item.bench?.station === WORKBENCH);

/** Steht in dieser Welt noch keine, und hat sie auch niemand bei sich? */
const lacksWorkbench = (state: GameState, item: ItemId): boolean => !benchesOf(state).some(({ station }) => station === WORKBENCH) && !isSomewhere(state, item);

/** Die Felder, auf denen die erste Werkbank steht. */
function workbenchSpot(content: GameContent): readonly TilePos[] {
  const width = workbenchOf(content)?.bench?.width;
  return content.map.workbench && width !== undefined ? spread(content.map.workbench, width) : [];
}

/** Rückt Truhen vom Platz der Werkbank weg, samt Inhalt. `null`: Dort steht noch etwas anderes, oder für eine Truhe ist kein Platz. */
function withClearSpot(content: GameContent, before: GameState, world: World): GameState | null {
  const spot = workbenchSpot(content);
  let state = before;
  for (const thing of before.placed ?? []) {
    if (thing.kind !== "storage" || !spot.some(({ x, y }) => thing.x === x && thing.y === y)) continue;
    const at = harborTile(content, state, world, { without: spot });
    if (!at) return null;
    state = { ...state, placed: (state.placed ?? []).map((other) => (other.id === thing.id ? { ...thing, ...at } : other)) };
  }
  return spot.length > 0 && spot.every((field) => isFree(content, state, world, field)) ? state : null;
}

/**
 * Bekommt die Welt gleich ihre erste Werkbank, ist deren Platz danach leer. `kept`: Diese Felder nimmt bis dahin nichts ein. `left`: Das
 * sucht gerade selbst einen Platz.
 */
export function withSpotKept(content: GameContent, before: GameState, world: World, left: readonly SlotStack[]): { readonly state: GameState; readonly kept: readonly TilePos[] } {
  const item = workbenchOf(content)?.id;
  const isNeeded = item !== undefined && lacksWorkbench(before, item) && !left.some((stack) => stack.item === item);
  const state = isNeeded ? withClearSpot(content, before, world) : null;
  return state ? { state, kept: workbenchSpot(content) } : { state: before, kept: [] };
}

/**
 * Jede Welt hat von Anfang an eine Werkbank. Ein Stand aus der Zeit davor findet sie vor. Verloren gehen kann sie nicht, also fehlt sie
 * nur dort. Ein Übungsraum ohne Hafen hat keine.
 */
export function withWorkbench(content: GameContent, before: GameState, world: World): GameState {
  const { workbench, objects } = content.map;
  if (!workbench && !objects.some(({ kind }) => kind === "harbor")) return before;
  const def = workbenchOf(content);
  if (!def?.bench || !lacksWorkbench(before, def.id)) return before;
  const { bench, id: item } = def;
  const isOpen = workbench && spread(workbench, bench.width).every((field) => isFree(content, before, world, field));
  const beside = isOpen ? workbench : harborTile(content, before, world, { width: bench.width });
  const cleared = beside ? null : withClearSpot(content, before, world);
  const state = cleared ?? before;
  const at = beside ?? (cleared && workbench);
  if (!at) return layAtSpawn(content, state, [{ item, count: 1 }]);
  const { placed = [] } = state;
  return { ...state, placed: [...placed, stationAt({ id: unusedId("workbench", placed), item, bench }, at, 1)] };
}
