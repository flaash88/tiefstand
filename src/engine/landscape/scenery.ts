import type { LandscapeArt, MapFile, SceneryDef, Vec2 } from "../../contracts";
import type { World } from "../../core/world";

/** Die Kulissen aller Abschnitte in den Koordinaten der Welt. */
export const sceneryOf = (map: MapFile, art: Pick<LandscapeArt, "scenery">): readonly SceneryDef[] =>
  (map.sections ?? [map]).flatMap((section) =>
    // Was schwimmt, zählt in der Höhe ab dem Meer, und das ist überall dasselbe.
    art.scenery(section).map((def) => ({ ...def, x: def.x + (section.x ?? 0), y: def.y + (def.floats ? 0 : (section.y ?? 0)) })),
  );

/** Mitte der Unterkante in Feldern. */
export function placeScenery({ x, y, floats, sway }: SceneryDef, surfaceY: number, seconds: number): Vec2 {
  const turn = sway ? (seconds / sway.seconds) * 2 * Math.PI : 0;
  return {
    x: x + (sway ? Math.sin(turn) * sway.x : 0),
    // Auf und ab geht es doppelt so schnell, das ergibt eine liegende Acht statt einer Pendellinie.
    y: y + (floats ? surfaceY : 0) + (sway ? Math.sin(turn * 2) * sway.y : 0),
  };
}

/** Gemeint ist die Stelle knapp über der Unterkante, ohne das Pendeln, sonst flackert es an einer Feldgrenze. */
export function isSceneryShown(
  { x, y, only, floats }: SceneryDef,
  surfaceY: number,
  world: Pick<World, "isWetBehind">,
): boolean {
  if (only === undefined) return true;
  // Was schwimmt, liegt beim Absenken zwischen den Feldern. Dort zählt der genaue Punkt, sonst das ganze Feld.
  return world.isWetBehind(x, floats ? y + surfaceY - 0.01 : Math.ceil(y) - 1) === (only === "wet");
}
