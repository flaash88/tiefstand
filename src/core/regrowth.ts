import type { TileChange, TilePos } from "../contracts";
import { holdsBundle } from "./bundles";
import { firstTile, lastTile } from "./geometry";
import { reachesPlaced } from "./placed";
import { roomAt } from "./rooms";
import type { Step } from "./step";
import { changeTiles } from "./water";
import type { World } from "./world";

/** Bringt mit einem neuen Tag zurück, was lange genug abgebaut ist. Wo gerade etwas im Weg ist, wartet es auf den nächsten. */
export function regrow(step: Step): void {
  const { tileChanges, clock } = step.state;
  const world = step.worldOf(step.state);
  const { surfaceY } = step.state.water;
  // Von unten nach oben, damit hoher Bewuchs auf einmal nachwächst.
  for (const { x, y, tile, day = 1 } of tileChanges.toSorted((a, b) => b.y - a.y || a.x - b.x)) {
    const original = tile === null ? world.originalDefAt(x, y) : undefined;
    // Auf trockenem Grund kommt die trockene Pflanze wieder.
    const isDry = original?.whenDry !== undefined && y < surfaceY && !world.isInPool(x, y);
    const def = isDry ? step.content.tiles.find(({ id }) => id === original.whenDry) : original;
    if (def?.regrowDays === undefined || clock.day < day + def.regrowDays || !hasRoom(step, { x, y }, def.solid)) continue;
    if (def.growth && step.worldOf(step.state).tileAt(x, y + 1) === null) continue;
    if (isInBuilding(step.worldOf(step.state), step.state.tileChanges, { x, y })) continue;
    changeTiles(step, [{ x, y, tile: def.id }]);
  }
}

function hasRoom({ state, content }: Step, at: TilePos, isSolid: boolean): boolean {
  if (reachesPlaced(state, at)) return false;
  if (!isSolid) return true;
  const { width, height } = content.tuning.player;
  const isTaken = state.players.some(
    ({ presence, position }) =>
      presence !== "gone" &&
      at.x >= firstTile(position.x - width / 2) &&
      at.x <= lastTile(position.x + width / 2) &&
      at.y >= firstTile(position.y - height) &&
      at.y <= lastTile(position.y),
  );
  return !isTaken && !holdsBundle(state, at);
}

/** Liegt das Feld in einem geschlossenen Raum, an dem jemand gebaut hat? */
function isInBuilding(world: World, changes: readonly TileChange[], at: TilePos): boolean {
  const room = roomAt(world, at);
  if (!room) return false;
  const built = new Set(changes.filter(({ tile, day }) => tile !== null && day !== undefined).map(({ x, y }) => world.indexOf(x, y)));
  return room.some(({ x, y }) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx = 0, dy = 0]) => built.has(world.indexOf(x + dx, y + dy))));
}
