import type { EffectKind } from "../../contracts";
import { RIM } from "../landscape/figure";
import { DRY_ROCK, INK } from "../stilprobe/palette";
import { Canvas, clamp, hash, pick, type Ramp } from "../stilprobe/pixels";
import { point, SALT, TURN } from "./beast";

/**
 * Sechs Treffer, die man an der Form erkennt, nicht erst an der Farbe: Auf der Kruste staubt es nur flach und matt. Bricht sie,
 * fliegen Platten nach allen Seiten. Das weiche Tier gibt rund und warm nach. Ein voll ausgeholter Schlag schiebt eine Druckwelle
 * hinter dem Tier hinaus. Fängt das Ruderblatt etwas ab, springt das Licht nur nach vorn vom Holz weg. An der Schwachstelle
 * springt um den Treffer eine Schale auf. Rechts ist vom Schlag weg, links steht, wer schlägt.
 */
export type BlowKind = Extract<EffectKind, "crust" | "shatter" | "flesh" | "heavy" | "caught" | "weak">;

interface Blow {
  readonly frames: number;
  readonly size: readonly [width: number, height: number];
  /** `age` läuft von 0 bis 1. Das erste Bild steht beim Anhalten still und zeigt darum schon alles. */
  readonly paint: (canvas: Canvas, age: number) => void;
  /** Was davon selbst strahlt, in den ersten Bildern. Es liegt vor der Nacht, darunter würde es grau. */
  readonly shine?: { readonly frames: number; readonly paint: (canvas: Canvas, age: number) => void };
}

const easeOut = (age: number) => 1 - (1 - age) ** 2;

// ---- Auf der Kruste ----

const POWDER: Ramp = [SALT[1] ?? 0, SALT[2] ?? 0, SALT[3] ?? 0, SALT[4] ?? 0, 0xe2d8c2];
/** Lauter kleine Wölkchen, jedes für sich. Eine einzige große sähe nach Regenwolke aus. */
const PUFFS = Array.from({ length: 13 }, (_, i) => ({ angle: (TURN * (i + 0.7 * hash(i, 0, 981))) / 13, far: 9 + 15 * hash(i, 1, 981), radius: 1.7 + 2.3 * hash(i, 2, 981), life: 0.55 + 0.6 * hash(i, 3, 981) }));
/** Mehl, das nach dem Schlag einfach herunterfällt. */
const FLOUR = Array.from({ length: 34 }, (_, i) => ({ angle: TURN * hash(i, 0, 982), far: 8 + 21 * hash(i, 1, 982), life: 0.6 + 0.4 * hash(i, 2, 982), speed: 12 + 9 * hash(i, 3, 982) }));

function paintPuffs(canvas: Canvas, age: number): void {
  const out = 0.72 + 0.28 * easeOut(age);
  canvas.each((x, y) => {
    let [near, high] = [0, 0];
    for (const { angle, far, radius, life } of PUFFS) {
      if (age >= life) continue;
      const size = radius * (1.15 - 0.6 * (age / life));
      const [cx, cy] = [Math.cos(angle) * far * out, Math.sin(angle) * far * 0.6 * out + 4 * age * age];
      const inside = 1 - Math.hypot(x - cx, y - cy) / size;
      if (inside > near) [near, high] = [inside, (cy - y) / size];
    }
    if (near > 0) canvas.wash(x, y, pick(POWDER, 0.66 + high * 0.4, x, y, 0.3), Math.min(0.85, 0.3 + near * 1.3) * (1 - 0.5 * age), 5);
  });
}

function paintCrustDust(canvas: Canvas, age: number): void {
  paintPuffs(canvas, age);
  const out = 0.7 + 0.3 * easeOut(age);
  for (const [i, { angle, far, life, speed }] of FLOUR.entries()) {
    // Helle und dunkle Körner: Vor hellem Himmel trägt das eine, vor dunklem Fels das andere.
    if (age < life) canvas.rect(Math.cos(angle) * far * out, Math.sin(angle) * far * 0.65 * out + speed * age * age, i % 4 === 0 ? 2 : 1, 1, POWDER[i % 3 === 0 ? 0 : 4] ?? 0);
  }
}

