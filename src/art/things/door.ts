import type { PixelImage } from "../../contracts";
import { INK, IRON, WOOD } from "../stilprobe/palette";
import { Canvas, hash, mix, noise, pick, type Ramp } from "../stilprobe/pixels";

/**
 * Die Tür: schwere Planken in einem Rahmen, mit altem Schiffslack, zwei Eisenbändern und einem Bullauge. Zwei Felder hoch. Sie
 * hängt links und schwingt nach hinten.
 */
const [WIDTH, HEIGHT] = [16, 32];
/** Lichte Öffnung im Rahmen. */
const LEAF = { left: 2, top: 2, width: 12, height: 29 };
/** Verwitterter Lack. Daran erkennt man sie zwischen Holzwänden auf einen Blick. */
const LACQUER: Ramp = [0x12282f, 0x1d3d44, 0x2f5a5a, 0x43787a, 0x639a94, 0x8fc4bd];
const STEEL = { light: 0xd5e2da, middle: IRON[4] ?? 0, dark: IRON[2] ?? 0 };
/** Das Bullauge: ein Messingring wäre Bernstein, also Eisen. Dahinter steht Wasser oder Nebel, je nachdem. */
const PORTHOLE = { u: 2, v: 5, rows: ["..llll..", ".lkkkkm.", "lkgwggkm", "lkwggdkm", "lkggddkm", "mkgdddkm", ".mkkkkd.", "..mmmd.."] };
const PORT_COLORS: Readonly<Record<string, number>> = { l: STEEL.light, m: STEEL.middle, d: 0x3b7f82, k: INK, g: 0x7fc0b4, w: 0xeafbe9 };

/** Farbe des Türblatts, `u` von der Angel nach außen und `v` von oben nach unten. */
function leafAt(u: number, v: number): number {
  const port = PORT_COLORS[PORTHOLE.rows[v - PORTHOLE.v]?.[u - PORTHOLE.u] ?? "."];
  if (port !== undefined) return port;
  // Zwei Bänder halten die Planken zusammen.
  for (const band of [2, 22]) {
    if (v === band && u < 10) return u === 1 || u === 5 || u === 9 ? INK : STEEL.light;
    if (v === band + 1 && u < 10) return STEEL.dark;
  }
  // Klinke und Beschlag.
  if (u >= 9 && u <= 10 && v >= 15 && v <= 18) return v === 15 || u === 9 ? STEEL.light : STEEL.dark;
  if (v === 16 && u >= 7 && u <= 8) return STEEL.light;
  if (v === 17 && u >= 7 && u <= 8) return INK;
  if (u === 3 || u === 7) return LACQUER[0] ?? 0;
  const plank = u < 3 ? 0 : u < 7 ? 1 : 2;
  const level = 0.5 + (hash(plank, 0, 1331) - 0.5) * 0.16 + (noise(u * 1.4, v / 6, 1332) - 0.5) * 0.34 + (v === 0 ? 0.2 : 0) + (u === 0 || u === 4 || u === 8 ? 0.12 : 0);
  // Unten und an der Klinke ist der Lack ab.
  const wear = noise(u / 2.2, v / 3.2, 1333) + (v > 24 ? (v - 24) * 0.07 : 0) + (u > 7 && v > 12 && v < 21 ? 0.12 : 0);
  return wear > 0.8 ? pick(WOOD, level + 0.12, u, v, 0.3) : pick(LACQUER, level, u, v, 0.35);
}

function paintFrame(canvas: Canvas): void {
  for (let y = 0; y < HEIGHT; y++) {
    const grain = (noise(1, y / 4, 1335) - 0.5) * 0.2;
    canvas.set(0, y, pick(WOOD, 0.86 + grain, 0, y, 0.2));
    canvas.set(1, y, pick(WOOD, 0.5 + grain, 1, y, 0.2));
    canvas.set(WIDTH - 2, y, pick(WOOD, 0.74 + grain, 2, y, 0.2));
    canvas.set(WIDTH - 1, y, pick(WOOD, 0.4 + grain, 3, y, 0.2));
  }
  for (let x = 0; x < WIDTH; x++) {
    canvas.set(x, 0, pick(WOOD, 0.95, x, 0, 0.2));
    canvas.set(x, 1, pick(WOOD, 0.52, x, 1, 0.2));
  }
  // Schwelle aus Eisen, von vielen Schuhen blank.
  for (let x = LEAF.left; x < WIDTH - 2; x++) canvas.set(x, HEIGHT - 1, x % 5 === 2 ? STEEL.light : STEEL.middle);
}

/** `open`: 0 ist zu, 1 ganz offen. Dahinter bleibt frei, was durch die Tür zu sehen ist. */
export function paintDoor(open: number): Canvas {
  const canvas = new Canvas(WIDTH, HEIGHT);
  paintFrame(canvas);
  const angle = (open * Math.PI) / 2;
  const width = open === 0 ? LEAF.width : Math.max(4, Math.round(LEAF.width * Math.cos(angle * 0.9)));
  // Was nach hinten schwingt, wird an der freien Kante kürzer.
  const depth = Math.sin(angle) * 3.4;
  // Offen sieht man vor allem die Stirn der Planken. Blankes Holz, damit sie auch hinter einer Figur auffällt.
  const edge = open > 0.5 ? 2 : Number(open > 0);
  for (let x = 0; x < width; x++) {
    const far = width === 1 ? 0 : x / (width - 1);
    const [top, foot] = [Math.round(depth * far), Math.round(depth * far * 0.45)];
    const height = LEAF.height - top - foot;
    for (let y = 0; y < height; y++) {
      const [u, v] = [Math.round(far * (LEAF.width - 1)), Math.round((y / (height - 1)) * (LEAF.height - 1))];
      const color = x >= width - edge ? pick(WOOD, x === width - 1 ? 1 : 0.78, x, y, 0.2) : mix(leafAt(u, v), INK, 0.34 * Math.sin(angle) * (0.4 + 0.6 * far));
      canvas.set(LEAF.left + x, LEAF.top + top + y, color);
    }
  }
  if (open > 0) {
    // Der Spalt: ein Schatten neben der Kante, damit sie sich vom Raum dahinter löst.
    for (let y = LEAF.top + 4; y < HEIGHT - 2; y++) canvas.wash(LEAF.left + width, y, INK, 0.45, 6);
  } else {
    // Ein Haar Dunkel ringsum: Sie liegt im Rahmen und ist nicht aufgemalt.
    for (let y = LEAF.top; y < HEIGHT - 1; y++) canvas.set(LEAF.left + LEAF.width - 1, y, INK);
  }
  return canvas;
}

/** Wie weit sie auf jedem Bild offen ist. Auf geht sie träge los, zu fällt sie immer schneller und federt einmal nach. */
const OPENING = [0.06, 0.2, 0.44, 0.72, 0.92] as const;
const CLOSING = [0.94, 0.78, 0.5, 0.16, 0, 0.07] as const;

export const swingDoor = (opens: boolean): readonly Canvas[] => (opens ? OPENING : CLOSING).map((open) => paintDoor(open));

/** Eine Hälfte des Bilds. */
export function halfOf({ data }: PixelImage, isUpper: boolean): PixelImage {
  const size = WIDTH * WIDTH * 4;
  return { width: WIDTH, height: WIDTH, data: data.slice(isUpper ? 0 : size, isUpper ? size : 2 * size) };
}
