import type { Place } from "../contracts";

/** Reihenfolge von hinten nach vorn. Ebenen belegen den Platz bis zur nächsten ganzen Zahl. */
export const DEPTH = {
  deepSea: 0,
  layers: 1,
  back: 2,
  sceneryBehindTerrain: 3,
  objectsBehindTerrain: 4,
  terrain: 5,
  scenery: 6,
  objects: 7,
  figures: 8,
  particles: 9,
  sceneryInFront: 10,
  water: 11,
  surface: 12,
  layersInFront: 13,
  target: 14,
  curtain: 15,
} as const;

/** Objekte stehen immer vor den Kulissen am selben Platz, denn man kann sie benutzen. */
export function depthOf(place: Place): { readonly scenery: number; readonly object: number } {
  switch (place) {
    case "behindTerrain":
      return { scenery: DEPTH.sceneryBehindTerrain, object: DEPTH.objectsBehindTerrain };
    case "behindFigures":
      return { scenery: DEPTH.scenery, object: DEPTH.objects };
    case "beforeFigures":
      return { scenery: DEPTH.sceneryInFront, object: DEPTH.objects };
  }
}
