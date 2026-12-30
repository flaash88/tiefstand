import type { PixelImage } from "../../contracts";
import { AMBER, HOT, INK, RUST, WOOD } from "../stilprobe/palette";
import { Canvas, clamp, clouds, type Color, hash, mix, noise, pick, type Ramp } from "../stilprobe/pixels";
import { grain, paintFigures, stepped, WALL, wallpaper } from "./clock";
import { type Scene, smooth } from "./scene";
import { needleAt } from "./voice";

/** Gemalt auf 640 × 360, wie die Uhr. Jedes Stück entsteht zweimal, dunkel und beleuchtet, und wird beim Einschalten überblendet. */
const BODY = { left: 52, top: 22, right: 532, bottom: 290 } as const;
const DIAL = { left: 82, top: 52, right: 361, bottom: 137 } as const;
const METER = { left: 390, top: 58, right: 489, bottom: 118 } as const;
const GRILLE = { left: 82, top: 158, right: 259, bottom: 265 } as const;
const PLATE = { left: 294, top: 176, right: 351, bottom: 251 } as const;
const KNOB = { x: 448, y: 215, radius: 46 } as const;
const HANDSET = { x: 563, top: 50, bottom: 228 } as const;
/** Das Gerät samt Hörer und Kabel. */
const DEVICE = { left: 50, top: 20, width: 562, height: 372 } as const;
const TABLE = 292;
const EDGE = 312;
/** Wo die Täfelung hinter dem Gerät aufhört. */
const RAIL = 210;

const PAINT: Ramp = [0x071b22, 0x0d2a30, 0x14383b, 0x1b4643, 0x2a5c54, 0x44806b, 0x74aa88, 0xb4d0a4];
const STEEL: Ramp = [0x0c1a24, 0x1b2c36, 0x2b3f49, 0x3b515a, 0x546c70, 0x7f9694, 0xb6c6b8];
const BAKELITE: Ramp = [0x060f17, 0x0b1822, 0x11222e, 0x1b303c, 0x2c4650, 0x4a686c];
const CLOTH: Ramp = [0x130f15, 0x1f161b, 0x2f2022, 0x44302c];
const TAPE: Ramp = [0x3f4640, 0x5a5f52, 0x757664, 0x8f8c74, 0xaaa488, 0xc6bd9c];
const DARK_GLASS: Ramp = [0x061720, 0x082029, 0x0b2a35, 0x103844, 0x1a4b56];
const LIT_GLASS: Ramp = [0x7a4020, 0xa85f28, 0xd48638, AMBER, 0xffc86c, 0xffe09a, HOT];
const LIT_PRINT = 0x2a1a18;
const DARK_PRINT = 0x2f7f7c;

interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

const inside = (box: Box, x: number, y: number) => x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
const distance = (box: Box, x: number, y: number) => Math.hypot(Math.max(box.left - x, 0, x - box.right), Math.max(box.top - y, 0, y - box.bottom));

/** Schein der Skala und des Instruments an einer Stelle, 0 bis 1. */
function glowAt(x: number, y: number): number {
  const dial = distance(DIAL, x, y) / 46;
  const meter = distance(METER, x, y) / 30;
  return clamp(1 / (1 + dial * dial) + 0.42 / (1 + meter * meter)) * 0.94;
}

/**
 * Zwei gleich große Flächen, dunkel und beleuchtet. Werkstoff und Form werden einmal gerechnet und für beide gemischt: Das
 * halbiert die Rechenzeit, und beim Überblenden sitzt jeder Bildpunkt auf demselben.
 */
class Pair {
  readonly off: Canvas;
  readonly on: Canvas;

  constructor(width: number, height: number, left: number, top: number) {
    this.off = new Canvas(width, height, left, top);
    this.on = new Canvas(width, height, left, top);
  }

  put(x: number, y: number, ramp: Ramp, level: number, glow: number, dithering = 0.8): void {
    this.off.set(x, y, pick(ramp, level, x, y, dithering));
    this.on.set(x, y, shade(ramp, level, x, y, glow, dithering));
  }

  wash(x: number, y: number, color: Color, amount: number): void {
    this.off.wash(x, y, color, amount);
    this.on.wash(x, y, color, amount);
  }

  toImages(): readonly [PixelImage, PixelImage] {
    return [this.off.toImage(), this.on.toImage()];
  }
}

/** Farbe eines Werkstoffs an einer Stelle: Ist das Gerät an, hebt der Schein die Stufe und färbt sie warm. */
function shade(ramp: Ramp, level: number, x: number, y: number, glow: number, dithering = 0.8): Color {
  const color = pick(ramp, level + glow * 0.17, x, y, dithering);
  return glow > 0.02 ? mix(color, AMBER, stepped(glow * 0.4, x + 1, y + 2, 20)) : color;
}

/** Vorderseite eines abgerundeten Kastens. Kleiner als 0 ist außen, sonst der Abstand zur nächsten Kante. */
function depth(box: Box, x: number, y: number, round: number): number {
  const dx = Math.min(x - box.left, box.right - x);
  const dy = Math.min(y - box.top, box.bottom - y);
  if (dx >= round || dy >= round) return Math.min(dx, dy);
  return round - Math.hypot(round - dx, round - dy);
}

/** Hier sitzt etwas auf dem Blech, darunter malt es niemand. */
const OPENINGS = [DIAL, METER, GRILLE, PLATE] as const;

/** Kratzer im Blech: wo, wie lang, wie schräg. */
const SCRATCHES = [[356, 153, 11, -3], [70, 180, 5, 15], [398, 268, 13, -4], [402, 262, 18, -5], [275, 150, 7, 2], [366, 262, 9, -1], [366, 160, 5, 5], [270, 208, 4, 9], [118, 150, 9, 1], [510, 150, 4, 13]] as const;

