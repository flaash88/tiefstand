import type { BenchDef, GameContent, GameState, ItemId, PlacedState, TilePos } from "../contracts";
import { EPSILON } from "./geometry";
import { coversTile } from "./ramps";

/** So viele Felder breit, von (x,y) nach rechts. */
const widthOf = (thing: PlacedState): number => (thing.kind === "station" ? (thing.width ?? 1) : 1);

const covers = (thing: PlacedState, at: TilePos): boolean =>
  thing.kind === "tiltStep" ? coversTile(thing, at) : thing.y === at.y && at.x >= thing.x && at.x < thing.x + widthOf(thing);

/** Diese Felder nimmt etwas Breites ein. */
export const spread = ({ x, y }: TilePos, width: number): TilePos[] => Array.from({ length: width }, (_, index) => ({ x: x + index, y }));
export const standingOn = (thing: PlacedState): TilePos[] => spread(thing, widthOf(thing));

/** Was auf diesem Feld steht. Ein Steg an der Wand und ein Werkplatz belegen alle Felder, über die sie reichen. */
export const placedAt = ({ placed = [] }: GameState, at: TilePos): PlacedState | undefined => placed.find((thing) => covers(thing, at));

/** Was ein Werkplatz ist, hat hier seine Angaben dazu. */
export function benchOf({ items }: Pick<GameContent, "items">, item: ItemId | null): BenchDef | undefined {
  const def = items.find(({ id }) => id === item);
  return def?.kind === "fixture" ? def.bench : undefined;
}

/** Steht hier etwas Aufgestelltes? Dann ist das Feld besetzt, und der Boden darunter bleibt. */
export const holdsPlaced = (state: GameState, at: TilePos): boolean => placedAt(state, at) !== undefined;

/** Ragt etwas Aufgestelltes in dieses Feld? Nur ein Stein liegt nach dem Rollen auf zwei Feldern zugleich. */
export const reachesPlaced = (state: GameState, at: TilePos): boolean =>
  holdsPlaced(state, at) ||
  (state.placed ?? []).some(
    (thing) => thing.kind === "lureStone" && Math.abs(thing.position.x - at.x - 0.5) < 1 - EPSILON && Math.abs(thing.position.y - at.y - 1) < 1 - EPSILON,
  );

/** So lange dauert es, abzubauen, was hier steht. `null`: Hier steht nichts, es bleibt, oder es ist noch etwas darin. */
export function takingSeconds({ items }: GameContent, state: GameState, at: TilePos): number | null {
  const thing = placedAt(state, at);
  if (!thing || (thing.kind === "storage" && Object.values(thing.inventory.counts).some((count) => count > 0))) return null;
  const def = items.find(({ id }) => id === thing.item);
  return def?.kind === "fixture" ? (def.takeSeconds ?? null) : null;
}
