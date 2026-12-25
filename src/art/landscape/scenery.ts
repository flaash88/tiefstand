import { TILE_SIZE, type MapFile, type PixelImage, type SceneryDef } from "../../contracts";
import { driedJellyfishAt } from "../stilprobe/dry";
import { jellyfishAt, JELLYFISH } from "../stilprobe/growth";
import { paintFloat, paintGauge, paintHouse, paintLantern } from "../stilprobe/harbor";
import { Canvas } from "../stilprobe/pixels";
import type { Ground, Site } from "../stilprobe/relief";

/** Pegel am Anfang, für den der Hafen gebaut ist, in Bildpunkten. */
const SHORE = 11 * TILE_SIZE;
/** Freies Feld vor dem Gelände, in Bildpunkten der Welt. */
const world: Site = { place: (column, row) => ({ x: column * TILE_SIZE, y: (row + 1) * TILE_SIZE }) };
const openAir = () => false;

/** Offenes Wasser ohne Fels, für alles, was frei davor steht. */
const openWater = (seaLevel: number): Ground & Site => ({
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

interface Prop {
  readonly def: Omit<SceneryDef, "id" | "x" | "y">;
  /** Ausschnitt der Welt, den das Bild zeigt, in Bildpunkten. */
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
  readonly frames?: number;
  readonly paint: (canvas: Canvas, phase: number) => void;
}

const gauge = (only: "wet" | "dry", seaLevel: number): Prop => ({
  // Eine Stufe weiter hinten als der Schwimmer: Innerhalb einer Stufe ist die Reihenfolge nicht sicher.
  def: { place: "behindTerrain", only },
  left: 734,
  right: 760,
  top: 104,
  bottom: 192,
  paint: (canvas) => paintGauge(canvas, openWater(seaLevel)),
});

/** Ein Glühen über dem trockenen Boden und die Qualle selbst, nass und trocken an derselben Stelle. */
const jellyfish = JELLYFISH.flatMap(([column, row, size], i): [string, Prop][] => {
  const [x, y] = [Math.round(column * TILE_SIZE), Math.round(row * TILE_SIZE)];
  const floor = 23 * TILE_SIZE;
  return [
    [
      `qualle-${i}`,
      {
        def: { place: "behindFigures", only: "wet", framesPerSecond: 5, sway: { x: 0.25, y: 0.12, seconds: 9 + i * 2 } },
        left: x - size * 5,
        right: x + size * 5,
        top: y - size * 5,
        // Der Lichthof endet am Boden. Ragt er in den Fels, hält die Engine die Qualle für trocken und zeigt sie nicht.
        bottom: Math.min(y + size * 5, floor),
        frames: 8,
        paint: (canvas, phase) => jellyfishAt(canvas, x, y, size, column * 10, phase, openAir),
      },
    ],
    [
      `qualle-${i}-trocken`,
      {
        def: { place: "behindFigures", only: "dry" },
        left: x - 40,
        right: x + 40,
        top: floor - 26,
        bottom: floor,
        paint: (canvas) => driedJellyfishAt(canvas, x, floor, size, openAir),
      },
    ],
  ];
});

const PROPS: ReadonlyMap<string, Prop> = new Map<string, Prop>([
  // Hinter dem Gelände: Was jemand ins Haus baut, muss man sehen.
  ["pegelhaus", { def: { place: "behindTerrain" }, left: 736, right: 1056, top: 0, bottom: 128, paint: (canvas) => paintHouse(canvas, world) }],
  ["laterne", { def: { place: "behindFigures" }, left: 744, right: 816, top: 60, bottom: 146, paint: (canvas) => paintLantern(canvas, world) }],
  ["pegellatte", gauge("wet", SHORE)],
  ["pegellatte-trocken", gauge("dry", 31 * TILE_SIZE)],
  // Bewusst ohne `floats`: Sinkt das Meer durch den Fels darunter, käme er sonst in der Höhle wieder zum Vorschein.
  [
    "schwimmer",
    {
      def: { place: "behindFigures", only: "wet", sway: { x: 0, y: 0.05, seconds: 5 } },
      left: 732,
      right: 756,
      top: SHORE - 12,
      bottom: SHORE + 2,
      paint: (canvas) => paintFloat(canvas, world, SHORE - 6),
    },
  ],
  [
    "schwimmer-trocken",
    { def: { place: "behindFigures", only: "dry" }, left: 732, right: 756, top: 176, bottom: 192, paint: (canvas) => paintFloat(canvas, world, 185) },
  ],
  ...jellyfish,
]);

export function scenery(map: MapFile): readonly SceneryDef[] {
  // Haus und Latte stehen auf Feldern dieser einen Karte.
  if (map.id !== "riff") return [];
  return [...PROPS].map(([id, { def, left, right, bottom }]) => ({
    ...def,
    id,
    x: (left + right) / 2 / TILE_SIZE,
    y: bottom / TILE_SIZE,
  }));
}

export function drawScenery(id: string): readonly PixelImage[] {
  const prop = PROPS.get(id);
  if (!prop) throw new Error(`Unbekannte Kulisse: ${id}`);
  const { left, right, top, bottom, frames = 1, paint } = prop;
  return Array.from({ length: frames }, (_, frame) => {
    const canvas = new Canvas(right - left, bottom - top, left, top);
    paint(canvas, frame / frames);
    return canvas.toImage();
  });
}
