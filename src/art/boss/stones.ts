import type { BossStonesArt, PixelImage } from "../../contracts";
import { DANGER } from "../combat/beast";
import { DEAD_CORAL, DRY_LIME, DRY_ROCK, INK } from "../stilprobe/palette";
import { Canvas, clamp, hash, mix, noise, pick, type Ramp } from "../stilprobe/pixels";

/**
 * Tropfsteinsäulen, ihre Stümpfe und was von der Decke fällt. Derselbe Kalk wie auf seinem Rücken: Man soll ahnen, dass er hier
 * schon lange liegt. Alles Schwere hat Kanten, nur was langsam gewachsen ist, ist rund.
 */

const PILLAR_WIDTH = 34;
const STUMP_HEIGHT = 15;
const ROCK_SIZE = 22;
/** Kalk, den Tropfwasser gebracht hat: heller und wärmer als der Fels dahinter. */
const STONE: Ramp = DRY_LIME.map((color, i) => mix(color, DRY_ROCK[Math.min(7, i + 1)] ?? 0, 0.42));

/** Halbe Breite, `up` über dem Boden, `down` unter der Decke. Unten und oben fließt sie breit aus, dazwischen hat sie Wülste. */
const halfAt = (up: number, down: number, seed: number) =>
  4.8 + 2.2 * hash(seed, 0, 943) + 8 * noise(up / (17 + 16 * hash(seed, 1, 943)), 3.5, seed) + 2.2 * noise(up / 7, 9.5, seed + 3) + 6 * Math.exp(-up / 7) + 6 * Math.exp(-down / 12);

/** Wie weit sie sich an dieser Höhe neigt. */
const leanAt = (up: number, seed: number) => (noise(up / 38, 21.5, seed) - 0.5) * 9;

function column(height: number, seed: number, down: (y: number) => number, top: (x: number) => number): PixelImage {
  const canvas = new Canvas(PILLAR_WIDTH, height);
  const center = (PILLAR_WIDTH - 1) / 2;
  const half = (y: number) => Math.min(center, halfAt(height - 1 - y, down(y), seed));
  const middleOf = (y: number) => {
    const up = height - 1 - y;
    // Ganz oben und ganz unten steht sie auf ihrem Platz, dort setzt die Karte an.
    const free = 1 - Math.exp(-up / 14) - Math.exp(-down(y) / 14);
    const room = Math.max(0, center - half(y));
    return center + clamp(leanAt(up, seed) * Math.max(0, free), -room, room);
  };
  canvas.each((x, y) => {
    const [width, middle] = [half(y), middleOf(y)];
    const across = (x - middle) / width;
    if (Math.abs(across) > 1 || y < top(x)) return;
    const up = height - 1 - y;
    const isBroken = top(x) > 0 && y < top(x) + 3;
    if (Math.abs(across) > 1 - 1.1 / width || y < top(x) + (top(x) > 0 ? 1 : 0)) {
      canvas.set(x, y, isBroken && Math.abs(across) < 0.8 ? (STONE[5] ?? 0) : (DRY_ROCK[1] ?? 0));
      return;
    }
    // Licht von links oben. Jeder Wulst ist ein Kragen, unter dem Schatten liegt.
    const collar = clamp((half(y + 1.5) - half(y - 1.5)) * 0.55, -0.6, 0.6);
    const round = Math.sqrt(Math.max(0, 1 - across * across));
    // Rinnen, in denen das Wasser herunterlief. Sie folgen der Rundung.
    const lane = Math.asin(clamp(across, -1, 1)) * 3.2;
    const flute = Math.sin(lane * 2.6 + noise(up / 18, 5.5, seed + 7) * 5) * 0.09;
    const film = noise(x / 5 + 40, up / 13 + 40, seed + 9);
    const level = 0.36 - across * 0.3 + round * 0.14 + collar * 0.42 + flute + (film - 0.5) * 0.22;
    // Frischer Kalk läuft in hellen Zungen herunter.
    const isFresh = noise(lane * 1.4 + 60, up / 26 + 60, seed + 11) > 0.68;
    canvas.set(x, y, pick(isFresh ? DRY_LIME : STONE, isBroken ? level + 0.25 : level, x, y, 0.3));
  });
  // Ringe von Seepocken bis dorthin, wo früher das Wasser stand, dazu ein, zwei Sprünge.
  for (let i = 0; i < height / 22; i++) {
    const y = Math.round(height - 8 - hash(i, 0, seed + 13) * (height - 24));
    const x = Math.round(middleOf(y) + (hash(i, 1, seed + 13) - 0.5) * half(y) * 1.2);
    if (y < top(x) + 6 || y > height - 4) continue;
    if (hash(i, 2, seed + 13) > 0.55) canvas.sprite(x - 1, y - 1, [".h.", "hkm", "mmd"], { h: DRY_LIME[6] ?? 0, m: DRY_LIME[4] ?? 0, d: DRY_LIME[2] ?? 0, k: INK });
    else if (hash(i, 3, seed + 13) > 0.5) canvas.sprite(x - 1, y - 2, ["c.c", ".c.", ".d."], { c: DEAD_CORAL[3] ?? 0, d: DEAD_CORAL[2] ?? 0 });
    else for (let step = 0; step < 7; step++) canvas.set(x + (step % 3 === 2 ? 1 : 0) - (step > 4 ? 1 : 0), y - 3 + step, DRY_ROCK[1] ?? 0);
  }
  return canvas.toImage();
}

