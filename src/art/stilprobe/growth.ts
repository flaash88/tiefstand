import { TILE_SIZE } from "../../contracts";
import { ALGAE, CORAL, INK, LIME, TURF, WATER } from "./palette";
import { type Canvas, type Color, clamp, hash, noise, pick, type Ramp } from "./pixels";
import type { Ground, Relief } from "./relief";
import { isCoral, sink } from "./terrain";

interface Strand {
  readonly x: number;
  readonly y: number;
  readonly length: number;
  readonly seed: number;
  readonly ramp: Ramp;
  /** Wie stark das Licht die Farbe hebt. */
  readonly bright: number;
  readonly leaf: number;
}

/** Ein Trieb, der in der Strömung steht. */
export function strand(canvas: Canvas, relief: Ground, { x, y, length, seed, ramp, bright, leaf }: Strand): void {
  for (let i = 0; i < length; i++) {
    const up = i / length;
    const sway = Math.sin(i / 7 + seed) * 2.2 * up + up * up * 3.5;
    const px = Math.round(x + sway);
    const py = y - i;
    if (relief.isSolid(px, py)) return;
    const level = bright * (0.25 + 0.65 * up) * (0.45 + 0.75 * relief.lightAt(px, py));
    const color = sink(pick(ramp, level, px, py), px, py, relief);
    canvas.set(px, py, color);
    if (leaf > 0 && i > 2 && (i + (seed & 3)) % 4 === 0) {
      const side = (i >> 2) % 2 === 0 ? 1 : -1;
      const reach = Math.max(1, Math.round(leaf * (1.1 - up)));
      const blade = sink(pick(ramp, level + 0.16, px, py), px, py, relief);
      for (let d = 1; d <= reach; d++) canvas.set(px + side * d, py - (d >> 1), d === reach ? color : blade);
    }
  }
}

/** Oberste feste Zeile unter einem Punkt, damit nichts schwebt. */
export function floorBelow(relief: Ground, x: number, y: number, reach = 12): number | null {
  for (let dy = -4; dy < reach; dy++) if (relief.isSolid(x, y + dy) && !relief.isSolid(x, y + dy - 1)) return y + dy;
  return null;
}

/** Hoher Tang hinter dem Riff, nur Umriss: zum Ansehen, nicht zum Ernten. */
export function paintFarKelp(canvas: Canvas, relief: Relief): void {
  for (const { id, x, y, column, row } of relief.tiles()) {
    if (relief.lightAt(x + 8, y - 20) < 0.4) continue;
    if (id !== "limestone" && id !== "rock" && id !== "coral") continue;
    if (relief.tile(column, row - 1) !== null || y < relief.seaLevel + 40) continue;
    for (let i = 0; i < 3; i++) {
      const chance = hash(column * 3 + i, row, 101);
      if (chance > 0.42) continue;
      const length = 26 + hash(column, i, 102) * 46;
      const [px, seed] = [x + i * 5 + 3, column * 5 + i];
      for (let s = 0; s < length; s++) {
        const up = s / length;
        const sx = Math.round(px + Math.sin(s / 11 + seed) * 3.2 * up + up * 6);
        if (y - s < relief.seaLevel + 9) break;
        const width = s % 6 < 3 ? 2 : 1;
        for (let w = 0; w < width; w++) canvas.wash(sx + (s % 12 < 6 ? w : -w), y - s, WATER[2] ?? 0, 0.6 * (1 - up * 0.4));
      }
    }
  }
}

/** Erntbare Algen: hell und dicht, damit man sie vom Tang dahinter unterscheidet. */
export function paintAlgae(canvas: Canvas, relief: Ground): void {
  for (const { id, x, y, column, row } of relief.tiles()) {
    if (id !== "algae") continue;
    // Zwei Felder übereinander sind eine lange Pflanze, nicht zwei kurze.
    const stacked = relief.tile(column, row - 1) === "algae";
    const grounded = relief.tile(column, row + 1) !== "algae";
    if (!grounded) continue;
    const floor = y + TILE_SIZE;
    for (let i = 0; i < 6; i++) {
      const px = x + 2 + i * 2.4 + hash(column, i, 111);
      const length = (stacked ? 27 : 13) + hash(column, i, 112) * 6;
      const ground = floorBelow(relief, px, floor) ?? floor;
      strand(canvas, relief, { x: px, y: ground - 1, length, seed: i * 2 + column, ramp: ALGAE, bright: 1.25, leaf: i % 2 ? 3 : 2 });
    }
  }
}

