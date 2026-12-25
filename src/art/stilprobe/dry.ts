/** Das Riff nach dem Absenken: was unter Wasser verborgen war, und was das Wasser zurückgelassen hat. */
import { TILE_SIZE, type Vec2 } from "../../contracts";
import { halfWidth, type Needle, NEEDLES } from "./backdrop";
import { eachEdge, floorBelow, GRAIN_TOP, JELLYFISH, paintCorals, paintDryGrass, paintShell } from "./growth";
import { CORAL, DEAD_CORAL, DRY_LIME, DRY_ROCK, DRY_SKY, FOAM, HAZE, INK, LIME, STRAW, SUN, TURF, WATER } from "./palette";
import { type Canvas, clamp, clouds, dither, hash, mix, noise, pick, smooth } from "./pixels";
import type { Ground, Relief, Tide } from "./relief";
import { isDripstone, stoneAt, stoneSurface, type Surface } from "./terrain";

/** Pegel aus `lowersToY` der Riffschleuse. Er liegt unter dem Bild. Die Sonne steht jetzt tiefer. */
export const DRY_TIDE: Tide = { surfaceY: 31, sunSlope: 1.6 };
/** Der Restsee im Bild. Größe und Pegel wie in der Simulation, das prüft ein Test. */
export const POOL = { left: 23, right: 26, top: 23, bottom: 24 };

/** Bildzeile, an der das gesunkene Meer den Himmel trifft. */
const HORIZON = 246;
export const LOW_SUN = { x: 148, y: 158, radius: 15 };
const SALT = 0xf6efda;

const isInPool = (column: number, row: number) => column >= POOL.left && column <= POOL.right && row >= POOL.top && row <= POOL.bottom;
const touchesPool = (column: number, row: number) => isInPool(column - 1, row) || isInPool(column, row - 1);

/** Bildpunkte, die der Restsee bedeckt, samt Rand für den gerundeten Fels. */
function poolBox(relief: Relief) {
  const { x: left, y: bottom } = relief.place(POOL.left, POOL.bottom);
  const surface = relief.place(POOL.left, POOL.top).y - TILE_SIZE + 2;
  return { left: left - 6, right: relief.place(POOL.right + 1, POOL.bottom).x + 6, surface, bottom: bottom + 6 };
}

/** Was unter dem Restsee liegt, ist nie trockengefallen: kein Salz, kein Stroh. */
function isSunken(relief: Relief, x: number, y: number): boolean {
  const { left, right, surface, bottom } = poolBox(relief);
  return x >= left && x < right && y > surface + 1 && y < bottom + 12;
}

/** Salz liegt in wenigen festen Stufen auf, sonst sieht es aufgesprüht aus. */
const salted = (color: number, amount: number, x: number, y: number) => mix(color, SALT, Math.floor(clamp(amount) * 4 + 0.25 + dither(x, y) * 0.5) / 4);

export function paintDrySky(canvas: Canvas, hasSun = true): void {
  canvas.each((x, y) => {
    const banks = clouds(x / 105, y / 17, 401) - 0.5;
    if (y < HORIZON) {
      const toSun = Math.hypot((x - LOW_SUN.x) / 1.8, y - LOW_SUN.y);
      const level = 0.04 + 0.62 * Math.max(0, y / HORIZON) ** 0.8 + 0.42 * Math.exp(-toSun / 58) + banks * 0.3 - 0.12 * smooth(300, 600, x);
      canvas.set(x, y, hasSun && Math.hypot(x - LOW_SUN.x, y - LOW_SUN.y) < LOW_SUN.radius ? SUN : pick(DRY_SKY, level, x, y, 0.2));
      return;
    }
    // Weit draußen liegt das Meer, jetzt tief unten.
    const down = y - HORIZON;
    const swell = noise(x / (9 + down), down * 0.8, 402);
    const glitter = Math.exp(-(((x - LOW_SUN.x) / (12 + down * 0.7)) ** 2));
    const sea = pick(WATER, 0.86 - down * 0.011 + (swell - 0.5) * 0.14, x, y, 0.4);
    const color = down % 2 === 0 && noise(x / 5, down * 5.3, 403) < glitter * 0.62 ? SUN : mix(sea, HAZE, 0.62 * Math.exp(-down / 26) + 0.2);
    canvas.set(x, y, color);
    // Davor liegt trockener Meeresboden mit Rinnen, in denen noch Wasser glänzt.
    const shore = HORIZON + 20 + Math.round(clouds(x / 40, 1, 404) * 14);
    if (y < shore) return;
    const ripple = noise(x / 26, (y - shore) / 2.6, 405);
    const mud = pick(DRY_ROCK, 0.62 - (y - shore) * 0.004 + (ripple - 0.5) * 0.24, x, y, 0.3);
    canvas.set(x, y, ripple > 0.76 ? mix(WATER[7] ?? 0, HAZE, 0.4) : mix(mud, HAZE, 0.42 * Math.exp(-(y - shore) / 40)));
  });
}

