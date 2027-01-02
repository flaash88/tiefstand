import { TILE_SIZE } from "../../contracts";
import { halfWidth, type Needle } from "../stilprobe/backdrop";
import { JELLYFISH } from "../stilprobe/growth";
import { HOUSE, lamppostTop, paintHouse } from "../stilprobe/harbor";
import { AMBER, DAWN, DUSK, FOAM, FOG, GLOW, HOT, LIGHT, MOON, MOONLIGHT, NIGHT_SEA, NIGHT_SKY } from "../stilprobe/palette";
import { Canvas, clamp, clouds, hash, mix, noise, pick, smooth } from "../stilprobe/pixels";
import { glintAt } from "../stilprobe/terrain";
import { mapEdges } from "./edges";
import { caves, COLUMNS, ground, isOpen, LOOSE, ROWS, sampler, skylight } from "./map";
import { LOW_SHORE, SHORE, world } from "./props";

const WIDTH = COLUMNS * TILE_SIZE;

/** Oberkante der Karte, von der alten Wasserlinie aus. Alles vor der Welt ist in ihren Bildpunkten gemalt. */
export const NIGHT_TOP = -SHORE;

interface Lamp {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly color: number;
  readonly power: number;
}

const LANTERN = lamppostTop(world);
const ROOM = { left: HOUSE.first * TILE_SIZE, right: (HOUSE.last + 1) * TILE_SIZE, top: 83, floor: (HOUSE.floorRow + 1) * TILE_SIZE };
const isInRoom = (x: number, y: number, below = 0) => x >= ROOM.left && x < ROOM.right && y >= ROOM.top && y < ROOM.floor + below;
const JELLY = 0x6fe0c4;
/** Lämpchen im Sturz der Riffschleuse. Es brennt nur nachts, damit man sie auch im Dunkeln findet. */
const SIGNAL = { x: 27 * TILE_SIZE + 7, y: 23 * TILE_SIZE - 54 };
const LAMPS: readonly Lamp[] = [
  { x: LANTERN.x - 10, y: LANTERN.y + 8, radius: 96, color: GLOW, power: 1 },
  { x: (ROOM.left + ROOM.right) / 2 + 6, y: ROOM.top + 14, radius: 118, color: AMBER, power: 0.8 },
  { ...SIGNAL, y: SIGNAL.y + 8, radius: 66, color: AMBER, power: 0.72 },
  // Herrn Direktors leeres Becken schimmert, als hätte jemand Licht für ihn angelassen.
  { x: 64 * TILE_SIZE, y: 7.5 * TILE_SIZE, radius: 26, color: LIGHT, power: 0.4 },
  // Nur die große glimmt auch auf dem Trockenen weiter. Die kleinen leuchten in `paintJellies`.
  ...JELLYFISH.filter(([, , size]) => size > 5).map(([column, row, size]) => ({ x: column * TILE_SIZE, y: row * TILE_SIZE, radius: 20 + size * 8, color: JELLY, power: 0.5 + size * 0.05 })),
];

/**
 * Die Nacht als Karte aus Licht: Mondblau, wo Himmel hinkommt, tiefer in Höhlen, und offen, wo eine Lampe brennt oder eine Qualle treibt.
 * Kein Filter über allem: Was selbst leuchtet, behält seine Farbe.
 */
