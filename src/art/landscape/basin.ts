import { TILE_SIZE, type Condition, type MapFile, type PixelImage, type SceneryDef, type WheelObject } from "../../contracts";
import { ALGAE, DRY_LIME, FOAM, INK, IRON, LIGHT, LIME, RUST, WATER, WOOD } from "../stilprobe/palette";
import { Canvas, clamp, hash, mix, noise, pick, smooth } from "../stilprobe/pixels";

/**
 * Handrad und Becken. Beides kommt aus der Karte, wo auch immer dort ein Handrad steht. Die Rückwand ist gemauert und steht immer
 * da, das Wasser ist ein eigenes, durchscheinendes Bild davor und sinkt mit der Oberfläche. So sieht man beim Ablassen dieselbe
 * Mauer nass werden und nicht ein Bild gegen ein anderes tauschen.
 */

/** So weit reicht die Mauer hinter den runden Fels, damit nirgends ein Spalt bleibt. */
const BEHIND = 8;
/** So weit steht ihr Rand hinten über das Ufer. */
const RIM = 7;
/** Höhe einer Lage Steine. */
const COURSE = 11;
const STONE = 21;
const WATER_FRAMES = 12;
const WHEEL = { width: 26, height: 32, radius: 9, turns: 2, framesPerTurn: 24 };

interface Size {
  readonly width: number;
  readonly height: number;
}
const idOf = (part: "wand" | "wasser", { width, height }: Size, seed: string) => `becken-${part}-${width}x${height}-${seed}`;
const wheels = ({ objects }: Pick<MapFile, "objects">) => objects.filter((object): object is WheelObject => object.kind === "wheel");

export const basinScenery = (map: Pick<MapFile, "objects">): readonly SceneryDef[] =>
  wheels(map).flatMap(({ id, x, y, basin }): readonly SceneryDef[] => {
    const middle = basin.x + basin.width / 2;
    const isEmpty: Condition = { is: "basin", wheel: id, stands: "empty" };
    return [
      { id: idOf("wand", basin, id), place: "behindTerrain", x: middle, y: basin.y + basin.height + BEHIND / TILE_SIZE },
      {
        id: idOf("wasser", basin, id),
        place: "behindTerrain",
        x: middle,
        y: basin.y + basin.height + BEHIND / TILE_SIZE,
        framesPerSecond: 6,
        when: [{ is: "not", condition: isEmpty }],
        basin: { wheel: id, shows: "surface" },
      },
      { id: `handrad-${id}`, place: "behindFigures", x: x + 0.5, y: y + 1, basin: { wheel: id, shows: "turn" } },
    ];
  });

/** Die Maße stehen in der Kennung: Gemalt wird nebenher, und dort kennt niemand die Karte. `null`: gehört nicht hierher. */
export function drawBasin(id: string): readonly PixelImage[] | null {
  if (id.startsWith("handrad-")) return Array.from({ length: WHEEL.turns * WHEEL.framesPerTurn + 1 }, (_, i) => drawWheel(i / WHEEL.framesPerTurn));
  const [, part, columns, rows] = /^becken-(wand|wasser)-(\d+)x(\d+)-/.exec(id) ?? [];
  const size = { width: Number(columns) * TILE_SIZE, height: Number(rows) * TILE_SIZE };
  if (part === "wand") return [drawWall(size)];
  return part === "wasser" ? Array.from({ length: WATER_FRAMES }, (_, i) => drawWater(size, i / WATER_FRAMES)) : null;
}

const canvasFor = ({ width, height }: Size, over: number) => new Canvas(width + 2 * BEHIND, height + BEHIND + over, -BEHIND, -over);

/** Welcher Stein, wie nah an seiner Fuge. */
function masonry(x: number, y: number): { readonly tone: number; readonly seam: number; readonly top: number } {
  const course = Math.floor(y / COURSE);
  const shifted = x + (course % 2 === 0 ? 0 : STONE / 2) + (hash(course, 3, 811) - 0.5) * 8;
  const column = Math.floor(shifted / STONE);
  const left = column * STONE + hash(column, course, 812) * 5;
  const right = (column + 1) * STONE + hash(column + 1, course, 812) * 5;
  const isBefore = shifted < left;
  const [from, to] = isBefore ? [left - STONE, left] : [left, right];
  const down = y - course * COURSE;
  return { tone: hash(isBefore ? column - 1 : column, course, 813), seam: Math.min(shifted - from, to - shifted, COURSE - 1 - down + 0.5), top: down };
}