function paintBody(canvas: Pair): void {
  canvas.off.each((x, y) => {
    const edge = depth(BODY, x, y, 7);
    if (edge < 0 || OPENINGS.some((box) => x > box.left + 2 && x < box.right - 2 && y > box.top + 2 && y < box.bottom - 2)) return;
    const glow = glowAt(x, y);
    const window = clamp(0.62 - (x - 52) / 900 - (y - 22) / 900);
    const old = noise(x / 36, y / 30, 130) * 0.7 + noise(x / 13, y / 11, 131) * 0.3 - 0.5;
    // Hammerschlaglack: feine Dellen, kein glattes Blech.
    const dent = noise(x / 2.3, y / 2.3, 133) - 0.5;
    const toTop = y - BODY.top;
    const toLeft = x - BODY.left;
    const toRight = BODY.right - x;
    const toBottom = BODY.bottom - y;
    let level = 0.4 + (window - 0.35) * 0.32 + old * 0.17 + dent * 0.05;
    let isBare = false;
    if (edge < 9.5) {
      // Das gebogene Gehäuse vorn: oben und links fängt es Licht, unten und rechts ist es dunkel.
      const bend = Math.min(toTop, toLeft) <= Math.min(toRight, toBottom) ? 1 : -1;
      level = bend > 0 ? (toTop <= toLeft ? [0.8, 0.86, 0.72, 0.6, 0.52, 0.5, 0.2, 0.1, 0.14, 0.2] : [0.6, 0.66, 0.58, 0.5, 0.42, 0.36, 0.16, 0.1, 0.14, 0.2])[Math.floor(edge)] ?? 0.3 : ([0.1, 0.14, 0.2, 0.24, 0.26, 0.24, 0.14, 0.06, 0.3, 0.5][Math.floor(edge)] ?? 0.3) - (toBottom === edge ? 0.02 : 0);
      level += old * 0.24 - (x - 52) / 2600;
      // An den Kanten ist der Lack ab, dort wo man es trägt.
      const rubbed = clouds(x / 7, y / 7, 137) + (edge < 3 ? 0.14 : -0.06) + (toTop < 4 && x > 210 && x < 380 ? 0.12 : 0);
      isBare = rubbed > (bend > 0 ? 0.79 : 0.86) && edge < 6;
    } else {
      if (edge < 11) level += (toTop <= edge + 1 || toLeft <= edge + 1) ? -0.12 : 0.12;
      // Eingedunkelt in den Ecken, abgegriffen rund um Knopf und Schalter.
      const greasy = smooth(74, 50, Math.hypot(x - KNOB.x, y - KNOB.y)) + smooth(30, 8, distance(PLATE, x, y)) * 0.7;
      if (greasy > 0) level += greasy * (clouds(x / 9, y / 9, 141) - 0.42) * 0.22;
      level -= smooth(40, 10, edge) * 0.06;
      // Unter dem Rahmen der Skala und der Lüftung läuft seit Jahren Staub herunter.
      if (y > DIAL.bottom && y < DIAL.bottom + 24) level -= Math.max(0, hash(x, 7, 143) - 0.72) * (1 - (y - DIAL.bottom) / 24) * 0.42;
      // Abgeplatzter Lack: innen Rost, die untere Bruchkante fängt Licht.
      const chipped = (dy: number) => noise(x / 8.5, (y + dy) / 6.5, 145) * 0.72 + noise(x / 2.7, (y + dy) / 2.4, 147) * 0.28;
      // Wo Hände und Schrauben sind, platzt er zuerst: am Rand und um den Schalter. Mitten im Blech kaum.
      const spared = smooth(6, 34, edge - 10) * smooth(4, 26, distance(PLATE, x, y)) * 0.075;
      const chip = chipped(0) - spared;
      if (chip > 0.855) isBare = true;
      else if (chip > 0.79 && chipped(-1) - spared > 0.855) level += 0.3;
      else if (chip > 0.83) level -= 0.1;
      if (hash(x, y, 146) > 0.997) level -= 0.18;
    }
    // Schatten, den Rahmen und Platten auf das Blech werfen.
    for (const box of OPENINGS) if (x >= box.left && x < box.right + 4 && y >= box.top && y < box.bottom + 5 && !inside(box, x, y) && distance(box, x - 2, y - 3) < 2) level -= 0.12;
    level -= smooth(56, 46, Math.hypot(x - KNOB.x - 4, y - KNOB.y - 6)) * 0.2;
    if (isBare) canvas.put(x, y, edge < 9.5 ? STEEL : RUST, edge < 9.5 ? 0.34 + level * 0.3 + dent * 0.3 : 0.26 + dent * 0.7, glow);
    else canvas.put(x, y, PAINT, level, glow);
  });
  for (const [x, y, dx, dy] of SCRATCHES) {
    const steps = Math.max(Math.abs(dx), Math.abs(dy));
    for (let i = 0; i <= steps; i++) {
      const [px, py] = [Math.round(x + (dx * i) / steps), Math.round(y + (dy * i) / steps)];
      const glow = glowAt(px, py);
      if (hash(i, x, 151) > 0.2) canvas.put(px, py, PAINT, 0.68, glow);
      if (hash(i, x, 152) > 0.4) canvas.put(px, py + 1, PAINT, 0.2, glow);
    }
  }
  for (const [x, y, slot] of [[69, 40, 0.6], [513, 40, -0.9], [69, 272, -0.5], [513, 272, 0.9], [379, 89, 1.2], [500, 89, 0.2]] as const) paintScrew(canvas, x, y, x > 370 && y === 89 ? 2.3 : 3.6, slot);
}

function paintScrew(canvas: Pair, x: number, y: number, radius: number, slot: number): void {
  const glow = glowAt(x, y);
  for (let dy = -5; dy <= 6; dy++) {
    for (let dx = -5; dx <= 5; dx++) {
      const from = Math.hypot(dx, dy);
      const [px, py] = [x + dx, y + dy];
      if (from <= radius) {
        const across = dx * Math.sin(slot) - dy * Math.cos(slot);
        const level = Math.abs(across) < 0.6 ? 0.08 : 0.58 - (dx + dy) / radius / 4.5;
        canvas.put(px, py, STEEL, level, glow * 0.8);
      } else if (Math.hypot(dx - 1, dy - 1) <= radius + 0.4) canvas.put(px, py, PAINT, 0.1, glow * 0.5);
      // Ein Hauch Rost, der aus dem Loch in den Lack gezogen ist.
      else if (dy > 0 && from < radius + 2.4 && hash(px, py, 155) > 0.6) canvas.put(px, py, RUST, 0.3, glow * 0.6);
    }
  }
}