// ---- Die Kruste bricht ----

/** Frisch gebrochenes Salz ist innen heller als außen. */
const BROKEN: Ramp = [SALT[1] ?? 0, SALT[2] ?? 0, SALT[4] ?? 0, 0xece0c8, RIM];
const PLATES = Array.from({ length: 9 }, (_, i) => ({
  angle: (TURN * (i + 0.3 * (hash(i, 0, 983) - 0.5))) / 9,
  far: 29 + 10 * hash(i, 1, 983),
  long: 3.6 + 2.4 * hash(i, 2, 983),
  wide: 2 + 1.4 * hash(i, 3, 983),
  spin: (hash(i, 4, 983) - 0.5) * 7,
}));
const CRUMBS = Array.from({ length: 20 }, (_, i) => ({ angle: TURN * hash(i, 0, 984), far: 20 + 26 * hash(i, 1, 984), life: 0.45 + 0.45 * hash(i, 2, 984) }));
/** Risse vom Bruch nach außen, jeder mit zwei Knicken. */
const CRACKS = Array.from({ length: 7 }, (_, i) => ({ angle: (TURN * (i + 0.5)) / 7 + (hash(i, 0, 985) - 0.5) * 0.4, long: 13 + 9 * hash(i, 1, 985), bend: hash(i, 2, 985) > 0.5 ? 0.35 : -0.35 }));

/** Eine Platte mit abgebrochenen Ecken: oben die helle Bruchfläche, unten die alte, graue Haut. */
function paintPlate(canvas: Canvas, x: number, y: number, long: number, wide: number, turn: number): void {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  for (let along = -long; along <= long; along += 0.4) {
    for (let across = -wide; across <= wide; across += 0.4) {
      const [a, b] = [along / long, across / wide];
      if (a + b > 1.3 || a - b < -1.5) continue;
      canvas.set(x + cos * along - sin * across, y + sin * along + cos * across, pick(BROKEN, b > 0.35 ? 0.3 : b < -0.5 ? 0.95 : 0.72, 0, 0, 0));
    }
  }
}

function paintCracks(canvas: Canvas, age: number): void {
  const grown = 1 + age * 2;
  for (const { angle, long, bend } of CRACKS) {
    const [a, b, c] = [point({ x: 0, y: 0 }, angle, 2 + age * 20), point({ x: 0, y: 0 }, angle + bend * 0.7, long * 0.55 * grown), point({ x: 0, y: 0 }, angle, long * grown)];
    canvas.line(a.x, a.y, b.x, b.y, RIM);
    canvas.line(b.x, b.y, c.x, c.y, RIM);
  }
}

function paintPieces(canvas: Canvas, age: number): void {
  const out = 0.6 + 0.4 * easeOut(age);
  const fall = 26 * age * age;
  for (const { angle, far, long, wide, spin } of PLATES) {
    const left = 1 - Math.max(0, age - 0.45) * 1.7;
    if (left > 0.25) paintPlate(canvas, Math.cos(angle) * far * out, Math.sin(angle) * far * 0.8 * out + fall, long * left, wide * left, angle + Math.PI / 2 + spin * age);
  }
  for (const { angle, far, life } of CRUMBS) {
    if (age < life) canvas.rect(Math.cos(angle) * far * out, Math.sin(angle) * far * 0.85 * out + fall * 1.2, age < 0.4 ? 2 : 1, age < 0.4 ? 2 : 1, BROKEN[3] ?? 0);
  }
}

function paintShatter(canvas: Canvas, age: number): void {
  paintPieces(canvas, age);
  canvas.outline(INK, true);
  // Haarfein und ohne Kontur, sonst verdecken sie das Tier.
  if (age < 0.25) paintCracks(canvas, age);
}

// ---- Das weiche Tier ----

