import type { PixelImage } from "../../contracts";
import { FOAM, GLOW, LIGHT, WATER } from "../stilprobe/palette";
import { Canvas, clamp, hash, mix, noise } from "../stilprobe/pixels";
import { type Berth, HOOK, paintArm, paintGlow, paintHull, paintInside, paintLamp, paintRower, strokeAt } from "./boat";
import type { Scene, Surface } from "./scene";
import { BOTTOM, crestAt, drawBank, drawGlints, drawGull, drawPinnacle, drawSky, drawSwell, HALF, type Pinnacle, type Swell } from "./sea";

/** Sekunden, in denen das Ruderblatt einsticht. Darauf hört der Klang. */
export const STROKES: readonly number[] = [30.6, 32.6, 34.6, 36.6];
const BEAT = 2;
const FRAMES = 28;
const TURN = 2 * Math.PI;

/** Ein wenig vor und nach der Einstellung, falls überblendet wird. */
export const START = 28.5;
const END = 39;
/** Fahrt durchs Wasser in Bildpunkten je Sekunde, dort, wo das Boot liegt. */
const SPEED = 15;

const strokePhase = (seconds: number) => (((seconds - (STROKES[0] ?? 0)) / BEAT) % 1 + 1) % 1;
/** Zurückgelegter Weg. Mit jedem Zug schießt das Boot an, beim Vorgreifen wird es langsamer. */
export const travelled = (seconds: number) => SPEED * (seconds - START - 0.17 * Math.sin((strokePhase(seconds) - 0.24) * TURN));

/** `pace`: wie schnell sie im Vergleich zum Boot nach hinten zieht. `drift`: eigene Fahrt der Dünung dazu. */
interface Row extends Swell {
  readonly pace: number;
  readonly drift: number;
  readonly heave: number;
  readonly period: number;
}
const ROWS: readonly Row[] = [
  { y: 160, end: 178, amplitude: 1.2, length: 46, haze: 0.84, seed: 101, light: 0.66, pace: 0.08, drift: 0.5, heave: 0.5, period: 5.1 },
  { y: 167, end: 188, amplitude: 1.8, length: 58, haze: 0.72, seed: 108, light: 0.6, pace: 0.14, drift: -0.6, heave: 0.8, period: 4.6 },
  { y: 176, end: 202, amplitude: 2.6, length: 74, haze: 0.57, seed: 115, light: 0.56, pace: 0.24, drift: 1, heave: 1.1, period: 4.9 },
  { y: 188, end: 220, amplitude: 3.4, length: 92, haze: 0.42, seed: 122, light: 0.5, pace: 0.38, drift: -1.4, heave: 1.5, period: 4.2 },
  { y: 204, end: 240, amplitude: 4.4, length: 118, haze: 0.27, seed: 129, light: 0.46, pace: 0.58, drift: 2, heave: 1.9, period: 4.5 },
  { y: 222, end: 262, amplitude: 4.6, length: 140, haze: 0.15, seed: 136, light: 0.42, pace: 0.8, drift: -1.6, heave: 2, period: 3.9 },
  // Ab hier vor dem Boot.
  { y: 243, end: 288, amplitude: 2.4, length: 104, haze: 0.06, seed: 143, light: 0.4, pace: 1, drift: 0, heave: 2.1, period: 3.7 },
  { y: 272, end: 326, amplitude: 6, length: 190, haze: 0, seed: 150, light: 0.31, pace: 1.35, drift: 2.4, heave: 2.6, period: 4.4 },
  { y: 308, end: BOTTOM, amplitude: 7, length: 260, haze: 0, seed: 157, light: 0.17, pace: 1.8, drift: -2, heave: 3.2, period: 5.2 },
];
/** Die Reihe, in der das Boot liegt: Sie verdeckt den Kiel, und mit ihr hebt es sich. */
const FLOAT_ROW = 6;
const WATERLINE = 240;

const NEEDLES: readonly (Pinnacle & { readonly pace: number })[] = [
  { x: 262, top: 74, width: 33, distance: 0.52, seed: 5, pace: 0.05 },
  { x: -262, top: 88, width: 26, distance: 0.62, seed: 6, pace: 0.04 },
  { x: 372, top: 60, width: 36, distance: 0.6, seed: 9, pace: 0.045 },
  { x: -388, top: 44, width: 46, distance: 0.48, seed: 12, pace: 0.09 },
  { x: -196, top: 52, width: 40, distance: 0.36, seed: 21, pace: 0.11 },
  { x: 118, top: 26, width: 47, distance: 0.2, seed: 33, pace: 0.16 },
];

