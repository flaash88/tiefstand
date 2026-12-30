import type { PixelImage } from "../../contracts";
import { AMBER, GLOW, HOT, INK, IRON, LIME, ROCK, RUST, WATER, WOOD } from "../stilprobe/palette";
import { Canvas, type Color, clamp, clouds, dither, hash, mix, noise, pick, type Ramp, smooth } from "../stilprobe/pixels";

/** Was vom Zimmer gemalt ist. Weit über den Bildausschnitt hinaus, damit auch breite Schirme nie an eine Kante stoßen. */
export const ROOM = { left: -120, top: -22, width: 1024, height: 406 };
/** Höhen, an denen alles hängt: Deckenbalken, Täfelung, Sesselleiste, Boden, Tischplatte. */
const BEAM = 8;
const RAIL = 209;
const SKIRTING = 275;
const FLOOR = 285;
const DESK = 222;

/** Was die Scheibe frei lässt. Hier ist das Bild vom Zimmer durchsichtig. */
export const PANE = { left: 104, right: 305, top: 43, bottom: 201 };
const MULLION = { left: 202, right: 207 };
const TRANSOM = { top: 96, bottom: 100 };

/** Das Funkgerät. Von seiner Skala kommt das ganze warme Licht. */
export const RADIO = { left: 427, right: 512, top: 164, bottom: 218 };
/** Drehpunkt des kleinen Zeigers. */
export const METER = { x: 497, y: 182, length: 10 };
export const CLOCK = { x: 380, y: 86, radius: 20 };

const PAPER: Ramp = [0x0e3946, 0x1f4c56, 0x3d6a6c, 0x6b8f88, 0xa3b9a6, 0xd6d9bf];
const CLOTH: Ramp = [0x07202c, 0x0a2b38, 0x0f3d4b, 0x144f5c, 0x1b626c, 0x2a7a7e];
/** Hammerschlaglack: ein graues Grün, das neben den Vorhängen besteht, ohne zu leuchten. */
const LACQUER: Ramp = [0x08191f, 0x0f2b30, 0x184040, 0x24564f, 0x3a7264, 0x679a82];
const COAT: Ramp = [0x07131d, 0x0d1d2a, 0x142a38, 0x1d3a49, 0x2b505c];

/** Wie viel vom Licht der Skala hier ankommt. Tischplatte, Kiste und Deckel werfen Schatten. */
export function lampAt(x: number, y: number): number {
  const away = Math.hypot(x - 462, (y - 178) * 1.08);
  let light = 0.5 * (1 - smooth(24, 205, away)) + 0.5 * Math.exp(-away / 46);
  if (y > DESK + 9) {
    const open = 1 - 0.8 * smooth(DESK + 4, 330, y);
    const covered = 0.34 * (1 - smooth(DESK + 9, 330, y)) + 0.04;
    light *= open + (covered - open) * smooth(362, 404, x);
  }
  if (x > 696 && y > 126) light *= 1 - 0.7 * smooth(696, 712, x);
  return light;
}

/** Was vom Abend noch durchs Fenster kommt: neben der Scheibe am meisten, in den Ecken fast nichts. */
function duskAt(x: number, y: number): number {
  const away = Math.hypot((x - 205) * 0.8, (y - 150) * 1.1);
  return 0.66 + 0.44 * Math.exp(-((away / 210) ** 2)) - 0.16 * smooth(560, 900, x);
}

/** Werte über das ganze Zimmer, nur alle `step` Bildpunkte gerechnet. Licht und Flecken ändern sich langsam, Rechnen kostet. */
function field(step: number, at: (x: number, y: number) => number): (x: number, y: number) => number {
  const wide = Math.ceil(ROOM.width / step) + 1;
  const values = new Float32Array(wide * (Math.ceil(ROOM.height / step) + 1));
  for (let i = 0; i < values.length; i++) values[i] = at(ROOM.left + (i % wide) * step, ROOM.top + Math.floor(i / wide) * step);
  return (x, y) => values[Math.floor((y - ROOM.top) / step) * wide + Math.floor((x - ROOM.left) / step)] ?? 0;
}

const stepped = (amount: number, x: number, y: number) => Math.floor(clamp(amount) * 14 + dither(x, y)) / 14;

/**
 * Malt das Zimmer in zwei Fassungen zugleich, einmal ohne und einmal mit Licht vom Funkgerät. Beim Ausschalten blendet eine
 * in die andere, ohne dass sich ein Bildpunkt verschiebt.
 */
export class Stage {
  readonly cold = new Canvas(ROOM.width, ROOM.height, ROOM.left, ROOM.top);
  readonly warm = new Canvas(ROOM.width, ROOM.height, ROOM.left, ROOM.top);

  private readonly dusk = field(4, duskAt);
  private readonly lamp = field(2, lampAt);

  /** `heed`: wie sehr die Fläche dem Funkgerät zugewandt ist. Kanten dorthin über 1, Rückseiten 0. */
  put(x: number, y: number, ramp: Ramp, level: number, heed = 1): void {
    const dim = level * this.dusk(x, y);
    const lamp = this.lamp(x, y) * heed;
    const cold = pick(ramp, dim, x, y, 0.62);
    this.cold.set(x, y, cold);
    this.warm.set(x, y, lamp < 0.012 ? cold : mix(pick(ramp, dim + lamp * (0.16 + level * 0.62), x, y, 0.62), AMBER, stepped(lamp * 0.42, x, y)));
  }

  rect(x: number, y: number, width: number, height: number, ramp: Ramp, level: number, heed = 1): void {
    for (let dy = 0; dy < height; dy++) for (let dx = 0; dx < width; dx++) this.put(x + dx, y + dy, ramp, level, heed);
  }

  line(x0: number, y0: number, x1: number, y1: number, ramp: Ramp, level: number, heed = 1): void {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= steps; i++) this.put(Math.round(x0 + ((x1 - x0) * i) / steps), Math.round(y0 + ((y1 - y0) * i) / steps), ramp, level, heed);
  }

  shade(x: number, y: number, amount: number, color: Color = INK): void {
    this.cold.wash(x, y, color, amount, 10);
    this.warm.wash(x, y, color, amount, 10);
  }

  /** Ein weicher Schlagschatten: dicht am Ding dunkel, nach außen gerastert. */
  cast(left: number, top: number, width: number, height: number, amount: number, soft = 6): void {
    for (let y = top; y < top + height + soft; y++) {
      for (let x = left - soft; x < left + width + soft; x++) {
        const out = Math.hypot(Math.max(left - x, x - left - width + 1, 0), Math.max(y - top - height + 1, 0));
        if (out < soft) this.shade(x, y, amount * (1 - out / soft));
      }
    }
  }

  /** Was selbst leuchtet, hat ein- und ausgeschaltet eigene Farben. */
  both(x: number, y: number, cold: Color, warm: Color): void {
    this.cold.set(x, y, cold);
    this.warm.set(x, y, warm);
  }
}

/** Maserung: lange Fasern in eine Richtung, hin und wieder ein Ast. */
function grain(along: number, across: number, seed: number): number {
  const bend = noise(along / 34, across / 9, seed) * 5;
  const fibre = noise(along / 18, (across + bend) * 0.9, seed + 1) - 0.5;
  return fibre * 0.22 + (fibre < -0.37 ? -0.12 : 0);
}

/* ---------- Wand, Täfelung, Boden ---------- */

/** Kleine Blüte der Tapete, versetzt wiederholt. */
const MOTIF = ["..o..", ".ooo.", "oo.oo", ".ooo.", "..o..", "..i..", ".ii..", "..ii.", "..i.."];