/** Pfirsich und Orange: warm und lebendig, aber kein Blut. */
const FLESH: Ramp = [0xa8503c, 0xe07a50, 0xf8a874, 0xffd0a0, RIM];
/** Wie weit der Klatscher in jede Richtung reicht. Ungleich, sonst wird eine Blume daraus. */
const LOBES = Array.from({ length: 9 }, (_, i) => ({ angle: (TURN * (i + 0.6 * hash(i, 0, 988))) / 9, long: 0.55 + 0.75 * hash(i, 1, 988), wide: 0.17 + 0.1 * hash(i, 2, 988) }));
/** Wenige, und nach oben oder hinten: Vor dem Tier ist die Schere, auf die man achten muss. */
const DROPS = Array.from({ length: 5 }, (_, i) => ({ angle: -1.9 + (2.1 * (i + 0.6 * hash(i, 2, 986))) / 5, far: 14 + 6 * hash(i, 0, 986), size: 0.7 + (i % 2) * 0.5, life: 0.5 + 0.45 * hash(i, 1, 986) }));
/** So weit reicht der Fleck ohne seine Zacken. Klein genug, dass man auch bei schnellen Hieben das Tier dahinter sieht. */
const CORE = 2.6;

/** Der Klatscher: ein nasser Fleck, der kurz auseinanderläuft. */
function paintSmack(canvas: Canvas, age: number): void {
  const size = 1 + 0.4 * easeOut(age);
  canvas.each((x, y) => {
    const [angle, far] = [Math.atan2(y, x), Math.hypot(x, y * 1.1)];
    let edge = CORE;
    for (const lobe of LOBES) {
      const off = Math.abs(((angle - lobe.angle + 3 * Math.PI) % TURN) - Math.PI) / lobe.wide;
      if (off < 1) edge = Math.max(edge, CORE + 5 * lobe.long * (1 - off) ** 0.7);
    }
    edge *= size;
    if (far <= edge) canvas.set(x, y, pick(FLESH, 1.05 - 0.75 * (far / edge) ** 1.4, 0, 0, 0));
  });
}

function paintFlesh(canvas: Canvas, age: number): void {
  if (age < 0.5) paintSmack(canvas, age);
  const out = 0.7 + 0.3 * easeOut(age);
  for (const { angle, far, size, life } of DROPS) {
    if (age > life) continue;
    const [x, y] = [Math.cos(angle) * far * out, Math.sin(angle) * far * out + 8 * age * age];
    const radius = size * (1.1 - 0.4 * age);
    for (let dy = -radius; dy <= radius; dy += 0.5) for (let dx = -radius; dx <= radius; dx += 0.5) if (Math.hypot(dx, dy) <= radius) canvas.set(x + dx, y + dy, FLESH[dy < 0 ? 3 : 2] ?? 0);
    canvas.line(x, y, x - Math.cos(angle) * radius * 2, y - Math.sin(angle) * radius * 2, FLESH[1] ?? 0);
  }
  canvas.outline(INK, true);
}

// ---- Voll ausgeholt ----

const DUST: Ramp = [DRY_ROCK[3] ?? 0, DRY_ROCK[4] ?? 0, DRY_ROCK[5] ?? 0, DRY_ROCK[6] ?? 0, DRY_ROCK[7] ?? 0];
/** So tief unter der Mitte eines Kleinen liegt der Boden. */
const GROUND = 8;
const ROLLS = Array.from({ length: 22 }, (_, i) => ({ side: (i % 2 === 0 ? -1 : 1) * (0.75 + 0.5 * hash(i, 0, 987)), up: 10 * hash(i, 1, 987) ** 2, radius: 2.8 + 3 * hash(i, 2, 987) })).map((roll) => (roll.side < 0 ? { ...roll, up: roll.up * 0.3, radius: roll.radius * 0.6 } : roll));