/** Die Felsnadeln stehen jetzt in voller Höhe da. Quer über alle läuft die alte Wasserlinie. */
export function paintTowers(canvas: Canvas, { shoreLine }: { readonly shoreLine: number }, needles: readonly Needle[] = NEEDLES): void {
  for (const needle of needles) {
    const { x: center, top, distance } = needle;
    const foot = HORIZON + 6 + Math.round((1 - distance) * 34);
    for (let y = top; y < foot; y++) {
      const [left, right] = [halfWidth(needle, y, 0), halfWidth(needle, y, 1)];
      const isBare = y >= shoreLine;
      for (let x = Math.round(center - left); x <= center + right; x++) {
        const crack = (noise(x / 5, y / 13, 415) - 0.5) * 0.3;
        const facing = ((x - center) / (left + right + 1)) * (center < LOW_SUN.x ? 1 : -1) + crack;
        const lit = facing > 0.24 ? 0.42 : facing > -0.12 ? 0.06 : -0.28;
        const layer = noise(x / 23, y / 5 + center, 411);
        const shade = clamp(0.36 + lit + (layer - 0.5) * 0.34);
        const stone = isBare ? mix(0x4a3b40, 0xa98566, shade) : mix(0x5d666b, 0xb3ab95, shade);
        const back = pick(DRY_SKY, 0.2 + (0.62 * Math.max(0, y)) / HORIZON, x, y, 0.3);
        const veil = distance * 0.78 + 0.5 * smooth(HORIZON - 70, foot, y) * (1.1 - distance);
        canvas.set(x, y, mix(stone, back, clamp(veil)));
        const crust = y - shoreLine + (noise(x / 4, center, 412) - 0.5) * 4;
        const isOlder = Math.abs(crust - 9) < 0.6 && hash(x, center, 416) > 0.4;
        if ((crust > -1.5 && crust < 1 && hash(x, center, 417) > 0.08) || isOlder) canvas.set(x, y, mix(SALT, back, distance * 0.7));
        // Darunter Salzfahnen, wo das Wasser abgelaufen ist.
        else if (crust > 0 && crust < 46 * noise(x / 2.2, center, 413) ** 2) canvas.wash(x, y, SALT, 0.42 * (1 - distance));
      }
    }
  }
  canvas.each((x, y) => {
    const low = smooth(HORIZON - 58, HORIZON + 4, y) * (1 - smooth(HORIZON + 8, HORIZON + 40, y) * 0.6);
    const wisps = smooth(0.42, 0.78, clouds(x / 82 + 5, y / 9, 414));
    canvas.wash(x, y, HAZE, low * (0.22 + wisps * 0.6) + wisps * 0.1 * smooth(30, 120, y));
  });
}

