import type { PixelImage, Vec2 } from "../../contracts";
import { BERTH, SHORE } from "../landscape/props";
import { GLOW, WATER } from "../stilprobe/palette";
import { Canvas, clamp, clouds, pick, type Ramp } from "../stilprobe/pixels";
import { drawBoatFrames } from "./boat";
import { LAST_STROKE, smooth, type Surface, type View } from "./scene";
import { createSea, type Sea, START } from "./voyage";

/** Hier stößt es an, danach zieht eine Nebelbank vorbei. Reißt sie auf, liegt es leer da, und wer darin saß, ist schon oben. */
export const LANDED = 40.3;
/** Ab hier sieht man durch die ersten Löcher die echte Welt. Vorher muss sie fertig sein. */
export const TEARS_AT = 41.3;
/** So weit weg vom linken Rand soll die Mitte des Boots zu sehen sein. */
const BERTH_MARGIN = 125;
/** Danach liegt nichts mehr über der Welt. */
export const CLEAR_AT = 46.7;

/** Die Lampe am Steg und die im Haus. Beide gehen vor dem Haus selbst auf. */
const LAMPS = [
  { x: 783, y: 104, from: 38.9, size: 1 },
  { x: 902, y: 95, from: 40.5, size: 0.8 },
] as const;

const FOG: Ramp = [0xb9c9b8, 0xc7d2bf, 0xd3d9c5, 0xdfe2cd, 0xe9e8d5, 0xf1eedc];
/** So breit sind die Bänke, dann wiederholen sie sich ohne Naht. */
const LOOP = 900;
const COVER_HEIGHT = 420;

/** Wolken, die am rechten Rand wieder zum linken passen. */
const looping = (x: number, y: number, across: number, down: number, seed: number) => {
  const share = x / LOOP;
  return clouds(x / across, y / down, seed) * share + clouds((x + LOOP) / across, y / down, seed) * (1 - share);
};

function drawFog(): PixelImage {
  const canvas = new Canvas(LOOP, COVER_HEIGHT);
  canvas.each((x, y) => {
    // Flach gezogene Bänke, darin feinere Schlieren. Nach unten wird es heller, dort liegt der Nebel am dichtesten.
    const level = looping(x, y, 150, 26, 811) * 0.75 + looping(x, y, 48, 9, 812) * 0.35;
    canvas.set(x, y, pick(FOG, 0.05 + level * 0.75 + (y / COVER_HEIGHT) * 0.3, x, y, 0.7));
  });
  return canvas.toImage();
}

/** Einzelne Bänke zum Drüberziehen, dazwischen ist nichts. */
function drawBanks(seed: number, height: number): PixelImage {
  const canvas = new Canvas(LOOP, height);
  canvas.each((x, y) => {
    const middle = 1 - Math.abs((y / height) * 2 - 1);
    const thick = looping(x, y, 120, 20, seed) * 1.5 + looping(x, y, 40, 8, seed + 1) * 0.5 - 1.02;
    if (thick > 0) canvas.wash(x, y, FOG[4] ?? 0, Math.min(0.9, thick * 2.4) * clamp(middle * 2.2), 7);
  });
  return canvas.toImage();
}

/** Weicher, ausgefranster Fleck. Als Loch reißt er den Nebel auf, in Nebelfarbe deckt er zu. `tall`: Höhe zur Breite. */
function drawBlob(radius: number, color: number, tall = 0.7): PixelImage {
  const canvas = new Canvas(Math.ceil(radius * 2.7), Math.ceil(radius * 2.7 * tall), Math.ceil(-radius * 1.35), Math.ceil(-radius * 1.35 * tall));
  canvas.each((x, y) => {
    const far = Math.hypot(x / 1.3, y / 1.3 / tall) / radius;
    const amount = (1 - far) * 2.6 + (clouds(x / (radius * 0.5) + 40, y / (radius * 0.22) + 40, 831) - 0.5) * 2.4 * clamp(far * 1.6);
    if (far < 1) canvas.wash(x, y, color, amount * clamp((1 - far) * 7), 8);
  });
  return canvas.toImage();
}

function drawGlow(radius: number): PixelImage {
  const canvas = new Canvas(radius * 2, radius * 2, -radius, -radius);
  canvas.each((x, y) => {
    const far = Math.hypot(x, y) / radius;
    if (far < 1) canvas.wash(x, y, far < 0.09 ? 0xfff3c8 : GLOW, far < 0.09 ? 1 : (1 - far) ** 1.6 * 0.85, 9);
  });
  return canvas.toImage();
}

