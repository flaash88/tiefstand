import type { EffectKind, PixelImage } from "../../contracts";
import { RIM } from "../landscape/figure";
import { DRY_LIME, DRY_ROCK, INK } from "../stilprobe/palette";
import { Canvas, type Color, hash, pick, type Ramp } from "../stilprobe/pixels";
import { SALT, SLIME, WATER } from "./beast";
import { drawBlow, drawBlowLight, isBlow } from "./blows";

/**
 * Kurze Effekte. Schon das erste Bild zeigt sie voll da, denn genau dieses steht beim Anhalten still. Danach werden es schnell
 * weniger, damit nichts den nächsten Angriff verdeckt. Nichts hier ist kaltweiß, das bleibt der Gefahr.
 */

const FRAMES = 5;
const DUST: Ramp = [DRY_ROCK[2] ?? 0, DRY_ROCK[3] ?? 0, DRY_ROCK[4] ?? 0, DRY_ROCK[6] ?? 0, DRY_ROCK[7] ?? 0];

/** Ein fliegendes Teil: gerade los, von der Schwerkraft gebogen. `age` läuft von 0 bis 1. */
function flight(i: number, seed: number, { from, to, speed, fall }: { readonly from: number; readonly to: number; readonly speed: number; readonly fall: number }, age: number) {
  const angle = from + (to - from) * hash(i, 0, seed);
  const far = speed * (0.6 + 0.4 * hash(i, 1, seed)) * (0.56 + 0.44 * (1 - (1 - age) ** 2));
  return { x: Math.cos(angle) * far, y: Math.sin(angle) * far + fall * age * age, angle };
}

const CHIPS = 12;
/** Frisch gebrochenes Salz ist innen heller als die Kruste. */
const SHARD: Ramp = [SALT[1] ?? 0, SALT[3] ?? 0, SALT[4] ?? 0, RIM];
/** Zacken des Sterns: Winkel und Länge. Ungleich, damit er nach Aufprall aussieht und nicht nach dem Stern der Gefahr. */
const SPIKES = [[-0.2, 13], [0.6, 7], [1.5, 6], [2.6, 9], [3.5, 7], [4.2, 11], [5.2, 8]] as const;
const STAR_FRAMES = 2;

/** Der Stern in der Mitte. Er strahlt selbst, darum kommt er auch als Leuchtbild vor die Nacht. Darunter würde sein Cremeweiß grau. */
function paintStar(canvas: Canvas, index: number): void {
  if (index >= STAR_FRAMES) return;
  const scale = index === 0 ? 1 : 0.55;
  for (const [angle, length] of SPIKES) {
    for (let far = 0; far <= length * scale; far += 0.5) {
      const half = 1.7 * scale * (1 - far / (length * scale + 0.5));
      for (let across = -half; across <= half; across += 0.5) canvas.set(Math.cos(angle) * far - Math.sin(angle) * across, Math.sin(angle) * far + Math.cos(angle) * across, RIM);
    }
  }
}

/** Splitter spritzen vom Schlag weg, in der Mitte platzt einen Augenblick lang ein zackiger Stern. Der dunkle Rand trägt beides auch vor hellem Himmel. */
function paintChips(canvas: Canvas, age: number, index: number): void {
  for (let i = 0; i < CHIPS; i++) {
    if (age > 0.35 + 0.6 * hash(i, 2, 961)) continue;
    // Gleichmäßig aufgefächert, sonst verklumpen sie und verdecken, was darunter ist.
    const fan = -2.9 + (3.5 * (i + 0.5)) / CHIPS;
    const { x, y, angle } = flight(i, 961, { from: fan - 0.1, to: fan + 0.1, speed: [31, 19, 25][i % 3] ?? 25, fall: 14 }, age);
    // Schmale Scherben, die anfangs in Flugrichtung zeigen und dann ins Trudeln kommen.
    const [long, wide] = i % 3 === 0 ? [2.4, 1.2] : [1, 0.6];
    const turn = angle + age * (i % 2 === 0 ? 4 : -4);
    for (let along = -long; along <= long; along += 0.5) {
      const half = wide * (along < 0 ? 1 : 1 - along / (long + 0.5));
      for (let across = -half; across <= half; across += 0.5) {
        canvas.set(x + Math.cos(turn) * along - Math.sin(turn) * across, y + Math.sin(turn) * along + Math.cos(turn) * across, pick(SHARD, across > 0.3 ? 0.35 : 0.9, 0, 0, 0));
      }
    }
  }
  paintStar(canvas, index);
  canvas.outline(INK, true);
}