/** Zwei Bögen hinter dem Tier. Oben bleibt es offen für Lebensbalken und Ausholen, links für die Figur und die Schere vor ihr. */
function paintWave(canvas: Canvas, age: number): void {
  for (const [behind, thick] of [[0, 4.6], [8, 2.2]] as const) {
    const radius = 30 + 24 * easeOut(age) - behind;
    canvas.each((x, y) => {
      const along = Math.abs(Math.atan2(y, x)) / 0.85;
      if (along >= 1) return;
      const width = thick * (1 - along ** 2) * (1 - age) ** 0.9;
      const far = Math.hypot(x, y);
      if (width >= 0.5 && far <= radius && far >= radius - width) canvas.set(x, y, radius - far < width * 0.55 ? RIM : 0xffdca4);
    });
  }
}

function paintHeavy(canvas: Canvas, age: number): void {
  const away = 28 + 18 * easeOut(age);
  canvas.each((x, y) => {
    if (y > GROUND) return;
    let [near, high] = [0, 0];
    for (const { side, up, radius } of ROLLS) {
      const size = radius * (1 + 0.4 * age);
      const cy = GROUND - 1 - up * (0.4 + age);
      const inside = 1 - Math.hypot(x - side * away, y - cy) / size;
      if (inside > near) [near, high] = [inside, (cy - y) / size];
    }
    if (near > 0) canvas.wash(x, y, pick(DUST, 0.55 + high * 0.4, x, y, 0.3), Math.min(0.9, 0.35 + near * 1.3) * (1 - 0.7 * age), 5);
  });
  paintWave(canvas, age);
  canvas.outline(INK, true);
}

// ---- Abgefangen ----

/** Strahlen vom Holz weg zum Angreifer hin. Hinter dem Blatt, wo die Figur steht, bleibt es ruhig: Dort ist ihr nichts geschehen. */
const RAYS = Array.from({ length: 9 }, (_, i) => ({ angle: -1.25 + (2.5 * (i + 0.5 * hash(i, 0, 991))) / 8, long: 17 + 21 * hash(i, 1, 991), wide: 1.1 + 1.3 * hash(i, 2, 991) }));
/** Späne vom Blatt und Splitter vom abgewetzten Anstrich. */
const SHAVINGS = Array.from({ length: 15 }, (_, i) => ({ angle: -1.5 + 2.5 * hash(i, 0, 992), far: 17 + 26 * hash(i, 1, 992), spin: 9 * (hash(i, 2, 992) - 0.5), life: 0.6 + 0.4 * hash(i, 3, 992), color: i % 3 === 0 ? 0x8fc4bd : i % 3 === 1 ? 0xdcc39a : 0xc2a37c }));

/** Der Prall: eine schmale, senkrechte Linse auf dem Holz und ein Bogen, der von ihr wegläuft. */
function paintPrall(canvas: Canvas, age: number): void {
  if (age < 0.34) {
    for (const { angle, long, wide } of RAYS) {
      // Beim zweiten Bild haben sich die Strahlen vom Holz gelöst.
      for (let far = age * 60; far <= long * (1 + age * 0.8); far += 0.5) {
        const half = wide * (1 - far / (long * (1 + age * 0.8) + 0.5));
        for (let across = -half; across <= half; across += 0.5) canvas.set(Math.cos(angle) * far - Math.sin(angle) * across, Math.sin(angle) * far + Math.cos(angle) * across, RIM);
      }
    }
    canvas.each((x, y) => {
      const lens = 4.2 * (1 - age * 2) * (1 - (y / 16) ** 2);
      if (lens > 0.4 && Math.abs(x) <= lens) canvas.set(x, y, RIM);
    });
  }
  const radius = 15 + 30 * easeOut(age);
  const thick = 5.5 * (1 - age) ** 1.3;
  canvas.each((x, y) => {
    const along = Math.abs(Math.atan2(y, x + 6)) / 1.05;
    if (along >= 1) return;
    const width = thick * (1 - along ** 2);
    const far = Math.hypot(x + 6, y);
    if (width >= 0.5 && far <= radius && far >= radius - width) canvas.set(x, y, radius - far < width * 0.5 ? RIM : 0xffdca4);
  });
}

