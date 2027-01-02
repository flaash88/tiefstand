import { CORAL, DEAD_CORAL, FOAM, INK, LIGHT, LIME, ROCK, WATER } from "./palette";
import { type Canvas, type Color, clamp, dither, hash, mix, noise, pick, smooth, type Ramp } from "./pixels";
import type { Ground, Relief } from "./relief";
import { every, INNER, innerAt, strataAt } from "./strata";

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

/** Das feste Deck und selbst gebaute Planken sind aus demselben Holz. */
export const isWood = (id: string | null) => id === "harbor-deck" || id === "planks";

/** Eine Rippe aus mürbem Kalk, die nur die Spitzhacke bricht. */
export const BRITTLE = "brittle-limestone";

/** Mürber Kalk: senkrechte Lamellen, von Sprüngen durchzogen. Man sieht, dass er nicht mehr lange hält. */
function brittleAt(wx: number, wy: number): number {
  const shake = noise(wx / 7, wy / 7, 86) * 9;
  const sinter = Math.sin((wx + noise(wx / 9, wy / 11, 87) * 5) * 1.25) * 0.07;
  const steep = every(wx * 0.9 + wy * 0.55 + shake, 13);
  const flat = every(wy - wx * 0.45 + shake * 1.3, 17);
  if (steep < 1.3 || flat < 1.2) return -0.5;
  // Gleich neben dem Sprung ist die Bruchkante frisch und hell.
  return sinter + (steep < 2.4 || flat < 2.2 ? 0.2 : 0.06);
}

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
export type Stones = Readonly<Record<"rock" | "limestone" | "coral", Ramp>> & {
  /** Fehlt es, sieht mürber Kalk aus wie Kalk mit Sprüngen. */
  readonly brittle?: Ramp;
};

export interface Surface {
  readonly color: Color;
  readonly id: string;
  readonly depth: number;
  /** Wie sehr die Oberfläche zum Licht zeigt, 0 bis 1. */
  readonly facing: number;
  readonly sun: number;
  /** Helle Lippe und dunkle Kehle der Kante, auf der man steht. Das Wasser färbt sie kaum. */
  readonly isTread: boolean;
}

/** Wie nah ist eine Stufe oder eine Absprungkante? 1: höchstens ein Feld daneben, 0: Hier geht es lange eben dahin. */
export function brinkAt(relief: Pick<Ground, "isSolid">, x: number, y: number): number {
  for (let away = 4; away <= 28; away += 4) {
    for (const px of [x - away, x + away]) if (!relief.isSolid(px, y + 7) || relief.isSolid(px, y - 7)) return 1 - smooth(16, 30, away);
  }
  return 0;
}

const brokenAt = (wx: number, wy: number, width: number, height: number) => stoneAt(wx + noise(wx / 9, wy / 9, 73) * 6, wy + noise(wx / 9, wy / 9, 74) * 5, width, height, 75);

/**
 * Wie viel Licht ein Stein am Rand eines langen, flachen Bodens fängt, 0 bis 1. Jeder liegt anders da, manche gar nicht im
 * Licht, und in den Fugen ist es dunkel. Sonst sähe der Boden aus wie mit dem Lineal gezogen.
 */
export function glintAt(wx: number, wy: number, { tone, seam } = brokenAt(wx, wy, BLOCKS.rock.width, BLOCKS.rock.height)): number {
  // In der Mitte des Steins am hellsten, zu den Fugen hin fällt er ab.
  return smooth(1, 4.5, seam) * smooth(0.14, 0.62, 0.5 + tone * 0.62 + (noise(wx / 19, wy / 40, 85) - 0.5) * 0.8 + (noise(wx / 3, wy / 5, 88) - 0.5) * 0.3);
}

/** Die Kachel an einem Bildpunkt, mit ausgefransten Grenzen: Man ahnt die Felder, sieht sie aber nicht. */
export function frayedTileAt(relief: Ground, x: number, y: number): string | null {
  const id = relief.tileAt(x, y);
  if (isAmongEqual(relief, x, y, id)) return id;
  const [wx, wy] = [x + relief.frame.left, y + relief.frame.top];
  const fray = (seed: number) => (noise(wx / 10, wy / 10, seed) - 0.5) * 18 + (noise(wx / 4, wy / 4, seed + 20) - 0.5) * 6;
  return relief.tileAt(x + fray(71), y + fray(72)) ?? relief.tileAt(x, y + 3);
}