export function paintNight(): Canvas {
  const canvas = new Canvas(WIDTH, ROWS * TILE_SIZE);
  const [sky, solid, cave] = [skylight(), ground(), caves()];
  canvas.each((x, y) => {
    const open = sky(x, y);
    // Fels wird am dunkelsten, dann sieht man, was Wand ist und was Raum. Im Freien liegt nur ein Hauch: Himmel und Meer sind
    // dahinter schon Nacht, und was sich davor bewegt, soll hell bleiben.
    const rock = solid(x, y);
    let dark = 0.46 + 0.2 * rock - 0.2 * smooth(0.1, 1, open) - 0.05 * smooth(SHORE, 0, y);
    let [warmth, tint] = [0, AMBER];
    for (const { x: lx, y: ly, radius, color, power } of LAMPS) {
      const [dx, dy] = [x - lx, y - ly];
      if (Math.abs(dx) > radius || Math.abs(dy) > radius) continue;
      const near = Math.max(0, 1 - Math.hypot(dx, dy) / radius) ** 1.5 * power;
      dark *= 1 - Math.min(1, near * 1.5);
      if (near > warmth) [warmth, tint] = [near, color];
    }
    const inRoom = isInRoom(x, y);
    if (inRoom) dark = Math.min(dark, 0.05);
    dark *= 1 - 0.75 * doorLight(x, y);
    // Die Kalkhöhlen sind schon am Tag dunkel. Nacht wird es nur dort, wo auch Tag hinkommt.
    dark *= 1 - cave(x, y) * (1 - 0.5 * smooth(0.05, 0.6, open));
    // Unter Wasser ist sie dunkler als blau. Gemischt wird vor der Figur, also zählt jeder Schimmer, der hier nicht liegt.
    canvas.wash(x, y, mix(0x081a34, 0x040d1a, smooth(SHORE - 8, SHORE + 24, y) * (1 - 0.6 * rock)), dark, 24);
    canvas.wash(x, y, tint, (inRoom ? 0.06 : warmth * (tint === JELLY ? 0.2 : 0.3)) + doorLight(x, y) * 0.16, 24);
  });
  paintMoonEdges(canvas, sky, cave);
  canvas.sprite(SIGNAL.x - 1, SIGNAL.y - 1, [".aa.", "ahha", "ahha", ".aa."], { a: AMBER, h: HOT });
  return canvas;
}

/**
 * Licht auf den Kanten: der Mond auf allem, was unter freiem Himmel liegt, ein Rest davon auch in Höhlen, damit man überall
 * sieht, worauf man steht. Neben einer Lampe nimmt die Kante deren Farbe an.
 */
function paintMoonEdges(canvas: Canvas, sky: (x: number, y: number) => number, cave: (x: number, y: number) => number): void {
  for (const { x, y, side, isLoose, brink } of mapEdges()) {
    // Auch kein Mond kommt in die Kalkhöhlen. Ihre Kanten zeichnet der Fels selbst.
    if (side === "bottom" || cave(x, y) > 0.5) continue;
    const open = smooth(0.3, 0.9, side === "top" ? sky(x, y - 6) : sky(x + (side === "left" ? -10 : 10), y));
    let [near, light] = [0, MOONLIGHT];
    for (const { x: lx, y: ly, radius, color, power } of LAMPS) {
      const warmth = clamp(1 - Math.hypot(x - lx, y - ly) / radius) * power;
      if (warmth > near) [near, light] = [warmth, mix(MOONLIGHT, color, smooth(0.05, 0.5, warmth))];
    }
    const firm = isLoose ? LOOSE : 1;
    if (side !== "top") {
      // Der Mond steht links.
      canvas.wash(x, y, light, (side === "left" ? 0.3 : 0.12) * open * open * firm, 24);
      continue;
    }
    // Kein Strich, sondern Steine: Jeder fängt anders viel Licht, und auf manchen läuft es ein Stück die Vorderseite hinunter.
    const stone = Math.floor((x + noise(x / 11, y / 16, 843) * 14) / 9);
    const tone = hash(stone, y >> 3, 841);
    // Nur ein Hauch, das meiste bringt der Fels selbst mit: Dieses Bild kennt keine gebauten Blöcke und schiene durch sie hindurch.
    // Auf langem, flachem Boden fängt nur mancher Stein Licht, der dafür etwas mehr.
    const glint = Math.max(brink, 0.3 + 2 * (1 - brink) * glintAt(x, y));
    const amount = 0.19 + 0.08 * tone + 0.1 * open;
    canvas.wash(x, y, light, amount * firm * glint, 24);
    const spill = Math.round(tone * 4.2 + noise(x / 2.5, y, 844) * 1.4 - 1.4);
    for (let down = 1; down <= spill; down++) canvas.wash(x, y + down, light, (0.08 + 0.06 * open - down * 0.02) * firm * glint, 24);
  }
  // Mond auf dem Dach des Pegelhauses.
  const house = new Canvas(ROOM.right - ROOM.left + 24, ROOM.top + 4, ROOM.left - 12, 0);
  paintHouse(house, world);
  const { width, height, data } = house.toImage();
  for (let x = 0; x < width; x++) {
    let top = 40;
    while (top < height && (data[(top * width + x) * 4 + 3] ?? 0) < 255) top++;
    if (top < height) canvas.wash(x + ROOM.left - 12, top, MOONLIGHT, 0.5 - 0.2 * (x / width), 24);
  }
}

