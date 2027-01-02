import { TILE_SIZE, type Condition, type MapFile, type PixelImage, type SceneryDef } from "../../contracts";
import { paintBoat } from "../opening/boat";
import { driedJellyfishAt } from "../stilprobe/dry";
import { jellyfishAt, JELLYFISH } from "../stilprobe/growth";
import { paintFloat, paintGauge, paintHouse, paintLantern } from "../stilprobe/harbor";
import { Canvas } from "../stilprobe/pixels";
import { paintSewingTable } from "../things/sewingTable";
import { basinScenery, drawBasin } from "./basin";
import { RUNOFF } from "./draining";
import { AFTERMATH } from "./drying";
import { HOLLOWS } from "./hollows";
import { LIFE } from "./life";
import { PLACES } from "./places";
import { BERTH, openAir, openWater, type Prop, SHORE, world } from "./props";

/** Der Sims unter dem Boot. */
const LEDGE = 16 * TILE_SIZE;
/** So tief unter dem Meer liegt hier der Grund, wenn das Boot aufsitzt. */
const AFLOAT = { x: 30.5 * TILE_SIZE, depth: 8 * TILE_SIZE };

const isOpened: Condition = { is: "sluiceOpened", sluice: "riffschleuse" };
const house = (when: readonly Condition[], notch: number): Prop => ({
  def: { place: "behindTerrain", when },
  left: 736,
  right: 1056,
  top: 0,
  bottom: 128,
  paint: (canvas) => paintHouse(canvas, world, notch),
});

const gauge = (only: "wet" | "dry", seaLevel: number): Prop => ({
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
  ["pegelhaus", house([{ is: "not", condition: isOpened }], 0)],
  // Nach dem Öffnen steht der Hebel eine Kerbe tiefer.
  ["pegelhaus-danach", house([isOpened], 1)],
  // Zwischen Hebel und Funkgerät, sobald ihn jemand aufgebaut hat.
  [
    "naehtisch",
    {
      def: { place: "behindTerrain", when: [{ is: "stationBuilt", station: "sewing-table" }] },
      left: 908,
      right: 926,
      top: 106,
      bottom: 128,
      paint: (canvas) => paintSewingTable(canvas, { x: 911, y: 128 }),
    },
  ],
  ["laterne", { def: { place: "behindFigures" }, left: 744, right: 816, top: 60, bottom: 146, paint: (canvas) => paintLantern(canvas, world) }],
  ["pegellatte", gauge("wet", SHORE)],
  ["pegellatte-trocken", gauge("dry", 31 * TILE_SIZE)],
  // Mit dem Boot ist man gekommen. Es liegt genau dort, wo die Eröffnung es zurücklässt. Sinkt das Meer, sinkt es mit, bis
  // es auf dem Sims darunter aufsitzt, den Bug am Fels. Das Bild reicht weit nach links unten, weil die Mitte seiner
  // Unterkante entscheidet, ob es zu sehen ist: Dort ist es genau so lange nass, wie das Boot schwimmt. Direkt unter dem
  // Boot liegt eine Höhle, in der es sonst wieder auftauchte.
  [
    "boot",
    {
      def: { place: "behindTerrain", only: "wet", floats: true, sway: { x: 0, y: 0.05, seconds: 7 } },
      left: 2 * AFLOAT.x - BERTH.x - 56,
      right: BERTH.x + 56,
      top: SHORE - 54,
      bottom: SHORE + AFLOAT.depth,
      paint: (canvas) => paintBoat(canvas, BERTH.x, SHORE, { rower: null, isLit: true }),
    },
  ],
  [
    "boot-trocken",
    {
      def: { place: "behindTerrain", only: "dry" },
      left: 608,
      right: 712,
      top: LEDGE - 68,
      bottom: LEDGE,
      paint: (canvas) => paintBoat(canvas, 660, LEDGE - 9, { rower: null, isLit: false, tilt: -0.18 }),
    },
  ],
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
  // Zuunterst: Was herumliegt, liegt auf dem nassen Fels.
  ...AFTERMATH,
  ...jellyfish,
  ...PLACES,
  ...LIFE,
  ...HOLLOWS,
  ...RUNOFF,
]);

export function scenery(map: MapFile): readonly SceneryDef[] {
  const basins = basinScenery(map);
  // Haus und Latte stehen auf Feldern dieser einen Karte.
  if (map.id !== "riff") return basins;
  return [...basins, ...[...PROPS].map(([id, { def, left, right, bottom }]) => ({
    ...def,
    id,
    x: (left + right) / 2 / TILE_SIZE,
    // Was schwimmt, zählt ab dem Meer. Gemalt ist es dort, wo das Meer am Anfang steht.
    y: (bottom - (def.floats ? SHORE : 0)) / TILE_SIZE,
  }))];
}

export function drawScenery(id: string): readonly PixelImage[] {
  const basin = drawBasin(id);
  if (basin) return basin;
  const prop = PROPS.get(id);
  if (!prop) throw new Error(`Unbekannte Kulisse: ${id}`);
  const { left, right, top, bottom, frames = 1, paint } = prop;
  return Array.from({ length: frames }, (_, frame) => {
    const canvas = new Canvas(right - left, bottom - top, left, top);
    paint(canvas, frame / frames);
    return canvas.toImage();
  });
}