/** Der Rahmen um ein Glas. `lens`: das Glas selbst, von dort kommt das Licht. */
function paintFrame(canvas: Pair, box: Box, wide: number): void {
  for (let y = box.top; y <= box.bottom; y++) {
    for (let x = box.left; x <= box.right; x++) {
      const edge = depth(box, x, y, 3);
      if (edge < 0 || Math.min(x - box.left, y - box.top, box.right - x, box.bottom - y) > wide) continue;
      const isUpper = Math.min(x - box.left, y - box.top) <= Math.min(box.right - x, box.bottom - y);
      const at = Math.floor(edge);
      // Außen die Fase, innen fällt der Rahmen zum Glas hin ab und bekommt von dort Schein.
      const level = at === 0 ? (isUpper ? 0.76 : 0.24) : at >= wide - 1 ? (isUpper ? 0.06 : 0.42) : (isUpper ? 0.5 : 0.36) + (noise(x / 9, y / 1.5, 160) - 0.5) * 0.14;
      canvas.put(x, y, STEEL, level, at >= wide - 1 && isUpper ? 0.25 : 0.85);
    }
  }
}

/** Zwei schräge Streifen vom Fenster im Glas. */
function glassGlare(x: number, y: number, right: number, bottom: number): number {
  const across = x + (y - bottom) * 0.86 - right;
  const fade = 0.4 + 0.6 * smooth(bottom, bottom - 70, y);
  return across > -88 && across < -58 ? fade : across > -52 && across < -46 ? fade * 0.8 : 0;
}

/** Wo auf der Skala eine Frequenz steht. */
const frequencyX = (frequency: number) => 104.5 + ((frequency - 500) / 1200) * 236.5;
/** Eine Frequenz, für immer. */
const STATION = 916;

function paintDial(canvas: Canvas, isLit: boolean): void {
  const print = isLit ? LIT_PRINT : DARK_PRINT;
  const [left, top, right, bottom] = [DIAL.left + 6, DIAL.top + 6, DIAL.right - 6, DIAL.bottom - 6];
  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      const paper = (clouds(x / 26, y / 18, 163) - 0.5) * 0.1;
      const shaded = smooth(7, 0, y - top) * 0.2 + smooth(5, 0, x - left) * 0.1;
      if (isLit) {
        // Eine Lampe sitzt links hinter der Skala, eine schwächere rechts. Zu den Ecken hin verliert sich ihr Licht.
        const lamp = Math.exp(-(((x - 186) / 62) ** 2) - ((y - 97) / 23) ** 2) * 0.4 + Math.exp(-(((x - 306) / 46) ** 2) - ((y - 98) / 24) ** 2) * 0.17;
        const corner = smooth(0.55, 1.25, Math.hypot((x - 215) / 150, (y - 95) / 46)) * 0.26;
        canvas.set(x, y, pick(LIT_GLASS, 0.5 + lamp - corner + paper * 0.6 - shaded * 0.8 + glassGlare(x, y, right, bottom) * 0.06, x, y, 0.95));
      } else canvas.set(x, y, pick(DARK_GLASS, 0.36 + paper * 1.6 - shaded * 1.4 - smooth(0.5, 1.2, Math.hypot((x - 215) / 150, (y - 95) / 46)) * 0.14 + glassGlare(x, y, right, bottom) * 0.42, x, y, 0.9));
    }
  }
  canvas.rect(93, 79, 260, 1, print);
  for (let frequency = 500; frequency <= 1700; frequency += 20) {
    const x = Math.round(frequencyX(frequency));
    const isMain = frequency % 100 === 0;
    canvas.rect(x, 80, isMain ? 2 : 1, isMain ? 13 : frequency % 100 === 60 ? 9 : 6, print);
    if (frequency % 200 === 100) paintFigures(canvas, frequency, x, 69, print);
  }
  // Darunter die Teilung für die feine Abstimmung, dazu die Einheit.
  const faint = isLit ? 0x6b3f22 : 0x1f5f62;
  canvas.rect(93, 116, 260, 1, faint);
  for (let i = 0; i <= 24; i++) canvas.rect(Math.round(104.5 + i * 9.854), i % 2 === 0 ? 113 : 115, 1, i % 2 === 0 ? 7 : 3, faint);
  canvas.sprite(336, 121, ["#...#.#....", "#...#.#....", "#.#.###.###", "##..#.#..#.", "#.#.#.#.###"], { "#": faint });
  // Der Zeiger steht fest. Ein Faden hält ihn oben, unten läuft er in einer Schiene.
  const needle = Math.round(frequencyX(STATION));
  const body = isLit ? 0x150f14 : 0x86c9b4;
  if (isLit) for (let y = 60; y < 128; y++) canvas.wash(needle + 3, y, 0xa85f28, 0.6);
  canvas.rect(needle, 60, 2, 69, body);
  canvas.rect(needle, 60, 1, 69, isLit ? 0x3a2420 : 0xb6e0c4);
  canvas.rect(needle - 2, 126, 6, 3, isLit ? 0x150f14 : 0x58ada2);
  canvas.rect(needle - 1, 58, 4, 3, isLit ? 0x3a2420 : 0x3b918f);
}

const PIVOT = { x: 440, y: 121 } as const;
const SWING = 40;
/** Winkel des kleinen Zeigers zur Senkrechten, in Bogenmaß. */
const swing = (level: number) => -0.92 + level * 1.84;

function paintMeter(canvas: Canvas, isLit: boolean): void {
  const print = isLit ? LIT_PRINT : DARK_PRINT;
  const [left, top, right, bottom] = [METER.left + 5, METER.top + 5, METER.right - 5, METER.bottom - 5];
  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      const dx = x - PIVOT.x;
      const dy = y - PIVOT.y;
      const shaded = smooth(6, 0, y - top) * 0.18 + smooth(4, 0, x - left) * 0.1;
      const stripe = glassGlare(x, y, right + 28, bottom);
      if (isLit) canvas.set(x, y, pick(LIT_GLASS, 0.47 + Math.exp(-((dx / 27) ** 2) - ((y - 95) / 15) ** 2) * 0.4 - smooth(28, 56, Math.hypot(dx, (y - 92) * 1.3)) * 0.16 - shaded * 0.8 + stripe * 0.05, x, y, 0.95));
      else canvas.set(x, y, pick(DARK_GLASS, 0.36 - shaded + stripe * 0.4 + (clouds(x / 20, y / 16, 171) - 0.5) * 0.16, x, y, 0.9));
      const from = Math.hypot(dx, dy);
      const angle = Math.atan2(dx, -dy);
      const share = (angle + 0.92) / 1.84;
      if (share < -0.01 || share > 1.01) continue;
      const tick = Math.round(share * 10);
      const aside = Math.abs(share * 10 - tick) * 0.184 * from;
      // Der letzte Teil des Bogens ist doppelt gezogen: Dort wird es dem Gerät zu laut.
      if (Math.abs(from - SWING) < 0.55 || (share > 0.72 && Math.abs(from - SWING - 1.6) < 1.1)) canvas.set(x, y, share > 0.72 ? (isLit ? 0x7c2f22 : 0x3b918f) : print);
      else if (from > SWING && from < SWING + (tick % 5 === 0 ? 8 : 4.6) && aside < 0.5) canvas.set(x, y, print);
    }
  }
}

