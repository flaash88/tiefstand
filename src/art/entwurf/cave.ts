import { TILE_SIZE, type MapFile, type Vec2 } from "../../contracts";
import { DRY_LIME, FOAM, IRON, WATER, WOOD } from "../stilprobe/palette";
import { Canvas, clamp, type Color, hash, mix, noise, pick, type Ramp, smooth } from "../stilprobe/pixels";
import { Relief } from "../stilprobe/relief";

/**
 * Entwurf für M39: ein Stimmungsbild der Kalkhöhlen, nass und trocken. Ein erfundener Ausschnitt, nicht die Karte. Wo die Höhlen
 * liegen und wie man hineinkommt, legt Kodo fest.
 *
 * Gewöhnlicher Kalk ist rund und liegt in Bändern. Was sich abbauen lässt, sitzt als Ader darin: in der Mitte dicht und kantig, nach
 * außen läuft sie in Rissen aus. So erkennt man es an der Form, auch ohne Farbe.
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

/**
 * Der Stein aus den Kalkhöhlen: blauviolett wie Flussspat. Das gibt es im Riff sonst nirgends, Korallen sind rosa, Wasser und Algen
 * grün, Bernstein gehört dem Menschen und kaltes Weiß der Gefahr.
 */
export const SPAR: Ramp = [0x1f1f3a, 0x33346a, 0x50549c, 0x7a80c6, 0xa9aee2, 0xd2d3f0];
/** Darin schimmert es je nach Fläche ins Blaugrüne, wie Öl auf Wasser. */
const SHEEN: Ramp = [0x1b2a3c, 0x2b4a68, 0x427a98, 0x6eaebd, 0xa4d2d4, 0xd0e8e2];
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

/** Die Mitten aller Felder mit einer Ader, in Bildpunkten. Am Rand eines mehr, damit sie dort nicht abbrechen. */
function sparTiles(ground: Relief): readonly Vec2[] {
  const centers: Vec2[] = [];
  for (let y = -TILE_SIZE / 2; y < CAVE_HEIGHT + TILE_SIZE; y += TILE_SIZE) {
    for (let x = -TILE_SIZE / 2; x < CAVE_WIDTH + TILE_SIZE; x += TILE_SIZE) if (ground.tileAt(x, y) === "spar") centers.push({ x, y });
  }
  return centers;
}

/** Abstand zur nächsten Ader in der Karte, 0 mitten in ihr, rund 0,7 am Rand ihres Felds. */
function veinAt(tiles: readonly Vec2[], x: number, y: number): number {
  let nearest = Infinity;
  for (const tile of tiles) {
    // Quadrat mit weichen Ecken. Nebeneinander liegende Felder gehen ohne Naht ineinander über.
    const [ax, ay] = [Math.max(0, Math.abs(x + 0.5 - tile.x) - 3) / 7, Math.max(0, Math.abs(y + 0.5 - tile.y) - 3) / 7];
    if (ax < nearest && ay < nearest) nearest = Math.min(nearest, Math.sqrt(ax * ax + ay * ay));
  }
  return nearest;
}

interface SparCell {
  /** `crystal`: ein Kristall. `socket`: der dunkle Rand, in dem er steckt. `crack`: ein feiner Riss, der zum nächsten führt. */
  readonly part: "crystal" | "socket" | "crack";
  readonly level: number;
  readonly isSheen: boolean;
}
const GRID = 7.5;

/**
 * Was an dieser Stelle vom Spat zu sehen ist, `null` für gewöhnlichen Fels. Kantige Kristalle stecken einzeln im Kalk, in der Mitte
 * des Felds groß und dicht, nach außen kleiner, am Ende bleibt nur ein Riss.
 */
