import { TILE_SIZE, type MapFile, type Vec2 } from "../../contracts";
import { DRY_LIME, FOAM, IRON, WATER, WOOD } from "../stilprobe/palette";
import { Canvas, clamp, type Color, hash, mix, noise, pick, type Ramp, smooth } from "../stilprobe/pixels";
import { Relief } from "../stilprobe/relief";

/**
 * Entwurf für M39: ein Stimmungsbild der Kalkhöhlen, nass und trocken. Ein erfundener Ausschnitt, nicht die Karte. Wo die Höhlen
 * liegen und wie man hineinkommt, legt Kodo fest.
 *
 * Gewöhnlicher Kalk ist rund und liegt in Bändern. Was sich abbauen lässt, ist kantig und steht in schrägen Stufen heraus. So
 * erkennt man es an der Form, auch ohne Farbe.
 */
export type CaveTide = "wet" | "dry";

const ROWS = [
  // Über dem Bild geht der Fels weiter.
  "#######....#############################",
  "#######....#############################",
  "########...#############################",
  "########...#######...###################",
  "#######....#####.......#################",
  "######.....###..........################",
  "######.....#.............####..#########",
  "######........................vv########",
  "#######.......................vvv#######",
  "#######.........................vv######",
  "#####............................#######",
  "####..............................######",
  "####.......................####....#####",
  "###vv............vv##....vv######..#####",
  "###vvv.......vv##v########.#######..####",
  "####v......vvv###############.####...###",
  "####......###...########......###....###",
  "###......###.....####..........##....###",
  "###.....###.......vv...........#....####",
  "####...............vv...............####",
  "#####..............................#####",
  "######..........vv................######",
  "########......#vvv####.........#########",
  "########################################",
];
export const CAVE_WIDTH = 640;
export const CAVE_HEIGHT = 360;
/** Wo das Wasser nach dem Absenken steht. */
const LOW_WATER = 16 * TILE_SIZE + 6;

/** Der Stein aus den Kalkhöhlen: ein mattes Rosa, das es im Riff sonst nirgends gibt. */
export const SPAR: Ramp = [0x2b2034, 0x4d3654, 0x7b5a7e, 0xab86a6, 0xd6b5c8, 0xf5e0e6];
/** Schatten im Kalk ist hier kühl, damit der warme Schein der Lampe etwas zu wärmen hat. */
const STONE: Ramp = [0x1d2029, 0x343640, 0x57555a, 0x847e76, 0xb3a994, 0xd8ccb0, 0xf4ecd6];

const relief = () =>
  new Relief({ id: "entwurf", name: "Entwurf", stage: 1, startSurfaceY: -40, legend: { "#": "limestone", v: "spar" }, rows: ROWS, zones: [], objects: [], regions: [] } as unknown as MapFile, { width: CAVE_WIDTH, height: CAVE_HEIGHT, left: 0, top: TILE_SIZE });

/** Bänder aus Kalk, leicht gewellt, jedes etwas anders hell. */
function bandAt(x: number, y: number): number {
  const lie = y + (noise(x / 46, y / 90, 2001) - 0.5) * 26 + (noise(x / 13, y / 20, 2002) - 0.5) * 5;
  const layer = Math.floor(lie / 7);
  const within = lie / 7 - layer;
  return (hash(layer, 0, 2003) - 0.5) * 0.2 + (within < 0.16 ? -0.13 : within > 0.84 ? 0.07 : 0);
}

/**
 * Kantige Brocken, jeder in drei schräge Flächen gebrochen: eine hell, eine mittel, eine dunkel. Kein Brocken ist wie der andere,
 * sonst sähe die Ader aus wie ein Dach aus Ziegeln.
 */
