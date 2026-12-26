import { TILE_SIZE } from "../../contracts";
import { CORAL, DEAD_CORAL, FOAM, LIGHT, LIME, ROCK, WATER } from "./palette";
import { type Canvas, type Color, clamp, dither, hash, mix, noise, pick, smooth, type Ramp } from "./pixels";
import type { Ground, Relief } from "./relief";

interface Stone {
  /** Eigene Helligkeit dieses Brockens, -0,5 bis 0,5. */
  readonly tone: number;
  /** Abstand zur nächsten Fuge. */
  readonly seam: number;
  /** Lage im Brocken: -1 oben links, 1 unten rechts. */
  readonly slant: number;
}

/** Zerlegt Fels in unregelmäßige Brocken. */
export function stoneAt(x: number, y: number, width: number, height: number, seed: number): Stone {
  const column = Math.floor(x / width);
  const row = Math.floor(y / height);
  let nearest = Infinity;
  let second = Infinity;
  let [stoneColumn, stoneRow, side] = [0, 0, 0];
  for (let cy = row - 1; cy <= row + 1; cy++) {
    for (let cx = column - 1; cx <= column + 1; cx++) {
      const u = x / width - cx - 0.15 - 0.7 * hash(cx, cy, seed);
      const v = y / height - cy - 0.15 - 0.7 * hash(cx, cy, seed + 1);
      const distance = u * u + v * v;
      if (distance < nearest) {
        second = nearest;
        nearest = distance;
        stoneColumn = cx;
        stoneRow = cy;
        side = u * 0.5 + v;
      } else if (distance < second) second = distance;
    }
  }
  return {
    tone: hash(stoneColumn, stoneRow, seed + 2) - 0.5,
    seam: (Math.sqrt(second) - Math.sqrt(nearest)) * Math.min(width, height),
    slant: clamp(side * 1.5, -1, 1),
  };
}

/** Wasser schluckt zuerst Rot, dann den Rest. */
export function sink(color: Color, x: number, y: number, relief: Ground, extra = 0, down = relief.submerged(x, y)): Color {
  if (down < 0) return color;
  const step = Math.floor(clamp(0.1 + down / 480 + extra) * 12 + 0.3 + dither(x, y) * 0.4) / 12;
  const light = relief.lightAt(x, y);
  return mix(color, WATER[clamp(Math.round(1 + light * 5 - down / 90), 0, 6)] ?? 0, step);
}

/** Größe der Brocken je Gestein. */
const BLOCKS = { rock: { width: 17, height: 10 }, limestone: { width: 9, height: 7 }, coral: { width: 6, height: 6 } };

/** Versteinerte Ammoniten tief im Fels. Mitte in Feldern, Radius in Bildpunkten. */
const AMMONITES = [
  { column: 51.5, row: 14.6, radius: 40 },
  { column: 22.5, row: 29.5, radius: 26 },
  { column: 69.4, row: 27.2, radius: 17 },
  { column: 88.2, row: 33.6, radius: 30 },
];
/** Etwas Großes, das hier schon schwamm, als noch niemand Pegel gemessen hat. Schnauze links, in Feldern. */
const SKELETON = { column: 37, row: 30.4 };

function isFossil(wx: number, wy: number): boolean {
  return AMMONITES.some((shell) => isShell(wx - shell.column * TILE_SIZE, wy - shell.row * TILE_SIZE, shell.radius)) || isBone(wx - SKELETON.column * TILE_SIZE, wy - SKELETON.row * TILE_SIZE);
}

function isShell(dx: number, dy: number, radius: number): boolean {
  if (Math.abs(dx) > radius || Math.abs(dy) > radius) return false;
  const distance = Math.hypot(dx, dy);
  if (distance > radius) return false;
  const turn = Math.atan2(dy, dx);
  const rim = radius * 1.75 ** ((turn - Math.PI) / (2 * Math.PI));
  if (distance > rim || distance < 1.5) return false;
  // Logarithmische Spirale: Jede Windung ist um denselben Faktor größer als die davor.
  const winding = (((Math.log(distance / rim) / Math.log(1.75)) % 1) + 1) % 1;
  const rib = Math.abs(((turn * 13 + winding * 2.2) / Math.PI) % 1);
  const width = distance * 0.56 * (1 - winding);
  return width < 2 || (distance > 9 && winding > 0.2 && winding < 0.8 && rib < 0.34);
}