function sparFor(tiles: readonly Vec2[], x: number, y: number, far: number): SparCell | null {
  if (far > 2.1) return null;
  const [column, row] = [Math.floor(x / GRID), Math.floor(y / GRID)];
  let best: { readonly gap: number; readonly u: number; readonly v: number; readonly size: number; readonly id: number } | null = null;
  for (let j = row - 1; j <= row + 1; j++) {
    for (let i = column - 1; i <= column + 1; i++) {
      const [cx, cy] = [(i + 0.2 + 0.6 * hash(i, j, 2011)) * GRID, (j + 0.2 + 0.6 * hash(i, j, 2012)) * GRID];
      const reach = veinAt(tiles, cx, cy);
      const size = (2.3 + hash(i, j, 2013) * 2.5) * (reach < 0.6 ? 1 : 1 - (reach - 0.6) / 1.3);
      if (size < 1.2) continue;
      // Alle liegen ungefähr gleich schräg, wie gewachsen.
      const turn = -0.75 + (hash(i, j, 2014) - 0.5) * 0.9;
      const [dx, dy] = [x - cx, y - cy];
      const [u, v] = [dx * Math.cos(turn) + dy * Math.sin(turn), dy * Math.cos(turn) - dx * Math.sin(turn)];
      // Ein längliches Sechseck: gerade Seiten, stumpfe Enden.
      const gap = Math.max(Math.abs(v) * 1.35, Math.abs(u) * 0.72 + Math.abs(v) * 0.6) - size;
      if (!best || gap < best.gap) best = { gap, u, v, size, id: hash(i, j, 2019) };
    }
  }
  if (best && best.gap <= 0) {
    // Drei Flächen: die obere hell, die vordere mittel, die untere dunkel.
    const { u, v, size, id } = best;
    const face = v < -size * 0.16 ? (u > size * 0.5 ? 0.5 : 0.74) : u > size * 0.55 ? 0.2 : 0.38;
    return { part: "crystal", level: face + (id - 0.5) * 0.12 + (v < -size * 0.42 && u < 0 ? 0.16 : 0), isSheen: id > 0.7 };
  }
  if (best && best.gap < 1.15) return { part: "socket", level: 0.14, isSheen: false };
  const bent = (noise(x / 8, y / 8, 2015) - 0.5) * 8;
  const isCrack = Math.abs(noise((x * 0.75 + y * 0.66 + bent) / 13, (y * 0.75 - x * 0.66 + bent) / 7, 2017) - 0.5) < 0.035 * (2.1 - far);
  return isCrack ? { part: "crack", level: 0.42 - far * 0.08, isSheen: false } : null;
}