function paintCaught(canvas: Canvas, age: number): void {
  const out = 0.45 + 0.55 * easeOut(age);
  for (const { angle, far, spin, life, color } of SHAVINGS) {
    if (age > life) continue;
    const [x, y, turn] = [Math.cos(angle) * far * out, Math.sin(angle) * far * out + 22 * age * age, angle + spin * age];
    canvas.line(x - Math.cos(turn) * 2, y - Math.sin(turn) * 2, x + Math.cos(turn) * 2, y + Math.sin(turn) * 2, color, age < 0.4 ? 2 : 1);
  }
  paintPrall(canvas, age);
  canvas.outline(INK, true);
}

// ---- Die Schwachstelle ----

/** Zwei Hälften einer Schale: Mitte und halbe Länge als Winkel, wohin sie springen und wie sie sich dabei drehen. Nach unten bleibt es offen, dort liegt meist der Boden. */
const HALVES = [
  // Links steht, wer zuschlägt. Dorthin springt nichts, nur hinauf, und es ist früher vorbei.
  { middle: -2.66, half: 0.8, to: [-2, -7], turn: -0.5, life: 0.6 },
  { middle: -0.46, half: 0.9, to: [11, -6], turn: 0.7, life: 1 },
] as const;
const SHELL_RADIUS = 13;

/** Die Schale steht um den Klatscher herum und lässt ihn frei. Kein anderer Treffer ist hohl und rund, das trägt auch ohne Farbe. */
function paintSplit(canvas: Canvas, age: number): void {
  const out = easeOut(age);
  for (const { middle, half, to, turn, life } of HALVES) {
    if (age >= life) continue;
    const thick = 4.4 * (1 - age / life) ** 0.7;
    canvas.each((x, y) => {
      const [dx, dy] = [x - to[0] * out, y - to[1] * out];
      const far = Math.hypot(dx, dy) - SHELL_RADIUS;
      const along = Math.abs(((Math.atan2(dy, dx) - middle - turn * out + 3 * Math.PI) % TURN) - Math.PI) / half;
      // Innen hell, außen warm wie das Fleisch darunter.
      if (along < 1 && Math.abs(far) <= (thick * Math.sqrt(1 - along ** 2)) / 2) canvas.set(x, y, far <= 0.5 ? RIM : (FLESH[1] ?? 0));
    });
  }
}

function paintWeak(canvas: Canvas, age: number): void {
  paintSplit(canvas, age);
  canvas.outline(INK, true);
}

export const BLOWS: Readonly<Record<BlowKind, Blow>> = {
  crust: { frames: 5, size: [76, 60], paint: paintCrustDust, shine: { frames: 2, paint: paintPuffs } },
  shatter: { frames: 8, size: [108, 104], paint: paintShatter, shine: {
      frames: 4,
      paint: (canvas, age) => {
        paintPieces(canvas, age);
        if (age < 0.25) paintCracks(canvas, age);
      },
    } },
  flesh: { frames: 3, size: [48, 44], paint: paintFlesh, shine: { frames: 2, paint: paintSmack } },
  heavy: {
    frames: 6,
    size: [132, 96],
    paint: paintHeavy,
    shine: {
      frames: 3,
      paint: paintWave,
    },
  },
  caught: { frames: 7, size: [120, 108], paint: paintCaught, shine: { frames: 4, paint: paintPrall } },
  weak: { frames: 4, size: [60, 60], paint: paintWeak, shine: { frames: 3, paint: paintSplit } },
};

export const isBlow = (kind: EffectKind): kind is BlowKind => kind in BLOWS;

function drawFrames({ frames, size: [width, height] }: Blow, paint: (canvas: Canvas, age: number, index: number) => void) {
  return Array.from({ length: frames }, (_, index) => {
    const canvas = new Canvas(width, height, -width / 2, -height / 2);
    paint(canvas, clamp(index / frames), index);
    return canvas.toImage();
  });
}

export const drawBlow = (kind: BlowKind) => drawFrames(BLOWS[kind], BLOWS[kind].paint);

export function drawBlowLight(kind: BlowKind) {
  const { shine } = BLOWS[kind];
  return shine ? drawFrames(BLOWS[kind], (canvas, age, index) => index < shine.frames && shine.paint(canvas, age)) : [];
}
