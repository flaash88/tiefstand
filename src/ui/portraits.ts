import type { Mood, PixelImage, VoiceId } from "../contracts";
import { Canvas, clouds, hash, pick, type Color, type Ramp } from "../art/stilprobe/pixels";

export const PORTRAIT_SIZE = 56;

const CAVE: Ramp = [0x0a1a24, 0x0f2833, 0x173844, 0x2b4a4c, 0x5a5a48, 0x8a6d42];
const SKIN = [0x5e3a30, 0x8f5b46, 0xb97d5e, 0xd9a27c, 0xedc49e] as const;
const HAIR = [0x55574f, 0x807f75, 0xaaa798, 0xcfcab8, 0xebe6d3] as const;
const SUIT: Ramp = [0x2c2823, 0x4a4136, 0x6b5d49, 0x8a7a5e, 0xb09f7c];
const BRASS = [0x4d3318, 0x7d5226, 0xa8682f, 0xc98f45, 0xe0b468] as const;
const COLLAR_SHADE = 0x1a1512;
const LID = 0x3a221c;
const IRIS = 0x1c3038;
const TEETH = 0xe9e3d0;
const LIP = 0x4a2e28;

/** Abstand zur Mitte einer Ellipse. Unter 1 liegt der Punkt darin. */
const within = (x: number, y: number, centerX: number, centerY: number, radiusX: number, radiusY: number) => Math.hypot((x - centerX) / radiusX, (y - centerY) / radiusY);

/** Veit, elf Jahre im Taucheranzug: Messingkragen, zu lange Haare, der Bart hat sich selbständig gemacht. Links brennt die Laterne. */
function paintVeit(canvas: Canvas, mood: Mood | undefined): void {
  canvas.each((x, y) => {
    const glow = Math.max(0, 1 - Math.hypot(x - 2, y - 44) / 46);
    canvas.set(x, y, pick(CAVE, 0.1 + glow * glow * 0.95 + (clouds(x / 9, y / 7, 31) - 0.5) * 0.12, x, y, 0.8));
  });
  paintSuit(canvas);

  // Wer nichts sagt, lässt den Kopf hängen.
  const drop = mood === "silent" ? 1 : 0;
  const put = (x: number, y: number, color: Color) => canvas.set(x, y + drop, color);
  canvas.each((x, y) => {
    const near = within(x, y, 28.5, 23, 11.6, 15.5);
    if (near <= 1 && y < 40) put(x, y, pick(SKIN, 0.72 - (x - 24) * 0.026 - Math.max(0, y - 26) * 0.012 - (near > 0.93 ? 0.2 : 0), x, y, 0.35));
  });
  const ear = [[16, 22, 2], [17, 21, 3], [16, 23, 3], [16, 24, 3], [16, 25, 2], [17, 22, 4], [17, 23, 1], [17, 24, 2], [17, 25, 3], [17, 26, 2]] as const;
  for (const [x, y, tone] of ear) put(x, y, SKIN[tone]);
  paintHair(put);
  paintEyes(put, mood);
  const nose = [
    [32, 21, 3], [32, 22, 4], [32, 23, 4], [33, 23, 3], [32, 24, 4], [33, 24, 4], [34, 24, 2], [32, 25, 4], [33, 25, 4], [34, 25, 3], [35, 25, 1],
    [31, 26, 3], [32, 26, 4], [33, 26, 4], [34, 26, 3], [35, 26, 2], [36, 26, 1], [31, 27, 2], [32, 27, 3], [33, 27, 3], [34, 27, 3], [35, 27, 2], [36, 27, 1],
    [32, 28, 1], [33, 28, 1], [34, 28, 1], [35, 28, 1],
  ] as const;
  for (const [x, y, tone] of nose) put(x, y, SKIN[tone]);
  for (const [x, y] of [[24, 27], [25, 27], [26, 27], [25, 28]] as const) put(x, y, 0xc9826a);
  paintBeard(put);
  paintMouth(put, mood);
}

type Put = (x: number, y: number, color: Color) => void;

function paintSuit(canvas: Canvas): void {
  canvas.each((x, y) => {
    if (y < 39) return;
    const side = (x - 27) / (11 + Math.sqrt(y - 39) * 4.6);
    if (Math.abs(side) > 1) return;
    const fold = Math.sin(x * 0.55 + y * 0.25) * 0.07;
    canvas.set(x, y, pick(SUIT, 0.62 - side * 0.28 - (y - 39) * 0.012 + fold - (Math.abs(side) > 0.93 ? 0.4 : 0), x, y, 0.4));
  });
  canvas.each((x, y) => {
    const near = within(x, y, 27.5, 45, 17, 6.6);
    if (near > 1) return;
    const isInside = y < 46 && within(x, y, 28, 43, 12, 4.4) < 1;
    canvas.set(x, y, isInside ? COLLAR_SHADE : pick(BRASS, 0.75 - (x - 27) * 0.018 - (y - 41) * 0.055 - (near > 0.92 ? 0.35 : 0), x, y, 0.35));
  });
  for (const [x, y] of [[14, 47], [20, 49], [27, 50], [34, 49], [41, 47]] as const) {
    canvas.set(x, y, BRASS[4]);
    canvas.set(x + 1, y, BRASS[3]);
    canvas.set(x, y + 1, BRASS[1]);
    canvas.set(x + 1, y + 1, BRASS[0]);
  }
}