function sparAt(x: number, y: number): { readonly level: number; readonly isSpark: boolean } {
  // Gedreht und gestaucht, damit die Kanten schräg im Fels liegen.
  const [u, v] = [(x * 0.86 + y * 0.5) / 11, (y * 0.86 - x * 0.5) / 7];
  let [nearest, second, cx, cy, du, dv] = [Infinity, Infinity, 0, 0, 0, 0];
  for (let row = Math.floor(v) - 1; row <= Math.floor(v) + 1; row++) {
    for (let column = Math.floor(u) - 1; column <= Math.floor(u) + 1; column++) {
      const [a, b] = [u - column - 0.1 - 0.8 * hash(column, row, 2011), v - row - 0.1 - 0.8 * hash(column, row, 2012)];
      // Betrag statt Kreis: So werden die Grenzen gerade und die Ecken spitz.
      const distance = Math.abs(a) + Math.abs(b);
      if (distance < nearest) [second, nearest, cx, cy, du, dv] = [nearest, distance, column, row, a, b];
      else if (distance < second) second = distance;
    }
  }
  const tone = (hash(cx, cy, 2013) - 0.5) * 0.2;
  const facet = dv < -0.06 - du * 0.5 ? 0.24 : du > 0.12 ? -0.2 : 0;
  return { level: 0.5 + tone + facet - (second - nearest < 0.1 ? 0.3 : 0), isSpark: hash(cx, cy, 2014) > 0.45 && Math.abs(du + 0.12) < 0.07 && Math.abs(dv + 0.2) < 0.1 };
}

/** Wo die Ader ins Freie reicht, stehen Kristalle heraus. Kurz und stumpf: Lange, spitze sähen aus, als täten sie weh. */
function paintCrystals(canvas: Canvas, ground: Relief): void {
  for (let x = 6; x < CAVE_WIDTH - 6; x += 4) {
    for (let y = 8; y < CAVE_HEIGHT - 8; y += 3) {
      if (!ground.isSolid(x, y) || ground.depth(x, y) > 2.6 || !isSpar(ground, x, y) || hash(x, y, 2061) < 0.35) continue;
      const normal = ground.normal(x, y);
      const lean = (hash(x, y, 2062) - 0.5) * 0.9;
      const [dx, dy] = [normal.x + lean * -normal.y, normal.y + lean * normal.x];
      const length = 2 + hash(x, y, 2063) * 5;
      for (let i = -3; i < length; i += 0.5) {
        const half = i > length - 1 ? 1.4 : 2.4;
        for (let w = -half; w <= half; w += 0.5) canvas.set(x + dx * i - dy * w, y + dy * i + dx * w, SPAR[w < -half * 0.25 ? 5 : w < half * 0.45 ? 3 : 1] ?? 0);
      }
    }
  }
}

/** Zapfen und Säulen: oben breit, unten spitz, mit einem Lichtstreifen. */
function paintDripstone(canvas: Canvas, ramp: Ramp, { x, y }: Vec2, length: number, width: number, hangs: boolean, level: number): void {
  for (let i = 0; i < length; i++) {
    const along = i / length;
    const half = (width / 2) * (1 - along) ** 0.75 + (Math.floor(i / 5) % 2) * 0.4;
    for (let dx = -Math.ceil(half); dx <= Math.ceil(half); dx++) {
      if (Math.abs(dx) > half) continue;
      const side = dx / Math.max(1, half);
      canvas.set(x + dx, y + (hangs ? i : -i), pick(ramp, level - side * 0.2 - along * 0.05 + (Math.abs(side + 0.45) < 0.3 ? 0.14 : 0) - (i % 7 === 0 ? 0.1 : 0), x + dx, y + i, 0.2));
    }
  }
}

/** Erste feste Stelle von `y` aus nach oben oder unten. */
function surfaceFrom(ground: Relief, x: number, y: number, step: 1 | -1): number {
  let at = y;
  while (at > 0 && at < CAVE_HEIGHT && !ground.isSolid(x, at)) at += step;
  return at;
}

const HANGING = [[74, 9, 26], [84, 6, 15], [213, 12, 40], [228, 7, 22], [262, 10, 31], [300, 6, 15], [338, 13, 47], [352, 7, 20], [392, 9, 27], [431, 6, 14], [446, 11, 34], [521, 7, 19]] as const;
const STANDING = [[338, 15, 25], [353, 8, 12], [300, 8, 11], [470, 12, 21], [482, 7, 11], [120, 8, 13], [392, 9, 15]] as const;
const LOW = [[250, 9, 22], [380, 8, 16], [470, 10, 24], [170, 7, 12]] as const;

export interface CavePicture {
  /** So sieht die Höhle im Schein einer Lampe aus. */
  readonly lit: Canvas;
  /** Und so ohne. Ganz schwarz wird es nie: Man ahnt, wo es weitergeht. */
  readonly dark: Canvas;
}