function wallpaper(stage: Stage): void {
  const age = field(4, (x, y) => (clouds(x / 46, y / 60, 41) - 0.5) * 0.2);
  // Was sich nur seitlich oder nur nach unten ändert, wird einmal je Spalte und Zeile gerechnet.
  const columns = Array.from({ length: ROOM.width }, (_, index) => {
    const x = ROOM.left + index;
    const lane = ((x % 32) + 32) % 32;
    // Breite und schmale Streifen, dazwischen feine Linien. Jede Bahn hat ihren eigenen Ton, wie von Hand geklebt.
    const stripe = (lane < 16 ? 0.062 : 0) + (lane === 0 || lane === 15 ? 0.05 : 0) + (lane === 18 || lane === 29 ? -0.035 : 0);
    const seam = ((x % 64) + 64) % 64 === 63 ? -0.09 : 0;
    const stain = x > 560 && x < 700 ? 24 + noise(x / 23, 3, 43) * 26 : -Infinity;
    return { x, lane, stain, level: 0.24 + stripe + seam + (hash(Math.floor(x / 64), 0, 31) - 0.5) * 0.05, drop: (Math.floor(x / 32) & 1) * 14 };
  });
  for (let y = ROOM.top; y < RAIL; y++) {
    const gloom = 0.17 * Math.exp(-(y - BEAM) / 7) + 0.06 * Math.exp(-(RAIL - y) / 9);
    for (const { x, lane, stain, level, drop } of columns) {
      if (y >= PANE.top && y < PANE.bottom && x >= PANE.left && x < PANE.right) continue;
      if (y < BEAM) {
        const edge = y === BEAM - 1 ? -0.2 : y === BEAM - 2 ? 0.1 : y === 0 || y === -14 ? -0.16 : 0;
        stage.put(x, y, WOOD, 0.3 + grain(x, y, 11) + edge, 0.5);
        continue;
      }
      const motif = lane > 20 && lane < 26 ? MOTIF[((y + drop) % 28) - 8]?.[lane - 21] : undefined;
      const print = motif === "o" ? 0.15 : motif === "i" ? 0.1 : 0;
      // Unter der Decke ein alter Wasserrand.
      const mark = y >= stain ? 0 : stain - y < 1.4 ? -0.07 : -0.025;
      stage.put(x, y, CLOTH, level + print + mark + age(x, y) - gloom);
    }
  }
}

function panelling(stage: Stage): void {
  const [left, right] = [ROOM.left, ROOM.left + ROOM.width];
  for (let x = left; x < right; x++) {
    const lane = (((x - 22) % 46) + 46) % 46;
    const panel = Math.floor((x - 22) / 46);
    for (let y = RAIL; y < FLOOR; y++) {
      const down = y - RAIL;
      let level = 0.36 + grain(y, x, 51 + panel * 7);
      let heed = 0.8;
      if (down < 5) {
        level = [0.74, 0.56, 0.48, 0.42, 0.3][down] ?? 0;
        level += grain(x, y, 57) * 0.8;
        heed = down < 2 ? 1.6 : 0.9;
      } else if (down < 7) level = 0.06 + (down - 5) * 0.12;
      else if (y >= SKIRTING) {
        const step = y - SKIRTING;
        level = step === 0 ? 0.56 : step > 8 ? 0.02 : 0.31 - step * 0.012 + grain(x, y, 59);
      } else if (lane < 2) level = lane === 0 ? 0.05 : 0.5;
      else {
        // Füllung: außen der Rahmen, dann eine Fase, die oben im Schatten liegt und unten Licht fängt.
        const inset = Math.min(lane - 9, 39 - lane, down - 14, SKIRTING - 8 - y);
        const isUpper = down - 14 === inset || lane - 9 === inset;
        if (inset === 0) level = isUpper ? 0.12 : 0.56;
        else if (inset === 1) level = isUpper ? 0.2 : 0.46;
        else if (inset > 1) level = 0.3 + grain(y, x, 61 + panel * 5) + (inset === 2 ? 0.05 : 0);
        else level = 0.4 + grain(down < 14 || y > SKIRTING - 8 ? x : y, down < 14 || y > SKIRTING - 8 ? y : x, 63);
        level += 0.09 * Math.exp(-(down - 7) / 16) - 0.1 * smooth(46, 66, down);
      }
      // Eine Stelle, wo jahrelang etwas gestoßen hat.
      if (down === 3 && x > 330 && x < 356 && hash(x, 2, 65) > 0.5) level -= 0.2;
      stage.put(x, y, WOOD, level, heed);
    }
  }
}

const BOARDS = [285, 290, 297, 306, 317, 330, 346, 365, 388];

function floorboards(stage: Stage): void {
  for (let row = 0; row < BOARDS.length - 1; row++) {
    const [top, next] = [BOARDS[row] ?? 0, BOARDS[row + 1] ?? 0];
    const long = 96 + row * 17;
    for (let y = top; y < Math.min(next, ROOM.top + ROOM.height); y++) {
      for (let x = ROOM.left; x < ROOM.left + ROOM.width; x++) {
        const shift = hash(row, 0, 71) * long;
        const board = Math.floor((x + shift) / long);
        const along = (((x + shift) % long) + long) % long;
        let level = 0.25 + (hash(board, row, 73) - 0.5) * 0.08 + grain(x, y * 1.4, 75 + board * 3 + row * 11) * 0.7;
        if (y === top) level = 0.07;
        else if (y === top + 1) level += 0.09;
        if (along < 1) level = 0.06;
        // Zwei Nägel je Stoß.
        if ((Math.round(along) === 3 || Math.round(along) === Math.floor(long) - 4) && (y === top + 3 || y === next - 3)) level = 0.04;
        level -= 0.09 * smooth(330, 384, y) + 0.1 * Math.exp(-(y - FLOOR) / 4);
        stage.put(x, y, WOOD, level, 0.7);
      }
    }
  }
}

/* ---------- Fenster und Vorhänge ---------- */

function windowFrame(stage: Stage): void {
  const beam = (left: number, top: number, width: number, height: number, isUpright: boolean) => {
    for (let y = top; y < top + height; y++) {
      for (let x = left; x < left + width; x++) {
        const across = isUpright ? x - left : y - top;
        const size = isUpright ? width : height;
        const edge = across === 0 ? 0.24 : across === size - 1 ? -0.3 : across === size - 2 ? -0.14 : 0;
        const chip = hash(x, y, 81) > 0.985 ? 0.16 : 0;
        stage.put(x, y, WOOD, 0.46 + edge + chip + grain(isUpright ? y : x, isUpright ? x : y, 83), 0.7);
      }
    }
  };
  beam(92, 33, 226, 10, false);
  beam(94, 43, 10, 162, true);
  beam(305, 43, 10, 162, true);
  beam(MULLION.left, PANE.top, MULLION.right - MULLION.left, PANE.bottom - PANE.top, true);
  beam(PANE.left, TRANSOM.top, PANE.right - PANE.left, TRANSOM.bottom - TRANSOM.top + 1, false);
  // Innen am Glas liegt der Kitt, darüber wirft der Sturz Schatten.
  for (let x = PANE.left; x < PANE.right; x++) {
    if (x >= MULLION.left && x < MULLION.right) continue;
    stage.put(x, PANE.top, WOOD, 0.04, 0);
    stage.put(x, PANE.bottom - 1, WOOD, 0.1, 0);
  }
  // Der Griff steht quer, zu.
  stage.rect(203, 142, 3, 8, IRON, 0.62);
  stage.rect(203, 144, 8, 2, IRON, 0.6);
  stage.rect(203, 146, 9, 1, IRON, 0.12);

  for (let x = 90; x < 320; x++) {
    for (let y = 201; y < 214; y++) {
      const down = y - 201;
      let level = down < 4 ? 0.34 + down * 0.05 : ([0.9, 0.84, 0.56, 0.46, 0.42, 0.38, 0.3, 0.12, 0.05][down - 4] ?? 0);
      level += grain(x, y, 87) * 0.9;
      stage.put(x, y, WOOD, level, down < 6 ? 1.1 : 0.7);
    }
  }
}