/** Bruchstein in Lagen, von unten her grün. Er bleibt feucht: Trocken ist an diesem Hafen nichts lange. */
function drawWall(size: Size): PixelImage {
  const canvas = canvasFor(size, RIM);
  const grate = grateIn(size);
  canvas.each((x, y) => {
    if (y < 0) {
      // Der Rand hinten: Decksteine, heller als die Mauer darunter, aber nie so hell wie eine Kante, auf der man stehen kann.
      const joint = (((x + 4) % 27) + 27) % 27 < 1;
      const wear = noise(x / 9, 0, 814) * 2.4;
      if (y < -RIM + wear) return;
      const level = 0.5 - (y > -2 ? 0.28 : 0) + (y < -RIM + wear + 1.2 ? 0.14 : 0) + (hash(Math.floor((x + 4) / 27), 0, 815) - 0.5) * 0.12 - (joint ? 0.24 : 0);
      canvas.set(x, y, mix(pick(LIME, level, x, y, 0.24), pick(DRY_LIME, level, x, y, 0.24), 0.45));
      return;
    }
    const depth = y / size.height;
    const { tone, seam, top } = masonry(x, y);
    let level = 0.4 - 0.18 * depth + (tone - 0.5) * 0.12 + (noise(x / 5, y / 4, 816) - 0.5) * 0.1;
    if (seam < 1) level -= 0.17;
    else if (top < 1.2) level += 0.08;
    // Der Schatten des Rands, und in den Ecken wird es dunkler.
    level -= 0.16 * (1 - smooth(0, 12, y)) + 0.14 * (1 - smooth(-2, 16, Math.min(x, size.width - 1 - x)));
    let color = pick(LIME, level, x, y, 0.22);
    // Algen: unten dicht, nach oben in Fahnen, zuerst in den Fugen.
    const reach = 0.34 + 0.4 * noise(x / 7, 0, 817) + (seam < 1.5 ? 0.12 : 0);
    const green = smooth(1 - reach, 1.12 - reach * 0.6, depth + (noise(x / 3, y / 5, 818) - 0.5) * 0.16);
    color = mix(color, pick(ALGAE, 0.16 + level * 0.7, x, y, 0.3), 0.62 * green);
    // Wo das Wasser meistens steht, hat es einen hellen Rand hinterlassen.
    const line = y - 4 - noise(x / 6, 0, 819) * 2;
    if (line > 0 && line < 1.6 && hash(x >> 1, 0, 820) > 0.18) color = mix(color, FOAM, 0.34);
    // Nasse Bahnen fangen das Licht.
    const streak = noise(x / 1.6, y / 46, 821);
    if (streak > 0.78 && y > 8 && seam >= 1) color = mix(color, LIGHT, 0.2 * (1 - depth * 0.7));
    canvas.set(x, y, color);
  });
  paintGauge(canvas, size);
  paintGrate(canvas, grate);
  paintSilt(canvas, size);
  return canvas.toImage();
}

const grateIn = ({ width, height }: Size) => ({ x: Math.round(width * 0.3), y: height - 17 });

/** Hier läuft es hinaus: ein rundes Loch in der Mauer mit einem Gitter davor. */
function paintGrate(canvas: Canvas, { x, y }: { readonly x: number; readonly y: number }): void {
  for (let dy = -9; dy <= 9; dy++) {
    for (let dx = -9; dx <= 9; dx++) {
      const distance = Math.hypot(dx, dy);
      if (distance > 9.2) continue;
      const light = clamp(0.44 - (dx + dy) / 44);
      if (distance > 6.6) canvas.set(x + dx, y + dy, pick(LIME, distance > 8.4 ? 0.12 : light, x + dx, y + dy, 0.2));
      else if ((dx + 12) % 4 === 0 || dy === 0) canvas.set(x + dx, y + dy, pick(RUST, 0.5 - (dx + dy) / 50, x + dx, y + dy, 0.3));
      else canvas.set(x + dx, y + dy, mix(INK, WATER[1] ?? 0, 0.4));
    }
  }
  // Rost läuft unter dem Gitter an der Mauer hinunter.
  for (let down = 0; down < 6; down++) for (let dx = -4; dx <= 4; dx++) if (noise((x + dx) / 1.7, down / 9, 822) > 0.52) canvas.wash(x + dx, y + 10 + down, RUST[3] ?? 0, 0.45);
}

/** Kerben in der Mauer, je Handbreit eine. */
function paintGauge(canvas: Canvas, { width, height }: Size): void {
  const x = Math.round(width * 0.62);
  for (let y = 8, i = 0; y < height - 14; y += 6, i++) {
    const length = i % 4 === 0 ? 7 : 4;
    for (let dx = 0; dx < length; dx++) {
      canvas.set(x + dx, y, mix(FOAM, LIME[3] ?? 0, 0.35 + 0.3 * (y / height)));
      canvas.set(x + dx, y + 1, LIME[1] ?? 0);
    }
  }
}