/** Schädel mit langer Schnauze, Wirbel, Rippen, Flossen und eine halbe Schwanzflosse. */
function isBone(dx: number, dy: number): boolean {
  if (dx < 0 || dx > 200 || Math.abs(dy) > 42) return false;
  const spine = -14 * Math.sin((dx / 200) * Math.PI) + 5;
  const off = dy - spine;
  if (dx < 46) {
    const jaw = dx < 24 ? 1 + dx * 0.12 : 4 + 9 * Math.sin(((dx - 24) / 22) * Math.PI * 0.8);
    const eye = Math.hypot(dx - 33, off + 2);
    if (eye < 5) return eye > 3.2;
    return Math.abs(off) < jaw && (Math.abs(off) > jaw - 1.6 || (Math.abs(off) < 0.8 && dx < 27) || (dx < 24 && Math.abs(off) < 2 && dx % 3 < 1));
  }
  if (Math.abs(off) < 2.4) return dx % 5 < 3.6;
  const belly = (dx - 50) / 82;
  if (belly > 0 && belly < 1 && off > 0) {
    const reach = 6 + 20 * Math.sin(Math.min(1, belly * 1.25) * Math.PI) ** 0.7;
    return off < reach && (((dx - off * 0.32) % 6) + 6) % 6 < 1.5;
  }
  for (const [at, from, size] of [[70, 25, 20], [139, 3, 17]] as const) {
    const [u, v] = [dx - at - (off - from) * 0.7, off - from];
    if (v > 0 && v < size && Math.abs(u) < 5 - v * 0.14) return v % 4 < 2.8 && Math.abs(u % 3) < 2;
  }
  return dx > 176 && Math.abs(Math.abs(off) - (dx - 176) * 1.1) < 1.6;
}

/** Das feste Deck und selbst gebaute Planken sind aus demselben Holz. */
export const isWood = (id: string | null) => id === "harbor-deck" || id === "planks";

export const isCoral = (id: string | null) => id === "coral" || id === "dead-coral";

/** Bretter haben gerade Kanten, neben ihnen darf kein Fels überstehen. */
export const isPlank = (relief: Pick<Ground, "tileAt">, x: number, y: number) =>
  [[0, 4], [4, 0], [-4, 0]].some(([dx = 0, dy = 0]) => isWood(relief.tileAt(x + dx, y + dy)));

/** Liegt ringsum, so weit eine Grenze ausfransen kann, überall dieselbe Kachel? */
function isAmongEqual(relief: Ground, x: number, y: number, id: string | null): boolean {
  for (let dy = -12; dy <= 12; dy += 12) for (let dx = -12; dx <= 12; dx += 12) if (relief.tileAt(x + dx, y + dy) !== id) return false;
  return true;
}

/** Farbtreppen der drei Gesteine. Nass und trocken unterscheiden sich nur darin und in dem, was darauf liegt. */
export type Stones = Readonly<Record<"rock" | "limestone" | "coral", Ramp>>;

export interface Surface {
  readonly color: Color;
  readonly id: string;
  readonly depth: number;
  /** Wie sehr die Oberfläche zum Licht zeigt, 0 bis 1. */
  readonly facing: number;
  readonly sun: number;
}

/** Gewachsener Fels an einem Bildpunkt, ohne Wasser und Salz. null, wo keiner ist. */
export function stoneSurface(relief: Ground, x: number, y: number, stones: Stones): Surface | null {
  if (!relief.isSolid(x, y) || (relief.tileAt(x, y) === null && isPlank(relief, x, y))) return null;
  const { frame } = relief;
  const wx = x + frame.left;
  const wy = y + frame.top;
  // Ausgefranste Grenzen, damit man die Felder ahnt, aber nicht sieht.
  let id = relief.tileAt(x, y);
  if (!isAmongEqual(relief, x, y, id)) {
    const fray = (seed: number) => (noise(wx / 10, wy / 10, seed) - 0.5) * 18 + (noise(wx / 4, wy / 4, seed + 20) - 0.5) * 6;
    id = relief.tileAt(x + fray(71), y + fray(72)) ?? relief.tileAt(x, y + 3);
  }
  id ??= "rock";
  if (isCoral(id) && relief.depth(x, y) > 8 + noise(wx / 5, wy / 5, 70) * 8) id = "limestone";
  const kind = isCoral(id) ? "coral" : id === "limestone" ? id : "rock";
  const { width, height } = BLOCKS[kind];
  const depth = relief.depth(x, y);
  const normal = relief.normal(x, y);
  const [ox, oy] = [x + normal.x * (depth + 4), y + normal.y * (depth + 4)];
  const facing = clamp(-normal.x * 0.55 - normal.y * 0.85);
  const sun = relief.sunAt(ox, oy) * Math.exp(-Math.max(0, relief.submerged(x, y)) / 210);
  const open = relief.lightAt(ox, oy);
  // Tief im Fels sieht man keine Brocken mehr, nur noch Schichten.
  const stone =
    depth < 30 ? stoneAt(wx + noise(wx / 9, wy / 9, 73) * 6, wy + noise(wx / 9, wy / 9, 74) * 5, width, height, 75) : { tone: 0, seam: 9, slant: 0 };
  const surface = Math.exp(-depth / (id === "rock" ? 8 : 12));

  let level = 0.13 + surface * (0.1 + 0.2 * open + 0.52 * facing * sun);
  level += stone.tone * (0.09 * (1 - smooth(16, 26, depth)) + 0.24 * surface) - stone.slant * 0.1 * surface;
  if (stone.seam < 1.1) level -= 0.05 * (1 - smooth(16, 30, depth)) + 0.14 * surface;
  if (depth < 1.6) level += facing > 0.35 ? 0.16 * (0.35 + sun) : -0.05;
  if (id === "rock" && depth > 14) {
    // Schichten: ruhige, gewellte Bänder, dazwischen feine helle Adern.
    const bend = wy + noise(wx / 46, 0, 76) * 22 + noise(wx / 13, 1, 76) * 4;
    const inner = smooth(14, 24, depth);
    level += (hash(Math.floor(bend / 28), 0, 77) - 0.35) * 0.26 * inner;
    if (bend % 28 < 1.2) level += 0.1 * inner * (noise(wx / 17, wy / 17, 80) > 0.42 ? 1 : 0);
    if (isFossil(wx, wy)) level += 0.24 * inner;
  }
  if (isCoral(id)) level += 0.08 + 0.16 * surface * Math.sin(noise(wx / 7, wy / 7, 78) * 22);
  // Ein gesetzter Riffblock bleibt auch unter Wasser tot, sonst sieht er aus wie Koralle, die niemand abbauen kann.
  const color = pick(id === "dead-coral" ? DEAD_CORAL : stones[kind], level, x, y, depth > 12 ? 0.08 : 0.32);
  return { color, id, depth, facing, sun };
}