/** Ein Vorhang, in der Mitte gerafft. `side`: 1 hängt links vom Fenster, -1 rechts. */
function curtain(stage: Stage, outer: number, side: 1 | -1): void {
  for (let y = 24; y < 266; y++) {
    const above = y < 157;
    const pinch = above ? Math.exp(-(((y - 157) / 36) ** 2)) : Math.exp(-(((y - 157) / 27) ** 2));
    const wide = 50 - 19 * pinch + (y > 200 ? 1 : 0);
    for (let step = 0; step < wide; step++) {
      const u = step / wide;
      const fold = u * 5.4 + noise(u * 3, y / 70, 91 + side) * 0.7 + (above ? 0.25 : -0.1) * pinch;
      const wave = fold - Math.floor(fold);
      // Jede Falte: ein breiter Rücken, eine helle Kante, dann das tiefe Tal.
      const back = Math.sin(wave * Math.PI);
      const hem = 262 + Math.round(back * 2 + (hash(Math.floor(fold), 0, 93) - 0.5) * 2);
      if (y > hem) continue;
      let level = 0.16 + back * 0.46 + (wave > 0.3 && wave < 0.46 ? 0.12 : 0) + u * 0.12;
      level += (noise(step / 2, y / 26, 95) - 0.5) * 0.14 + (hash(step, y, 97) - 0.5) * 0.05;
      // Unter der Stange gereiht, am Band zusammengezogen: Dort laufen die Falten ins Dunkel.
      if (y < 31) level += (step % 5 < 2 ? -0.16 : 0.02) - (31 - y) * 0.015;
      level -= 0.2 * Math.exp(-(((y - 157) / 9) ** 2));
      if (step >= wide - 1.5) level += 0.16;
      if (step === 0) level -= 0.2;
      if (y > hem - 5) level += y === hem - 4 ? -0.16 : 0.03;
      if (y === hem) level -= 0.2;
      stage.put(outer + side * step, y, CLOTH, level, 0.75 + (side === -1 ? 0.45 * (1 - u) : 0));
    }
  }
  // Raffband mit Haken an der Wand.
  for (let step = -2; step < 33; step++) {
    const sag = Math.round(Math.sin(((step + 2) / 35) * Math.PI) * 3);
    for (let dy = 0; dy < 5; dy++) stage.put(outer + side * step, 154 + sag + dy, CLOTH, (dy === 0 ? 0.62 : dy === 4 ? 0.08 : 0.42) + (step % 3 === 0 ? -0.08 : 0), 0.8);
  }
  stage.rect(outer - side * 3, 155, 2, 3, RUST, 0.7);
}

function curtains(stage: Stage): void {
  // Schatten der Vorhänge auf Tapete und Täfelung.
  for (const left of [57, 300]) for (let y = 26; y < 270; y++) for (let x = left; x < left + 54; x++) {
    if (y >= PANE.top && y < PANE.bottom && x >= PANE.left && x < PANE.right) continue;
    stage.shade(x, y, 0.42 * smooth(0, 6, x - left) * (1 - smooth(46, 54, x - left)));
  }
  curtain(stage, 63, 1);
  curtain(stage, 346, -1);
  for (let x = 54; x < 357; x++) {
    for (let dy = 0; dy < 4; dy++) stage.put(x, 20 + dy, WOOD, [0.72, 0.52, 0.34, 0.1][dy] ?? 0, 0.9);
    if (x > 112 && x < 298) stage.shade(x, 25, 0.35);
  }
  for (const middle of [53, 357]) {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (Math.hypot(dx, dy) < 4.4) stage.put(middle + dx, 21 + dy, WOOD, 0.5 - (dx + dy) * 0.07, 0.9);
  }
  for (const start of [67, 301]) for (let ring = 0; ring < 5; ring++) stage.rect(start + ring * 10, 19, 2, 7, RUST, 0.78);
}

function sillThings(stage: Stage): void {
  // Eine Kammmuschel: Fächer mit gewelltem Rand, die Rillen laufen am Schloss zusammen.
  stage.cast(136, 203, 16, 1, 0.5, 3);
  for (let dy = -10; dy <= 0; dy++) for (let dx = -10; dx <= 10; dx++) {
    const angle = Math.atan2(dx, 0.5 - dy);
    const rim = 9.2 + 0.45 * Math.cos(angle * 10);
    const out = Math.hypot(dx, dy);
    if (out > rim || Math.abs(angle) > 1.42) continue;
    const ridge = Math.cos(angle * 10);
    stage.put(143 + dx, 203 + dy, PAPER, (out > 3.4 && ridge < -0.45 ? 0.42 : 0.74) + (out > rim - 1.6 ? 0.14 : 0) - (Math.abs(out - 6.4) < 0.5 ? 0.14 : 0) - dx * 0.022, 0.5);
  }
  stage.rect(140, 203, 7, 1, PAPER, 0.5);

  stage.cast(250, 203, 22, 1, 0.55, 3);
  for (let dy = 0; dy < 20; dy++) {
    const half = dy < 5 ? 12 : 9.5 - (dy - 5) * 0.14;
    for (let dx = -Math.floor(half); dx <= half; dx++) {
      const round = 1 - Math.abs(dx + 3) / 16;
      let level = 0.16 + round * 0.38 + (noise(dx / 3, dy / 3, 101) - 0.5) * 0.18;
      if (dy === 0) level += 0.24;
      if (dy === 4 || dy === 5) level -= dy === 5 ? 0.24 : 0.1;
      // Ein Sprung und weißer Kalk vom Gießen.
      if (dx === 4 + Math.round(Math.sin(dy)) && dy > 6 && dy < 15) level = 0.08;
      if (dy > 14 && hash(dx, dy, 103) > 0.6) level += 0.16;
      stage.put(261 + dx, 185 + dy, IRON, level, 0.5);
    }
  }
  const twig = (x: number, y: number, angle: number, length: number, depth: number) => {
    const [endX, endY] = [x + Math.cos(angle) * length, y + Math.sin(angle) * length];
    stage.line(x, y, endX, endY, WOOD, 0.5 - depth * 0.03, 0.5);
    if (depth === 0) stage.line(x + 1, y, endX + 1, endY, WOOD, 0.26, 0.5);
    if (depth > 2) return;
    for (const turn of [-0.62, 0.5]) if (depth < 2 || hash(Math.round(endX), Math.round(endY), 105) > 0.35) twig(endX, endY, angle + turn + (hash(Math.round(endX), depth, 107) - 0.5) * 0.4, length * 0.72, depth + 1);
  };
  twig(260, 185, -1.52, 11, 0);
  // Ein letztes Blatt, ein zweites liegt schon da.
  stage.rect(250, 165, 2, 3, RUST, 0.8);
  stage.rect(249, 167, 2, 2, RUST, 0.55);
  stage.rect(279, 203, 4, 1, RUST, 0.7);
}

/* ---------- Was an der Wand hängt ---------- */

function wallClock(stage: Stage): void {
  const { x: middle, y: center, radius } = CLOCK;
  for (let dy = -26; dy <= 30; dy++) for (let dx = -26; dx <= 30; dx++) {
    const out = Math.hypot(dx - 4, dy - 5);
    if (out < 24) stage.shade(middle + dx, center + dy, 0.55 * (1 - smooth(18, 24, out)));
  }
  for (let dy = -21; dy <= 21; dy++) {
    for (let dx = -21; dx <= 21; dx++) {
      const out = Math.hypot(dx, dy);
      if (out > radius + 0.6) continue;
      const lit = -(dx + dy) / (out * 1.42 + 0.01);
      if (out > 16.6) stage.put(middle + dx, center + dy, WOOD, 0.5 + lit * (out > 18.6 ? 0.26 : -0.2) + grain(Math.atan2(dy, dx) * 20, out, 111), 1);
      else {
        // Glas: ein schräger Widerschein vom Fenster.
        const band = dx + dy * 0.8;
        const sheen = (band > -15 && band < -8) || (band > -6 && band < -4) ? 0.12 : 0;
        stage.put(middle + dx, center + dy, PAPER, 0.7 + sheen - (out > 15.4 ? 0.22 : 0) - (dx + dy) * 0.004, 0.55);
      }
    }
  }
  for (let hour = 0; hour < 12; hour++) {
    const angle = (hour / 12) * Math.PI * 2;
    for (const out of hour % 3 === 0 ? [12, 13, 14] : [13.4]) stage.put(Math.round(middle + Math.sin(angle) * out), Math.round(center - Math.cos(angle) * out), COAT, 0.3, 0);
  }
}