function paintHair(put: Put): void {
  for (let y = 3; y < 30; y++) {
    for (let x = 11; x < 44; x++) {
      const outer = within(x, y, 28, 22, 13.4, 17.6);
      const isTop = y < 13 && outer < 1 && within(x, y, 29.8, 24.5, 11.2, 14.2) > 1;
      const isSide = y >= 11 && y < 27 && outer < 1.06 && x + (y % 3 === 0 ? 1 : 0) < (y < 20 ? 19 : 16);
      if (!(isTop || isSide) || hash(x >> 1, y >> 1, 77) < 0.04) continue;
      put(x, y, pick(HAIR, 0.78 - (x - 20) * 0.022 + Math.sin(x * 1.1 - y * 0.5) * 0.13 - (outer > 0.95 ? 0.25 : 0), x, y, 0.35));
    }
  }
}

function paintEyes(put: Put, mood: Mood | undefined): void {
  // Falten auf der Stirn.
  for (let x = 25; x < 36; x++) {
    if (x % 5) put(x, 14, SKIN[2]);
    if (x % 4 && x > 26) put(x, 16, SKIN[2]);
  }
  const lift = mood === "laughing" ? -1 : mood === "silent" ? 1 : 0;
  for (const [from, to, isFar] of [[23, 30, false], [34, 39, true]] as const) {
    for (let x = from; x <= to; x++) {
      const step = x - from;
      // Fragend hängen die Brauen außen. Schweigt er, hängen sie noch mehr.
      const sag = isFar ? step > (mood === "silent" ? 2 : 3) : step < (mood === "silent" ? 3 : 2);
      const y = 18 + lift + (sag ? 1 : 0);
      put(x, y, HAIR[x % 3 ? 4 : 3]);
      put(x, y + 1, HAIR[x % 2 ? 2 : 3]);
    }
  }
  const eyes: readonly (readonly [number, number])[] = [[25, 30], [35, 38]];
  for (const [from, to] of eyes) {
    if (mood === "laughing") {
      for (let x = from; x <= to; x++) put(x, x === from || x === to ? 23 : 22, LID);
      put(from - 1, 24, SKIN[1]);
    } else {
      const pupil = mood === "silent" ? from + 1 : to - 2;
      for (let x = from; x <= to; x++) {
        const isPupil = x === pupil || x === pupil + 1;
        put(x, 21, mood === "silent" ? SKIN[2] : LID);
        put(x, 22, isPupil ? IRIS : mood === "silent" ? 0x9a8f80 : TEETH);
        put(x, 23, mood === "silent" ? SKIN[2] : SKIN[1]);
      }
    }
    for (let x = from + 1; x < to; x++) put(x, 25, SKIN[2]);
  }
  for (const [x, y] of [[22, 22], [21, 21], [22, 24], [21, 25]] as const) put(x, y, SKIN[2]);
}

function paintBeard(put: Put): void {
  for (let y = 26; y < 49; y++) {
    for (let x = 15; x < 44; x++) {
      const near = within(x, y, 29, 36, 12.2, 11);
      const isBeard = x < 20 && y < 33 ? x < 18 + (y - 26) * 0.4 : y >= 30 - Math.max(0, 23 - x) * 0.7;
      if (near > 1 || !isBeard || hash(x, y >> 1, 91) < (near > 0.9 ? 0.3 : 0)) continue;
      const strand = Math.sin(x * 1.25 + Math.sin(y * 0.45) * 1.4) * 0.17;
      put(x, y, pick(HAIR, 0.8 - (x - 22) * 0.022 - (y - 30) * 0.012 + strand - (near > 0.9 ? 0.22 : 0), x, y, 0.3));
    }
  }
}

function paintMouth(put: Put, mood: Mood | undefined): void {
  for (let x = 24; x <= 41; x++) {
    const aside = Math.abs(x - 33.5);
    const top = 29 + (aside > 5 ? 1 : 0) + (aside > 7 ? 1 : 0);
    for (let y = top; y < top + 3; y++) put(x, y, HAIR[y === top ? 4 : (x + y) % 3 ? 3 : 2]);
  }
  if (mood === "laughing") {
    for (let x = 28; x <= 38; x++) {
      put(x, 33, x > 28 && x < 38 ? TEETH : LID);
      put(x, 34, 0x5a2c26);
      if (x > 29 && x < 37) put(x, 35, 0x8a463a);
    }
  } else if (mood === "silent") {
    for (let x = 30; x <= 36; x++) put(x, 34, LIP);
  } else {
    for (let x = 29; x <= 37; x++) put(x, 33, LIP);
    put(38, 32, LIP);
    put(31, 34, HAIR[1]);
    for (let x = 33; x <= 35; x++) put(x, 34, SKIN[2]);
  }
}

const PAINTERS: Readonly<Record<VoiceId, (canvas: Canvas, mood: Mood | undefined) => void>> = { veit: paintVeit };

/** Kleines Bild der Person, die gerade spricht. `null`, solange es von ihr noch keines gibt. */
export function drawPortrait(voice: VoiceId, mood?: Mood): PixelImage | null {
  const paint = Object.hasOwn(PAINTERS, voice) ? PAINTERS[voice] : undefined;
  if (!paint) return null;
  const canvas = new Canvas(PORTRAIT_SIZE, PORTRAIT_SIZE);
  paint(canvas, mood);
  return canvas.toImage();
}
