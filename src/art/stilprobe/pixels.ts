import type { PixelImage } from "../../contracts";

export type Color = number;
/** Farbtreppe von dunkel nach hell. Statt weicher Verläufe wechselt Pixel-Art zwischen wenigen festen Stufen. */
export type Ramp = readonly Color[];

export const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
export const smooth = (from: number, to: number, value: number) => {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};

export function mix(a: Color, b: Color, amount: number): Color {
  const t = clamp(amount);
  const channel = (shift: number) => Math.round(((a >> shift) & 255) * (1 - t) + ((b >> shift) & 255) * t) << shift;
  return channel(16) | channel(8) | channel(0);
}

/** Zufall aus Koordinaten, 0 bis 1. Gleiche Stelle, gleicher Wert. */
export function hash(x: number, y: number, seed = 0): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  h = Math.imul(h ^ (h >>> 16), 1597334677);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

export function noise(x: number, y: number, seed = 0): number {
  const left = Math.floor(x);
  const top = Math.floor(y);
  const u = smooth(0, 1, x - left);
  const v = smooth(0, 1, y - top);
  const upper = hash(left, top, seed) * (1 - u) + hash(left + 1, top, seed) * u;
  const lower = hash(left, top + 1, seed) * (1 - u) + hash(left + 1, top + 1, seed) * u;
  return upper * (1 - v) + lower * v;
}

export const clouds = (x: number, y: number, seed = 0) =>
  noise(x, y, seed) * 0.55 + noise(x * 2.1, y * 2.1, seed + 1) * 0.3 + noise(x * 4.3, y * 4.3, seed + 2) * 0.15;

/** Festes 4×4-Raster, das den Übergang zwischen zwei Stufen auflöst. 0 bis 1. */
const DITHER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const dither = (x: number, y: number) => ((DITHER[(y & 3) * 4 + (x & 3)] ?? 0) + 0.5) / 16;

/** Stufe zu einer Helligkeit von 0 bis 1. `grain` legt fest, wie breit der gerasterte Übergang ist. */
export function pick(ramp: Ramp, level: number, x: number, y: number, grain = 0.5): Color {
  const step = clamp(level) * (ramp.length - 1) + (dither(x, y) - 0.5) * grain;
  return ramp[clamp(Math.round(step), 0, ramp.length - 1)] ?? 0;
}

/** Die Zeichenfläche. Koordinaten sind Bildpunkte des Spielbilds, außerhalb passiert nichts. */
export class Canvas {
  private readonly pixels: Uint32Array;

  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    this.pixels = new Uint32Array(width * height);
  }

  private indexOf(x: number, y: number): number {
    const column = Math.round(x);
    const row = Math.round(y);
    return column < 0 || row < 0 || column >= this.width || row >= this.height ? -1 : row * this.width + column;
  }

  get(x: number, y: number): Color {
    return this.pixels[this.indexOf(x, y)] ?? 0;
  }

  set(x: number, y: number, color: Color): void {
    const index = this.indexOf(x, y);
    if (index >= 0) this.pixels[index] = color;
  }

  /** Mischt in festen Stufen statt stufenlos, damit Nebel und Licht zu den Kacheln passen. */
  wash(x: number, y: number, color: Color, amount: number, steps = 20): void {
    const step = Math.floor(clamp(amount) * steps + 0.25 + dither(Math.round(x), Math.round(y)) * 0.5) / steps;
    if (step > 0) this.set(x, y, mix(this.get(x, y), color, step));
  }

  rect(x: number, y: number, width: number, height: number, color: Color): void {
    for (let dy = 0; dy < height; dy++) for (let dx = 0; dx < width; dx++) this.set(x + dx, y + dy, color);
  }

  line(x0: number, y0: number, x1: number, y1: number, color: Color, thickness = 1): void {
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    for (let i = 0; i <= steps; i++) {
      const x = Math.round(x0 + ((x1 - x0) * i) / steps - (thickness - 1) / 2);
      const y = Math.round(y0 + ((y1 - y0) * i) / steps - (thickness - 1) / 2);
      this.rect(x, y, thickness, thickness, color);
    }
  }

  /** Zeichnet ein Bild aus Buchstaben. Punkte bleiben durchsichtig. */
  sprite(left: number, top: number, rows: readonly string[], colors: Readonly<Record<string, Color>>): void {
    for (const [y, row] of rows.entries()) {
      for (const [x, sign] of [...row].entries()) {
        const color = colors[sign];
        if (color !== undefined) this.set(left + x, top + y, color);
      }
    }
  }

  each(paint: (x: number, y: number) => void): void {
    for (let y = 0; y < this.height; y++) for (let x = 0; x < this.width; x++) paint(x, y);
  }

  toImage(): PixelImage {
    const data = new Uint8ClampedArray(this.pixels.length * 4);
    for (const [i, color] of this.pixels.entries()) data.set([color >> 16, (color >> 8) & 255, color & 255, 255], i * 4);
    return { width: this.width, height: this.height, data };
  }
}