/** Ein Band, das endlos weiterzieht. */
const loop = (surface: Surface, image: PixelImage, shift: number, y: number, width: number, alpha: number) => {
  if (alpha <= 0) return;
  for (let x = -(((shift % LOOP) + LOOP) % LOOP); x < width; x += LOOP) surface.draw(image, x, y, { alpha });
};
const centered = (surface: Surface, image: PixelImage, x: number, y: number, options: Parameters<Surface["draw"]>[3]) =>
  surface.draw(image, x - image.width / 2, y - image.height / 2, options);

const RADII = [16, 30, 52, 84, 126, 180, 250] as const;

/**
 * Wo der Nebel aufreißt, in Bildpunkten der Welt. Zuerst im Haus, dann am Steg, und beim Boot erst, wenn niemand mehr
 * darin sitzt.
 */
const HOLES = [
  { x: 905, y: 98, from: TEARS_AT, seconds: 1.7, radius: 150 },
  { x: 850, y: 112, from: 41.7, seconds: 1.7, radius: 126 },
  { x: 975, y: 120, from: 41.8, seconds: 1.8, radius: 150 },
  { x: 880, y: 190, from: 42, seconds: 1.9, radius: 180 },
  { x: 790, y: 60, from: 42.2, seconds: 1.8, radius: 150 },
  { x: 1040, y: 60, from: 42.3, seconds: 2, radius: 200 },
  { x: 980, y: 260, from: 42.4, seconds: 1.9, radius: 230 },
  { x: 770, y: 250, from: 42.7, seconds: 1.8, radius: 190 },
  { x: 1120, y: 180, from: 42.8, seconds: 1.8, radius: 240 },
  { x: 660, y: 40, from: 43, seconds: 1.9, radius: 210 },
  { x: BERTH.x, y: 170, from: 43.4, seconds: 1.7, radius: 200 },
  { x: 610, y: 290, from: 43.3, seconds: 1.8, radius: 240 },
  { x: 540, y: 120, from: 43.6, seconds: 1.8, radius: 250 },
  { x: 870, y: 350, from: 43.1, seconds: 1.8, radius: 250 },
] as const;

export interface Arrival {
  /** `origin`: Stelle der Welt in der linken oberen Ecke, in Bildpunkten der Welt. */
  paint(surface: Surface, seconds: number, view: View, origin: Vec2): void;
}