function branch(canvas: Canvas, relief: Ground, ramp: Ramp, x: number, y: number, angle: number, length: number, seed: number): void {
  // Weltkoordinaten: So rundet jeder Block, in den der Ast hineinragt, an derselben Stelle.
  const { left, top } = relief.frame;
  let [wx, wy, turn] = [x + left, y + top, angle];
  let [px, py] = [x, y];
  for (let i = 0; i < length; i++) {
    wx += Math.cos(turn);
    wy += Math.sin(turn);
    [px, py] = [wx - left, wy - top];
    turn += (hash(seed, i, 121) - 0.5) * 0.5;
    const level = 0.42 + 0.5 * (i / length) * (0.4 + relief.lightAt(px, py));
    canvas.set(px, py, sink(pick(ramp, level, px, py), px, py, relief, -0.06));
    canvas.set(px + 1, py, sink(pick(ramp, level - 0.2, px, py), px, py, relief, -0.06));
    if (i > 2 && i % 4 === 3 && length > 5) branch(canvas, relief, ramp, px, py, turn + (hash(seed, i, 122) > 0.5 ? 0.8 : -0.8), length * 0.5, seed + i);
  }
  canvas.set(px, py - 1, sink(ramp[5] ?? 0, px, py, relief));
}

/** Aus jedem Korallenfeld wächst etwas ins Freie. */
export function paintCorals(canvas: Canvas, relief: Ground, rampOf: (column: number, row: number) => Ramp = () => CORAL): void {
  for (const { id, x, y, column, row } of relief.tiles()) {
    if (!isCoral(id)) continue;
    const ramp = rampOf(column, row);
    if (relief.tile(column, row - 1) === null || relief.tile(column, row - 1) === "algae") {
      for (let i = 0; i < 4; i++) {
        const px = x + 2 + i * 4;
        const ground = floorBelow(relief, px, y) ?? y;
        branch(canvas, relief, ramp, px, ground, -Math.PI / 2 + (i - 1.5) * 0.24, 7 + hash(column, i, 131) * 7, column * 9 + i);
      }
    }
    for (const side of [-1, 1]) {
      if (relief.tile(column + side, row) !== null) continue;
      const px = side < 0 ? x : x + TILE_SIZE - 1;
      for (let i = 0; i < 2; i++) branch(canvas, relief, ramp, px, y + 5 + i * 6, side < 0 ? Math.PI + 0.35 : -0.35, 5 + i * 2, column * 7 + i + side);
    }
  }
}

/** Ab hier zählt der Zufall in der Höhe, seit der Stilprobe. */
export const GRAIN_TOP = 48;

/** Alle Kanten, an denen etwas wachsen kann. */
export function eachEdge(canvas: Canvas, relief: Ground, paint: (x: number, y: number) => void): void {
  for (let x = -relief.reach; x < canvas.width + relief.reach; x++) {
    for (let y = -relief.reach; y < canvas.height + relief.reach; y++) {
      if (relief.isSolid(x, y) && !(relief.isSolid(x, y - 1) && relief.isSolid(x, y + 1))) paint(x, y);
    }
  }
}

/** Kleinkram auf jeder Trittfläche: Seegras, Röhren, Muscheln. Niedrig und gedämpft, denn nur Erntbares leuchtet grün. */
export function turfAt(canvas: Canvas, relief: Ground, x: number, y: number): void {
  const wx = x + relief.frame.left;
  const line = y + relief.frame.top - GRAIN_TOP;
  const light = relief.lightAt(x, y - 3);
  if (!relief.isSolid(x, y - 1)) {
    const patch = hash(Math.floor(wx / 13), line >> 4, 141);
    const chance = hash(wx, line >> 3, 142);
    if (chance < 0.2 + patch * 0.62 * clamp(light * 1.6)) {
      const length = 1 + hash(wx, line >> 3, 143) * (1.5 + patch * 2.5) * clamp(light * 1.7, 0.3, 1);
      strand(canvas, relief, { x, y: y - 1, length, seed: wx * 0.3, ramp: TURF, bright: 1.1, leaf: 0 });
    } else if (chance > 0.991) {
      paintShell(canvas, x, y, LIME, (color) => sink(color, x, y, relief));
    } else if (chance > 0.95 && light > 0.35) {
      for (let i = 0; i < 3; i++) {
        const height = 3 + i * 2;
        for (let h = 0; h < height; h++) {
          canvas.set(x + i * 2, y - h, sink(pick(CORAL, 0.35 + (0.5 * h) / height, x, y), x, y, relief));
        }
        canvas.set(x + i * 2, y - height, sink(INK, x, y, relief, 0.1));
      }
    }
  }
  if (!relief.isSolid(x, y + 1) && hash(wx, line >> 4, 144) < 0.16) {
    const length = 2 + hash(wx, line, 145) * 9;
    for (let i = 1; i < length; i++) {
      const px = x + Math.round(Math.sin(i / 4 + wx));
      if (relief.isSolid(px, y + i)) break;
      canvas.set(px, y + i, sink(pick(ALGAE, 0.12 + light * 0.5, px, y), px, y, relief, 0.1));
    }
  }
}