export function paintCave(tide: CaveTide): CavePicture {
  const ground = relief();
  const lit = new Canvas(CAVE_WIDTH, CAVE_HEIGHT);
  const dark = new Canvas(CAVE_WIDTH, CAVE_HEIGHT);
  const water = tide === "wet" ? -1 : LOW_WATER;
  paintBackWall(lit, ground);
  for (const [x, width, length] of HANGING) paintDripstone(lit, STONE, { x, y: surfaceFrom(ground, x, x > 480 ? 88 : x < 140 ? 130 : 100, -1) - 1 }, length, width, true, 0.58);
  for (const [x, width, length] of STANDING) paintDripstone(lit, STONE, { x, y: surfaceFrom(ground, x, 150, 1) + 1 }, length, width, false, 0.56);
  for (const [x, width, length] of LOW) paintDripstone(lit, STONE, { x, y: surfaceFrom(ground, x, 300, 1) + 1 }, length, width, false, 0.5);
  paintRock(lit, ground, tide);
  paintCrystals(lit, ground);
  paintLadder(lit);
  if (tide === "dry") paintDryDetails(lit, ground);
  shade(lit, dark, ground, water);
  return { lit, dark };
}

/** Die Rückwand liegt weiter weg: kühl, kaum Zeichnung, große runde Nischen. Sonst hielte man sie für Fels, auf dem man steht. */
function paintBackWall(canvas: Canvas, ground: Relief): void {
  canvas.each((x, y) => {
    if (ground.isSolid(x, y)) return;
    const niche = noise(x / 34, y / 26, 2021);
    const column = Math.abs(Math.sin((x + noise(x / 30, y / 40, 2022) * 34) / 13));
    const far = smooth(0.5, 0.72, niche);
    const level = 0.4 + bandAt(x * 0.7, y * 0.8 + 300) * 0.3 - far * 0.14 + (column < 0.14 ? 0.03 : 0) + smooth(0.5, 0.46, niche) * smooth(0.42, 0.46, niche) * 0.1;
    canvas.set(x, y, mix(pick(STONE, level, x, y, 0.3), 0x2f4a62, 0.42));
  });
}

function paintRock(canvas: Canvas, ground: Relief, tide: CaveTide): void {
  canvas.each((x, y) => {
    if (!ground.isSolid(x, y)) return;
    const depth = ground.depth(x, y);
    const normal = ground.normal(x, y);
    const facing = clamp(-normal.y * 0.8 - normal.x * 0.3);
    if (isSpar(ground, x, y)) {
      const { level, isSpark } = sparAt(x, y);
      // Die Ader steht ein Stück aus dem Fels heraus, darum bleibt ihre Kante hell.
      canvas.set(x, y, isSpark ? (SPAR[5] ?? 0) : pick(SPAR, level + (depth < 1.6 ? 0.12 : 0) - smooth(8, 34, depth) * 0.12, x, y, 0.15));
      return;
    }
    const surface = Math.exp(-depth / 11);
    const isTread = normal.y < -0.5 && depth < 2.4;
    const under = normal.y > 0.3 ? 0.12 : 0;
    let level = 0.04 + surface * (0.3 + 0.3 * facing - under) + bandAt(x, y) * (0.12 + 0.75 * surface);
    if (isTread) level = 0.86 - depth * 0.1 + (noise(x / 5, y / 5, 2031) - 0.5) * 0.3;
    else if (normal.y < -0.5 && depth < 4.2) level = 0.2;
    // Rundum eine helle Kante: Hier hört die Luft auf.
    else if (depth < 1.6) level = 0.66 - clamp(normal.y) * 0.1;
    canvas.set(x, y, pick(STONE, level, x, y, 0.22));
    // Nasser Stein glänzt noch, lange nachdem das Wasser weg ist.
    if (tide === "dry" && depth < 5 && facing > 0.25 && noise(x / 3, y / 8, 2032) > 0.74) canvas.wash(x, y, FOAM, 0.35);
  });
  paintSparRim(canvas, ground);
}

/** Die Grenze der Ader läuft in Zacken, nicht in Wellen. */
function isSpar(ground: Relief, x: number, y: number): boolean {
  const jag = (seed: number) => (hash(Math.floor((x + y * 0.5) / 5), Math.floor(y / 6), seed) - 0.5) * 9;
  const id = ground.tileAt(x + jag(2041), y + jag(2042));
  return id === "spar" || (id === null && ground.tileAt(x, y) === "spar");
}