const wave = (seconds: number, period: number, offset = 0) => Math.sin((seconds / period + offset) * TURN);
const shiftOf = ({ pace, drift }: Row, seconds: number) => pace * travelled(seconds) + drift * (seconds - START);
const heaveOf = ({ heave, period, seed }: Row, seconds: number) => heave * (wave(seconds, period, seed * 0.37) + 0.3 * wave(seconds, period * 0.61, seed * 0.11));

/** Mitte des Boots, von der Bildmitte aus. Es zieht langsam durchs Bild und ruckt mit jedem Schlag ein wenig vor. */
const boatX = (seconds: number) => -50 + 8.6 * (seconds - 31) - 2.4 * Math.sin((strokePhase(seconds) - 0.24) * TURN);

const TILTS = 5;
const TILT_STEP = 0.0115;
/** Der Bug taucht ein, wenn die Welle unter dem Heck steht, und hebt sich im Zug. */
const tiltAt = (seconds: number) => 0.017 * wave(seconds, 3.7, 0.12) - 0.008 * wave(strokePhase(seconds), 1, -0.05);

interface Piece {
  readonly width: number;
  readonly height: number;
  readonly left: number;
  readonly top: number;
}
/** So viel Platz braucht jedes Stück um die Mitte des Boots. Knapp, denn die Ruderin hat viele Bilder. */
const HULL: Piece = { width: 184, height: 82, left: -90, top: -70 };
const BODY: Piece = { width: 100, height: 78, left: -40, top: -90 };
const ARM: Piece = { width: 82, height: 68, left: -54, top: -52 };
const paintPiece = ({ width, height, left, top }: Piece, tilt: number, paint: (canvas: Canvas, berth: Berth) => void): PixelImage => {
  const canvas = new Canvas(width, height, left, top);
  paint(canvas, { x: 0, y: 0, scale: 1, tilt });
  return canvas.toImage();
};

/** Spritzer beim Einstechen: eine kleine Krone, die auseinanderfällt. */
function drawSplash(): readonly PixelImage[] {
  return Array.from({ length: 7 }, (_, frame) => {
    const canvas = new Canvas(34, 22, -17, -18);
    const age = (frame + 0.6) / 7;
    for (let drop = 0; drop < 24; drop++) {
      const aim = drop / 11.5 - 1 + (hash(drop, 1, 61) - 0.5) * 0.3;
      const force = 0.5 + hash(drop, 2, 61) * 0.8;
      const x = aim * 15 * age * force;
      const y = -(33 * force * (1 - Math.abs(aim) * 0.55) * age - 30 * age * age);
      if (y > 1 || hash(drop, 3, 61) < age - 0.25) continue;
      canvas.set(x, y, drop % 3 === 0 ? FOAM : LIGHT);
      if (drop % 3 !== 1 && age < 0.55) canvas.set(x, y + 1, WATER[7] ?? 0);
    }
    for (let x = -11; x <= 11; x++) if (noise(x / 2.6, frame * 0.5, 62) > 0.3 + age * 0.4 && Math.abs(x) < 4 + age * 9) canvas.set(x, Math.abs(x) > 5 ? 0 : 1, FOAM);
    return canvas.toImage();
  });
}

/** Ringe, flach in der Aufsicht. Erst zwei klare Linien, am Ende nur noch Punkte. */
function drawRings(): readonly PixelImage[] {
  const count = 14;
  return Array.from({ length: count }, (_, frame) => {
    const canvas = new Canvas(80, 20, -40, -10);
    const age = (frame + 1) / count;
    for (const [radius, strength, seed] of [[6 + age * 31, 1 - age * 0.85, 1], [age * 25 - 5, 0.95 - age, 2]] as const) {
      const steps = Math.ceil(Math.max(0, radius) * 8);
      for (let step = 0; step < steps; step++) {
        const angle = (step / steps) * TURN;
        // In Bögen gebrochen, die mit dem Alter kürzer werden. Vorn fängt der Ring Licht, hinten liegt er im Schatten.
        if (noise(Math.cos(angle) * 4 + 9, Math.sin(angle) * 2 + 9, 63 + seed) > strength * 0.85 + 0.08) continue;
        const y = Math.sin(angle) * radius * 0.22;
        canvas.set(Math.cos(angle) * radius, y, y > 0 ? 0xa9d8c8 : (WATER[6] ?? 0));
      }
    }
    return canvas.toImage();
  });
}