function frame(stage: Stage, left: number, top: number, width: number, height: number, inside: (x: number, y: number) => void): void {
  stage.cast(left + 3, top + 4, width, height, 0.5, 5);
  for (let dy = 0; dy < height; dy++) {
    for (let dx = 0; dx < width; dx++) {
      const inset = Math.min(dx, dy, width - 1 - dx, height - 1 - dy);
      const isLit = dy === inset || dx === inset;
      if (inset >= 5) inside(dx - 5, dy - 5);
      else stage.put(left + dx, top + dy, WOOD, ([0.62, 0.44, 0.34, 0.5, 0.1][inset] ?? 0) + (isLit ? 0.1 : -0.12) + grain(isLit === (dy === inset) ? dx : dy, inset, 121), isLit ? 1 : 0.7);
    }
  }
}

function pictures(stage: Stage): void {
  // Ein heller Fleck, wo früher ein Bild hing. Der Nagel steckt noch.
  for (let y = 54; y < 96; y++) for (let x = 506; x < 540; x++) stage.shade(x, y, (x === 506 || y === 54 || x === 539 || y === 95 ? 0.1 : 0.16), CLOTH[4]);
  stage.rect(522, 50, 2, 2, IRON, 0.8);

  // Die Felsnadel: Horizont, Stein mit Lichtseite, Spiegelbild in Strichen.
  frame(stage, 593, 58, 62, 78, (x, y) => {
    const [wide, sea] = [52, 45];
    let level = y < sea ? 0.72 - y * 0.004 + (clouds(x / 13, y / 5, 123) - 0.5) * 0.3 : 0.44 + (noise(x / 9, y * 1.1, 125) - 0.5) * 0.24;
    if (y === sea) level = 0.86;
    const from = 21 - y * 0.05 + noise(y / 3, 0, 127) * 2;
    const to = 31 + Math.max(0, y - 18) * 0.16 + noise(y / 4, 9, 127) * 2;
    if (y >= 12 + Math.abs(x - 26) * 0.4 && y < sea && x >= from && x <= to) level = x < from + 4 ? 0.26 : 0.06 + (noise(x / 2, y / 3, 129) - 0.5) * 0.16;
    if (y > sea + 1 && y < 63 && y % 2 === 0 && Math.abs(x - 28 - (y - sea) * 0.15) < 8 - (y - sea) * 0.25) level = 0.2;
    if (x === 0 || y === 0) level *= 0.6;
    if (Math.abs(x + y * 0.7 - 22) < 3 && x < wide) level += 0.05;
    stage.put(598 + x, 63 + y, PAPER, level, 0.6);
  });
  stage.line(624, 58, 624, 52, RUST, 0.4);

  // Jemand mit Mütze, von hinten, am Wasser.
  frame(stage, 681, 74, 39, 46, (x, y) => {
    let level = 0.56 + (y < 20 ? 0.1 : -0.1) + (clouds(x / 8, y / 4, 131) - 0.5) * 0.16;
    if (y === 20) level = 0.78;
    const across = Math.abs(x - 14);
    const isHead = Math.hypot(x - 14, (y - 10) * 0.9) < 3.6 || (y === 8 && across < 5);
    const isBody = y >= 14 && y < 28 && across < 4 + Math.min(4, y - 13);
    const isCoat = y >= 28 && across < 6;
    if (isHead || isBody || isCoat) level = x < 11 ? 0.24 : 0.08;
    stage.put(686 + x, 79 + y, PAPER, level, 0.6);
  });
}

/* ---------- Möbel ---------- */

function box(stage: Stage, left: number, top: number, width: number, height: number, level: number, seed: number, isUpright = true): void {
  for (let y = top; y < top + height; y++) for (let x = left; x < left + width; x++) stage.put(x, y, WOOD, level + grain(isUpright ? y : x, isUpright ? x : y, seed), 0.7);
}

/** Schrank links vom Fenster, daneben ein Regal. Das meiste davon sieht man nur auf breiten Schirmen. */
function leftSide(stage: Stage): void {
  stage.cast(-120, 84, 92, 200, 0.5, 7);
  box(stage, -118, 84, 88, 202, 0.24, 141);
  stage.rect(-120, 82, 92, 3, WOOD, 0.5);
  for (let shelf = 0; shelf < 5; shelf++) {
    const top = 90 + shelf * 38;
    stage.rect(-113, top, 78, 32, WOOD, 0.05);
    for (let x = -112; x < -38; ) {
      const book = hash(x, shelf, 143);
      const [wide, tall] = [3 + Math.floor(book * 5), 17 + Math.floor(hash(x, shelf, 145) * 11)];
      if (hash(x, shelf, 147) > 0.9) {
        x += 9;
        continue;
      }
      const ramp = ([CLOTH, RUST, IRON, LACQUER, WOOD] as const)[Math.floor(hash(x, shelf, 149) * 5)] ?? CLOTH;
      for (let dx = 0; dx < Math.min(wide, -36 - x); dx++) {
        for (let dy = 0; dy < tall; dy++) stage.put(x + dx, top + 32 - tall + dy, ramp, (dx === 0 ? 0.56 : dx === wide - 1 ? 0.16 : 0.4) + (dy === 3 || dy === tall - 5 ? 0.16 : 0) - (dy < 2 ? 0.05 : 0));
      }
      x += wide;
    }
    stage.rect(-113, top + 32, 78, 1, WOOD, 0.56);
    stage.rect(-113, top + 33, 78, 5, WOOD, 0.3);
  }

  stage.cast(-28, 26, 68, 258, 0.6, 7);
  box(stage, -28, 31, 63, 254, 0.3, 151);
  for (const [door, left] of [-24, 5].entries()) {
    for (const [top, height] of [[40, 92], [140, 122]] as const) {
      for (let y = top; y < top + height; y++) {
        for (let x = left + 3; x < left + 23; x++) {
          const inset = Math.min(x - left - 3, left + 22 - x, y - top, top + height - 1 - y);
          const isUpper = y - top === inset || x - left - 3 === inset;
          stage.put(x, y, WOOD, inset === 0 ? (isUpper ? 0.1 : 0.52) : inset === 1 ? (isUpper ? 0.18 : 0.44) : 0.27 + grain(y, x, 153 + door), 0.5);
        }
      }
    }
  }
  stage.rect(3, 34, 1, 232, WOOD, 0.02);
  stage.rect(4, 34, 1, 232, WOOD, 0.5);
  stage.rect(34, 31, 1, 254, WOOD, 0.62);
  for (const x of [0, 7]) {
    stage.rect(x, 138, 2, 7, IRON, 0.7);
    stage.rect(x, 145, 2, 1, IRON, 0.1);
  }
  stage.rect(-28, 268, 63, 1, WOOD, 0.5);
  stage.rect(-28, 278, 63, 7, WOOD, 0.1);
  for (let dy = 0; dy < 5; dy++) for (let x = -31; x < 38; x++) stage.put(x, 26 + dy, WOOD, ([0.66, 0.46, 0.4, 0.3, 0.08][dy] ?? 0) + grain(x, dy, 157));
  // Ein Koffer obenauf, seit dem Einzug.
  for (let dy = 0; dy < 15; dy++) for (let dx = 0; dx < 46; dx++) {
    const isStrap = dx === 9 || dx === 10 || dx === 35 || dx === 36;
    stage.put(-20 + dx, 11 + dy, isStrap ? WOOD : RUST, isStrap ? 0.5 : 0.32 + (dy === 0 ? 0.2 : dy === 7 ? -0.2 : dy === 14 ? -0.2 : 0) + (noise(dx / 6, dy / 3, 159) - 0.5) * 0.2);
  }
}