/** Aus beiden Türen fällt Licht flach über das Deck und verläuft sich. */
function doorLight(x: number, y: number): number {
  const out = x < ROOM.left ? ROOM.left - x : x >= ROOM.right ? x - ROOM.right + 1 : 0;
  if (out === 0 || out > 70) return 0;
  // Am Boden hell, nach oben kaum zu sehen.
  const above = ROOM.floor - y;
  return above < 32 - out * 0.4 && above > -5 ? (1 - out / 70) ** 1.4 * (above <= 1 ? 1 : 0.3 * (1 - above / 34)) : 0;
}

/** Zwei kleine Lichter, die erst nach dem Absenken etwas zu beleuchten haben. */
export function paintFinds(): Canvas {
  const canvas = new Canvas(WIDTH, ROWS * TILE_SIZE);
  for (const [column, row, radius, color, amount] of [[86.6, 26.4, 54, GLOW, 0.05], [84.5, 25.6, 34, 0xd8693f, 0.1]] as const) {
    const [cx, cy] = [column * TILE_SIZE, row * TILE_SIZE];
    for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) canvas.wash(cx + dx, cy + dy, color, clamp(1 - Math.hypot(dx, dy) / radius) ** 1.6 * amount);
  }
  return canvas;
}

export const JELLY_TOP = 19 * TILE_SIZE;

/** Sterne im Wasser, dicht unter der Oberfläche. Nur in offenem Wasser, sonst funkelte der Fels. */
function stars(canvas: Canvas, shore: number): void {
  const cave = caves();
  for (let i = 0; i < 460; i++) {
    const x = Math.floor(hash(i, shore, 801) * WIDTH);
    const down = Math.floor(hash(i, shore, 802) ** 2 * 62) + 3;
    const y = shore + down;
    const isFree = [-1, 0, 1].every((step) => isOpen(Math.floor(x / TILE_SIZE) + step, Math.floor(y / TILE_SIZE)));
    if (!isFree || cave(x, y) > 0.5) continue;
    const strength = 1 - down / 90;
    // Wellen ziehen jeden Stern in die Breite.
    const reach = down < 14 ? 2 + (i % 3) : i % 5 === 0 ? 1 : 0;
    for (let dx = -reach; dx <= reach; dx++) canvas.wash(x + dx, y, i % 7 === 0 ? FOAM : 0x9fd6dc, strength * (1.15 - Math.abs(dx) / (reach + 1)));
    if (i % 11 === 0) canvas.wash(x + 1, y + 2, 0x9fd6dc, strength * 0.4);
  }
}

/** Was am hohen Wasser glitzert: die Sterne und links vom Hafen das Licht der Laterne. */
export function paintGlints(): Canvas {
  const canvas = new Canvas(WIDTH, 72, 0, SHORE);
  stars(canvas, SHORE);
  const lamp = LANTERN.x - 88;
  for (let down = 2; down < 34; down++) {
    if (hash(down, 0, 805) < 0.35 + down / 90) continue;
    const reach = Math.round((1 - down / 40) * 4 * hash(down, 0, 803));
    for (let dx = -reach; dx <= reach; dx++) canvas.wash(lamp + dx + Math.round((hash(down, 0, 804) - 0.5) * 7), SHORE + down, GLOW, 0.55 * (1 - down / 36));
  }
  return canvas;
}