/** Der Zeiger im Instrument, mit Schatten auf dem Blatt. Die Achse sitzt schon hinter der Blende. */
function paintNeedle(level: number, isLit: boolean): PixelImage {
  const canvas = new Canvas(METER.right - METER.left - 9, METER.bottom - METER.top - 9, METER.left + 5, METER.top + 5);
  const angle = swing(level);
  const tip = { x: PIVOT.x + Math.sin(angle) * (SWING + 5), y: PIVOT.y - Math.cos(angle) * (SWING + 5) };
  if (isLit) canvas.line(PIVOT.x + 2, PIVOT.y + 2, tip.x + 2, tip.y + 2, 0xd48638);
  canvas.line(PIVOT.x, PIVOT.y, tip.x, tip.y, isLit ? 0x150f14 : 0x86c9b4);
  canvas.line(PIVOT.x + 1, PIVOT.y, PIVOT.x + 1 + Math.sin(angle) * 26, PIVOT.y - Math.cos(angle) * 26, isLit ? 0x150f14 : 0x58ada2);
  for (let y = PIVOT.y - 9; y < PIVOT.y; y++) for (let x = PIVOT.x - 9; x <= PIVOT.x + 9; x++) if (Math.hypot(x - PIVOT.x, y - PIVOT.y) < 8.6) canvas.set(x, y, pick(BAKELITE, y < PIVOT.y - 7 ? 0.5 : 0.14, x, y));
  return canvas.toImage();
}

function paintGrille(canvas: Pair): void {
  for (let y = GRILLE.top; y <= GRILLE.bottom; y++) {
    for (let x = GRILLE.left; x <= GRILLE.right; x++) {
      const edge = depth(GRILLE, x, y, 5);
      if (edge < 0) continue;
      const glow = glowAt(x, y) * 0.9;
      const rim = Math.min(x - GRILLE.left, GRILLE.right - x, y - GRILLE.top, GRILLE.bottom - y);
      if (rim < 7) {
        // Die Mulde, in der die Lamellen sitzen: oben und links Schatten, unten und rechts die helle Lippe.
        const isLower = GRILLE.bottom - y < 7 - rim * 0.01 && GRILLE.bottom - y === rim ? 1 : GRILLE.right - x === rim ? 1 : 0;
        canvas.put(x, y, PAINT, edge < 1 ? (isLower ? 0.62 : 0.16) : isLower ? 0.24 : 0.1, glow * 0.7);
        continue;
      }
      const row = (y - GRILLE.top - 7) % 11;
      const slat = Math.floor((y - GRILLE.top - 7) / 11);
      const wear = clouds(x / 12, slat * 3, 181) - 0.5;
      // Fünf Zeilen Lamelle, nach vorn gebogen, dann der Schlitz mit dem Stoff dahinter.
      if (row < 5) {
        const across = (x - GRILLE.left) / 177;
        const level = [0.66, 0.56, 0.42, 0.3, 0.14][row] ?? 0;
        const rubbed = row === 0 && wear > 0.17;
        canvas.put(x, y, rubbed ? STEEL : PAINT, level - across * 0.12 + wear * 0.18, glow);
      } else {
        const weave = ((x + (y & 1) * 2) % 4 < 2 ? 0.1 : -0.06) + (hash(x >> 1, y, 183) - 0.5) * 0.18;
        const inner = smooth(0, 10, x - GRILLE.left - 7) * smooth(0, 6, GRILLE.right - 7 - x);
        canvas.put(x, y, CLOTH, (row < 7 ? 0.08 : 0.42 + (row - 7) * 0.05) * inner + weave, glow * 0.3);
      }
    }
  }
}

const LETTERS: Readonly<Record<string, readonly string[]>> = {
  A: [".#.", "#.#", "###", "#.#", "#.#"],
  U: ["#.#", "#.#", "#.#", "#.#", "###"],
  S: [".##", "#..", ".#.", "..#", "##."],
  E: ["###", "#..", "##.", "#..", "###"],
  I: ["#", "#", "#", "#", "#"],
  N: ["#..#", "##.#", "#.##", "#..#", "#..#"],
};

function paintWord(canvas: Canvas, word: string, x: number, y: number, color: Color): void {
  let left = x;
  for (const sign of word) {
    const rows = LETTERS[sign] ?? [];
    canvas.sprite(left, y, rows, { "#": color });
    left += (rows[0]?.length ?? 0) + 1;
  }
}