/** Eine Säule in einem Stück, Mitte und Unterkante stehen am Boden. */
export const drawPillar = (height: number, seed: number): PixelImage => column(height, seed, (y) => y, () => 0);

/** Was stehen bleibt, wenn sie bricht: schräg abgerissen, oben heller, weil der Bruch frisch ist. */
export const drawStump = (seed: number): PixelImage =>
  column(STUMP_HEIGHT, seed, () => 99, (x) => Math.round(2 + 3 * Math.abs((((x + seed * 5) / 7) % 2) - 1) + 5 * noise(x / 6 + 9, 2.5, seed + 5)));

/** Ein Brocken von der Decke, mit Kanten. Sein Rand leuchtet, man soll ihn auch nachts sehen. */
export function drawRock(seed: number): PixelImage {
  const canvas = new Canvas(ROCK_SIZE, ROCK_SIZE);
  const middle = (ROCK_SIZE - 1) / 2;
  // Sechs gerade Flächen schneiden ihn zu.
  const sides = Array.from({ length: 6 }, (_, i) => {
    const angle = ((i + 0.55 * hash(i, 0, seed + 21)) * Math.PI) / 3;
    return { x: Math.cos(angle), y: Math.sin(angle), reach: 6.6 + 2.3 * hash(i, 1, seed + 21) };
  });
  const cutAt = (x: number, y: number) => {
    const [dx, dy] = [x - middle, y - middle];
    return sides.map((side) => ({ side, depth: side.reach - dx * side.x - dy * side.y })).toSorted((a, b) => a.depth - b.depth)[0];
  };
  canvas.each((x, y) => {
    const cut = cutAt(x, y);
    if (!cut || cut.depth < -1.2) return;
    if (cut.depth < 0) return canvas.set(x, y, DANGER);
    if (cut.depth < 1) return canvas.set(x, y, INK);
    // Nah am Rand gilt das Licht seiner Fläche, in der Mitte das von vorn.
    const facing = cut.side.x * -0.45 + cut.side.y * -0.75;
    const share = clamp(1.25 - cut.depth / 5);
    const level = 0.52 + facing * 0.4 * share + (noise(x / 3 + 7, y / 3 + 7, seed + 23) - 0.5) * 0.24;
    canvas.set(x, y, pick(STONE, level, x, y, 0.25));
  });
  return canvas.toImage();
}

/** Liegt flach am Boden, wo gleich etwas aufschlägt, `width` Bildpunkte breit. Der dunkle Rand hebt es vom hellen Dunst ab. */
export function drawWarning(width: number): PixelImage {
  const whole = Math.ceil(width) + 6;
  const canvas = new Canvas(whole, 3);
  canvas.each((x, y) => {
    // Jede Zeile weiter oben ist an beiden Enden kürzer.
    const inset = Math.min(x, whole - 1 - x) - (2 - y) * 2;
    if (inset >= 0) canvas.set(x, y, y === 0 || inset === 0 ? INK : DANGER);
  });
  return canvas.toImage();
}

export const BOSS_STONES: BossStonesArt = { pillar: drawPillar, stump: drawStump, rock: drawRock, warning: drawWarning };
