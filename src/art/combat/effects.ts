import type { EffectKind, PixelImage, ProjectileKind } from "../../contracts";
import { RIM } from "../landscape/figure";
import { DRY_ROCK, INK } from "../stilprobe/palette";
import { Canvas, type Color, hash, mix, pick, type Ramp } from "../stilprobe/pixels";
import { SALT } from "./beast";
import { HARPOON, paintHeld, WATER } from "./gear";

/**
 * Kurze Effekte. Schon das erste Bild zeigt sie voll da, denn genau dieses steht beim Anhalten still. Danach werden es schnell
 * weniger, damit nichts den nächsten Angriff verdeckt. Nichts hier ist kaltweiß, das bleibt der Gefahr.
 */

const FRAMES = 5;
const SLIME: Ramp = [0x2b3a30, 0x4f7a4c, 0x86b062, 0xbedb84, 0xe9f4bd];
const DUST: Ramp = [DRY_ROCK[3] ?? 0, DRY_ROCK[4] ?? 0, DRY_ROCK[5] ?? 0, DRY_ROCK[6] ?? 0, DRY_ROCK[7] ?? 0];

/** Ein fliegendes Teil: gerade los, von der Schwerkraft gebogen. `age` läuft von 0 bis 1. */
function flight(i: number, seed: number, { from, to, speed, fall }: { readonly from: number; readonly to: number; readonly speed: number; readonly fall: number }, age: number) {
  const angle = from + (to - from) * hash(i, 0, seed);
  const far = speed * (0.45 + 0.55 * hash(i, 1, seed)) * (0.48 + 0.52 * (1 - (1 - age) ** 2));
  return { x: Math.cos(angle) * far, y: Math.sin(angle) * far + fall * age * age, angle };
}

/** Splitter spritzen vom Schlag weg nach vorn und zurück, in der Mitte steht einen Augenblick lang ein Stern. */
function paintChips(canvas: Canvas, age: number, index: number): void {
  if (index < 2) {
    const reach = index === 0 ? 9 : 5;
    for (const [dx, dy] of [[1, 0], [0, 1], [0.45, 0.45], [0.45, -0.45]] as const) canvas.line(-dx * reach, -dy * reach, dx * reach, dy * reach, RIM, index === 0 && dx * dy === 0 ? 2 : 1);
  }
  for (let i = 0; i < 17; i++) {
    if (age > 0.45 + 0.55 * hash(i, 2, 961)) continue;
    const { x, y } = flight(i, 961, { from: -2.5, to: 0.55, speed: 25, fall: 15 }, age);
    const size = i % 4 === 0 ? 3 : 2;
    const color = pick(SALT, 0.55 + 0.4 * hash(i, 3, 961), 0, 0, 0);
    canvas.rect(Math.round(x), Math.round(y) + 1, size, size - 1, INK);
    canvas.rect(Math.round(x), Math.round(y), size, size - 1, color);
    if (size === 3) canvas.set(x + 1, y - 1, SALT[4] ?? 0);
  }
}

/** Staub quillt flach am Boden zu beiden Seiten weg. */
function paintDust(canvas: Canvas, age: number): void {
  const puffs = [[-1, 0], [1, 0], [-0.6, 1], [0.6, 1], [0.15, 2], [-1.3, 2]] as const;
  canvas.each((x, y) => {
    let level = 0;
    for (const [side, i] of puffs) {
      const [cx, cy] = [side * (5 + 13 * (1 - (1 - age) ** 2)), -1 - i - age * 3];
      const radius = (4.6 - i * 0.7) * (1 - age * 0.45);
      level = Math.max(level, 1 - Math.hypot(x - cx, (y - cy) * 1.25) / radius);
    }
    if (level > 0) canvas.wash(x, y, pick(DUST, 0.45 + level * 0.5, x, y, 0.3), (0.85 - age * 0.6) * Math.min(1, level * 3), 6);
  });
}

/** Wasser: ein Kranz aus Tropfen, der hochsteigt und zurückfällt. */
function paintDrops(canvas: Canvas, age: number, index: number, seed: number, [light, main, dark]: readonly [Color, Color, Color], isThick: boolean): void {
  for (let i = 0; i < (isThick ? 15 : 22); i++) {
    if (age > 0.5 + 0.5 * hash(i, 2, seed)) continue;
    const { x, y } = flight(i, seed, isThick ? { from: -3.3, to: 0.2, speed: 16, fall: 16 } : { from: -2.7, to: -0.44, speed: 25, fall: 24 }, age);
    const size = (isThick ? 3 : 2) - (age > 0.5 ? 1 : 0);
    canvas.rect(Math.round(x) - 1, Math.round(y) + 1, size + 1, size, dark);
    canvas.rect(Math.round(x), Math.round(y), size, size, i % 3 === 0 ? light : main);
  }
  // In der Mitte ein Klecks, der auseinanderläuft.
  const [width, height] = [(isThick ? 5 : 7) + age * 9, (isThick ? 4.4 : 2.6) * (1 - age)];
  canvas.each((x, y) => {
    const near = 1 - Math.hypot(x / width, y / Math.max(0.5, height));
    if (near > 0 && index < 4) canvas.set(x, y, near > 0.6 ? light : near > 0.2 ? main : dark);
  });
}

export const drawEffect = (kind: EffectKind): readonly PixelImage[] =>
  Array.from({ length: FRAMES }, (_, index) => {
    const canvas = new Canvas(72, 56, -36, -28);
    const age = index / FRAMES;
    if (kind === "chips") paintChips(canvas, age, index);
    else if (kind === "dust") paintDust(canvas, age);
    else if (kind === "splash") paintDrops(canvas, age, index, 962, [WATER.light, WATER.main, WATER.dark], false);
    else paintDrops(canvas, age, index, 963, [SLIME[4] ?? 0, SLIME[3] ?? 0, SLIME[1] ?? 0], true);
    return canvas.toImage();
  });

export function drawProjectile(kind: ProjectileKind): PixelImage {
  if (kind === "harpoon") {
    const canvas = new Canvas(44, 11, -22, -5);
    paintHeld(canvas, { item: HARPOON, angle: 0, behind: 19 }, { x: 0, y: 0 });
    return canvas.toImage();
  }
  // Ein zäher Klumpen, vorn dick, hinten zieht er Fäden.
  const canvas = new Canvas(19, 11, -10, -5);
  canvas.each((x, y) => {
    const half = x > 0 ? Math.sqrt(Math.max(0, 1 - (x / 6) ** 2)) * 4 : 4 - (-x / 8) ** 0.8 * 3.4;
    if (x > -8 && Math.abs(y) < half) canvas.set(x, y, pick(SLIME, 0.75 - y * 0.12 - x * 0.02, x, y, 0.2));
  });
  canvas.rect(1, -2, 2, 1, mix(SLIME[4] ?? 0, RIM, 0.6));
  canvas.set(-9, 1, SLIME[2] ?? 0);
  canvas.outline(INK, true);
  return canvas.toImage();
}