/** Der Hang hinter den Stufen, im Schatten. Vor ihm läuft man, darum ist er matt und ohne helle Trittkanten. */
export function paintBackSlope(canvas: Canvas, relief: Relief): void {
  const { frame } = relief;
  const topOf = (x: number) => {
    for (let y = 40; y < canvas.height; y++) if (relief.isSolid(x, y)) return y;
    return canvas.height;
  };
  const tops = Array.from({ length: canvas.width + 90 }, (_, x) => topOf(x));
  for (let x = 0; x < canvas.width; x++) {
    const ahead = tops.slice(x + 22, x + 78);
    const wx = x + frame.left;
    // Über die alte Wasserlinie ragt nichts, was vorher nicht da war.
    const crag = noise(wx / 17, 0, 421) * 17 + noise(wx / 5, 0, 422) * 6 + noise(wx / 2, 0, 423) * 2;
    const mean = ahead.reduce((sum, y) => sum + y, 0) / ahead.length;
    const top = Math.round(Math.max(mean - 4, relief.shoreLine + 24) - crag + 9 + Math.max(0, x - 612) * 5);
    for (let y = top; y < canvas.height; y++) {
      const stone = stoneAt(wx + noise(wx / 9, y / 9, 424) * 6, y + frame.top, 23, 13, 425);
      const down = y - top;
      const level = 0.31 + stone.tone * 0.16 - stone.slant * 0.05 - (stone.seam < 1.2 ? 0.03 : 0) - 0.1 * smooth(0, 70, down);
      // Ferne: Der Hang liegt ein Stück hinter der Welt und bekommt etwas Dunst ab.
      canvas.set(x, y, mix(pick(DRY_ROCK, level, x, y, 0.25), 0x8f8a86, 0.46 * (1 - 0.6 * smooth(0, 110, down))));
    }
  }
}

/** Wie deckend die Rückwand ist. Zur alten Wasserlinie hin blendet sie aus, sonst endet sie neben dem Fels an einer geraden Kante. */
export function insideDryCave(relief: Ground, x: number, y: number): number {
  return (1 - smooth(0.42, 0.85, relief.lightAt(x, y))) * smooth(relief.shoreLine + 40, relief.shoreLine + 140, y);
}

/** `least`: So deckend ist die Rückwand mindestens, auch wo noch viel Licht hinkommt. */
export function dryCaveWallAt(canvas: Canvas, relief: Ground, x: number, y: number, least = 0): void {
  const { frame } = relief;
  const light = relief.lightAt(x, y);
  const inside = Math.max(least, insideDryCave(relief, x, y));
  if (inside <= 0) return;
  const stone = stoneAt(x + frame.left, y + frame.top + 40, 25, 15, 91);
  // Hinten verschwinden die Fugen: Eine glatte, kühle Wand liest sich als Tiefe, Brocken lesen sich als Fels.
  const near = 0.35 + 0.65 * smooth(0.12, 0.45, light);
  const level = 0.2 + light * 0.34 + near * (stone.tone * 0.09 - (stone.seam < 1.3 ? 0.04 : 0));
  const wall = mix(pick(DRY_ROCK, level, x, y, 0.2), mix(0x272b30, 0x7d7672, light * 0.95), 0.75);
  canvas.wash(x, y, inside > 0.5 && isDripstone(relief, x, y, 1) ? mix(wall, 0x1b1d22, 0.45) : wall, inside);
}

export function paintDryCave(canvas: Canvas, relief: Relief): void {
  canvas.each((x, y) => {
    if (y >= relief.shoreLine + 40 && !relief.isSolid(x, y)) dryCaveWallAt(canvas, relief, x, y);
  });
}

/** Kruste an der alten Wasserlinie, darunter Salz in Fahnen. */
export function saltBelow(relief: Ground, x: number, y: number, { color, depth, facing, sun }: Surface, isBare = true): number {
  const wx = x + relief.frame.left;
  const wy = y + relief.frame.top;
  const below = y - relief.shoreLine + (noise(wx / 5, 0, 79) - 0.5) * 4;
  if (depth > 12) return color;
  // Dieselbe Linie wie an den Nadeln: harte Kruste, darunter eine ältere, dünnere.
  const reach = 7 + noise(wx / 3, wy / 2, 434) * 5;
  const isCrust = below > -1.2 && below < 1 - depth * 0.08 && depth < reach && hash(wx, wy, 436) > 0.03 * depth;
  const isOlder = Math.abs(below - 9) < 0.6 && depth < reach - 2 && hash(wx, 0, 435) > 0.3;
  if (isCrust || isOlder) return mix(color, SALT, (isCrust ? 1 : 0.75) - depth * 0.04);
  if (below < 2 || depth >= 12 || !isBare) return color;
  // Salz sammelt sich auf allem, was nach oben zeigt, und läuft in Fahnen an den Wänden herunter.
  const streak = noise(wx / 2.4, wy / 40, 431);
  const crust = smooth(0.46, 0.7, noise(wx / 7, wy / 5, 432)) * smooth(0.35, 0.8, facing) * (1 - depth / 5);
  const run = below < 60 * streak ? 0.5 * smooth(0.5, 0.8, streak) * (1 - depth / 12) : 0;
  const open = smooth(0.12, 0.6, relief.lightAt(x, y - 3));
  const crusted = salted(color, Math.max(crust * (0.45 + 0.4 * sun), run) * open, x, y);
  const barnacle = hash(wx >> 1, wy >> 1, 433);
  return barnacle > 0.972 && sun > 0.4 && depth > 1.5 && depth < 8 && facing < 0.7 ? mix(crusted, SALT, 0.55) : crusted;
}