/** Mantel am Haken, Truhe mit Stiefeln, ganz rechts die Tür. */
function rightSide(stage: Stage): void {
  // Die Tür liegt am Rand und sehr dunkel. Dahinter brennt kein Licht.
  stage.cast(822, 60, 84, 226, 0.5, 6);
  box(stage, 822, 58, 84, 228, 0.34, 161);
  stage.rect(822, 58, 1, 228, WOOD, 0.6);
  stage.rect(822, 56, 84, 2, WOOD, 0.6);
  stage.rect(831, 67, 66, 218, WOOD, 0.03);
  box(stage, 833, 69, 62, 216, 0.28, 163);
  for (const [top, height] of [[78, 82], [172, 98]] as const) {
    for (const left of [840, 867]) for (let dy = 0; dy < height; dy++) for (let dx = 0; dx < 21; dx++) {
      const inset = Math.min(dx, dy, 20 - dx, height - 1 - dy);
      stage.put(left + dx, top + dy, WOOD, inset === 0 ? (dx === 0 || dy === 0 ? 0.08 : 0.5) : 0.22 + grain(dy, dx, 165));
    }
  }
  stage.rect(836, 166, 3, 10, IRON, 0.5);
  stage.rect(836, 168, 8, 2, IRON, 0.85);

  stage.cast(746, 108, 70, 8, 0.5, 4);
  for (let dy = 0; dy < 5; dy++) for (let x = 743; x < 814; x++) stage.put(x, 104 + dy, WOOD, ([0.62, 0.44, 0.4, 0.32, 0.08][dy] ?? 0) + grain(x, dy, 167));

  // Der Mantel: Kragen, Schultern, hängende Falten, eine Tasche.
  stage.cast(752, 112, 44, 126, 0.5, 6);
  for (let y = 109; y < 241; y++) {
    const down = y - 109;
    const half = down < 5 ? 5 + down * 0.6 : Math.min(18 + down * 0.055, 8 + (down - 5) * 1.6);
    for (let dx = -Math.floor(half); dx <= half; dx++) {
      const fold = Math.sin(dx * 0.62 + noise(dx / 6, y / 40, 171) * 3.2) * 0.5 + 0.5;
      let level = 0.2 + fold * 0.34 * smooth(4, 40, down) + (dx < -half + 2 ? 0.26 : 0) + (noise(dx / 2, y / 9, 173) - 0.5) * 0.12;
      if (dx === 2) level = 0.02;
      if (dx === 3) level += 0.16;
      if (down > 8 && down < 26 && Math.abs(Math.abs(dx - 2) - (26 - down) * 0.42) < 1) level += 0.24;
      if (down > 84 && down < 88 && dx > 6 && dx < 16) level = down === 84 ? 0.04 : 0.46;
      if (down > 130) level -= 0.2;
      stage.put(773 + dx, y, COAT, level, 1.2);
    }
  }
  for (const y of [138, 158, 178]) {
    stage.rect(777, y, 2, 2, PAPER, 0.6);
    stage.put(779, y + 2, COAT, 0, 0);
  }
  stage.rect(772, 105, 2, 6, IRON, 0.7);
  // Schirm, noch nass.
  for (let y = 111; y < 226; y++) {
    const half = y < 196 ? 1 + (y - 111) * 0.035 : 4 - (y - 196) * 0.13;
    for (let dx = -Math.floor(half); dx <= half; dx++) stage.put(804 + dx, y, COAT, dx < 0 ? 0.5 : dx === 0 ? 0.3 : 0.12, 0.8);
  }
  stage.line(804, 105, 804, 112, WOOD, 0.7);
  stage.line(800, 106, 803, 104, WOOD, 0.7);

  stage.cast(746, 243, 72, 42, 0.5, 5);
  for (let y = 241; y < 285; y++) for (let x = 745; x < 818; x++) {
    const down = y - 241;
    const inset = Math.min(x - 750, 812 - x, down - 9, 38 - down);
    let level = 0.32 + grain(x, y, 177);
    if (down < 4) level = [0.74, 0.5, 0.42, 0.06][down] ?? 0;
    else if (inset === 0) level = down - 9 === 0 || x === 750 ? 0.1 : 0.5;
    else if (down > 40) level = 0.08;
    stage.put(x, y, WOOD, level, 0.9);
  }
  // Nasse Gummistiefel davor, mit ihrer Lache.
  for (let x = 772; x < 812; x++) for (let y = 296; y < 303; y++) if (Math.hypot((x - 792) / 20, (y - 299) / 3.4) < 1) stage.shade(x, y, 0.45, WATER[3]);
  for (const left of [778, 791]) {
    for (let y = 270; y < 300; y++) {
      const wide = y < 291 ? 9 : 14;
      for (let dx = 0; dx < wide; dx++) stage.put(left + dx, y, LACQUER, (dx < 2 ? 0.6 : 0.3 - dx * 0.012) + (y === 270 ? 0.2 : 0) - (y > 297 ? 0.24 : 0) + (y === 291 ? 0.12 : 0), 0.7);
    }
  }
}

function desk(stage: Stage): void {
  // Unter dem Tisch: Dunkel, das zur Mitte dichter wird.
  for (let y = 243; y < 372; y++) for (let x = 398; x < 762; x++) {
    const side = Math.min(x - 398, 762 - x);
    stage.shade(x, y, 0.52 * smooth(0, 30, side) * (1 - smooth(330, 372, y)));
  }
  // Hintere Beine.
  for (const left of [446, 704]) for (let y = 245; y < 316; y++) for (let dx = 0; dx < 7; dx++) stage.put(left + dx, y, WOOD, (dx === 0 ? 0.3 : 0.14) + grain(y, dx, 181), 0.4);

  carton(stage);

  // Zarge mit Lade.
  for (let y = DESK + 10; y < 246; y++) for (let x = 413; x < 746; x++) {
    const isDrawer = x >= 541 && x <= 610 && y >= 235 && y <= 243;
    const isEdge = isDrawer && (x === 541 || x === 610 || y === 235 || y === 243);
    const level = isEdge ? (y === 243 || x === 610 ? 0.44 : 0.04) : 0.29 + (isDrawer ? 0.05 : 0) + grain(x, y, isDrawer ? 183 : 185) - (y < 235 ? 0.16 : 0) - (y === 245 ? 0.2 : 0);
    stage.put(x, y, WOOD, level, 0.9);
  }
  stage.rect(571, 238, 9, 2, IRON, 0.85);
  stage.rect(571, 240, 9, 1, IRON, 0.05);
  // Vordere Beine, nach unten schmaler, unten abgestoßen.
  for (const left of [421, 724]) {
    for (let y = 246; y < 362; y++) {
      const wide = 14 - Math.floor(smooth(262, 362, y) * 4);
      for (let dx = 0; dx < wide; dx++) {
        const edge = dx === 0 ? 0.24 : dx === 1 ? 0.12 : dx > wide - 3 ? -0.18 : 0;
        const worn = y > 352 && hash(dx, y, 187) > 0.6 ? 0.18 : 0;
        stage.put(left + dx, y, WOOD, 0.3 + edge + worn + (y === 262 || y === 263 ? -0.16 : y === 264 ? 0.16 : 0) + grain(y, dx + left, 189), left < 500 ? 1 : 0.6);
      }
    }
    for (let x = left - 4; x < left + 20; x++) for (let y = 361; y < 366; y++) stage.shade(x, y, 0.5 * (1 - Math.abs(x - left - 6) / 13));
  }
  for (let x = 403; x < 756; x++) {
    for (let dy = 0; dy < 10; dy++) {
      let level = ([0.72, 0.8, 0.6, 0.48, 0.44, 0.4, 0.36, 0.28, 0.1, 0.03][dy] ?? 0) + grain(x, dy, 191) * (dy < 8 ? 1.1 : 0);
      if (dy === 3) level -= 0.08;
      // Macken an der Kante, Schnitte vom Brieföffner.
      if (dy < 2 && hash(Math.floor(x / 3), dy, 193) > 0.93) level -= 0.3;
      if (x === 403 || x === 755) level -= 0.14;
      stage.put(x, DESK + dy, WOOD, level, dy < 3 ? 1.5 : 1);
    }
  }
}

