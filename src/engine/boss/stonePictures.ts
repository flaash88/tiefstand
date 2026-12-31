import type { PixelImage } from "../../contracts";

/** Kalk von dunkel nach hell. */
const LIME = [0x2b2830, 0x4f4a4c, 0x746b64, 0x978b7a, 0xb8ab92, 0xd8cdb0] as const;
/** Farbe der Gefahr, dieselbe wie bei den Gestrandeten. */
const DANGER = 0xf2faff;
/** Breite des Bilds einer Säule. Sie selbst ist in der Mitte schmaler. */
const PILLAR_WIDTH = 34;
const ROCK = 20;

const mix = (value: number) => {
  const once = Math.imul(value ^ (value >>> 15), 0x2c1b3c6d);
  const twice = Math.imul(once ^ (once >>> 12), 0x297a2d39);
  return (twice ^ (twice >>> 15)) >>> 0;
};
const noise = (a: number, b: number) => mix(Math.imul(a + 71, 374761393) + mix(b + 13)) / 2 ** 32;
/** Weicher Verlauf zwischen den Zufallswerten. */
const wave = (at: number, seed: number) => {
  const cell = Math.floor(at);
  const share = at - cell;
  return noise(cell, seed) * (1 - share) + noise(cell + 1, seed) * share;
};

function paint(width: number, height: number, colorAt: (x: number, y: number) => readonly [color: number, alpha: number] | null): PixelImage {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const found = colorAt(x, y);
      if (!found) continue;
      const [color, alpha] = found;
      data.set([color >> 16, (color >> 8) & 255, color & 255, alpha * 255], (y * width + x) * 4);
    }
  }
  return { width, height, data };
}

/** Halbe Breite einer Säule, `up`: Bildzeilen über dem Boden, `down`: unter der Decke. Wülste, wie sie Tropfwasser stehen lässt. */
const halfAt = (up: number, down: number, seed: number) =>
  6.5 + 4.5 * wave(up / 26, seed) + 2 * wave(up / 8, seed + 3) + noise(up, seed + 4) * 0.8 + 6 * Math.exp(-up / 8) + 6 * Math.exp(-down / 11);

function column(height: number, seed: number, down: (y: number) => number, top: (x: number) => number): PixelImage {
  const center = (PILLAR_WIDTH - 1) / 2;
  const half = (y: number) => halfAt(height - 1 - y, down(y), seed);
  return paint(PILLAR_WIDTH, height, (x, y) => {
    const width = Math.min(center + 0.5, half(y));
    const middle = center + (center + 0.5 - width) * (wave((height - 1 - y) / 34, seed + 7) - 0.5) * 0.7;
    const across = (x - middle) / width;
    if (Math.abs(across) > 1 || y < top(x)) return null;
    if (Math.abs(across) > 1 - 1.2 / width || y < top(x) + 1) return [LIME[0], 1];
    // Licht von links oben. Unter jedem Wulst liegt Schatten, senkrechte Rinnen laufen verschieden weit hinunter.
    const bulge = Math.max(-1, Math.min(1, half(y + 2) - half(y - 2)));
    const lane = Math.round(across * 4 + 0.4 * wave(y / 11, seed + 2));
    const groove = wave(y / 15 + lane * 3.7, seed + lane) > 0.62 ? -0.8 : 0;
    const light = 2.1 - across * 1.3 + bulge * 0.7 + groove + (noise(x >> 1, (y >> 1) + seed * 9) - 0.5) * 0.9;
    return [LIME[Math.max(1, Math.min(4, Math.round(light)))] ?? LIME[3], 1];
  });
}

/** Eine Säule in einem Stück, Mitte und Unterkante stehen am Boden. */
export const drawPillar = (height: number, seed: number): PixelImage => column(height, seed, (y) => y, () => 0);

/** Was stehen bleibt, wenn sie bricht. */
export const drawStump = (seed: number): PixelImage => column(15, seed, () => 99, (x) => 3 + Math.floor(8 * noise(x >> 2, seed + 5)));

/** Fällt von der Decke. Sein Rand leuchtet, man soll ihn auch nachts sehen. */
export function drawRock(seed: number): PixelImage {
  const middle = (ROCK - 1) / 2;
  const depthAt = (x: number, y: number) => {
    const [dx, dy] = [x - middle, y - middle];
    const corner = wave(((Math.atan2(dy, dx) / Math.PI + 1) * 3.5) % 7, seed);
    return 6 + 3 * corner - Math.hypot(dx, dy * 0.9);
  };
  return paint(ROCK, ROCK, (x, y) => {
    const depth = depthAt(x, y);
    if (depth < -1) return null;
    if (depth < 0) return [DANGER, 0.95];
    if (depth < 1) return [LIME[0], 1];
    const light = 3 - (x - middle + (y - middle) * 1.4) * 0.22 + (noise(x + y * 31, seed) - 0.5) * 1.2;
    return [LIME[Math.max(1, Math.min(5, Math.round(light)))] ?? LIME[3], 1];
  });
}

/** Liegt flach am Boden, wo gleich etwas aufschlägt, `width` Bildpunkte breit. Der dunkle Rand hebt es vom hellen Dunst ab. */
export function drawWarning(width: number): PixelImage {
  const whole = Math.ceil(width) + 6;
  return paint(whole, 3, (x, y) => {
    // Jede Zeile weiter oben ist an beiden Enden kürzer.
    const inset = Math.min(x, whole - 1 - x) - (2 - y) * 2;
    if (inset < 0) return null;
    return y === 0 || inset === 0 ? [LIME[0], 1] : [DANGER, 1];
  });
}
