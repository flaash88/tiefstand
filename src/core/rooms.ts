import type { GameState, RoomAir, TilePos } from "../contracts";
import { lastTile } from "./geometry";
import type { World } from "./world";

/** Größer darf ein Raum nicht sein, siehe SPIELBUCH.md, Abschnitt 7. */
const MAX_TILES = 400;

/** Alle Felder des dichten Raums, in dem dieses Feld liegt. `null`, wenn es offen, zu groß oder selbst eine Wand ist. */
export function roomAt(world: World, start: TilePos): readonly TilePos[] | null {
  if (world.holdsWater(start.x, start.y)) return null;
  const seen = new Set([world.indexOf(start.x, start.y)]);
  const room: TilePos[] = [{ x: start.x, y: start.y }];
  for (const { x, y } of room) {
    // Am Rand der Karte beginnen Himmel und Meer.
    if (x === world.left || y === world.top || x === world.width - 1) return null;
    for (const next of [{ x: x - 1, y }, { x: x + 1, y }, { x, y: y - 1 }, { x, y: y + 1 }]) {
      const index = world.indexOf(next.x, next.y);
      if (world.holdsWater(next.x, next.y) || seen.has(index)) continue;
      if (room.length === MAX_TILES) return null;
      seen.add(index);
      room.push(next);
    }
  }
  return room;
}

/** Was das Manometer an dieser Stelle zeigt. Dicht bleibt ein Raum auch allein, frisch ist er nur mit Pumpe und jemandem darin. */
export function airAt({ placed = [], players }: GameState, world: World, at: TilePos): RoomAir {
  const room = roomAt(world, at);
  if (!room) return { isTight: false, isFresh: false };
  const inside = new Set(room.map(({ x, y }) => world.indexOf(x, y)));
  const hasPump = placed.some((thing) => thing.kind === "pump" && thing.isRunning && inside.has(world.indexOf(thing.x, thing.y)));
  const hasPlayer = players.some(
    ({ presence, position }) => presence === "here" && inside.has(world.indexOf(Math.floor(position.x), lastTile(position.y))),
  );
  return { isTight: true, isFresh: hasPump && hasPlayer };
}
