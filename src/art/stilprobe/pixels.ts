import type { PixelImage } from "../../contracts";

export type Color = number;
/** Farbtreppe von dunkel nach hell. Statt weicher Verläufe wechselt Pixel-Art zwischen wenigen festen Stufen. */
export type Ramp = readonly Color[];

const OPAQUE = 0xff000000;

export const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
export const smooth = (from: number, to: number, value: number) => {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};

export function mix(a: Color, b: Color, amount: number): Color {
  const t = clamp(amount);
  const red = Math.round(((a >> 16) & 255) * (1 - t) + ((b >> 16) & 255) * t);
  const green = Math.round(((a >> 8) & 255) * (1 - t) + ((b >> 8) & 255) * t);
  return (red << 16) | (green << 8) | Math.round((a & 255) * (1 - t) + (b & 255) * t);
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
  const across = x - left;
  const down = y - top;
  // Wie `smooth(0, 1, …)`, aber ausgeschrieben: Das hier läuft hunderttausendfach je Block.
  const u = across * across * (3 - 2 * across);
  const v = down * down * (3 - 2 * down);
  const upper = hash(left, top, seed) * (1 - u) + hash(left + 1, top, seed) * u;
  const lower = hash(left, top + 1, seed) * (1 - u) + hash(left + 1, top + 1, seed) * u;
  return upper * (1 - v) + lower * v;
}

export const clouds = (x: number, y: number, seed = 0) =>
  noise(x, y, seed) * 0.55 + noise(x * 2.1, y * 2.1, seed + 1) * 0.3 + noise(x * 4.3, y * 4.3, seed + 2) * 0.15;

/** Festes 4×4-Raster, das den Übergang zwischen zwei Stufen auflöst. 0 bis 1. */
const DITHER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const dither = (x: number, y: number) => ((DITHER[(Math.floor(y) & 3) * 4 + (Math.floor(x) & 3)] ?? 0) + 0.5) / 16;

/** Stufe zu einer Helligkeit von 0 bis 1. `grain` legt fest, wie breit der gerasterte Übergang ist. */
export function pick(ramp: Ramp, level: number, x: number, y: number, grain = 0.5): Color {
  const step = clamp(level) * (ramp.length - 1) + (dither(x, y) - 0.5) * grain;
  return ramp[clamp(Math.round(step), 0, ramp.length - 1)] ?? 0;
}

/**
 * Die Zeichenfläche. Außerhalb passiert nichts, am Anfang ist alles durchsichtig. `left` und `top` sind die Koordinaten
 * der linken oberen Ecke. So malt dieselbe Routine ins große Bild und in den kleinen Ausschnitt daraus.
 */
export class Canvas {
  /** Deckkraft im obersten Byte, darunter die Farbe. */
  private readonly pixels: Uint32Array;

  constructor(
    readonly width: number,
    readonly height: number,
    readonly left = 0,
    readonly top = 0,
  ) {
    this.pixels = new Uint32Array(width * height);
  }

  private indexOf(x: number, y: number): number {
    const column = Math.round(x) - this.left;
    const row = Math.round(y) - this.top;
    return column < 0 || row < 0 || column >= this.width || row >= this.height ? -1 : row * this.width + column;
  }

  set(x: number, y: number, color: Color): void {
    const index = this.indexOf(x, y);
    if (index >= 0) this.pixels[index] = OPAQUE | color;
  }

  /**
   * Mischt in festen Stufen statt stufenlos, damit Nebel und Licht zu den Kacheln passen. Wo noch nichts ist, bleibt die
   * Farbe halb durchsichtig und mischt sich erst im Spiel mit dem, was dahinter liegt.
   */
  wash(x: number, y: number, color: Color, amount: number, steps = 20): void {
    const step = Math.floor(clamp(amount) * steps + 0.25 + dither(Math.round(x), Math.round(y)) * 0.5) / steps;
    const index = this.indexOf(x, y);
    if (step <= 0 || index < 0) return;
    const under = this.pixels[index] ?? 0;
    const alpha = under >>> 24;
    if (alpha === 255) {
      this.pixels[index] = OPAQUE | mix(under & 0xffffff, color, step);
      return;
    }
    const cover = step + (alpha / 255) * (1 - step);
    this.pixels[index] = (Math.round(cover * 255) << 24) | mix(under & 0xffffff, color, step / cover);
  }

  /** Ein Schein auf allem, was deckend gemalt ist. Zum Rand hin wird er in Stufen schwächer. */
  tint(x: number, y: number, radius: number, color: Color, amount: number): void {
    for (let dy = Math.ceil(y - radius); dy <= y + radius; dy++) {
      for (let dx = Math.ceil(x - radius); dx <= x + radius; dx++) {
        const near = 1 - Math.hypot(dx - x, dy - y) / radius;
        const index = this.indexOf(dx, dy);
        if (near > 0 && index >= 0 && (this.pixels[index] ?? 0) >>> 24 === 255) this.wash(dx, dy, color, near * amount, 8);
      }
    }
  }

  /** Übernimmt alles von einer gleich großen Fläche, auch das Durchsichtige. */
  copyFrom(other: Canvas): void {
    this.pixels.set(other.pixels);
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

  /**
   * Ein feiner Umriss um alles, was schon deckend gemalt ist, einen Bildpunkt breit. Für Kleines, bei dem eine Kante im Bild
   * selbst nichts übrig ließe. `under`: auch auf der Unterseite. Wer am Boden steht, braucht dort keinen. `gap`: So schmale
   * Lücken in einer Zeile bleiben frei, sonst wird aus vielen Beinen ein Gitter.
   */
  outline(color: Color, under = false, gap = 0): void {
    for (const index of this.edge(under, gap)) this.pixels[index] = OPAQUE | color;
  }

  /** Derselbe Umriss, aber auf eine zweite, gleich große Fläche darüber. */
  outlineOnto(target: Canvas, color: Color, amount: number, under = false, gap = 0): void {
    for (const index of this.edge(under, gap)) target.wash(this.left + (index % this.width), this.top + Math.floor(index / this.width), color, amount, 6);
  }

  private edge(under: boolean, gap: number): readonly number[] {
    const { width, height, pixels } = this;
    const isFilled = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height && (pixels[y * width + x] ?? 0) >>> 24 === 255;
    const isGap = (x: number, y: number) => {
      const reaches = (side: 1 | -1) => {
        for (let step = 1; step <= gap; step++) if (isFilled(x + side * step, y)) return step;
        return Infinity;
      };
      return gap > 0 && reaches(1) + reaches(-1) <= gap + 1;
    };
    const found: number[] = [];
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (isFilled(x, y)) continue;
        const isBeside = isFilled(x, y + 1) || isFilled(x - 1, y) || isFilled(x + 1, y) || (under && isFilled(x, y - 1));
        if (isBeside && !isGap(x, y)) found.push(y * width + x);
      }
    }
    return found;
  }

  each(paint: (x: number, y: number) => void): void {
    for (let y = this.top; y < this.top + this.height; y++) for (let x = this.left; x < this.left + this.width; x++) paint(x, y);
  }

  toImage(): PixelImage {
    const data = new Uint8ClampedArray(this.pixels.length * 4);
    for (let i = 0; i < this.pixels.length; i++) {
      const color = this.pixels[i] ?? 0;
      data[i * 4] = (color >> 16) & 255;
      data[i * 4 + 1] = (color >> 8) & 255;
      data[i * 4 + 2] = color & 255;
      data[i * 4 + 3] = color >>> 24;
    }
    return { width: this.width, height: this.height, data };
  }
}