export function paintDryTerrain(canvas: Canvas, relief: Relief): void {
  const { frame } = relief;
  canvas.each((x, y) => {
    const [column, row] = [Math.floor((x + frame.left) / TILE_SIZE), Math.floor((y + frame.top) / TILE_SIZE)];
    // Tief im Fels fallen einzelne Kalkflecken zu sehr auf, dort bleibt alles dunkel.
    const isDeep = relief.depth(x, y) > 15;
    const surface = stoneSurface(relief, x, y, { rock: DRY_ROCK, limestone: isDeep ? DRY_ROCK : isSunken(relief, x, y) ? LIME : DRY_LIME, coral: isDeep ? DRY_ROCK : touchesPool(column, row) ? CORAL : DEAD_CORAL });
    if (surface) canvas.set(x, y, saltBelow(relief, x, y, surface, !isSunken(relief, x, y)));
  });
}

/** Algen sind umgefallen und strohig, Korallen ausgebleicht. Nur was im Restsee steht, lebt. */
export function paintDryGrowth(canvas: Canvas, relief: Relief, feet: Vec2): void {
  paintDryGrass(canvas, relief, STRAW);
  paintStubble(canvas, relief);
  paintCorals(canvas, relief, (column, row) => (touchesPool(column, row) ? CORAL : DEAD_CORAL));
  // Um die Füße bleibt es frei, sonst verliert sich die Lichtkante im Stroh.
  paintStraw(canvas, relief, "algae", (x, y) => Math.hypot(x - feet.x, y - feet.y) < 10);
}

/** Umgefallene Algen. */
export function paintStraw(canvas: Canvas, relief: Ground, plant = "dry-algae", isKeptFree: (x: number, y: number) => boolean = () => false): void {
  for (const { id, x, y, column, row } of relief.tiles()) {
    if (id !== plant) continue;
    if (relief.tile(column, row + 1) === plant) {
      // Wo Algen übereinander wuchsen, stehen noch ein paar Halme.
      for (let i = 0; i < 4; i++) {
        const px = x + 3 + i * 3 + hash(column, i, 445) * 2;
        for (let s = 0; s < 10 + hash(column, i, 446) * 9; s++) {
          const [sx, sy] = [Math.round(px + (s / 12) ** 2 * (i % 2 ? 2 : -2)), y + TILE_SIZE + 3 - s];
          if (!relief.isSolid(sx, sy)) canvas.set(sx, sy, pick(STRAW, 0.3 + s * 0.03, sx, sy));
        }
      }
      continue;
    }
    // Ist der Boden darunter abgebaut, hält das Stroh nichts mehr.
    if (!relief.isSolid(x + TILE_SIZE / 2, y + TILE_SIZE + 4)) continue;
    for (let i = 0; i < 7; i++) {
      const px = x + 1 + i * 2.2;
      const ground = (floorBelow(relief, px, y + TILE_SIZE) ?? y + TILE_SIZE) - 1;
      const length = 7 + hash(column, i, 441) * 7;
      const lean = hash(column, i, 442) > 0.35 ? 1 : -1;
      const height = 3 + hash(column, i, 443) * 6;
      for (let s = 0; s < length; s++) {
        const along = s / length;
        const [sx, sy] = [Math.round(px + lean * along * along * length * 0.8), Math.round(ground - Math.sin(along * 2.2) * height)];
        if (relief.isSolid(sx, sy)) break;
        if (isKeptFree(sx, sy)) continue;
        canvas.set(sx, sy, pick(STRAW, 0.3 + 0.6 * Math.sin(along * 2.7) + (hash(i, 0, 444) - 0.5) * 0.25, sx, sy));
      }
    }
  }
}