/** Spiegelbild des Rumpfs, kopfüber und zerlaufen. Es wird streifenweise versetzt gemalt. */
const MIRROR = { width: 190, height: 30 } as const;
function drawMirror(): PixelImage {
  const canvas = new Canvas(MIRROR.width, MIRROR.height, -MIRROR.width / 2, 0);
  canvas.each((x, y) => {
    const edge = 74 - y * 1.1 + (noise(x / 6, y / 1.5, 41) - 0.5) * 20;
    if (Math.abs(x - 2) > edge) return;
    const color = y < 14 ? mix(0x4a2f33, WATER[1] ?? 0, 0.45) : y < 18 ? mix(WATER[5] ?? 0, WATER[2] ?? 0, 0.5) : (WATER[1] ?? 0);
    canvas.wash(x, y, color, 0.8 * (1 - y / MIRROR.height) ** 0.8, 6);
  });
  return canvas.toImage();
}

/** Das Licht der Laterne auf dem Wasser: eine zerrissene Straße aus Strichen. */
const STREET = { width: 44, height: 54 } as const;
function drawStreet(): PixelImage {
  const canvas = new Canvas(STREET.width, STREET.height, -STREET.width / 2, 0);
  canvas.each((x, y) => {
    const wide = 6 + y * 0.2;
    const near = 1 - Math.abs(x) / wide;
    const stripe = noise(x / 7, y / 1.4, 47);
    if (near > 0 && stripe > 0.42) canvas.wash(x, y, stripe > 0.6 ? GLOW : 0xffb347, near * 0.95 * (1 - y / STREET.height) ** 0.7, 5);
  });
  return canvas.toImage();
}

/** Gischt an der Wasserlinie, vier Bilder. Am Bug steht ein kleiner Schnurrbart. */
function drawHullFoam(): readonly PixelImage[] {
  return Array.from({ length: 4 }, (_, frame) => {
    const canvas = new Canvas(176, 8, -88, -3);
    for (let x = -78; x < 76; x++) {
      const lace = noise((x + frame * 5) / 6, frame * 0.7, 53);
      const y = Math.round(noise((x + frame * 3) / 9, 5, 54) * 1.6);
      if (lace > 0.46) canvas.set(x, y, lace > 0.6 ? 0xe3f1dc : 0x9fd0c4);
      if (x > 56 && noise(x / 3, frame, 55) > 0.4) canvas.set(x + 2, y - 1 + ((x - 56) >> 3), FOAM);
      if (noise((x + frame * 7) / 8, 9, 56) > 0.7) canvas.set(x - 4, y + 2, WATER[7] ?? 0);
    }
    return canvas.toImage();
  });
}

function drawLight(radius: number, amount: number, steps: number): PixelImage {
  const canvas = new Canvas(2 * radius + 1, 2 * radius + 1, -radius, -radius);
  paintGlow(canvas, 0, 0, radius, amount, steps);
  return canvas.toImage();
}

/** Von der Bildmitte aus: Reihe, Stelle, Tiefe unter dem Kamm, Größe, Takt. */
const GLINTS = Array.from({ length: 46 }, (_, i) => ({
  row: 1 + Math.floor(hash(i, 1, 81) * 8),
  x: (hash(i, 2, 81) - 0.5) * 2 * HALF,
  depth: 1 + hash(i, 3, 81) * 13,
  size: hash(i, 4, 81),
  period: 2.2 + hash(i, 5, 81) * 2.6,
  offset: hash(i, 6, 81),
}));

/** So weit wandert eine Reihe höchstens nach links, um so viel länger muss ihr Bild sein. */
const reachOf = (row: Row) => Math.ceil(Math.max(shiftOf(row, END), 0)) + 4;

/** Wo das Meer liegt: `middle` ist die Bildmitte, `drop` verschiebt den Bildaufbau nach unten. */
interface Place {
  readonly middle: number;
  readonly drop: number;
  /** Zeitpunkt der Fahrt. Er bestimmt, wie weit die Reihen schon vorbeigezogen sind. */
  readonly at: number;
  /** Zeit für das Heben und Senken. */
  readonly seconds: number;
}

export interface Sea {
  readonly rows: number;
  /** Eine Reihe Dünung mit ihren Glanzlichtern, 0 ist die fernste. */
  paintRow(surface: Surface, row: number, place: Place): void;
}