function paintTurf(canvas: Canvas, relief: Relief): void {
  eachEdge(canvas, relief, (x, y) => {
    if (y > relief.seaLevel) turfAt(canvas, relief, x, y);
  });
}

export function paintShell(canvas: Canvas, x: number, y: number, ramp: Ramp, tint: (color: Color) => Color): void {
  canvas.sprite(x - 2, y - 3, [".ll..", "lmml.", "dmmdd"], { l: tint(ramp[6] ?? 0), m: tint(ramp[4] ?? 0), d: tint(ramp[2] ?? 0) });
}

/** Trockenes Gras auf dem Fels über Wasser, gebleicht vom Salz. */
export function grassAt(canvas: Canvas, relief: Ground, x: number, y: number, ramp: Ramp = LIME): void {
  const wx = x + relief.frame.left;
  const patch = noise(wx / 9, 0, 161);
  if (patch < 0.5 || hash(wx, 0, 162) > 0.62 || y >= relief.shoreLine - 8) return;
  if (relief.isSolid(x, y - 1) || relief.tileAt(x, y + 5) !== "rock") return;
  const length = 2 + hash(wx, 1, 162) * 9 * (patch - 0.25);
  for (let i = 1; i <= length; i++) canvas.set(x + Math.round((i / 5) ** 1.6), y - i, pick(ramp, 0.35 + (0.5 * i) / length, x, y));
}

export function paintDryGrass(canvas: Canvas, relief: Ground, ramp: Ramp = LIME): void {
  eachEdge(canvas, relief, (x, y) => grassAt(canvas, relief, x, y, ramp));
}

export function paintGrowth(canvas: Canvas, relief: Relief): void {
  paintDryGrass(canvas, relief);
  paintTurf(canvas, relief);
  paintCorals(canvas, relief);
  paintAlgae(canvas, relief);
}

/** Eine Mutter mit drei Jungen. Mitte in Feldern, Größe in Bildpunkten. */
export const JELLYFISH = [[44.2, 21.7, 3], [51.6, 21.2, 9], [53.4, 21.9, 4], [50.1, 22.1, 3]] as const;

/** Quallen in der Höhle. Sie sind das einzige Licht dort unten und tun nichts. */
export function paintJellyfish(canvas: Canvas, relief: Relief): void {
  for (const [column, row, size] of JELLYFISH) {
    const x = Math.round(column * TILE_SIZE - relief.frame.left);
    jellyfishAt(canvas, x, Math.round(row * TILE_SIZE - relief.frame.top), size, column * 10, 0, (px, py) => relief.isSolid(px, py));
  }
}

/** `phase` läuft einmal im Kreis und bewegt Saum und Fäden. */
export function jellyfishAt(canvas: Canvas, x: number, y: number, size: number, seed: number, phase: number, isSolid: (x: number, y: number) => boolean): void {
  const radius = size * 5;
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const near = 1 - Math.hypot(dx, dy) / radius;
      if (near > 0) canvas.wash(x + dx, y + dy, 0x4fc3b0, near * near * (isSolid(x + dx, y + dy) ? 0.3 : 0.55));
    }
  }
  for (let dx = -size + 1; dx < size; dx += 2) {
    const length = size * 1.3 + hash(seed, dx, 151) * size;
    for (let i = 1; i < length; i++) canvas.wash(x + dx + Math.round(Math.sin(i / 2.5 + dx - phase * 2 * Math.PI)), y + i, 0xa6ecd2, 0.9 - i / length);
  }
  const crown = 1 - size;
  for (let dy = crown; dy <= 1; dy++) {
    const half = Math.max(Math.ceil(size * 0.45), Math.round(Math.sqrt(size * size - dy * dy) * 1.05));
    for (let dx = -half; dx <= half; dx++) {
      // Der Saum schlägt Wellen.
      if (dy === 1 && (dx + 40 + Math.round(phase * 4)) % 4 < 2) continue;
      const isRim = dy === crown || Math.abs(dx) === half;
      const isShine = size > 4 && dy < crown / 2 && dx < 0 && dx > -half * 0.7;
      canvas.set(x + dx, y + dy, isRim ? 0xc9f6df : isShine ? 0xa6ecd2 : 0x62cdb8);
    }
  }
}