/** Karton unterm Tisch, halb offen. */
function carton(stage: Stage): void {
  const [left, top, wide, high] = [614, 262, 74, 58];
  for (let y = top + high - 4; y < top + high + 5; y++) for (let x = left - 8; x < left + wide + 14; x++) stage.shade(x, y, 0.6 * (1 - Math.abs(y - top - high) / 6));
  for (let dy = 0; dy < 12; dy++) {
    // Zwei Laschen, nach außen geklappt.
    for (let dx = 0; dx < 30; dx++) {
      stage.put(left - 5 + dx - Math.round(dy * 0.2) + 5, top - 9 + dy - Math.round(dx * 0.1) + 3, WOOD, 0.42 - dy * 0.015 + (dy === 0 ? 0.16 : 0), 0.8);
      stage.put(left + 44 + dx + Math.round((9 - dy) * 0.5), top - 4 + Math.round(dy * 0.5) - Math.round(dx * 0.12), WOOD, 0.36 + (dy === 0 ? 0.16 : 0), 0.7);
    }
  }
  for (let dy = 0; dy < high; dy++) {
    for (let dx = 0; dx < wide; dx++) {
      let level = 0.4 - dy * 0.0016 + (noise(dx / 2.2, dy / 30, 201) - 0.5) * 0.12 + (clouds(dx / 14, dy / 12, 203) - 0.5) * 0.12;
      if (dy === 0) level += 0.2;
      if (dx === 0) level += 0.12;
      if (dx > wide - 9) level -= 0.16;
      const isTape = dx > 30 && dx < 41;
      if (isTape && dy < 19 + (dx % 3)) level += 0.13;
      if (dx === wide - 9) level -= 0.08;
      // Beschriftung, von hier unlesbar.
      if (dy > 30 && dy < 39 && dx > 11 && dx < 47 && noise(dx / 1.6, dy / 2.4, 205) > 0.62) level = 0.06;
      if (dy > high - 8 && noise(dx / 5, dy / 3, 207) > 0.55) level -= 0.1;
      stage.put(left + dx, top + dy, WOOD, level, 0.7);
    }
  }
}

function chair(stage: Stage): void {
  const post = (x: number, top: number, bottom: number, wide: number, level: number, lean = 0) => {
    for (let y = top; y < bottom; y++) {
      const shift = Math.round(((bottom - y) / (bottom - top)) * lean);
      for (let dx = 0; dx < wide; dx++) stage.put(x + dx + shift, y, WOOD, level + (dx === wide - 1 ? 0.18 : dx === 0 ? 0.04 : -0.06) + grain(y, dx + x, 211), dx === wide - 1 ? 1.9 : 0.5);
    }
  };
  for (let x = 356; x < 404; x++) for (let y = 303; y < 316; y++) stage.shade(x, y, 0.42 * (1 - Math.hypot((x - 380) / 25, (y - 309) / 7)));
  // Die hintere Seite, dunkler und kürzer.
  post(373, 178, 303, 3, 0.22, -2);
  post(396, 252, 303, 3, 0.2);
  // Sprossen der Lehne, leicht geschwungen.
  for (const [row, y] of [181, 197, 213, 229].entries()) for (let x = 361; x < 374; x++) {
    const bow = Math.round(Math.sin(((x - 361) / 13) * Math.PI) * 1.5);
    for (let dy = 0; dy < (row === 0 ? 7 : 4); dy++) stage.put(x, y - bow + dy, WOOD, (dy === 0 ? 0.62 : 0.4 - dy * 0.03), 1.4);
  }
  post(359, 174, 311, 4, 0.36, -2);
  post(388, 252, 311, 4, 0.34);
  stage.rect(357, 173, 4, 2, WOOD, 0.7);
  for (const y of [275, 291]) stage.rect(362, y, 27, 2, WOOD, 0.34);
  // Sitz mit Flechtwerk.
  for (let dy = 0; dy < 9; dy++) {
    for (let x = 358 + Math.max(0, 4 - dy); x < 401 - Math.max(0, dy - 4); x++) {
      const isSeat = dy < 4;
      stage.put(x, 245 + dy, WOOD, isSeat ? 0.5 + ((x + dy) % 4 < 2 ? 0.16 : 0) + (dy === 0 ? 0.08 : 0) : [0.66, 0.48, 0.36, 0.2, 0.06][dy - 4] ?? 0, isSeat ? 0.9 : 1.2);
    }
  }
}