/** Überfahrt und Ankunft fahren über dasselbe Meer. */
export function createSea(): Sea {
  const rows = ROWS.map((row) => {
    const back = Math.min(0, Math.floor(shiftOf(row, END)));
    return { row, art: drawSwell(row, back - HALF, 2 * HALF + reachOf(row) - back) };
  });
  const glints = drawGlints();
  return {
    rows: rows.length,
    paintRow(surface, i, { middle, drop, at, seconds }) {
      const entry = rows[i];
      if (!entry) return;
      const { row, art } = entry;
      surface.draw(art.image, middle + art.left - shiftOf(row, at), drop + art.top + heaveOf(row, seconds));
      for (const glint of GLINTS) {
        if (glint.row !== i) continue;
        const life = wave(seconds, glint.period, glint.offset);
        if (life < 0.15) continue;
        const image = glints[Math.min(3, Math.floor((glint.size * 0.5 + (i / 8) * 0.5) * 4))];
        const slide = glint.x - (shiftOf(row, at) + life * 3);
        const wrapped = ((((slide + HALF) % (2 * HALF)) + 2 * HALF) % (2 * HALF)) - HALF;
        const crest = crestAt(row, wrapped + shiftOf(row, at));
        if (image) surface.draw(image, middle + wrapped, drop + row.y + crest + heaveOf(row, seconds) + glint.depth * (0.3 + i * 0.12), { alpha: life * (i > 7 ? 0.22 : 0.6) });
      }
    },
  };
}