/** Staub quillt flach am Boden zu beiden Seiten weg: viele kleine Wölkchen, außen niedriger, nirgends ganz dicht. */
const PUFFS = Array.from({ length: 18 }, (_, i) => ({ side: (i % 2 === 0 ? -1 : 1) * (0.1 + (0.9 * i) / 18), up: hash(i, 1, 964), radius: 1.5 + 1.7 * hash(i, 2, 964), life: 0.6 + 0.6 * hash(i, 3, 964) }));
function paintDust(canvas: Canvas, age: number): void {
  const away = 13 + 14 * (1 - (1 - age) ** 2);
  canvas.each((x, y) => {
    let [level, high] = [0, 0];
    for (const { side, up, radius, life } of PUFFS) {
      if (age >= life) continue;
      const [cx, cy] = [side * away, -2 - (1 - Math.abs(side)) * up * 7 - age * 5 * up];
      const near = 1 - Math.hypot(x - cx, (y - cy) * 1.15) / (radius * (1 - 0.35 * (age / life)));
      if (near > level) [level, high] = [near, (cy - y) / radius];
    }
    if (level > 0) canvas.wash(x, y, pick(DUST, 0.55 + high * 0.35, x, y, 0.3), Math.min(1, 0.3 + level) * (0.75 - age * 0.5), 5);
  });
}