/** Um die Ader läuft eine dunkle Fuge. Daran sieht man, dass sie sich herauslösen lässt. */
function paintSparRim(canvas: Canvas, ground: Relief): void {
  const joints: Vec2[] = [];
  canvas.each((x, y) => {
    if (!ground.isSolid(x, y) || isSpar(ground, x, y)) return;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx = 0, dy = 0]) => ground.isSolid(x + dx, y + dy) && isSpar(ground, x + dx, y + dy))) joints.push({ x, y });
  });
  for (const { x, y } of joints) canvas.set(x, y, 0x1a1620);
}

/** Eine Leiter im Einstieg, bis ins Wasser. Nur ein Vorschlag: Den Zugang legt Kodo fest. */
function paintLadder(canvas: Canvas): void {
  for (let y = 0; y < LOW_WATER + 14; y++) {
    for (const x of [136, 148]) canvas.rect(x, y, 2, 1, WOOD[x === 136 ? 5 : 3] ?? 0);
    if (y % 8 === 3) canvas.rect(138, y, 10, 1, WOOD[5] ?? 0);
    if (y % 8 === 4) canvas.rect(138, y, 10, 1, WOOD[1] ?? 0);
  }
  for (const y of [60, 180]) canvas.rect(135, y, 16, 1, IRON[4] ?? 0);
}

/** Was im Trockenen dazukommt: ein Sinterbecken und Tropfen. */
function paintDryDetails(canvas: Canvas, ground: Relief): void {
  for (const [left, width] of [[346, 24]] as const) {
    const y = surfaceFrom(ground, left + (width >> 1), 150, 1);
    for (let dx = 0; dx < width; dx++) {
      const edge = dx < 2 || dx >= width - 2;
      canvas.rect(left + dx, y - (edge ? 2 : 1), 1, edge ? 3 : 2, edge ? (DRY_LIME[6] ?? 0) : (WATER[6] ?? 0));
      if (!edge && hash(dx, left, 2051) > 0.6) canvas.set(left + dx, y - 1, WATER[8] ?? 0);
    }
  }
  for (const [x, y] of [[213, 121], [262, 104], [338, 128], [446, 124]] as const) canvas.sprite(x, y, ["w", "w", "l"], { w: WATER[8] ?? 0, l: FOAM });
}

/** Verteilt Dunkel und Wasser. Durch den Einstieg oben links kommt ein Rest Tageslicht. */
function shade(lit: Canvas, dark: Canvas, ground: Relief, water: number): void {
  const image = lit.toImage();
  const isFlooded = water < 0;
  lit.each((x, y) => {
    const at = (y * CAVE_WIDTH + x) * 4;
    const color = ((image.data[at] ?? 0) << 16) | ((image.data[at + 1] ?? 0) << 8) | (image.data[at + 2] ?? 0);
    const isOpen = !ground.isSolid(x, y);
    // Kristalle ragen ins Freie. Dort erkennt man sie an ihrer Farbe.
    const isSparHere = SPAR.includes(color) || (!isOpen && isSpar(ground, x, y));
    const day = smooth(110, 20, Math.abs(x - 142 - y * 0.28)) * smooth(230, 20, y) * (isOpen ? 1 : Math.exp(-ground.depth(x, y) / 5));
    // Tief im Fels ist kein Wasser. Ohne das liefe der Pegel als gerade Linie durch den Stein.
    const isUnder = y >= water && (isOpen || isFlooded || isSparHere || ground.depth(x, y) < 5 + noise(x / 6, y / 6, 2071) * 5);
    let bright = color;
    let dim: Color = mix(isSparHere ? 0x2b2034 : isFlooded ? 0x07202c : 0x0f141e, color, (isSparHere ? 0.42 : isOpen ? 0.24 : 0.07) + day * 0.42);
    if (isUnder) {
      const down = isFlooded ? 60 : y - water;
      bright = mix(color, WATER[6] ?? 0, isSparHere ? 0.06 : 0.4 + Math.min(0.2, down / 500));
      dim = mix(dim, WATER[3] ?? 0, isSparHere ? 0.16 : isOpen ? 0.72 : isFlooded ? 0.3 : 0.28);
      dim = mix(dim, WATER[7] ?? 0, day * (isOpen ? 0.5 : 0.22));
      if (isOpen && !isFlooded && down < 2) bright = dim = down < 1 ? (WATER[8] ?? 0) : mix(dim, WATER[7] ?? 0, 0.5);
    } else if (isOpen && day > 0) dim = mix(dim, 0xb9c6bd, day * 0.28);
    lit.set(x, y, bright);
    dark.set(x, y, dim);
  });
}
