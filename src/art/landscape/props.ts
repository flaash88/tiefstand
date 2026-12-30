import { TILE_SIZE, type SceneryDef } from "../../contracts";
import type { Canvas } from "../stilprobe/pixels";
import type { Ground, Site } from "../stilprobe/relief";

/** Pegel vor und nach dem Öffnen der Riffschleuse, in Bildpunkten der Welt. */
export const SHORE = 11 * TILE_SIZE;
export const LOW_SHORE = 31 * TILE_SIZE;
/** Mitte des Boots im Hafen, auf der Wasserlinie. Hier endet die Eröffnung. */
export const BERTH = { x: 42.5 * TILE_SIZE, y: SHORE };
export const openAir = () => false;

/** Freies Feld vor dem Gelände, in Bildpunkten der Welt. */
export const world: Site = { place: (column, row) => ({ x: column * TILE_SIZE, y: (row + 1) * TILE_SIZE }) };

/** Offenes Wasser ohne Fels, für alles, was frei davor steht. */
export const openWater = (seaLevel: number): Ground & Site => ({
  ...world,
  frame: { left: 0, top: 0, width: 0, height: 0 },
  shoreLine: SHORE,
  reach: 0,
  submerged: (_x, y) => y - seaLevel,
  tileAt: () => null,
  tile: () => null,
  tiles: () => [],
  isSolid: openAir,
  depth: () => 0,
  normal: () => ({ x: 0, y: 0 }),
  sunAt: () => 1,
  lightAt: (_x, y) => Math.exp(-Math.max(0, y - seaLevel) / 260),
});

/** Eine Kulisse samt dem Ausschnitt der Welt, den ihr Bild zeigt, in Bildpunkten. */
export interface Prop {
  readonly def: Omit<SceneryDef, "id" | "x" | "y">;
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
  readonly frames?: number;
  /** `phase` läuft über alle Einzelbilder einmal von 0 bis 1. */
  readonly paint: (canvas: Canvas, phase: number) => void;
}
export type Props = readonly (readonly [string, Prop])[];