/** Salz über dem alten Meer: Wo das Wasser gestanden ist, bleibt eine weiße Kante. `above` zählt ab der Wasserlinie nach oben. */
export function saltAbove(color: Color, { depth }: Surface, wx: number, wy: number, above: number): Color {
  const height = above + (noise(wx / 5, 0, 79) - 0.5) * 3;
  if (height > 3 && height < 8 && depth < 4 && noise(wx / 6, wy / 1.5, 83) > 0.42) return mix(color, FOAM, 0.7 * (1 - depth / 4));
  // Nur am Rand: Tief im Fels wäre das eine gerade Linie quer durch den Hügel.
  return height <= 3 ? mix(color, ROCK[1] ?? 0, 0.45 * (1 - smooth(5, 12, depth))) : color;
}

/** Fels unter Wasser: Farbe nach Tiefe, oben spielt Licht darauf. */
export function underWater(relief: Ground, x: number, y: number, { color, id, depth, facing, sun }: Surface, down = relief.submerged(x, y)): Color {
  const wx = x + relief.frame.left;
  const wy = y + relief.frame.top;
  const sunken = sink(color, x, y, relief, id === "rock" ? 0 : -0.06, down);
  if (depth >= 5 || facing <= 0.3) return sunken;
  const ripple = Math.abs(noise((wx + wy * 0.6) / 9, wy / 7, 81) - 0.5) + Math.abs(noise((wx - wy * 0.4) / 6, wy / 9, 82) - 0.5);
  return ripple < 0.13 ? mix(sunken, LIGHT, 0.6 * sun * (1 - smooth(20, 130, down))) : sunken;
}

export const WET_STONES: Stones = { rock: ROCK, limestone: LIME, coral: CORAL };

export function paintTerrain(canvas: Canvas, relief: Relief): void {
  const { frame, seaLevel } = relief;
  canvas.each((x, y) => {
    const surface = stoneSurface(relief, x, y, WET_STONES);
    if (!surface) return;
    canvas.set(x, y, y < seaLevel ? saltAbove(surface.color, surface, x + frame.left, y + frame.top, seaLevel - y) : underWater(relief, x, y, surface));
  });
}

/** Zapfen und Buckel an der Rückwand. Heller als fester Fels, damit niemand sie für Hindernisse hält. */
export function isDripstone(relief: Ground, x: number, y: number, brightest = 0.4): boolean {
  if (relief.lightAt(x, y) > brightest) return false;
  const wx = x + relief.frame.left;
  const hanging = Math.max(0, noise(wx / 9, 0, 95) - 0.52) * 46;
  const standing = Math.max(0, noise(wx / 15, 0, 96) - 0.55) * 30;
  return relief.isSolid(x, y - hanging) || relief.isSolid(x, y + standing);
}

/** Die Rückwand der Höhle: Fels, vor dem man schwimmt. */
export function caveWallAt(canvas: Canvas, relief: Ground, x: number, y: number): void {
  const light = relief.lightAt(x, y);
  const inside = 1 - smooth(0.0, 0.12, relief.sunAt(x, y) * 0.5 + smooth(0.32, 0.6, light) * 0.5);
  if (inside <= 0) return;
  const stone = stoneAt(x + relief.frame.left, y + relief.frame.top + 40, 25, 15, 91);
  const level = 0.14 + light * 0.3 + stone.tone * 0.1 - (stone.seam < 1.3 ? 0.04 : 0);
  const wall = mix(pick(ROCK, level, x, y), pick(WATER, 0.16 + light * 0.42, x, y), 0.65);
  canvas.wash(x, y, isDripstone(relief, x, y) ? mix(wall, ROCK[1] ?? 0, 0.6) : wall, inside);
}

export function paintCaveWall(canvas: Canvas, relief: Relief): void {
  canvas.each((x, y) => {
    if (y >= relief.seaLevel && !relief.isSolid(x, y)) caveWallAt(canvas, relief, x, y);
  });
}