/** Was vom Seegras übrig ist: Stoppeln auf den Trittflächen, tote Fäden an den Kanten, dazu Muscheln. */
export function stubbleAt(canvas: Canvas, relief: Ground, x: number, y: number, isWet = false): void {
  const wx = x + relief.frame.left;
  const line = y + relief.frame.top - GRAIN_TOP;
  const light = relief.lightAt(x, y - 3);
  const grass = isWet ? TURF : STRAW;
  const isLedge = !relief.isSolid(x, y - 1) && !relief.isSolid(x, y - 4) && relief.isSolid(x - 2, y + 1) && relief.isSolid(x + 2, y + 1);
  if (isLedge) {
    const chance = hash(wx, line >> 3, 451);
    // Dieselben Muscheln wie unter Wasser, siehe `turfAt`.
    if (hash(wx, line >> 3, 142) > 0.991) paintShell(canvas, x, y, isWet ? LIME : DRY_LIME, (color) => mix(DRY_ROCK[1] ?? 0, color, 0.3 + 0.7 * smooth(0.1, 0.6, light)));
    else if (chance < 0.55 * noise(wx / 8, line >> 4, 452)) {
      const length = 1 + Math.round(hash(wx, line >> 3, 453) * 2);
      for (let i = 1; i <= length; i++) canvas.set(x, y - i, pick(grass, (isWet ? 0.5 : 0.12) + light * 0.5 + i * 0.05, x, y));
    }
  }
  if (!relief.isSolid(x, y + 1) && hash(wx, line >> 4, 454) < 0.7 * smooth(0.55, 0.75, noise(wx / 11, line >> 4, 456))) {
    const length = 2 + hash(wx, line, 455) ** 2 * 15;
    for (let i = 1; i < length; i++) {
      if (relief.isSolid(x, y + i)) break;
      canvas.set(x + (i > 6 ? 1 : 0), y + i, mix(pick(grass, 0.1 + light * 0.4, x, y), DRY_ROCK[2] ?? 0, 0.45));
    }
  }
}

function paintStubble(canvas: Canvas, relief: Relief): void {
  eachEdge(canvas, relief, (x, y) => {
    if (y >= relief.shoreLine + 6) stubbleAt(canvas, relief, x, y, isSunken(relief, x, y));
  });
}

/** Die Quallen von gestern, an denselben Stellen: matte, eingetrocknete Häute. Nur in der großen glimmt noch etwas. */
export function driedJellyfishAt(canvas: Canvas, x: number, ground: number, size: number, isSolid: (x: number, y: number) => boolean): void {
  const isLarge = size > 5;
  if (isLarge) {
    canvas.each((px, py) => {
      const near = 1 - Math.hypot((px - x) / 1.6, py - ground) / 24;
      if (near > 0) canvas.wash(px, py, 0x4fc3b0, near * near * (isSolid(px, py) ? 0.16 : 0.3));
    });
  }
  const half = Math.round(size * 1.5);
  const height = Math.max(2, Math.round(size * 0.55));
  for (let dx = -half; dx <= half; dx++) {
    const crown = Math.max(1, Math.round(height * Math.sqrt(1 - (dx / (half + 1)) ** 2) + (hash(dx, size, 491) - 0.5)));
    for (let up = 1; up <= crown; up++) canvas.set(x + dx, ground - up, up === crown ? 0xb4c4b6 : isLarge && Math.abs(dx) < 5 - up ? 0x5fae9f : dx % 3 === 0 ? 0x586a6a : 0x7b8d89);
  }
  // Die Fäden liegen flach daneben.
  for (let i = 1; i < size * 1.6; i++) if (i % 4 > 0) canvas.set(x + half + i, ground - 1, 0x7b8d89);
}