/** Dasselbe am gesunkenen Meer. */
export function paintLowGlints(): Canvas {
  const canvas = new Canvas(WIDTH, 72, 0, LOW_SHORE);
  stars(canvas, LOW_SHORE);
  return canvas;
}

/** Lichthof der kleinen Quallen, solange sie schwimmen. */
export function paintJellies(): Canvas {
  const canvas = new Canvas(WIDTH, 96, 0, JELLY_TOP);
  for (const [column, row, size] of JELLYFISH) {
    if (size > 5) continue;
    const [cx, cy, radius] = [column * TILE_SIZE, row * TILE_SIZE, 16 + size * 5];
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const away = Math.hypot(dx, dy);
        // In der Mitte schwächer, sonst läge der Schein vor der Qualle.
        canvas.wash(cx + dx, cy + dy, JELLY, clamp(1 - away / radius) ** 1.8 * (0.05 + 0.2 * smooth(size * 0.6, size * 0.6 + 7, away)), 24);
      }
    }
  }
  return canvas;
}

const MOON_AT = { x: 236, y: 6, radius: 11 };
/** Ein Sternbild, das nur hier so heißt: Herr Direktor, nach links schwimmend. */
const DIRECTOR = [[0, 6], [9, 0], [20, -1], [30, 5], [40, -3], [41, 14], [21, 13], [9, 12]] as const;

export function paintNightSky(canvas: Canvas, seaLevel: number, needles: readonly Needle[]): Canvas {
  canvas.each((x, y) => {
    const banks = clouds(x / 120, y / 16, 811) - 0.5;
    const toMoon = Math.hypot((x - MOON_AT.x) / 1.3, y - MOON_AT.y);
    // Die Milchstraße läuft schräg über den Hafen.
    const across = (y + 40) * 0.8 - (x - 420) * 0.34;
    const milky = Math.exp(-((across / 30) ** 2)) * smooth(0.3, 0.75, clouds(x / 34, y / 22, 812)) * (1 - smooth(20, 110, y));
    const level = 0.02 + 0.62 * clamp((y + 104) / (seaLevel + 104)) ** 1.6 + 0.3 * Math.exp(-toMoon / 40) + banks * 0.16 + milky * 0.3;
    canvas.set(x, y, pick(NIGHT_SKY, level, x, y, 0.35));
    if (y > seaLevel - 26) return;
    const star = hash(x, y, 813);
    const chance = 0.0026 + milky * 0.014;
    if (star < chance) canvas.set(x, y, star < chance * 0.3 ? FOAM : star < chance * 0.6 ? 0xb4d3da : 0x7fa3b4);
  });
  for (let i = 0; i < 34; i++) {
    const [x, y] = [canvas.left + Math.floor(hash(i, 0, 814) * canvas.width), -96 + Math.floor(hash(i, 1, 814) * 170)];
    canvas.sprite(x - 1, y - 1, [".d.", "dwd", ".d."], { w: 0xffffff, d: 0x6d93a8 });
  }
  const [fx, fy] = [548, -28];
  DIRECTOR.forEach(([dx, dy], i) => {
    const [nx, ny] = DIRECTOR[(i + 1) % DIRECTOR.length] ?? [0, 0];
    const steps = Math.hypot(nx - dx, ny - dy);
    for (let s = 3; s < steps - 2; s += 3) canvas.wash(fx + dx + ((nx - dx) * s) / steps, fy + dy + ((ny - dy) * s) / steps, 0x9fc4cf, 0.35);
    canvas.sprite(fx + dx - 1, fy + dy - 1, [".d.", "dwd", ".d."], { w: 0xffffff, d: 0x7fa3b4 });
  });

  for (let dy = -MOON_AT.radius; dy <= MOON_AT.radius; dy++) {
    for (let dx = -MOON_AT.radius; dx <= MOON_AT.radius; dx++) {
      if (Math.hypot(dx, dy) > MOON_AT.radius) continue;
      const isLit = Math.hypot(dx + 6, dy + 2) > MOON_AT.radius - 0.5;
      const sea = noise(dx / 4 + 9, dy / 3, 815) > 0.6;
      canvas.set(MOON_AT.x + dx, MOON_AT.y + dy, isLit ? (sea ? 0xd5dcd0 : MOON) : 0x2a4660);
    }
  }

  for (const needle of needles) {
    const { x: center, top, distance } = needle;
    for (let y = top; y < canvas.top + canvas.height; y++) {
      const [left, right] = [halfWidth(needle, y, 0), halfWidth(needle, y, 1)];
      for (let x = Math.round(center - left); x <= center + right; x++) {
        const isRim = center < MOON_AT.x ? x > center + right - 3 : x < center - left + 3;
        const stone = mix(0x0f1f35, NIGHT_SKY[4] ?? 0, distance * 0.55 + 0.2 * smooth(top, seaLevel + 60, y));
        canvas.set(x, y, isRim && hash(x >> 1, y >> 2, 816) > 0.25 ? mix(stone, 0x9fc0c8, 0.42 * (1 - distance * 0.6)) : stone);
      }
    }
  }
  // Dünner Nebel am Horizont, wie am Tag, nur mondblau.
  canvas.each((x, y) => {
    const wisps = smooth(0.45, 0.8, clouds(x / 78 + 3, y / 9, 21));
    canvas.wash(x, y, 0x6b98a4, smooth(seaLevel - 60, seaLevel + 10, y) * (0.12 + wisps * 0.34) * (1 - 0.5 * smooth(seaLevel + 40, seaLevel + 160, y)));
    if (y > seaLevel + 118) canvas.wash(x, y, NIGHT_SEA, smooth(seaLevel + 118, seaLevel + 190, y));
  });
  return canvas;
}