function paintPlate(canvas: Pair): void {
  for (let y = PLATE.top; y <= PLATE.bottom; y++) {
    for (let x = PLATE.left; x <= PLATE.right; x++) {
      const edge = depth(PLATE, x, y, 2);
      if (edge < 0) continue;
      const isUpper = Math.min(x - PLATE.left, y - PLATE.top) <= Math.min(PLATE.right - x, PLATE.bottom - y);
      // Quer gebürstet, in der Mitte vom Daumen blank.
      const brushed = noise(x / 16, y * 1.1, 190) * 0.6 + noise(x / 5, y * 1.7, 191) * 0.4 - 0.5;
      const thumb = smooth(26, 6, Math.hypot(x - 322, (y - 214) * 0.8)) * 0.12;
      const level = edge < 1 ? (isUpper ? 0.78 : 0.2) : 0.5 + brushed * 0.3 + thumb - (y - PLATE.top) / 420 - (clouds(x / 14, y / 14, 193) > 0.68 ? 0.1 : 0);
      canvas.put(x, y, STEEL, level, glowAt(x, y) * 1.1);
    }
  }
  for (const [side, glow] of [[canvas.off, 0], [canvas.on, 0.2]] as const) {
    paintWord(side, "AUS", 317, 188, shade(STEEL, 0.06, 0, 0, glow));
    paintWord(side, "EIN", 317, 236, shade(STEEL, 0.06, 0, 0, glow));
  }
  paintScrew(canvas, 322, 182, 2.4, 0.4);
  paintScrew(canvas, 322, 246, 2.4, -0.7);
  for (let y = 203; y <= 225; y++) {
    for (let x = 313; x <= 332; x++) {
      const rim = Math.min(x - 313, y - 203, 332 - x, 225 - y);
      const isUpper = Math.min(x - 313, y - 203) <= Math.min(332 - x, 225 - y);
      if (rim === 0) canvas.put(x, y, STEEL, isUpper ? 0.14 : 0.72, glowAt(x, y));
      else canvas.put(x, y, BAKELITE, rim === 1 ? 0.02 : 0.1 + (y - 203) / 130, 0);
    }
  }
}

const LEVER = { left: 312, top: 196, width: 21, height: 38 } as const;
/** Der Hebel in drei Stellungen: 0 oben, 1 im Kippen, 2 unten. */
function paintLever(stand: number): readonly [PixelImage, PixelImage] {
  const canvas = new Pair(LEVER.width, LEVER.height, LEVER.left, LEVER.top);
  const glow = 0.34;
  const [from, to] = stand === 0 ? [198, 213] : stand === 1 ? [208, 220] : [215, 231];
  const cap = stand === 0 ? from : stand === 1 ? 209 : to - 10;
  // Unten steht er vor der Platte und wirft dort einen kurzen Schatten.
  for (let y = from; y <= to + 2; y++) for (let x = 320; x < 329; x++) canvas.wash(x + 1, y + 1, INK, stand === 1 ? 0.2 : 0.42);
  for (let y = from; y <= to; y++) for (let x = 320; x < 325; x++) canvas.put(x, y, STEEL, [0.5, 0.86, 0.72, 0.46, 0.22][x - 320] ?? 0, glow);
  const height = stand === 1 ? 9 : 11;
  for (let dy = 0; dy < height; dy++) {
    for (let dx = 0; dx < 11; dx++) {
      if ((dx === 0 || dx === 10) && (dy === 0 || dy === height - 1)) continue;
      const lifted = stand === 2 ? (dy < 3 ? 0.3 : 0) : stand === 0 ? (dy < 2 ? 0.34 : 0) : 0.2;
      canvas.put(317 + dx, cap + dy, STEEL, 0.6 + lifted - dx * 0.035 - (dy === height - 1 ? 0.3 : 0), glow);
    }
  }
  return canvas.toImages();
}

function paintKnob(canvas: Pair): void {
  const { x: cx, y: cy, radius } = KNOB;
  for (let y = cy - 62; y <= cy + 62; y++) {
    for (let x = cx - 62; x <= cx + 62; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const from = Math.hypot(dx, dy);
      const angle = Math.atan2(dy, dx);
      const glow = glowAt(x, y);
      if (from > radius + 0.4) {
        // Eingeritzte Teilstriche rundherum, unten offen.
        const up = Math.atan2(dx, -dy);
        const tick = Math.round(up / 0.245);
        const aside = Math.abs(up / 0.245 - tick) * 0.245 * from;
        if (from > 51 && from < (tick % 5 === 0 ? 60 : 56) && Math.abs(tick) <= 10 && aside < 0.5) canvas.put(x, y, PAINT, 0.8, glow);
        continue;
      }
      const [nx, ny] = [dx / (from || 1), dy / (from || 1)];
      const toLight = -nx * 0.55 - ny * 0.72;
      if (from > 35.5) {
        // Geriffelter Rand. Jede Rille hat eine helle und eine dunkle Flanke.
        const rib = (((angle / (Math.PI * 2)) * 84) % 1 + 1) % 1;
        const round = smooth(radius, radius - 3, from);
        const level = 0.42 + toLight * 0.26 + (rib < 0.34 ? 0.16 : rib > 0.7 ? -0.2 : 0) - (1 - round) * 0.16;
        canvas.put(x, y, BAKELITE, level, glow * 0.75);
        continue;
      }
      // Kehle, Teller und in der Mitte die flache Kappe, fein gedreht: Das Licht liegt in zwei Fächern darauf.
      const spun = Math.cos((angle + 2.15) * 2) * 0.13 + Math.sin(from * 2.4) * 0.04;
      const level = from > 33.6 ? 0.02 : from > 31.8 ? 0.42 + toLight * 0.36 : from > 17.5 ? 0.5 + spun * 1.15 + toLight * 0.06 : from > 16 ? 0.44 - toLight * 0.34 : 0.34 + spun * 0.8 + toLight * 0.1;
      canvas.put(x, y, BAKELITE, level + (hash(x, y, 201) - 0.5) * 0.05, glow * 0.75);
    }
  }
  // Die Marke zeigt dorthin, wo sie bleiben soll.
  for (let i = 15; i < 32; i++) {
    const [x, y] = [cx - Math.sin(0.53) * i, cy - Math.cos(0.53) * i];
    for (let dx = 0; dx < 2; dx++) canvas.put(Math.round(x) + dx, Math.round(y), STEEL, 0.9, 0.3);
    canvas.put(Math.round(x) + 2, Math.round(y), BAKELITE, 0.1, 0);
  }
}

/** Wie weit das Band an der Abrisskante fehlt. */
const torn = (across: number, seed: number) => Math.floor(noise(across / 2.1, 5, seed) * 3.2) * 2 + noise(across / 6, 9, seed) * 4;