/** Wasser: ein Kranz aus Tropfen, der hochsteigt und zurückfällt. */
function paintDrops(canvas: Canvas, age: number, index: number, seed: number, [light, main, dark]: readonly [Color, Color, Color], isThick: boolean): void {
  for (let i = 0; i < (isThick ? 15 : 22); i++) {
    if (age > 0.5 + 0.5 * hash(i, 2, seed)) continue;
    const { x, y } = flight(i, seed, isThick ? { from: -3.3, to: 0.2, speed: 20, fall: 14 } : { from: -2.7, to: -0.44, speed: 25, fall: 24 }, age);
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

/** Eine Sekunde: Im Kampf wäre das zu lang, aber hier soll man zusehen, wie sie in sich zusammenfällt. */
const CRUMBLE_FRAMES = 16;
const CHALK: Ramp = [DRY_LIME[2] ?? 0, DRY_LIME[3] ?? 0, DRY_LIME[4] ?? 0, DRY_LIME[5] ?? 0];
/** So tief unter der Mitte ist alles zerbröselt. Der Boden liegt nie weit darunter, und durch ihn soll nichts fallen. */
const FALLEN = 22;
/** Trümmer, die eben noch das Feld waren: Ort darin, Größe und Schwung in Bildpunkten. Wenige große und ungleiche, sonst sieht es aus wie Körner. */
const RUBBLE = [
  { from: [-3, 3], size: 9, speed: [-9, -14], spin: -2.2 },
  { from: [4, -4], size: 8, speed: [24, -34], spin: 3.4 },
  { from: [-4, -5], size: 7, speed: [-22, -40], spin: -4 },
  { from: [4, 4], size: 6.5, speed: [36, -12], spin: 2.6 },
  { from: [0, -1], size: 5, speed: [7, -52], spin: 5 },
  { from: [6, 0], size: 4, speed: [54, -30], spin: -6 },
  { from: [-6, 0], size: 4, speed: [-44, -20], spin: 6 },
] as const;
/** Lange, dünne Splitter fliegen am weitesten, die meisten vom Schlag weg. */
const SPLINTERS = Array.from({ length: 11 }, (_, i) => ({ angle: -2.7 + (3.6 * (i + 0.5)) / 11 + (hash(i, 0, 971) - 0.5) * 0.3, speed: 55 + 65 * hash(i, 1, 971), long: 1.6 + 2.2 * hash(i, 2, 971), life: 0.25 + 0.4 * hash(i, 3, 971), spin: (hash(i, 4, 971) - 0.5) * 14 }));

/** Eine kantige Scherbe: ein gedrehtes Rechteck, dem zwei Ecken fehlen. Oben hell, unten im Schatten. */
function paintShard(canvas: Canvas, x: number, y: number, long: number, wide: number, turn: number): void {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  for (let along = -long; along <= long; along += 0.4) {
    for (let across = -wide; across <= wide; across += 0.4) {
      const [a, b] = [along / long, across / wide];
      if (a + b > 1.15 || a - b < -1.45) continue;
      const [dx, dy] = [cos * along - sin * across, sin * along + cos * across];
      canvas.set(x + dx, y + dy, pick(DRY_LIME, 0.66 - (dy / Math.max(long, wide)) * 0.3, 0, 0, 0));
    }
  }
}

/** Staub, der aus dem Bruch quillt: ein paar Ballen, die zu einer Wolke verschmelzen, aufsteigen und zerfasern. */
const CLOUD = [[0, 0, 11], [-10, 3, 9], [11, 1, 10], [-6, -8, 9], [7, -9, 10], [16, 7, 7], [-15, -3, 6], [2, 9, 8]] as const;

function paintCrumble(canvas: Canvas, age: number): void {
  const out = 1 - (1 - age) ** 3;
  canvas.each((x, y) => {
    let thick = 0;
    for (const [dx, dy, radius] of CLOUD) {
      const far = Math.hypot(x - dx * (0.6 + 0.7 * out), y - dy * (0.6 + 0.6 * out) + 9 * age) / (radius * (0.8 + 0.6 * out));
      if (far < 1) thick += (1 - far * far) ** 2;
    }
    if (thick <= 0) return;
    // Mit der Zeit reißt sie auf, zuerst dort, wo sie dünn ist.
    const frayed = Math.min(1, thick * 1.5) - 0.55 * age * (0.5 + hash(Math.floor((x + 200) / 3), Math.floor((y + 200 + age * 9) / 3), 973));
    if (frayed > 0) canvas.wash(x, y, pick(CHALK, 0.62 - (y + 9 * age) / 60, x, y, 0.35), Math.min(0.86, frayed) * (1 - age * 0.85), 6);
  });
  const seconds = age * CRUMBLE_FRAMES * 0.06 + 0.06;
  const fall = 75 * seconds * seconds;
  for (const [i, { from, size, speed, spin }] of RUBBLE.entries()) {
    const [x, y] = [from[0] + speed[0] * seconds, from[1] + speed[1] * seconds + fall];
    const left = size * Math.min(1, (FALLEN - y) / 13);
    if (left > 1.5) paintShard(canvas, x, y, left / 2, left * (0.32 + 0.1 * (i % 2)), i + spin * seconds);
  }
  for (const { angle, speed, long, life, spin } of SPLINTERS) {
    const far = 3 + speed * seconds * (1 - 0.35 * age);
    const y = Math.sin(angle) * far + fall;
    if (age <= life && y < FALLEN - 6) paintShard(canvas, Math.cos(angle) * far, y, long, 0.6, angle + spin * seconds);
  }
  // Die Wolke ist nirgends ganz dicht, der dunkle Rand liegt darum nur um die Trümmer.
  canvas.outline(INK, true);
}

const blankCrumble = () => new Canvas(128, 80, -64, -40);
const blank = () => new Canvas(72, 56, -36, -28);

export function drawEffect(kind: EffectKind): readonly PixelImage[] {
  if (isBlow(kind)) return drawBlow(kind);
  return Array.from({ length: kind === "crumble" ? CRUMBLE_FRAMES : FRAMES }, (_, index) => {
    if (kind === "crumble") {
      const canvas = blankCrumble();
      paintCrumble(canvas, index / CRUMBLE_FRAMES);
      return canvas.toImage();
    }
    const canvas = blank();
    const age = index / FRAMES;
    if (kind === "chips") paintChips(canvas, age, index);
    else if (kind === "dust") paintDust(canvas, age);
    else if (kind === "splash") paintDrops(canvas, age, index, 962, [WATER.light, WATER.main, WATER.dark], false);
    else paintDrops(canvas, age, index, 963, [SLIME[4] ?? 0, SLIME[3] ?? 0, SLIME[1] ?? 0], true);
    return canvas.toImage();
  });
}

export function drawEffectLight(kind: EffectKind): readonly PixelImage[] {
  if (isBlow(kind)) return drawBlowLight(kind);
  if (kind !== "chips") return [];
  return Array.from({ length: FRAMES }, (_, index) => {
    const canvas = blank();
    paintStar(canvas, index);
    return canvas.toImage();
  });
}