/** So flach steht die Abendsonne: Bildpunkte nach oben je Bildpunkt nach links. */
const SUN_SLOPE = 0.2;
/** Kantenlänge, in der Schatten gerechnet werden. Dazwischen wird weich gemischt. */
const CELL = 4;

const isInTheWay = (x: number, y: number) =>
  !isOpen(Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE)) || (x > ROOM.left && x < ROOM.right && y > ROOM.top - 24 && y < ROOM.floor);

/** Wie viel Abendsonne eine Stelle erreicht, 0 bis 1. Sie scheint von links über das Riff, alles Feste wirft einen langen Schatten. */
function eveningSun(): (x: number, y: number) => number {
  const [columns, rows] = [WIDTH / CELL, (ROWS * TILE_SIZE) / CELL];
  const lit = new Float32Array(columns * rows);
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      let light = 1;
      for (let step = 10; step < 300 && light > 0; step += 7) {
        const [x, y] = [column * CELL - step, row * CELL - step * SUN_SLOPE];
        if (x < 0 || y < 0) break;
        // Je weiter weg das Hindernis, desto mehr Dämmerlicht kommt doch noch an.
        if (isInTheWay(x, y)) light = Math.max(0, light - 0.42 + step / 900);
      }
      lit[row * columns + column] = light;
    }
  }
  return sampler(lit, columns, CELL);
}

/**
 * Abend: Streiflicht auf allem, was nach Westen schaut, dahinter lange, malvenfarbene Schatten. Den Himmel färbt `atmosphere`.
 * `deep` ist alles, was das Meer verschluckt, solange es noch hoch steht.
 */