/** Ein Streifen Klebeband quer über den Knopf, von Hand abgerissen. Er hält ihn seit Jahren fest. */
function paintTape(canvas: Pair): void {
  const from = { x: 379, y: 238 };
  const to = { x: 520, y: 188 };
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const [ux, uy] = [(to.x - from.x) / length, (to.y - from.y) / length];
  const covers = (x: number, y: number) => {
    const along = (x - from.x) * ux + (y - from.y) * uy;
    const across = (y - from.y) * ux - (x - from.x) * uy;
    // Über dem Knopf spannt es sich, daneben sinkt es aufs Blech: Dort knickt die Kante leicht.
    const sag = Math.sin((along / length) * Math.PI) * -1.6 + (noise(along / 13, 2, 211) - 0.5) * 1.6;
    const inner = across - sag;
    return { along, across: inner, isInside: Math.abs(inner) < 11.7 + (noise(along / 5, inner > 0 ? 3 : 8, 212) - 0.5) * 1.1 && along > torn(inner + 20, 213) && along < length - torn(inner + 20, 214) };
  };
  const paint = (isShadow: boolean) => {
    for (let y = 168; y < 262; y++) {
      for (let x = 368; x < 530; x++) {
        const { along, across, isInside } = covers(x, y);
        if (isShadow) {
          const lift = Math.abs(Math.hypot(x - KNOB.x, y - KNOB.y) - 49) < 7 ? 2 : 0;
          if (isInside || covers(x - 1 - lift / 2, y - 2 - lift).isInside) canvas.wash(x, y, 0x050d14, 0.6);
          continue;
        }
        if (!isInside) continue;
        const glow = clamp(glowAt(x, y) * 1.15);
        const fromKnob = Math.hypot(x - KNOB.x, y - KNOB.y);
        let level = 0.52 + (0.5 - along / length) * 0.12 - across * 0.007;
        // Kreppfalten quer zum Band, dazu die Leinenstruktur.
        const crease = noise(along / 2.6 + across / 11, across / 26, 215);
        level += (crease - 0.5) * 0.2 + ((x + y) % 3 === 0 ? 0.025 : -0.01) + (clouds(x / 15, y / 12, 216) - 0.5) * 0.24;
        for (const [at, lean] of [[22, 0.16], [57, -0.1], [83, 0.2], [121, -0.14]] as const) {
          const fold = along - at - across * lean - (noise(across / 5, at, 217) - 0.5) * 2;
          if (Math.abs(fold) < 0.6) level += 0.24;
          else if (fold > 0 && fold < 2) level -= 0.16;
        }
        // Der Knopf drückt sich durch: am Rand eine Stufe, innen die Kante des Tellers.
        if (Math.abs(fromKnob - 46) < 1.1) level -= 0.26;
        else if (fromKnob > 47 && fromKnob < 51) level += toWindow(x, y) * 0.16;
        if (Math.abs(fromKnob - 34) < 1) level -= 0.13;
        if (fromKnob > 36 && fromKnob < 45 && Math.floor(Math.atan2(y - KNOB.y, x - KNOB.x) * 13.4) % 2 === 0) level -= 0.05;
        // Vergilbt und an den Rändern schmutzig vom Kleber.
        level -= smooth(8, 12, Math.abs(across)) * (across > 0 ? 0.24 : 0.05) + smooth(12, 0, along) * 0.08;
        if (across < -10.4) level += 0.14;
        if (hash(x, y, 218) > 0.988) level -= 0.2;
        canvas.put(x, y, TAPE, level, glow);
      }
    }
  };
  paint(true);
  paint(false);
}

/** 1, wo der Knopf dem Fenster zugewandt ist, −1 auf der Rückseite. */
const toWindow = (x: number, y: number) => (-(x - KNOB.x) * 0.6 - (y - KNOB.y) * 0.75) / Math.max(1, Math.hypot(x - KNOB.x, y - KNOB.y));

/** Vom Schein kommt am Hörer nur noch wenig an. */
const reach = (x: number, y: number) => 0.34 * smooth(660, 540, x) * smooth(330, 60, y);

/** Der Hörer hängt rechts am Gerät. */
function paintHandset(canvas: Pair): void {
  const { x: cx, top, bottom } = HANDSET;
  // Die Gabel, zwei Blechwinkel am Gehäuse.
  for (const y of [74, 206]) {
    for (let x = BODY.right - 1; x < cx - 14; x++) for (let dy = 0; dy < 7; dy++) canvas.put(x, y + dy, STEEL, [0.62, 0.48, 0.4, 0.36, 0.3, 0.2, 0.06][dy] ?? 0, reach(x, y));
    for (let dy = -5; dy < 7; dy++) for (let x = cx - 17; x < cx - 14; x++) canvas.put(x, y + dy, STEEL, 0.5, reach(x, y));
  }
  for (let y = top; y <= bottom; y++) {
    for (let x = cx - 24; x <= cx + 24; x++) {
      const middle = (top + bottom) / 2;
      const share = Math.abs(y - middle) / ((bottom - top) / 2);
      // Der Griff schwingt in der Mitte nach außen, die beiden Muscheln kippen zum Gerät.
      const bow = (1 - share * share) * 6;
      const half = share > 0.62 ? 10.5 + smooth(0.62, 0.72, share) * 7.5 - smooth(0.93, 1, share) * 5 : 10.5 + smooth(0.4, 0, share) * 1.2;
      const dx = x - cx - bow + (share > 0.62 ? smooth(0.62, 0.8, share) * 2.5 : 0);
      if (Math.abs(dx) > half) continue;
      const t = dx / half;
      const isCup = share > 0.69;
      let level = 0.34 - t * 0.2 + (t < -0.52 && t > -0.78 ? 0.26 : 0) + (t > 0.86 ? 0.14 : 0) + (t < -0.94 ? -0.16 : 0);
      if (isCup) level += smooth(0.93, 1, share) * (y < middle ? 0.2 : -0.16);
      // Fuge, wo die Muschel aufgeschraubt ist, mit Riffelung darüber.
      if (Math.abs(share - 0.72) < 0.008) level = 0;
      else if (share > 0.73 && share < 0.79) level += (x & 1) === 0 ? 0.08 : -0.12;
      level += (clouds(x / 8, y / 22, 231) - 0.5) * 0.12;
      if (!isCup && Math.abs(share - 0.2) < 0.03 && t > -0.2 && hash(x, y >> 1, 232) > 0.6) level += 0.1;
      canvas.put(x, y, BAKELITE, level, reach(x, y));
    }
  }
}