/** Schlamm in den Ecken und am Fuß der Mauer, darauf ein paar Pfützen. */
function paintSilt(canvas: Canvas, { width, height }: Size): void {
  for (let x = -BEHIND; x < width + BEHIND; x++) {
    const corner = Math.max(0, 1 - Math.min(x, width - x) / 22);
    const top = height - 3 - noise(x / 8, 0, 823) * 5 - corner * 6;
    for (let y = Math.round(top); y < height + BEHIND; y++) {
      const level = 0.34 - (y - top) * 0.035 + (hash(x, y, 824) - 0.5) * 0.1 + (y - top < 1 ? 0.18 : 0);
      canvas.set(x, y, mix(pick(LIME, level, x, y, 0.3), pick(WOOD, level, x, y, 0.3), 0.4));
    }
  }
}

/** Wasser, durch das man die Mauer sieht. Seine Oberkante ist die Oberfläche. Licht spielt darin, nach unten wird es dichter. */
function drawWater(size: Size, phase: number): PixelImage {
  const canvas = canvasFor(size, 0);
  const turn = phase * 2 * Math.PI;
  canvas.each((x, y) => {
    const level = 0.72 - 0.4 * smooth(0, 110, y);
    canvas.wash(x, y, pick(WATER, level, x, y, 0.5), 0.58 + 0.24 * smooth(0, 70, y), 24);
    // Schräge Bahnen wie draußen im Meer, langsam atmend.
    const slant = x - y * 0.45;
    const beam = noise(slant / 13, 0, 831) + 0.12 * Math.sin(turn + slant / 9);
    if (beam > 0.6) canvas.wash(x, y, LIGHT, 0.24 * smooth(0.6, 0.8, beam) * (1 - smooth(16, 74, y)), 12);
    // Helle Maschen auf der Mauer. Zwei wandernde Muster, wo beide zugleich dünn sind.
    const [sway, lift] = [Math.sin(turn) * 1.6, Math.cos(turn) * 1.2];
    const web = Math.abs(noise((x + sway) / 8, (y + lift) / 5, 832) - 0.5) + Math.abs(noise((x - sway) / 6, (y - lift) / 6, 833) - 0.5);
    if (web < 0.075) canvas.wash(x, y, LIGHT, 0.34 * (1 - smooth(6, 60, y)), 12);
  });
  return canvas.toImage();
}

/** Ein Rad auf einem Eisenfuß, bis zur Brust. An einer Speiche sitzt der Griff, an ihm sieht man, dass es sich dreht. */
function drawWheel(turns: number): PixelImage {
  const { width, height, radius } = WHEEL;
  const canvas = new Canvas(width, height, -width / 2, -height);
  const hub = { x: 0, y: -height + radius + 3 };
  // Fuß und Säule. Unten verschraubt, oben ein Lager.
  for (let y = hub.y; y < 0; y++) {
    const half = y >= -3 ? 6 : y >= -5 ? 4 : 2;
    for (let x = -half; x <= half; x++) {
      const edge = Math.abs(x) === half;
      const rust = noise((x + 9) / 3, y / 4, 841) > 0.58;
      canvas.set(x, y, edge ? INK : pick(rust ? RUST : IRON, 0.52 - x / (half * 5) + (y === -3 || y === -5 ? 0.22 : 0), x, y, 0.2));
    }
  }
  for (const x of [-4, 4]) canvas.set(x, -2, IRON[4] ?? 0);
  const angle = turns * 2 * Math.PI;
  const at = (x: number, y: number) => {
    const distance = Math.hypot(x, y);
    const around = (Math.atan2(y, x) - angle) / ((2 * Math.PI) / 3);
    const spoke = Math.abs(around - Math.round(around)) * ((2 * Math.PI) / 3) * distance;
    if (distance < 2.6) return "hub";
    if (Math.abs(distance - radius) < 1.15) return "rim";
    return distance < radius && spoke < 0.85 ? "spoke" : null;
  };
  const each = (paint: (x: number, y: number, part: "hub" | "rim" | "spoke") => void) => {
    for (let y = -radius - 2; y <= radius + 2; y++) for (let x = -radius - 2; x <= radius + 2; x++) {
      const part = at(x, y);
      if (part) paint(x, y, part);
    }
  };
  // Erst der dunkle Saum, dann das Rad: So hebt es sich vom Himmel wie vom Fels ab.
  each((x, y) => {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) canvas.set(hub.x + x + dx, hub.y + y + dy, INK);
  });
  each((x, y, part) => canvas.set(hub.x + x, hub.y + y, pick(RUST, (part === "spoke" ? 0.56 : 0.72) - (x + y) / 42, x, y, 0.2)));
  // Der Griff ist aus Holz und von Händen blank.
  const [gx, gy] = [Math.round(Math.cos(angle) * radius), Math.round(Math.sin(angle) * radius)];
  canvas.sprite(hub.x + gx - 2, hub.y + gy - 2, [".ooo.", "ohhwo", "ohwwo", "owwdo", ".ooo."], { o: INK, h: WOOD[5] ?? 0, w: WOOD[4] ?? 0, d: WOOD[2] ?? 0 });
  return canvas.toImage();
}