/** Boot im Nebel, 29,9 bis 37,8 Sekunden. */
export function createVoyage(sea: Sea = createSea()): Scene {
  const sky = drawSky(8);
  const needles = NEEDLES.map((needle) => ({ ...drawPinnacle(needle), pace: needle.pace }));
  const pale = drawBank(620, 56, 0xd8dcc8, 1.35, 201);
  const dim = drawBank(560, 46, 0xb2c3b8, 0.95, 202);
  const wisp = drawBank(340, 26, 0xcfdac8, 0.72, 203);
  const gull = drawGull();
  const insides = Array.from({ length: TILTS }, (_, i) => paintPiece(HULL, (i - 2) * TILT_STEP, paintInside));
  const hulls = Array.from({ length: TILTS }, (_, i) => paintPiece(HULL, (i - 2) * TILT_STEP, paintHull));
  const rowers = Array.from({ length: FRAMES }, (_, i) => paintPiece(BODY, 0, (canvas, berth) => paintRower(canvas, berth, i / FRAMES)));
  const arms = Array.from({ length: FRAMES }, (_, i) => paintPiece(ARM, 0, (canvas, berth) => paintArm(canvas, berth, i / FRAMES)));
  const lamp = (() => {
    const canvas = new Canvas(13, 16, -6, 0);
    paintLamp(canvas, { x: 0, y: 0, scale: 1 }, { x: 0, y: 0 }, true);
    return canvas.toImage();
  })();
  const [splash, rings, mirror, street, hullFoam] = [drawSplash(), drawRings(), drawMirror(), drawStreet(), drawHullFoam()];
  const [halo, core] = [drawLight(66, 0.62, 24), drawLight(26, 0.3, 20)];

  return {
    paint(surface, at, view) {
      const seconds = clamp(at, START, END);
      const middle = view.width / 2;
      const drop = (view.height - 360) / 2;
      const phase = strokePhase(seconds);
      const way = travelled(seconds);

      surface.draw(sky.image, middle + sky.left - way * 0.03, drop + sky.top);
      for (const { image, left, top, pace } of needles) surface.draw(image, middle + left - way * pace, drop + top);
      // Zwei Möwen, weit weg. Sie schlagen dreimal, dann gleiten sie.
      for (const [i, bird] of [{ x: 40, y: 74 }, { x: 58, y: 82 }].entries()) {
        const beat = (seconds * 0.9 + i * 0.4) % 3;
        const frame = beat < 1.4 ? Math.floor((beat / 1.4) * 12) % 4 : 1;
        const image = gull[frame];
        if (image) surface.draw(image, middle + bird.x - (seconds - START) * (7 + i * 0.4), drop + bird.y + wave(seconds, 3.4, i * 0.3) * 2, { alpha: 0.6 });
      }
      const bank = (image: PixelImage, x: number, y: number, speed: number, alpha: number) =>
        surface.draw(image, middle + x - (seconds - START) * speed, drop + y + wave(seconds, 7, x * 0.01) * 1.2, { alpha });
      bank(pale, -470, 112, 3, 0.95);
      bank(pale, -60, 118, 4.4, 1);

      const x = middle + boatX(seconds);
      const float = ROWS[FLOAT_ROW];
      const rise = float ? heaveOf(float, seconds - 0.12) : 0;
      const y = drop + WATERLINE + rise;
      const tilt = tiltAt(seconds);
      const still = clamp(Math.round(tilt / TILT_STEP) + 2, 0, TILTS - 1);
      const frame = Math.floor(phase * FRAMES) % FRAMES;
      const piece = (image: PixelImage | undefined, { left, top }: Piece) => image && surface.draw(image, x + left, y + top);
      const lampX = x + HOOK.x - HOOK.y * tilt;
      const lampY = y + HOOK.y + HOOK.x * tilt;

      for (let i = 0; i < sea.rows; i++) {
        if (i === FLOAT_ROW) {
          surface.draw(halo, lampX - 66, lampY - 58, { alpha: 0.86 + 0.06 * wave(seconds, 1.7) + 0.04 * wave(seconds, 0.73) });
          piece(insides[still], HULL);
          piece(rowers[frame], BODY);
          piece(hulls[still], HULL);
        }
        sea.paintRow(surface, i, { middle, drop, at: seconds, seconds });
        if (i === 0) bank(pale, -330, 134, 4, 1);
        if (i === 1) bank(pale, 60, 138, 5, 1);
        if (i === 2) bank(pale, -640, 150, 6.5, 0.9);
        if (i === 3) bank(pale, 40, 160, 8, 0.7);
        if (i === 4) bank(wisp, -260, 186, 9, 0.9);
        if (i === 5) bank(wisp, 170, 206, 11, 0.7);
        if (i === FLOAT_ROW) paintWake();
      }
      bank(dim, -520, 240, 15, 0.9);
      bank(dim, -60, 236, 17, 0.85);
      bank(dim, 330, 244, 16, 0.85);
      bank(wisp, 120, 226, 24, 0.6);

      function paintWake(): void {
        for (let strip = 0; strip < 10; strip++) {
          const sway = wave(seconds, 1.9, strip * 0.23) * (0.6 + strip * 0.32);
          surface.draw(mirror, x - MIRROR.width / 2 + sway, y + 3 + strip * 3, { part: { x: 0, y: strip * 3, width: MIRROR.width, height: 3 }, alpha: 0.85 });
        }
        for (let strip = 0; strip < 18; strip++) {
          const sway = wave(seconds, 1.4, strip * 0.31) * (1 + strip * 0.16);
          surface.draw(street, lampX - STREET.width / 2 + sway + 3, y + 5 + strip * 3, { part: { x: 0, y: strip * 3, width: STREET.width, height: 3 }, alpha: 0.75 + 0.2 * wave(seconds, 0.9, strip * 0.4) });
        }
        const foam = hullFoam[Math.floor(seconds * 5) % hullFoam.length];
        if (foam) surface.draw(foam, x - 88, y - 2, { alpha: 0.9 });
        // Ringe bleiben im Wasser stehen, das Boot fährt davon.
        for (let stroke = -1; stroke <= 4; stroke++) {
          const entry = (STROKES[0] ?? 0) + stroke * BEAT;
          for (const [delay, share] of [[0, 1], [0.86, 0.75]] as const) {
            const age = seconds - entry - delay;
            const ring = rings[Math.floor((age / 2.1) * rings.length)];
            if (age < 0 || !ring) continue;
            const born = entry + delay;
            const spot = middle + boatX(born) + strokeAt(delay / BEAT).tip.x - (way - travelled(born));
            surface.draw(ring, spot - 40, y - 4, { alpha: share });
          }
        }
        piece(arms[frame], ARM);
        const burst = splash[Math.floor(((phase * BEAT) / 0.5) * splash.length)];
        if (burst) surface.draw(burst, x + strokeAt(0).tip.x - 17 - phase * 30, y - 14);
        // Vom Blatt tropft es, solange es zurückschwingt.
        for (let drip = 0; drip < 4; drip++) {
          const fall = (phase - 0.5 - drip * 0.07) * BEAT;
          if (fall < 0 || fall > 0.32) continue;
          const from = strokeAt(0.5 + drip * 0.07).tip;
          surface.rect(x + from.x + 2 - fall * 8, y + from.y + 2 + fall * fall * 130, 1, 1, LIGHT, 0.9);
        }
        const swing = 1.4 * wave(seconds, 1.55) + 0.8 * wave(seconds, 3.7, 0.2);
        surface.draw(lamp, lampX - 6 + swing, lampY);
        surface.draw(core, lampX - 26 + swing, lampY - 17, { isLight: true, alpha: 0.5 + 0.05 * wave(seconds, 0.73) });
      }
    },
  };
}