/** Das Spiralkabel fällt vom Hörer über die Tischkante nach vorn hinunter. */
function paintCable(canvas: Pair): void {
  const { x: cx, bottom } = HANDSET;
  // Eine Spirale um eine durchhängende Linie. Die vordere Hälfte jeder Windung ist hell, die hintere dunkel.
  const cable = (share: number) => {
    const back = 1 - share;
    const [a, b, c, d] = [back * back * back, 3 * back * back * share, 3 * back * share * share, share * share * share];
    return { x: a * (cx - 2) + b * (cx - 12) + c * (cx + 44) + d * (cx + 23), y: a * (bottom + 1) + b * 292 + c * 306 + d * 398 };
  };
  // Gleich lange Schritte, damit die Windungen auch im Bogen gleich eng liegen.
  const spots: { readonly x: number; readonly y: number; readonly nx: number; readonly ny: number }[] = [];
  let last = cable(0);
  for (let i = 1; i <= 4000; i++) {
    const at = cable(i / 4000);
    const run = Math.hypot(at.x - last.x, at.y - last.y);
    if (run < 0.12) continue;
    spots.push({ x: at.x, y: at.y, nx: -(at.y - last.y) / run, ny: (at.x - last.x) / run });
    last = at;
  }
  for (const isFront of [false, true]) {
    for (const [i, { x: atX, y: atY, nx, ny }] of spots.entries()) {
      const turn = ((i * 0.12) / 3.7) * Math.PI * 2;
      if (Math.cos(turn) > 0 !== isFront) continue;
      const wide = Math.sin(turn) * 4.4 * smooth(0, 60, i);
      const x = Math.round(atX + nx * wide);
      const y = Math.round(atY + ny * wide);
      // Schatten auf Täfelung und Tisch, auf der Platte liegt er am dichtesten.
      if (!isFront) canvas.wash(x + 3, y + 3, INK, atY > 286 && atY < EDGE ? 0.5 : 0.3);
      const level = isFront ? 0.6 - Math.sin(turn) * 0.24 : 0.08;
      for (let dy = 0; dy < 2; dy++) canvas.put(x, y + dy, BAKELITE, level, 0.2 * smooth(330, 200, y));
    }
  }
}

/** Ein kleines genietetes Schild mit zwei Wellen, das Zeichen des Herstellers. */
function paintBadge(canvas: Pair): void {
  const box = { left: 303, top: 150, right: 342, bottom: 163 };
  for (let y = box.top; y <= box.bottom + 1; y++) {
    for (let x = box.left; x <= box.right + 1; x++) {
      const glow = glowAt(x, y);
      const edge = depth(box, x, y, 4);
      if (edge < 0) {
        if (depth(box, x - 1, y - 1, 4) >= 0) canvas.put(x, y, PAINT, 0.08, glow);
        continue;
      }
      const isUpper = Math.min(x - box.left, y - box.top) <= Math.min(box.right - x, box.bottom - y);
      const wave = [0, 4].some((down) => Math.abs(y - box.top - 5 - down - Math.sin(((x - box.left) / 8) * Math.PI * 2) * 1.1) < 0.6) && x > box.left + 8 && x < box.right - 8;
      const rivet = Math.min(Math.hypot(x - box.left - 4, y - 156.5), Math.hypot(x - box.right + 4, y - 156.5)) < 1.6;
      canvas.put(x, y, STEEL, edge < 1 ? (isUpper ? 0.7 : 0.24) : rivet ? 0.82 : wave ? 0.74 : 0.24 + (clouds(x / 6, y / 4, 171) - 0.5) * 0.24, glow);
    }
  }
}

function paintTable(canvas: Pair): void {
  for (let y = TABLE - 2; y < WALL.top + WALL.height; y++) {
    for (let x = WALL.left; x < WALL.left + WALL.width; x++) {
      const window = clamp(0.95 - (x + 60) / 800);
      const wood = grain(x, y, 241);
      // Vor dem Gerät liegt der Schein der Skala auf der Platte, unten an der Kante bleibt nur ein Rest.
      const glow = Math.exp(-(((x - 235) / 190) ** 2)) * (y < EDGE ? 0.44 : 0.16 * smooth(EDGE + 20, EDGE, y)) + Math.exp(-(((x - 440) / 80) ** 2)) * (y < EDGE ? 0.14 : 0.03);
      let level: number;
      if (y < EDGE - 5) {
        // Die Platte, von schräg oben gesehen. Unter dem Gerät liegt sein Schatten.
        const under = smooth(BODY.left - 12 + (y - TABLE) * 0.9, BODY.left + 4 + (y - TABLE) * 0.9, x) * smooth(BODY.right + 70, BODY.right + 14, x) * smooth(EDGE - 3, EDGE - 13, y);
        const ring = Math.abs(Math.hypot((x + 14) / 23, (y - 303) / 5) - 1) < 0.07 ? -0.1 : 0;
        level = 0.4 + window * 0.24 + wood * 0.3 - under * 0.32 + ring + (y === TABLE - 2 ? 0.1 : 0);
      } else if (y < EDGE) {
        const worn = clouds(x / 22, 3, 243) - 0.5;
        level = ([0.62, 0.72, 0.6, 0.44, 0.26][y - EDGE + 5] ?? 0) * (0.62 + window * 0.42) + wood * 0.12 + worn * 0.22;
        // Kerben in der Kante.
        if (hash(x >> 1, 1, 244) > 0.972 && y < EDGE - 2) level -= 0.24;
      } else {
        const down = y - EDGE;
        level = down < 3 ? 0.02 : 0.15 + window * 0.1 + wood * 0.2 - smooth(4, 40, down) * 0.12;
      }
      canvas.put(x, y, WOOD, level, glow);
    }
  }
}