export function paintDusk(part: "high" | "deep"): Canvas {
  const canvas = new Canvas(WIDTH, ROWS * TILE_SIZE);
  const [sky, sun, solid, cave] = [skylight(), eveningSun(), ground(LOOSE), caves()];
  canvas.each((x, y) => {
    const depth = smooth(SHORE + 10, SHORE + 100, y);
    const open = smooth(0.45, 1, sky(x, y)) * (1 - cave(x, y)) * (part === "deep" ? depth : 1 - depth);
    // Im Haus brennt die Lampe, dort wird kein Abend.
    if (open <= 0 || isInRoom(x, y, 5)) return;
    const [light, rock] = [sun(x, y), smooth(0.1, 0.7, solid(x, y))];
    // Schatten fallen auf den Boden, nicht in die Luft. Nur in Schächte und Höhlen reicht die Sonne nicht.
    const air = 1 - (1 - light) * smooth(SHORE - 40, SHORE + 50, y);
    canvas.wash(x, y, DUSK[2] ?? 0, open * (1 - rock) * air * (0.05 + 0.13 * smooth(-60, SHORE, y) * Math.exp(-Math.max(0, y - SHORE) / 140)), 24);
    canvas.wash(x, y, mix(0x3a3560, 0xf59a6c, light), open * rock * (0.34 - 0.04 * light), 24);
  });
  return canvas;
}

/** Morgen: rosa Licht auf allem, was offen liegt, noch ohne Schatten. */
export function paintDawn(): Canvas {
  const canvas = new Canvas(WIDTH, ROWS * TILE_SIZE);
  const [sky, solid, cave] = [skylight(), ground(LOOSE), caves()];
  canvas.each((x, y) => {
    const open = smooth(0.45, 1, sky(x, y)) * (1 - cave(x, y));
    if (open <= 0 || isInRoom(x, y, 5)) return;
    const rock = smooth(0.1, 0.7, solid(x, y));
    canvas.wash(x, y, mix(DAWN[2] ?? 0, 0xe79aa4, rock), open * (0.03 + 0.19 * rock + 0.05 * smooth(-60, SHORE, y)), 24);
  });
  return canvas;
}

/** Offene Felder über dem Meer, die von seiner Oberfläche aus zu erreichen sind. Becken im Fels gehören nicht dazu. */
function seaAir(shore: number): ReadonlySet<number> {
  const surface = shore / TILE_SIZE;
  const found = new Set<number>();
  const next = Array.from({ length: COLUMNS }, (_, column) => [column, surface - 1] as const).filter(([column]) => isOpen(column, surface) && isOpen(column, surface - 1));
  for (let at = next.pop(); at; at = next.pop()) {
    const [column, row] = at;
    if (row < surface - 6 || row >= surface || !isOpen(column, row) || column < 0 || column >= COLUMNS || found.has(row * COLUMNS + column)) continue;
    found.add(row * COLUMNS + column);
    next.push([column - 1, row], [column + 1, row], [column, row - 1], [column, row + 1]);
  }
  return found;
}

/** Nebel über dem Wasser. Er liegt zwischen den Felsen, nie davor, darum kommt er aus der Karte. */
export function paintMist(shore: number): Canvas {
  const canvas = new Canvas(WIDTH, 84, 0, shore - 84);
  const [solid, sea, cave] = [ground(), seaAir(shore), caves()];
  canvas.each((x, y) => {
    const up = shore - y;
    const banks = smooth(0.4, 0.74, clouds(x / 120, y / 10, 831));
    const dense = smooth(0, 5, up) * (1 - smooth(18, 84, up)) * (0.1 + 0.32 * banks);
    canvas.wash(x, y, mix(DAWN[3] ?? 0, FOG, 0.35), dense * (1 - cave(x, y)) * (1 - smooth(0.05, 0.6, solid(x, y))) * (sea.has(Math.floor(y / TILE_SIZE) * COLUMNS + Math.floor(x / TILE_SIZE)) ? 1 : 0));
  });
  return canvas;
}
