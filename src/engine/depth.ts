import type { Place } from "../contracts";

/** Reihenfolge von hinten nach vorn. Ebenen und Kulissen belegen den Platz bis zur nächsten ganzen Zahl. */
export const DEPTH = {
  deepSea: 0,
  /** Das vergrößerte Bild aus `Stage`: Ebenen und alles bis zum Gelände. */
  enlarged: 0,
  layers: 1,
  back: 2,
  sceneryBehindTerrain: 3,
  /** Kacheln an der Rückwand, etwa Regal und Herdwand. Werkplätze und Truhen stehen davor. */
  backdrop: 3.999,
  objectsBehindTerrain: 4,
  /** Einzelne Kacheln. An der Wasserlinie kann ein gemalter Streifen über ihnen liegen. */
  tiles: 5,
  terrain: 6,
  /** Schein der Laternen auf allem, was dahinter liegt. */
  lamps: 6.5,
  /** Ab hier wird in voller Größe gezeichnet, damit Bewegung in feinen Schritten läuft. */
  scenery: 7,
  objects: 8,
  /** Zwischen Objekten und Figuren, damit man sieht, dass die Figur davorsteht. */
  bundles: 8.5,
  figures: 9,
  particles: 10,
  sceneryInFront: 11,
  water: 12,
  surface: 13,
  /** Das Dunkel der Höhlen. Lampen öffnen es wie die Nacht. */
  shade: 13.5,
  layersInFront: 14,
  /** Was Gefahr anzeigt, leuchtet: Nacht und Nebel dunkeln es nicht ab. */
  danger: 15,
  target: 15.5,
  curtain: 16,
} as const;

/** Liegen Wasser, Nacht und Nebel davor? */
export const isVeiled = (depth: number) => depth < DEPTH.danger;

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