export function paintDriedJellyfish(canvas: Canvas, relief: Relief): void {
  for (const [column, row, size] of JELLYFISH) {
    const x = Math.round(column * TILE_SIZE - relief.frame.left);
    const ground = floorBelow(relief, x, Math.round(row * TILE_SIZE - relief.frame.top), 60);
    if (ground !== null) driedJellyfishAt(canvas, x, ground, size, (px, py) => relief.isSolid(px, py));
  }
}

/** Aus dem offenen Schott rinnt noch Wasser über den Stein in den Restsee. */
export function paintSeepage(canvas: Canvas, relief: Relief): void {
  const sluice = relief.placeOf("riffschleuse");
  const { right, surface } = poolBox(relief);
  for (let x = right - 12; x < sluice.x + 22; x++) {
    const ground = floorBelow(relief, x, sluice.y, 20);
    if (ground === null || ground > surface + 1) continue;
    const soaked = 2 + Math.round(noise(x / 4, 0, 462) * 2);
    for (let down = 0; down < soaked; down++) canvas.set(x, ground + down, mix(DRY_LIME[1] ?? 0, WATER[4] ?? 0, down === 0 ? 0.7 : 0.25));
    const gleam = noise(x / 2.5, 0, 461);
    if (gleam > 0.5) canvas.set(x, ground, gleam > 0.68 ? FOAM : (WATER[7] ?? 0));
  }
}

export function paintPool(canvas: Canvas, relief: Relief, amount: number): void {
  const { left, right, surface, bottom } = poolBox(relief);
  for (let x = left; x < right; x++) {
    for (let y = surface; y < bottom; y++) {
      if (relief.isSolid(x, y)) continue;
      const down = y - surface;
      canvas.wash(x, y, WATER[clamp(Math.round(6 - down / 8), 2, 6)] ?? 0, down < 2 ? amount * 1.5 : amount);
      if (down === 0) canvas.set(x, y, hash(x >> 2, 0, 471) > 0.25 ? FOAM : (WATER[8] ?? 0));
      else if (down < 6 && noise(x / 6, down * 0.9, 472) > 0.62) canvas.wash(x, y, WATER[8] ?? 0, 0.6);
    }
  }
}

/** Möwen sitzen auf dem gehobenen Schott und auf der Pegellatte. */
export function paintPerchedGulls(canvas: Canvas, relief: Relief): void {
  const colors = { w: SALT, g: 0x8b9294, i: INK, o: 0xc9722f };
  const sluice = relief.placeOf("riffschleuse");
  const gauge = relief.place(46, 10);
  for (const [x, y, isLeft] of [[sluice.x + 10, sluice.y - 82, true], [sluice.x - 4, sluice.y - 82, false], [gauge.x + 3, relief.shoreLine - 64, true]] as const) {
    const rows = isLeft ? [".ww.....", "oiw.....", ".wwggg..", "..wwgggi", "..wwww..", "...o.o.."] : [".....ww.", ".....wio", "..gggww.", "igggww..", "..wwww..", "..o.o..."];
    canvas.sprite(x, y - rows.length, rows, colors);
  }
  for (const [x, y] of [[250, 58], [263, 52], [214, 96]] as const) canvas.sprite(x, y, ["i...i", ".i.i.", "..i.."], { i: 0x5a5f66 });
}

/** Staub im tiefen Licht, vor allem am Eingang der Höhle. */
export function paintDust(canvas: Canvas, relief: Relief): void {
  canvas.each((x, y) => {
    if (relief.isSolid(x, y) || y < relief.shoreLine + 100) return;
    const beam = relief.sunAt(x, y) * smooth(150, 200, x);
    if (relief.isSolid(x, y - 60) || relief.isSolid(x, y - 30)) canvas.wash(x, y, HAZE, beam * 0.55);
  });
  for (let i = 0; i < 260; i++) {
    const x = Math.floor(hash(i, 1, 481) * canvas.width);
    const y = Math.floor(relief.shoreLine + hash(i, 2, 481) * (canvas.height - relief.shoreLine));
    if (!relief.isSolid(x, y)) canvas.wash(x, y, SALT, (0.1 + hash(i, 3, 481) * 0.5) * relief.sunAt(x, y));
  }
}
