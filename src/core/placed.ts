import type { GameContent, GameState, PlacedState, TilePos } from "../contracts";
import { coversTile } from "./ramps";

/** Was auf diesem Feld steht. Ein Steg an der Wand belegt alle Felder, über die er reicht. */
export const placedAt = ({ placed = [] }: GameState, at: TilePos): PlacedState | undefined =>
  placed.find((thing) => (thing.kind === "tiltStep" ? coversTile(thing, at) : thing.x === at.x && thing.y === at.y));

/** Steht hier etwas Aufgestelltes? Dann ist das Feld besetzt, und der Boden darunter bleibt. */
export const holdsPlaced = (state: GameState, at: TilePos): boolean => placedAt(state, at) !== undefined;

/** So lange dauert es, abzubauen, was hier steht. `null`: Hier steht nichts, es bleibt, oder es ist noch etwas darin. */
export function takingSeconds({ items }: GameContent, state: GameState, at: TilePos): number | null {
  const thing = placedAt(state, at);
  if (!thing || (thing.kind === "storage" && Object.values(thing.inventory.counts).some((count) => count > 0))) return null;
  const def = items.find(({ id }) => id === thing.item);
  return def?.kind === "fixture" ? (def.takeSeconds ?? null) : null;
}
