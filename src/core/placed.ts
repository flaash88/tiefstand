import type { GameState, TilePos } from "../contracts";

/** Steht hier etwas Aufgestelltes? Dann ist das Feld besetzt, und der Boden darunter bleibt. */
export const holdsPlaced = ({ placed = [] }: GameState, { x, y }: TilePos): boolean => placed.some((thing) => thing.x === x && thing.y === y);