/** Die Kiste mit dem Nachlass: Deckel offen, Stoff innen, ein Foto steckt am Rand. */
function chest(stage: Stage): void {
  const [left, right, top] = [559, 698, 181];
  stage.cast(right, 140, 8, 80, 0.45, 8);
  for (let y = 128; y < 180; y++) {
    const down = (y - 128) / 52;
    const [from, to] = [Math.round(573 - down * 9), Math.round(692 - down * 6)];
    for (let x = from; x <= to; x++) {
      const inset = Math.min(x - from, to - x, y - 128, 185 - y);
      if (inset < 6) {
        const isTop = y - 128 < 6;
        const isLeft = x - from < 6;
        stage.put(x, y, WOOD, (inset === 0 ? 0.66 : inset === 5 ? 0.06 : 0.38) + (isTop ? 0.06 : isLeft ? 0.08 : -0.12) + grain(isTop ? x : y, inset, 221), isLeft ? 1.5 : 0.8);
        continue;
      }
      // Futterstoff mit Rautenmuster, an den Ecken lose.
      const [a, b] = [(x + y) % 14, (((x - y) % 14) + 14) % 14];
      const isKnot = a < 2 && b < 2;
      const shadow = Math.exp(-(y - 134) / 5) * 0.2 + smooth(160, 180, y) * 0.24;
      stage.put(x, y, PAPER, 0.36 + (a === 0 || b === 0 ? 0.14 : 0) + (isKnot ? 0.14 : 0) + (clouds(x / 22, y / 15, 223) - 0.5) * 0.22 - shadow, 0.55);
    }
  }
  const photo = (x: number, y: number, wide: number, high: number, tilt: number, motif: (dx: number, dy: number) => number) => {
    for (let dy = 0; dy < high; dy++) for (let dx = 0; dx < wide; dx++) {
      const [px, py] = [x + dx - Math.round(dy * tilt), y + dy + Math.round(dx * tilt)];
      const inset = Math.min(dx, dy, wide - 1 - dx, high - 1 - dy);
      stage.put(px, py, PAPER, inset < 3 ? 0.78 - (inset === 0 && (dx === wide - 1 || dy === high - 1) ? 0.2 : 0) : motif(dx - 3, dy - 3), 0.6);
    }
  };
  stage.cast(649, 143, 24, 24, 0.5, 3);
  photo(647, 140, 24, 26, 0.08, (x, y) => {
    // Ein Boot mit Segel.
    if (y > 15) return 0.3;
    if (y > 13 && Math.abs(x - 9) < 6) return 0.06;
    return x > 8 - y * 0.02 && x < 9 + y * 0.45 && y > 2 ? 0.14 : 0.52 - y * 0.008;
  });
  stage.rect(657, 138, 3, 4, RUST, 0.8);

  // Inhalt: Heft, Briefbündel, zweites Foto, Wollmütze.
  stage.rect(left + 4, 176, 128, 6, WOOD, 0.03, 0);
  for (let dy = 0; dy < 17; dy++) for (let dx = 0; dx < 23; dx++) stage.put(571 + dx + Math.round(dy * 0.1), 165 + dy + Math.round(dx * 0.17), CLOTH, (dx < 3 ? 0.62 : 0.36) + (dy === 0 ? 0.24 : 0) + (dy > 5 && dy < 9 && dx > 6 && dx < 18 && (dx + dy) % 3 ? 0.4 : 0), 1);
  photo(626, 165, 15, 18, -0.14, (x, y) => (Math.hypot(x - 4, y - 4) < 2.6 || (y > 6 && Math.abs(x - 4) < 4) ? 0.16 : 0.5));
  for (const [stack, x] of [599, 612].entries()) for (let dy = 0; dy < 16; dy++) for (let dx = 0; dx < 14; dx++) {
    const isGap = dy % 3 === 2;
    const wobble = hash(Math.floor(dy / 3), stack, 227) > 0.5 ? 1 : 0;
    stage.put(x + dx + wobble, 166 + dy + (stack ? 0 : 1), PAPER, isGap ? 0.36 : 0.84 - dx * 0.012 - (dy === 0 ? -0.08 : 0), 0.8);
  }
  stage.rect(613, 165, 2, 17, RUST, 0.62);
  stage.rect(599, 174, 28, 2, RUST, 0.7);
  stage.line(613, 174, 610, 170, RUST, 0.8);
  stage.line(614, 174, 618, 170, RUST, 0.8);
  for (let y = 169; y < 182; y++) for (let x = 644; x < 684; x++) {
    const bulge = Math.hypot((x - 664) / 19, (y - 183) / 13);
    if (bulge < 1) stage.put(x, y, ROCK, 0.42 + (x % 3 === 0 ? -0.12 : 0) + (1 - bulge) * 0.14 - (x - 664) * 0.008, 1);
  }

  for (let y = top; y < DESK; y++) {
    for (let x = left; x < right; x++) {
      const down = y - top;
      const plank = Math.floor((down - 1) / 14);
      const seam = (down - 1) % 14;
      let level = 0.42 + (hash(plank, 0, 229) - 0.5) * 0.08 + grain(x, y, 231 + plank * 5);
      if (down === 0) level = 0.76;
      else if (down === 1) level = 0.52;
      else if (seam === 13) level = 0.05;
      else if (seam === 0) level += 0.12;
      if (x < left + 2) level += 0.2;
      if (x > right - 4) level -= 0.2;
      if (y > DESK - 3) level -= 0.18;
      // Nagelköpfe an den Brettenden.
      if ((x === left + 5 || x === right - 6) && (seam === 4 || seam === 9)) level = 0.08;
      stage.put(x, y, WOOD, level, x < left + 2 ? 2 : 1.1 - (x - left) * 0.004);
    }
  }
  for (const strap of [left + 10, right - 21]) {
    for (let y = top - 1; y < DESK; y++) for (let dx = 0; dx < 10; dx++) {
      const isRivet = (dx === 4 || dx === 5) && ((y - top) % 14 === 6 || (y - top) % 14 === 7);
      stage.put(strap + dx, y, IRON, (dx === 0 ? 0.62 : dx === 9 ? 0.08 : 0.34) + (isRivet ? 0.36 : 0) + (noise(dx / 2, y / 4, 233) - 0.5) * 0.26, dx === 0 ? 1.6 : 0.8);
    }
    for (let y = top; y < DESK; y++) stage.shade(strap + 10, y, 0.4);
  }
  for (let dy = 0; dy < 15; dy++) for (let dx = 0; dx < 18; dx++) {
    const inset = Math.min(dx, dy, 17 - dx, 14 - dy);
    const isHole = (Math.hypot(dx - 8.5, dy - 6) < 1.8 || (dx > 7 && dx < 10 && dy > 6 && dy < 11));
    stage.put(619 + dx, top + dy - 1, IRON, isHole ? 0 : inset === 0 ? (dx === 0 || dy === 0 ? 0.78 : 0.14) : 0.44 + (noise(dx / 3, dy / 3, 235) - 0.5) * 0.2, 0.9);
  }
}

