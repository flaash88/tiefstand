import type { SceneryDef, Vec2, WorldView } from "../../contracts";

/** Mitte der Unterkante in Feldern. */
export function placeScenery({ x, y, floats, sway }: SceneryDef, surfaceY: number, seconds: number): Vec2 {
  const turn = sway ? (seconds / sway.seconds) * 2 * Math.PI : 0;
  return {
    x: x + (sway ? Math.sin(turn) * sway.x : 0),
    // Auf und ab geht es doppelt so schnell, das ergibt eine liegende Acht statt einer Pendellinie.
    y: y + (floats ? surfaceY : 0) + (sway ? Math.sin(turn * 2) * sway.y : 0),
  };
}

export function isSceneryShown({ x, y, only }: SceneryDef, world: Pick<WorldView, "isWet">): boolean {
  return only === undefined || world.isWet(Math.floor(x), Math.ceil(y) - 1) === (only === "wet");
}