/** Gewachsener Fels an einem Bildpunkt, ohne Wasser und Salz. null, wo keiner ist. */
export function stoneSurface(relief: Ground, x: number, y: number, stones: Stones): Surface | null {
  if (!relief.isSolid(x, y) || (relief.tileAt(x, y) === null && isPlank(relief, x, y))) return null;
  const { frame } = relief;
  const wx = x + frame.left;
  const wy = y + frame.top;
  let id = frayedTileAt(relief, x, y);
  id ??= "rock";
  if (isCoral(id) && relief.depth(x, y) > 8 + noise(wx / 5, wy / 5, 70) * 8) id = "limestone";
  const kind = isCoral(id) ? "coral" : id === "limestone" || id === BRITTLE ? "limestone" : "rock";
  const { width, height } = BLOCKS[kind];
  const depth = relief.depth(x, y);
  const normal = relief.normal(x, y);
  const [ox, oy] = [x + normal.x * (depth + 4), y + normal.y * (depth + 4)];
  const facing = clamp(-normal.x * 0.55 - normal.y * 0.85);
  const sun = relief.sunAt(ox, oy) * Math.exp(-Math.max(0, relief.submerged(x, y)) / 210);
  const open = relief.lightAt(ox, oy);
  // Tief im Fels sieht man keine Brocken mehr, nur noch Schichten.
  const stone =
    depth < 30 ? brokenAt(wx, wy, width, height) : { tone: 0, seam: 9, slant: 0 };
  const surface = Math.exp(-depth / (id === "rock" ? 8 : 12));

  let level = 0.13 + surface * (0.1 + 0.2 * open + 0.52 * facing * sun);
  level += stone.tone * (0.09 * (1 - smooth(16, 26, depth)) + 0.24 * surface) - stone.slant * 0.1 * surface;
  if (stone.seam < 1.1) level -= 0.05 * (1 - smooth(16, 30, depth)) + 0.14 * surface;
  if (depth < 1.6) level += facing > 0.35 ? 0.16 * (0.35 + sun) : -0.05;
  // Stufen und Absprungkanten haben immer eine helle Lippe und darunter eine dunkle Kehle: Eine von beiden sieht man bei
  // jedem Licht. Wo es lange eben dahingeht, fängt nur mancher Stein Licht.
  const isTop = depth < 2.7 && !relief.isSolid(x, y - 1 - Math.round(depth - 1)) && normal.y < -0.35;
  const brink = isTop ? brinkAt(relief, x, y) : 0;
  const glint = isTop && brink < 1 ? glintAt(wx, wy, stone) : 0;
  const tread = Math.max(brink, 0.7 * glint);
  const isTread = tread > 0.12;
  // Ein Stein, der weiter heraussteht, fängt Licht bis auf die Vorderseite.
  const lip = brink < 0.5 && glint > 0.75 && stone.tone > 0.12 ? 2.6 : 1.6;
  if (isTread && depth < lip) level = Math.max(level, 0.36 + 0.5 * tread + (0.26 * noise(wx / 6, wy / 9, 84) + 0.1 * open + 0.08 * sun) * tread);
  else if (isTread) level = Math.min(level, 0.02 + 0.3 * (1 - tread));
  if (id === "rock" && depth > INNER) level += strataAt(wx, wy, innerAt(depth));
  if (id === BRITTLE && !isTread) level = Math.max(level, 0.4 + 0.2 * open) + brittleAt(wx, wy);
  if (isCoral(id)) level += 0.08 + 0.16 * surface * Math.sin(noise(wx / 7, wy / 7, 78) * 22);
  // Ein gesetzter Riffblock bleibt auch unter Wasser tot, sonst sieht er aus wie Koralle, die niemand abbauen kann.
  const color = pick(id === "dead-coral" ? DEAD_CORAL : ((id === BRITTLE && stones.brittle) || stones[kind]), level, x, y, depth > 12 ? 0.08 : 0.32);
  const isThroat = isTread && depth >= lip;
  return { color: isThroat ? mix(color, INK, 0.7 * tread) : color, id, depth, facing, sun, isTread };
}

/** Salz über dem alten Meer: Wo das Wasser gestanden ist, bleibt eine weiße Kante. `above` zählt ab der Wasserlinie nach oben. */
export function saltAbove(color: Color, { depth }: Surface, wx: number, wy: number, above: number): Color {
  const height = above + (noise(wx / 5, 0, 79) - 0.5) * 3;
  if (height > 3 && height < 8 && depth < 4 && noise(wx / 6, wy / 1.5, 83) > 0.42) return mix(color, FOAM, 0.7 * (1 - depth / 4));
  // Nur am Rand: Tief im Fels wäre das eine gerade Linie quer durch den Hügel.
  return height <= 3 ? mix(color, ROCK[1] ?? 0, 0.45 * (1 - smooth(5, 12, depth))) : color;
}

/** Fels unter Wasser: Farbe nach Tiefe, oben spielt Licht darauf. */
export function underWater(relief: Ground, x: number, y: number, { color, id, depth, facing, sun, isTread }: Surface, down = relief.submerged(x, y)): Color {
  const wx = x + relief.frame.left;
  const wy = y + relief.frame.top;
  const sunken = sink(color, x, y, relief, isTread ? -0.6 : id === "rock" ? -0.2 * innerAt(depth) : -0.06, down);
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