/** Das Funkgerät, ausgeschaltet dunkelgrün, eingeschaltet das Wärmste im Bild. */
function radio(stage: Stage): void {
  const { left, right, top, bottom } = RADIO;
  // Hörer an der Seite, mit Spiralkabel.
  stage.cast(516, 176, 9, 36, 0.4, 4);
  for (let y = 174; y < 213; y++) {
    const isCup = y < 183 || y > 203;
    for (let dx = 0; dx < (isCup ? 10 : 6); dx++) stage.put(513 + dx + (isCup ? 0 : 2), y, COAT, (dx === 0 ? 0.74 : dx === 1 ? 0.5 : 0.28) + (y === 174 || y === 204 ? 0.24 : 0) - (y === 182 || y === 212 ? 0.24 : 0), dx < 2 ? 0.8 : 0.36);
  }
  for (let y = 213; y < DESK; y++) stage.put(520 + (y % 2 ? 1 : -1), y, COAT, 0.6, 0.5);

  for (let x = left - 6; x < right + 10; x++) for (let y = DESK; y < DESK + 3; y++) stage.shade(x, y, 0.36 * (1 - smooth(right, right + 10, x)) * smooth(left - 6, left, x));
  for (const foot of [left + 6, right - 15]) stage.rect(foot, bottom, 10, 4, COAT, 0.12, 0.4);

  for (let y = top; y < bottom; y++) {
    for (let x = left; x < right; x++) {
      const inset = Math.min(x - left, y - top, right - 1 - x, bottom - 1 - y);
      const isCorner = Math.min(x - left, right - 1 - x) + Math.min(y - top, bottom - 1 - y) < 2;
      if (isCorner) continue;
      let level = 0.52 + (clouds(x / 15, y / 11, 241) - 0.5) * 0.26 - (y - top) * 0.0036;
      const isUpper = y - top === inset || x - left === inset;
      if (inset === 0) level = isUpper ? 0.98 : 0.1;
      else if (inset === 1) level = isUpper ? 0.76 : 0.24;
      else if (inset === 3) level += isUpper ? -0.18 : 0.12;
      // Abgeplatzter Lack, vor allem an Kanten.
      if (hash(x, y, 243) > (inset < 3 ? 0.93 : 0.992)) level -= 0.28;
      stage.put(x, y, LACQUER, level, isUpper && inset < 2 ? 0.95 : 0.42);
    }
  }
  for (const [x, y] of [[left + 3, top + 3], [right - 4, top + 3], [left + 3, bottom - 4], [right - 4, bottom - 4]] as const) stage.put(x, y, IRON, 1, 0.6);

  // Skala: dunkles Glas mit Strichen, beschienen von hinten.
  const glass = (from: number, to: number, high: number, spot: number) => {
    for (let y = top + 6; y < top + 6 + high; y++) for (let x = from; x < to; x++) {
      const inset = Math.min(x - from, y - top - 6, to - 1 - x, top + 5 + high - y);
      if (inset === 0) {
        const isLit = y === top + 5 + high || x === to - 1;
        stage.put(x, y, WOOD, isLit ? 0.56 : 0.04, isLit ? 1.2 : 0);
        continue;
      }
      const near = 1 - Math.hypot((x - spot) / 27, (y - top - 15) / 11);
      const gloss = Math.abs(x - from + (y - top) - (to - from) * 0.74) < 2 ? 1 : 0;
      const glowing: Ramp = [0xc9822f, AMBER, 0xffc163, GLOW, HOT];
      stage.both(x, y, gloss ? 0x0c3340 : pick([0x04141d, 0x062330], 0.3 + (y - top) * 0.03, x, y), pick(glowing, 0.2 + near * 0.72 - (inset === 1 ? 0.16 : 0), x, y, 0.7));
    }
  };
  glass(left + 5, left + 55, 17, left + 24);
  glass(left + 59, right - 4, 14, left + 69);
  for (let tick = 0; tick < 12; tick++) {
    const x = left + 8 + tick * 4;
    const high = tick % 3 === 0 ? 5 : 3;
    for (let dy = 0; dy < high; dy++) stage.both(x, top + 8 + dy, 0x2f7276, 0x4a2412);
  }
  for (let x = left + 7; x < left + 53; x++) if (x % 2) stage.both(x, top + 18, 0x18454f, 0xb06f2a);
  for (let y = top + 8; y < top + 22; y++) stage.both(left + 24, y, 0x6fb5ae, 0x1d0f10);
  for (let tick = 0; tick <= 8; tick++) {
    const angle = -1.02 + tick * 0.255;
    stage.both(Math.round(METER.x + Math.sin(angle) * 10.5), Math.round(METER.y - Math.cos(angle) * 11), 0x2f7276, tick > 6 ? 0x8a2f1e : 0x4a2412);
  }

  // Lautsprecher: Lamellen mit Schatten dazwischen.
  for (let y = top + 27; y < top + 49; y++) for (let x = left + 5; x < left + 45; x++) {
    const inset = Math.min(x - left - 5, y - top - 27, left + 44 - x, top + 48 - y);
    const slat = (y - top - 28) % 3;
    stage.put(x, y, LACQUER, inset === 0 ? 0.2 : slat === 0 ? 0.62 : slat === 1 ? 0.06 : 0.01, slat === 0 ? 0.5 : 0.06);
  }
  // Schalter: kleines Blech, Hebel.
  stage.rect(left + 49, top + 30, 7, 13, IRON, 0.5, 0.5);
  stage.rect(left + 49, top + 30, 7, 1, IRON, 0.8, 0.7);
  stage.rect(left + 51, top + 34, 3, 6, COAT, 0.05, 0);
  stage.rect(left + 52, top + 37, 1, 4, PAPER, 0.9, 0.6);

  // Drehknopf, festgeklebt. Hier dreht niemand mehr.
  const [knobX, knobY] = [left + 69, top + 38];
  for (let dy = -10; dy <= 11; dy++) for (let dx = -10; dx <= 11; dx++) {
    const out = Math.hypot(dx, dy);
    if (out > 8.6) {
      if (Math.hypot(dx - 2, dy - 2) < 9) stage.shade(knobX + dx, knobY + dy, 0.45);
      continue;
    }
    const notch = Math.floor(Math.atan2(dy, dx) * 5.2) % 2 === 0;
    const lit = -(dx + dy * 1.4) / 16;
    stage.put(knobX + dx, knobY + dy, IRON, out > 6.6 ? (notch ? 0.42 : 0.14) + lit * 0.4 : out > 5.6 ? 0.1 : 0.4 + lit * 0.5, 0.35);
  }
  stage.line(knobX - 1, knobY - 5, knobX, knobY - 2, PAPER, 0.95, 0.4);
  for (let step = 0; step <= 28; step++) {
    const drop = Math.round(-step * 0.36);
    for (let dy = 0; dy < 6; dy++) {
      if ((step === 0 || step === 28) && dy % 2 === 0) continue;
      const level = 0.72 + (dy === 0 ? 0.14 : dy === 5 ? -0.34 : 0) + (step % 9 === 4 ? -0.12 : 0) + (noise(step / 2, dy, 247) - 0.5) * 0.14;
      stage.put(knobX - 14 + step, knobY + 3 + drop + dy, LIME, level * 0.92, 0.35);
    }
    stage.shade(knobX - 14 + step, knobY + 9 + drop, 0.4);
  }
}

function deskThings(stage: Stage): void {
  // Der Brief vom Notar, einmal gefaltet, und ein Bleistift.
  for (let dy = 0; dy < 4; dy++) for (let dx = 0; dx < 27; dx++) stage.put(526 + dx - dy, 219 + dy, PAPER, dx === 14 ? 0.5 : 0.76 - dy * 0.05 - (dy === 1 && dx > 5 && dx < 22 && dx % 4 ? 0.4 : 0), 1);
  stage.line(406, 221, 420, 221, LIME, 0.7, 1.2);
  stage.put(421, 221, COAT, 0.1, 0);
  // Tasse.
  stage.cast(730, 218, 12, 3, 0.4, 3);
  for (let dy = 0; dy < 14; dy++) for (let dx = 0; dx < 14; dx++) {
    if (dy === 13 && (dx === 0 || dx === 13)) continue;
    const glaze = dx < 2 ? 0.86 : dx < 5 ? 0.66 : 0.48 - dx * 0.012;
    stage.put(712 + dx, 208 + dy, PAPER, dy === 0 ? 0.92 : dy === 4 || dy === 5 ? 0.28 : glaze - (dy > 11 ? 0.14 : 0), 0.9);
  }
  for (const [dx, dy] of [[14, 3], [15, 3], [16, 4], [17, 5], [17, 6], [17, 7], [16, 8], [15, 9], [14, 9]] as const) stage.put(712 + dx, 208 + dy, PAPER, 0.56 - dy * 0.02, 0.8);
}

/** Das ganze Zimmer ohne alles, was sich bewegt. */
export function paintRoom(): Stage {
  const stage = new Stage();
  wallpaper(stage);
  panelling(stage);
  floorboards(stage);
  leftSide(stage);
  windowFrame(stage);
  curtains(stage);
  sillThings(stage);
  wallClock(stage);
  pictures(stage);
  rightSide(stage);
  desk(stage);
  chest(stage);
  radio(stage);
  deskThings(stage);
  chair(stage);
  return stage;
}

/** Zeiger der Wanduhr. `minutes` zählt ab 19 Uhr. */
export function paintHands(minutes: number): PixelImage {
  const canvas = new Canvas(35, 35, -17, -17);
  const hand = (angle: number, length: number, thickness: number) => {
    canvas.line(-Math.sin(angle) * 3, Math.cos(angle) * 3, Math.sin(angle) * length, -Math.cos(angle) * length, 0x0b1a22, thickness);
  };
  hand(((19 + minutes / 60) / 12) * Math.PI * 2, 8.5, 2);
  hand((minutes / 60) * Math.PI * 2, 13, 1);
  canvas.set(0, 0, 0x5f7f7b);
  return canvas.toImage();
}

/** Der kleine Zeiger am Funkgerät in `count` Stellungen, von ganz links bis ganz rechts. */
export function paintNeedles(count: number, color: Color): readonly PixelImage[] {
  return Array.from({ length: count }, (_, index) => {
    const canvas = new Canvas(23, 13, -11, -12);
    const angle = -0.9 + (index / (count - 1)) * 1.8;
    canvas.line(0, 0, Math.sin(angle) * METER.length * 0.94, -Math.cos(angle) * METER.length * 0.84, color);
    return canvas.toImage();
  });
}

/** Schein, der zur Mitte hin dichter wird, in gerasterten Ringen. */
export function paintGlow(radius: number, color: Color, strength: number, falloff = 2): PixelImage {
  const canvas = new Canvas(radius * 2 + 1, radius * 2 + 1, -radius, -radius);
  canvas.each((x, y) => {
    const near = 1 - Math.hypot(x, y) / radius;
    if (near > 0) canvas.wash(x, y, color, near ** falloff * strength, 16);
  });
  return canvas.toImage();
}