/** Fels und Adern sind nass und trocken gleich, darum wird beides nur einmal gerechnet. */
let veins: { readonly far: Float32Array; readonly spar: readonly (SparCell | null)[] } | null = null;
function veinsOf(ground: Relief): NonNullable<typeof veins> {
  if (veins) return veins;
  const tiles = sparTiles(ground);
  const size = { length: CAVE_WIDTH * CAVE_HEIGHT };
  const far = Float32Array.from(size, (_, i) => veinAt(tiles, i % CAVE_WIDTH, Math.floor(i / CAVE_WIDTH)));
  const spar = Array.from(size, (_, i) => {
    const [x, y] = [i % CAVE_WIDTH, Math.floor(i / CAVE_WIDTH)];
    return ground.isSolid(x, y) ? sparFor(tiles, x, y, far[i] ?? Infinity) : null;
  });
  veins = { far, spar };
  return veins;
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
  const { far, spar: spars } = veinsOf(ground);
  canvas.each((x, y) => {
    if (!ground.isSolid(x, y)) return;
    const depth = ground.depth(x, y);
    const normal = ground.normal(x, y);
    const facing = clamp(-normal.y * 0.8 - normal.x * 0.3);
    const surface = Math.exp(-depth / 11);
    const isTread = normal.y < -0.5 && depth < 2.4;
    const under = normal.y > 0.3 ? 0.12 : 0;
    let level = 0.04 + surface * (0.3 + 0.3 * facing - under) + bandAt(x, y) * (0.12 + 0.75 * surface);
    if (isTread) level = 0.86 - depth * 0.1 + (noise(x / 5, y / 5, 2031) - 0.5) * 0.3;
    else if (normal.y < -0.5 && depth < 4.2) level = 0.2;
    // Rundum eine helle Kante: Hier hört die Luft auf.
    else if (depth < 1.6) level = 0.66 - clamp(normal.y) * 0.1;
    const index = y * CAVE_WIDTH + x;
    const near = smooth(2.2, 0.3, far[index] ?? Infinity);
    const spar = spars[index];
    if (spar) {
      // Die Trittkante läuft über die Ader weiter, sonst bräche der Boden dort ab.
      const color = spar.part === "socket" ? pick(STONE, isTread ? 0.6 : spar.level, x, y, 0.1) : pick(spar.isSheen ? SHEEN : SPAR, spar.level + (isTread ? 0.1 : 0), x, y, 0.05);
      canvas.set(x, y, color);
      return;
    }
    const stone = pick(STONE, level, x, y, 0.22);
    // Um die Ader färbt sich der Kalk. So wächst sie aus dem Fels und klebt nicht darauf.
    canvas.set(x, y, mix(stone, SPAR[2] ?? 0, near * 0.4));
    // Nasser Stein glänzt noch, lange nachdem das Wasser weg ist.
    if (tide === "dry" && depth < 5 && facing > 0.25 && noise(x / 3, y / 8, 2032) > 0.74) canvas.wash(x, y, FOAM, 0.35);
  });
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
  const { spar: spars } = veinsOf(ground);
  lit.each((x, y) => {
    const at = (y * CAVE_WIDTH + x) * 4;
    const color = ((image.data[at] ?? 0) << 16) | ((image.data[at + 1] ?? 0) << 8) | (image.data[at + 2] ?? 0);
    const isOpen = !ground.isSolid(x, y);
    const part = spars[y * CAVE_WIDTH + x]?.part;
    const isSparHere = part === "crystal" || part === "crack";
    const day = smooth(110, 20, Math.abs(x - 142 - y * 0.28)) * smooth(230, 20, y) * (isOpen ? 1 : Math.exp(-ground.depth(x, y) / 5));
    // Tief im Fels ist kein Wasser. Ohne das liefe der Pegel als gerade Linie durch den Stein.
    const isUnder = y >= water && (isOpen || isFlooded || isSparHere || ground.depth(x, y) < 5 + noise(x / 6, y / 6, 2071) * 5);
    // Warmes Licht frisst Blau. Damit der Spat auch in der Lampe violett bleibt, bekommt er dort mehr davon.
    let bright = isSparHere ? mix(color, 0x3f74ff, isFlooded ? 0.5 : 0.36) : color;
    let dim: Color = mix(isSparHere ? 0x14162c : isFlooded ? 0x07202c : 0x0f141e, color, (isSparHere ? 0.3 : isOpen ? 0.24 : 0.07) + day * 0.42);
    if (isUnder) {
      const down = isFlooded ? 60 : y - water;
      bright = mix(bright, WATER[6] ?? 0, isSparHere ? 0.06 : 0.4 + Math.min(0.2, down / 500));
      dim = mix(dim, WATER[3] ?? 0, isSparHere ? 0.16 : isOpen ? 0.72 : isFlooded ? 0.3 : 0.28);
      dim = mix(dim, WATER[7] ?? 0, day * (isOpen ? 0.5 : 0.22));
      if (isOpen && !isFlooded && down < 2) bright = dim = down < 1 ? (WATER[8] ?? 0) : mix(dim, WATER[7] ?? 0, 0.5);
    } else if (isOpen && day > 0) dim = mix(dim, 0xb9c6bd, day * 0.28);
    lit.set(x, y, bright);
    dark.set(x, y, dim);
  });
}
