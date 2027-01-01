import { TILE_SIZE, type GameState, type LandscapeArt, type MapFile, type MapObject, type SceneryDef, type Vec2 } from "../../contracts";
import { gazeOf } from "../../core/talks";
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

/** Ist es das Bild für die Richtung, in die die Person gerade schaut? Ohne `gaze` immer. */
export function looksThatWay({ gaze }: SceneryDef, state: GameState, objects: readonly MapObject[]): boolean {
  if (!gaze) return true;
  const person = objects.find(({ id }) => id === gaze.object);
  return person?.kind !== "voice" || gazeOf(state, person) === gaze.facing;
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

/** Wo das Wasser im Becken dieser Kulisse steht. `share`: 0 ist voll, 1 ist leer. `null`: Sie hängt an keinem. */
export function basinOf({ basin }: SceneryDef, state: GameState, objects: readonly MapObject[], world: Pick<World, "isWet">): { readonly drop: number; readonly share: number } | null {
  const wheel = basin && objects.find(({ id }) => id === basin.wheel);
  if (wheel?.kind !== "wheel") return null;
  const { x, y, width, height } = wheel.basin;
  const known = state.water.basins?.find(({ wheel: id }) => id === wheel.id)?.surfaceY ?? y;
  // Steht das Wasser still, zählt, was wirklich da ist: Es kann ausgelaufen sein, oder es hat geregnet.
  const isWetRow = (row: number) => Array.from({ length: width }, (_, i) => x + i).some((column) => world.isWet(column, row));
  const still = Array.from({ length: height }, (_, i) => y + i).find(isWetRow) ?? y + height;
  const drop = (Number.isInteger(known) ? still : known) - y;
  return { drop, share: drop / height };
}

/** Das Bild sinkt mit dem Wasser. Unten bleibt weg, was unter das Becken hinausragt. */
export function sinkWith(drop: number, height: number, snap: (value: number) => number): { readonly down: number; readonly visible: number } {
  const down = snap(drop * TILE_SIZE);
  return { down, visible: Math.max(0, height - down) };
}