/** Die letzte Einstellung liegt über der echten Spielansicht und gibt sie Stück für Stück frei. */
export function createArrival(sea: Sea = createSea()): Arrival {
  const [fog, banks, frontBanks] = [drawFog(), drawBanks(841, 200), drawBanks(851, 130)];
  const holes = RADII.map((radius) => drawBlob(radius, 0xffffff));
  const puffs = [70, 105].map((radius) => drawBlob(radius, FOG[4] ?? 0, 0.42));
  const glow = drawGlow(40);
  const spark = drawGlow(15);
  const boat = drawBoatFrames();

  return {
    paint(surface, seconds, { width, height }, corner) {
      // In schmalen Fenstern läge das Boot halb neben dem Bild. Dann schaut man zuerst zu ihm und folgt danach dem Licht zum
      // Haus. Sobald der Nebel aufreißt, muss alles genau über der Welt liegen.
      const widest = Math.max(0, corner.x + BERTH_MARGIN - BERTH.x);
      const pan = widest * smooth(LANDED - 0.4, TEARS_AT, seconds);
      const origin = { x: corner.x - widest + pan, y: corner.y };
      const shore = SHORE - origin.y;
      const cover = 1 - smooth(43.6, 46, seconds);
      if (cover > 0) {
        loop(surface, fog, 300 + pan * 0.6 + seconds * 5, shore - COVER_HEIGHT + 60, width, 1);
        if (shore - COVER_HEIGHT + 60 > 0) surface.rect(0, 0, width, shore - COVER_HEIGHT + 60, FOG[2] ?? 0);
        // Das Meer der Überfahrt, nur träger: Hier liegt das Riff davor.
        const place = { middle: width / 2 - pan, drop: shore - 175, at: START + (seconds - 37) * 0.35, seconds };
        if (shore + 200 < height) surface.rect(0, shore + 200, width, height - shore - 200, WATER[0] ?? 0);
        for (let row = 0; row < sea.rows; row++) {
          if (row === 2) paintBoat();
          sea.paintRow(surface, row, place);
          if (row === 1) loop(surface, banks, pan + seconds * 11, shore - 150, width, 0.9);
        }
        loop(surface, banks, 420 + pan + seconds * 14, shore - 70, width, 0.5);
        for (const { x, y, from, seconds: lasts, radius } of HOLES) {
          const size = radius * smooth(from, from + lasts, seconds);
          const next = RADII.findIndex((candidate) => candidate > size);
          const last = next < 0 ? RADII.length - 1 : next - 1;
          const spot = [x - origin.x, y - origin.y] as const;
          const [small, big] = [holes[last], next < 0 ? undefined : holes[next]];
          // Der Anfang kommt weich, sonst steht zuerst ein runder Fleck im Wasser.
          const start = smooth(from, from + 0.9, seconds);
          if (small) centered(surface, small, ...spot, { isHole: true, alpha: start });
          const below = last < 0 ? 0 : (RADII[last] ?? 0);
          if (big && size > below) centered(surface, big, ...spot, { isHole: true, alpha: (start * (size - below)) / ((RADII[next] ?? 1) - below) });
        }
        surface.fade(1 - cover);
      }
      for (const { x, y, from, size } of LAMPS) {
        // Reißt der Nebel auf, übernimmt das Licht der echten Lampe.
        const alpha = smooth(from, from + 0.9, seconds) * (1 - smooth(42.2, 43.6, seconds)) * (0.93 + 0.07 * Math.sin(seconds * 2.3 + x));
        if (alpha > 0) centered(surface, glow, x - origin.x, y - origin.y, { alpha: alpha * size });
      }
      // Die Bank, die das Aussteigen verdeckt. Erst wenn sie ganz dicht ist, verschwindet das Boot dahinter.
      const drift = (seconds - 41.6) * 26;
      const dense = smooth(40.6, 41.7, seconds) * (1 - smooth(42.9, 44.6, seconds));
      if (dense > 0) {
        for (const [i, [dx, dy]] of ([[-60, 6], [20, -8], [-15, 16], [62, 8], [-20, -14], [-100, -4], [5, 4]] as const).entries()) {
          const puff = puffs[i % 2];
          if (puff) centered(surface, puff, BERTH.x - origin.x + dx + drift * (0.5 + (i % 3) * 0.2), shore - 16 + dy * 0.5, { alpha: dense });
        }
      }
      // Fetzen ziehen noch eine Weile davon, dann liegt nichts mehr über der Welt.
      const wisps = smooth(37.8, 38.6, seconds) * (1 - smooth(43.8, CLEAR_AT - 0.1, seconds));
      loop(surface, frontBanks, 200 + pan + seconds * 24, shore - 70, width, 0.6 * wisps);
      loop(surface, banks, 500 + pan + seconds * 17, shore - 240, width, 0.55 * wisps);

      function paintBoat(): void {
        if (seconds > 42.2) return;
        // Es gleitet aus und stößt an: ein kleiner Ruck zurück, dann liegt es.
        const way = seconds < LANDED ? 1 - (1 - clamp((seconds - 36.5) / (LANDED - 36.5))) ** 1.5 : 1;
        const bump = seconds < LANDED ? 0 : Math.exp(-(seconds - LANDED) * 5) * Math.sin((seconds - LANDED) * 16) * 3;
        const x = BERTH.x - 56 * (1 - way) - bump;
        const bob = Math.sin(seconds * 1.7) * 0.8;
        const stroke = ((seconds - LAST_STROKE) / 2 + 2) % 1;
        const frame = seconds < 39.8 ? boat.rowing[Math.floor(stroke * boat.rowing.length)] : boat.rowing[0];
        const left = x - origin.x - boat.width / 2;
        if (frame) surface.draw(frame, left, shore - boat.waterline + bob);
        centered(surface, spark, left + boat.lantern.x, shore - boat.waterline + bob + boat.lantern.y, { alpha: 0.7 });
      }
    },
  };
}

/** Taucht den Schnitt vom Meer zum Hafen in Weiß. */
export const whiteout = (seconds: number): number => smooth(37.45, 38, seconds) * (1 - smooth(38.05, 38.7, seconds));
export const WHITE = FOG[4] ?? 0xffffff;