/** Wand und Täfelung dahinter. Was immer vom Gerät verdeckt ist, bleibt leer. */
function paintBack(canvas: Pair): void {
  canvas.off.each((x, y) => {
    if (y > TABLE + 4 || (x > BODY.left + 12 && x < BODY.right - 12 && y > BODY.top + 12)) return;
    const window = clamp(0.94 - (x + 40) / 720);
    // Der Schein kriecht oben und links über die Kante des Gehäuses an die Wand.
    const aura = Math.exp(-(Math.max(0, distance(BODY, x, y) - 2) / 52)) * smooth(600, 330, x) * smooth(270, 120, y) * 0.62;
    const shadow = smooth(24, 0, distance({ left: 70, top: 44, right: 560, bottom: 330 }, x, y)) * smooth(480, 540, x) * 0.6 + smooth(15, 3, distance({ left: 556, top: 62, right: 594, bottom: 238 }, x, y)) * 0.34;
    if (y < RAIL) {
      const bright = clamp(window * (1 - shadow) - shadow * 0.14);
      const color = wallpaper(x, y, bright);
      canvas.off.set(x, y, color);
      canvas.on.set(x, y, aura > 0.02 ? mix(wallpaper(x, y, bright + aura * 0.42), 0x9aa05a, stepped(aura * 0.42, x + 1, y + 2, 20)) : color);
      return;
    }
    const down = y - RAIL;
    const across = (((x - 14) % 118) + 118) % 118;
    const side = Math.min(across, 118 - across);
    const deep = Math.min(side - 10, down - 22);
    let level = [0.66, 0.76, 0.64, 0.5, 0.42, 0.36, 0.3, 0.18, 0.04, 0.05][down] ?? (side < 1 ? 0.02 : deep < 0 ? 0.36 : deep < 2 ? 0.08 : deep < 4 ? 0.2 : 0.3);
    if (down > 9 && deep >= 0 && deep < 4 && across > 90 && side - 10 < down - 22) level += 0.16;
    if (down > 9 && side === 1) level += 0.08;
    canvas.put(x, y, WOOD, level * (0.5 + window * 0.62) * (1 - shadow * 0.7) + grain(x, y, 251) * 0.13, aura * 0.5, 0.8);
  });
}

function paintFront(): readonly [PixelImage, PixelImage] {
  const canvas = new Pair(WALL.width, WALL.top + WALL.height - TABLE + 2, WALL.left, TABLE - 2);
  paintTable(canvas);
  return canvas.toImages();
}

function paintDevice(): readonly [PixelImage, PixelImage] {
  const canvas = new Pair(DEVICE.width, DEVICE.height, DEVICE.left, DEVICE.top);
  paintCable(canvas);
  // Gummifüße.
  for (const left of [80, 474]) for (let y = 288; y < 297; y++) for (let x = left; x < left + 30; x++) canvas.put(x, y, BAKELITE, y > 295 ? 0 : 0.3 - (y - 288) * 0.03, 0);
  paintBody(canvas);
  paintFrame(canvas, DIAL, 5);
  paintFrame(canvas, METER, 4);
  for (const [side, isLit] of [[canvas.off, false], [canvas.on, true]] as const) {
    paintDial(side, isLit);
    paintMeter(side, isLit);
  }
  paintGrille(canvas);
  paintBadge(canvas);
  paintPlate(canvas);
  paintKnob(canvas);
  paintTape(canvas);
  paintHandset(canvas);
  return canvas.toImages();
}

/** Bei 12,3 Sekunden kippt der Schalter, gleich danach wird die Skala hell. Ein einziger weicher Anstieg, nichts flackert. */
const SWITCH = 12.3;
export const lightAt = (seconds: number) => smooth(SWITCH + 0.06, SWITCH + 1.06, seconds);
const leverAt = (seconds: number) => (seconds < SWITCH - 0.05 ? 0 : seconds < SWITCH + 0.03 ? 1 : 2);

/** So viele Stellungen des kleinen Zeigers, die Spitze rückt dabei um gut einen Bildpunkt. */
const NEEDLES = 60;

/** Staub, der durch den Schein treibt. Je Korn eine feste Bahn. */
const MOTES = Array.from({ length: 30 }, (_, index) => ({
  x: 70 + hash(index, 1, 260) * 420,
  y: 34 + hash(index, 2, 260) * 170,
  drift: 2 + hash(index, 3, 260) * 5,
  phase: hash(index, 4, 260) * 6.28,
}));

/** Funkgerät, ganz nah: Der Schalter kippt, die Skala wird hell, der kleine Zeiger folgt der Stimme. */
export function createReceiver(): Scene {
  const back = new Pair(WALL.width, TABLE + 6 - WALL.top, WALL.left, WALL.top);
  paintBack(back);
  const backs = back.toImages();
  const table = paintFront();
  const device = paintDevice();
  const levers = [0, 1, 2].map(paintLever);
  const needles = Array.from({ length: NEEDLES + 1 }, (_, index) => [paintNeedle(index / NEEDLES, false), paintNeedle(index / NEEDLES, true)]);

  return {
    paint(surface, seconds, view) {
      const light = lightAt(seconds);
      const glide = smooth(10.6, 19.1, seconds) * 7 - 3.5;
      // Auf schmalen Bildern rückt das Gerät in die Mitte, der Hörer darf dann hinaus.
      const left = view.width / 2 - 320 + clamp((600 - view.width) / 5, 0, 26);
      const top = view.height < 360 ? (view.height - 360) / 3 : (view.height - 360) / 2;
      const x = left - glide;
      const fade = (pair: readonly PixelImage[] | undefined, atX: number, atY: number) => {
        const [off, on] = pair ?? [];
        if (off && light < 1) surface.draw(off, atX, atY);
        if (on && light > 0) surface.draw(on, atX, atY, { alpha: light });
      };
      // Die Wand liegt weiter hinten und rückt darum langsamer.
      fade(backs, left - glide * 0.45 + WALL.left, top + WALL.top);
      fade(table, x + WALL.left, top + TABLE - 2);
      fade(device, x + DEVICE.left, top + DEVICE.top);
      fade(levers[leverAt(seconds)], x + LEVER.left, top + LEVER.top);
      fade(needles[Math.round(needleAt(seconds) * NEEDLES)], x + METER.left + 5, top + METER.top + 5);
      if (light <= 0) return;
      for (const { x: moteX, y: moteY, drift, phase } of MOTES) {
        const age = seconds - SWITCH;
        const atX = moteX + Math.sin(age * 0.5 + phase) * drift + age * 0.8;
        const atY = moteY - age * drift * 0.35 + Math.sin(age * 0.9 + phase * 2) * 1.5;
        const alpha = light * glowAt(atX, atY) * (0.2 + 0.2 * Math.sin(age * 0.8 + phase));
        if (alpha > 0.03) surface.rect(x + atX, top + atY, 1, 1, HOT, alpha);
      }
    },
  };
}
