import { TILE_SIZE, WORKBENCH, type PixelImage, type StationPicture, type Vec2 } from "../../contracts";
import { AMBER, CORAL, DRY_LIME, GLOW, HOT, INK, IRON, RUST, WATER, WOOD } from "../stilprobe/palette";
import { Canvas, hash, mix, noise, pick, type Ramp } from "../stilprobe/pixels";

/**
 * Werkbank und Esse zum Hinstellen, in ihren Stufen. Jede steht auf denselben Feldern wie die davor und wächst nach oben: Was
 * einmal hingestellt ist, passt auch später.
 */
export type Tier = 1 | 2 | 3;
/** Breite in Bildpunkten. `x` ist die linke Kante, `y` der Boden. */
export const BENCH_WIDTH = 32;
export const FORGE_WIDTH = 48;
/** Wo das Werkstück liegt und wo es glüht, von der linken Kante der Esse und vom Boden aus. */
export const ANVIL = { x: 10, y: -13 } as const;
export const FIRE = { x: 33, y: -17 } as const;

/** Matt und grünlich. Blankes Messing sähe im Feuerschein aus wie Bernstein, und der gehört dem Menschen. */
const BRASS: Ramp = [0x2a2416, 0x4a3f22, 0x6b5c32, 0x8a7844, 0xb5a468];
const LEATHER: Ramp = [0x2a1a1c, 0x4a2c28, 0x6e4334, 0x946048, 0xb98662];
const ROPE = 0xdccda9;
const STEEL = { light: 0xd5e2da, middle: IRON[4] ?? 0, dark: IRON[2] ?? 0 };

/** Ein Brett, Blech oder Stein: oben hell, unten dunkel, dazwischen seine Maserung. */
export function slab(canvas: Canvas, x: number, y: number, width: number, height: number, ramp: Ramp, level = 0.6, grain: "flat" | "steep" = "flat"): void {
  for (let dy = 0; dy < height; dy++) {
    for (let dx = 0; dx < width; dx++) {
      const [u, v] = grain === "flat" ? [(x + dx) / 6, (y + dy) * 1.4] : [(x + dx) * 1.4, (y + dy) / 6];
      const edge = height < 2 ? 0.1 : dy === 0 ? 0.2 : dy === height - 1 ? -0.18 : 0;
      const side = width < 3 ? 0 : dx === 0 ? 0.08 : dx === width - 1 ? -0.1 : 0;
      canvas.set(x + dx, y + dy, pick(ramp, level + edge + side + (noise(u, v, 1901) - 0.5) * 0.22, x + dx, y + dy, 0.25));
    }
  }
}

/** Bruchsteine aus Kalk, in Lagen. Im Umriss nur gefüllt, wo `inside` es sagt. */
function masonry(canvas: Canvas, left: number, top: number, width: number, height: number, inside: (dx: number, dy: number) => boolean = () => true): void {
  for (let dy = 0; dy < height; dy++) {
    const course = Math.floor(dy / 4);
    for (let dx = 0; dx < width; dx++) {
      if (!inside(dx, dy)) continue;
      const shifted = dx + (course % 2) * 3 + Math.floor(hash(course, 0, 1911) * 3);
      const isJoint = dy % 4 === 3 || shifted % 7 === 6;
      const tone = (hash(Math.floor(shifted / 7), course, 1912) - 0.5) * 0.2;
      canvas.set(left + dx, top + dy, pick(DRY_LIME, isJoint ? 0.2 : 0.5 + tone + (dy % 4 === 0 ? 0.14 : 0) - (dx / width) * 0.12, left + dx, top + dy, 0.25));
    }
  }
}

const sheetMetal = (canvas: Canvas, x: number, y: number, width: number, height: number, level = 0.55, rusty = 0.62) => {
  for (let dy = 0; dy < height; dy++) {
    for (let dx = 0; dx < width; dx++) {
      const isRusty = noise((x + dx) / 4, (y + dy) / 3, 1921) > rusty;
      const shade = level + (dx === 0 ? 0.25 : 0) - (dx / width) * 0.3 + (dy === 0 ? 0.15 : 0);
      canvas.set(x + dx, y + dy, pick(isRusty ? RUST : IRON, shade, x + dx, y + dy, 0.2));
    }
  }
};

/** Ein Durchgang in `phase`, 0 bis 1. Nur wenn jemand arbeitet, bewegt sich etwas. */
interface Running {
  readonly phase: number;
  readonly isBusy: boolean;
}
const STILL: Running = { phase: 0, isBusy: false };

/** Ein Rad von vorn: Reif, Speichen und Nabe. */
function wheel(canvas: Canvas, { x, y }: Vec2, radius: number, turn: number, colors: { readonly rim: number; readonly spoke: number; readonly hub: number; readonly inside?: number }): void {
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const far = Math.hypot(dx, dy);
      if (far > radius + 0.3) continue;
      if (far > radius - 0.7) canvas.set(x + dx, y + dy, colors.rim);
      else if (colors.inside !== undefined) canvas.set(x + dx, y + dy, colors.inside);
    }
  }
  for (const spoke of [0, 1, 2, 3]) {
    const angle = (turn + spoke / 4) * 2 * Math.PI;
    for (let along = 1; along < radius; along++) canvas.set(x + Math.cos(angle) * along, y + Math.sin(angle) * along, colors.spoke);
  }
  canvas.set(x, y, colors.hub);
}

/** Dreimal wird zugeschlagen, dann Luft geholt. */
const STROKES = [0, 0.25, 0.5] as const;
const sinceStroke = (phase: number) => Math.min(...STROKES.map((at) => (phase - at + 1) % 1));

/** Die Werkbank. 1: was das Meer hergab. 2: eine richtige Bank mit Wand fürs Werkzeug. 3: eine Werkstatt auf zwei Feldern. */
export function paintBench(canvas: Canvas, { x, y }: Vec2, tier: Tier, { phase, isBusy }: Running = STILL): void {
  const stroke = isBusy ? sinceStroke(phase) : 1;
  if (tier === 1) {
    // Zwei ungleiche Kisten, darüber eine Planke, die länger ist, als sie sein müsste.
    slab(canvas, x + 3, y - 9, 10, 9, WOOD, 0.5);
    slab(canvas, x + 20, y - 8, 9, 8, WOOD, 0.42);
    for (const [dx, up] of [[3, 5], [20, 4]] as const) canvas.rect(x + dx, y - up, dx === 3 ? 10 : 9, 1, WOOD[1] ?? 0);
    canvas.rect(x + 19, y - 9, 11, 1, 0x8a9a8c);
    slab(canvas, x, y - 12, 32, 3, WOOD, 0.78);
    canvas.line(x + 6, y - 7, x + 10, y - 3, WOOD[1] ?? 0);
    // Hammer, ein Rest Tau und ein Nagel, der noch gerade ist.
    const hammer = { s: STEEL.middle, w: WOOD[5] ?? 0 };
    // Gleich nach dem Schlag liegt er, davor hebt er den Kopf.
    if (isBusy && stroke > 0.06) canvas.sprite(x + 4, y - 20, ["sss.....", "sssw....", ".s.ww...", "....ww..", ".....ww.", "......ww"], hammer);
    else canvas.sprite(x + 4, y - 15, ["ss........", "sswwwwwww.", "ss........"], hammer);
    canvas.sprite(x + 18, y - 16, [".rrrr.", "rssssr", "rrrrrr", ".rrrr."], { r: ROPE, s: 0x8f8263 });
    canvas.rect(x + 27, y - 13, 3, 1, STEEL.light);
    canvas.outline(INK);
    return;
  }
  const back = tier === 2 ? 20 : 27;
  // Die Rückwand. Jedes Werkzeug hat seinen Haken und seinen Umriss.
  for (let dx = 1; dx < 31; dx++) {
    for (let up = 0; up < back; up++) {
      const isSeam = (up + 3) % 7 === 0;
      canvas.set(x + dx, y - 15 - up, pick(WOOD, isSeam ? 0.12 : 0.4 + (up === back - 1 ? 0.25 : 0) + (noise(dx / 7, up * 1.3, 1931) - 0.5) * 0.2, x + dx, y - up, 0.2));
    }
  }
  const wall = y - 15 - back;
  canvas.sprite(x + 4, wall + 3, ["ww.......", "wwsssssss", "wwssssss.", "...t.t.t."], { w: WOOD[5] ?? 0, s: STEEL.middle, t: STEEL.light });
  canvas.sprite(x + 16, wall + 3, ["sss", "sss", ".w.", ".w.", ".w.", ".w."], { s: STEEL.light, w: WOOD[5] ?? 0 });
  canvas.sprite(x + 21, wall + 3, ["s..s", "s..s", ".ss.", ".ss.", "r..r", "r..r"], { s: STEEL.middle, r: RUST[4] ?? 0 });
  canvas.sprite(x + 27, wall + 3, [".s", ".s", ".s", "bb", ".w", ".w"], { s: STEEL.light, w: WOOD[5] ?? 0, b: BRASS[2] ?? 0 });
  if (tier === 3) {
    // Ein Bord mit Dosen.
    canvas.rect(x + 2, wall + 15, 17, 1, WOOD[5] ?? 0);
    canvas.rect(x + 2, wall + 16, 17, 1, WOOD[1] ?? 0);
    for (const [dx, color] of [[3, CORAL[3]], [7, IRON[4]], [11, BRASS[2]], [15, WATER[6]]] as const) {
      canvas.rect(x + dx, wall + 12, 3, 3, color ?? 0);
      canvas.rect(x + dx, wall + 12, 3, 1, mix(color ?? 0, HOT, 0.5));
    }
  }
  // Die Bank: dicke Platte, gerade Beine, ein Boden für Vorräte.
  for (const dx of [2, 27]) slab(canvas, x + dx, y - 11, 3, 11, WOOD, 0.58, "steep");
  slab(canvas, x + 5, y - 4, 22, 2, WOOD, 0.46);
  slab(canvas, x, y - 14, 32, 3, WOOD, 0.84);
  if (tier === 2) {
    slab(canvas, x + 7, y - 11, 10, 4, WOOD, 0.5);
    canvas.rect(x + 11, y - 9, 2, 1, BRASS[4] ?? 0);
    canvas.sprite(x + 18, y - 9, ["ssssss.", ".ddddd.", "sssssss", "ddddddd", ".ssssss"], { s: STEEL.middle, d: STEEL.dark });
    // Der Schraubstock.
    paintVise(canvas, { x: x + 2, y: y - 20 }, { s: STEEL.middle, d: STEEL.dark, b: BRASS[2] ?? 0 }, isBusy ? phase * 2 : 0);
  } else {
    // Schubladen mit Messinggriffen über die ganze Breite.
    for (const dx of [5, 13, 20]) {
      for (const up of [11, 7]) {
        slab(canvas, x + dx, y - up, 7, 4, WOOD, 0.54);
        canvas.rect(x + dx + 2, y - up + 1, 3, 1, BRASS[4] ?? 0);
      }
    }
    paintVise(canvas, { x: x + 2, y: y - 20 }, { s: STEEL.light, d: STEEL.middle, b: BRASS[4] ?? 0 }, isBusy ? phase * 2 : 0);
    // Die Bohrmaschine mit ihrem Schwungrad.
    canvas.rect(x + 22, y - 27, 2, 13, STEEL.middle);
    canvas.rect(x + 19, y - 27, 4, 2, STEEL.light);
    const down = isBusy ? Math.round(1.5 + 1.5 * Math.sin(phase * 4 * Math.PI)) : 0;
    canvas.rect(x + 20, y - 25, 1, 6 + down, STEEL.light);
    canvas.rect(x + 18, y - 15, 7, 1, STEEL.dark);
    wheel(canvas, { x: x + 27, y: y - 27 }, 3, isBusy ? phase * 2 : 0, { rim: BRASS[2] ?? 0, spoke: BRASS[1] ?? 0, hub: BRASS[3] ?? 0 });
  }
  canvas.outline(INK);
  paintBenchLamp(canvas, { x: x + 12, y: wall }, tier);
}

/** Der Schraubstock. Sein Knebel dreht sich, wenn jemand etwas einspannt. */
function paintVise(canvas: Canvas, { x, y }: Vec2, colors: { readonly s: number; readonly d: number; readonly b: number }, turn: number): void {
  const up = Math.round(Math.sin(turn * 2 * Math.PI) * 2);
  canvas.sprite(x, y, ["ss.ss..", "sssssb.", ".sss...", ".ddd...", "ddddd.."], colors);
  canvas.line(x + 6, y + 1 - up, x + 6, y + 1 + up, colors.b);
}

/** Späne fliegen nach jedem Schlag in flachen Bögen davon. */
function paintShavings(canvas: Canvas, { x, y }: Vec2, tier: Tier, phase: number): void {
  const from = tier === 3 ? x + 20 : tier === 2 ? x + 14 : x + 6;
  for (const [index, at] of STROKES.entries()) {
    for (let piece = 0; piece < 4; piece++) {
      const seconds = ((phase - at + 1) % 1) * LOOP_SECONDS;
      const speed = (hash(piece, index, 1971) - 0.5) * 36;
      const up = 18 + hash(piece, index, 1972) * 16;
      const height = 15 + up * seconds - 75 * seconds * seconds;
      if (seconds > 0 && height > 0) canvas.set(from + speed * seconds, y - height, (piece + index) % 2 === 0 ? (WOOD[6] ?? WOOD[5] ?? 0) : ROPE);
    }
  }
}

/** Über der Bank brennt Licht, sobald es eine richtige Bank ist. */
function paintBenchLamp(canvas: Canvas, { x, y }: Vec2, tier: Tier): void {
  // Ein Arm aus Draht trägt den Schirm nach vorn über die Platte.
  canvas.sprite(x - 5, y - 9, ["..kkkkkkk...", ".ksssssssk..", "ksk.kkkksk..", "ksk....ksk..", "ksk..kkkskkk", "ksk.klsssssk", "ksk.ksssssbk", "ksk..kgggggk", "ksk...kkkkk."], {
    k: INK,
    s: tier === 3 ? (BRASS[2] ?? 0) : STEEL.middle,
    l: tier === 3 ? (BRASS[3] ?? 0) : STEEL.light,
    b: BRASS[4] ?? 0,
    g: GLOW,
  });
}
/** Nur das Glas. Es leuchtet auch, wenn ringsum Nacht ist. */
function paintLampGlass(canvas: Canvas, { x, y }: Vec2, tier: Tier, isBusy: boolean): void {
  const wall = y - (tier === 2 ? 35 : 42);
  if (tier > 1) canvas.rect(x + 13, wall - 2, 5, 1, isBusy ? HOT : GLOW);
}
/** Wo ihr Licht sitzt, von der linken Kante und vom Boden aus. */
export const benchLampAt = (tier: Tier): Vec2 | null => (tier === 1 ? null : { x: 15, y: tier === 2 ? -36 : -43 });

function paintAnvil(canvas: Canvas, { x, y }: Vec2, tier: Tier): void {
  // Der Klotz darunter.
  slab(canvas, x + 4, y - 7, 11, 7, WOOD, 0.5, "steep");
  canvas.rect(x + 4, y - 5, 11, 1, tier === 1 ? ROPE : STEEL.dark);
  if (tier === 1) {
    // Ein Stück Schiene, mit der Lauffläche nach oben.
    canvas.sprite(x + 2, y - 12, ["lllllllllllllll", "mmmmmmmmmmmmmmm", ".....dmmmd.....", ".....dmmmd.....", "...rrmmmmmrr..."], { l: STEEL.light, m: STEEL.middle, d: STEEL.dark, r: RUST[3] ?? 0 });
    return;
  }
  // Links läuft er in ein Horn aus, rechts steht er kantig ab.
  canvas.sprite(x - 2, y - 12, ["...lllllllllllllllll", "lllmmmmmmmmmmmmmmmmm", ".mmmmmmmmmmmmmmdddd.", "...ddmmmmmmmmd......", ".......mmmmmd.......", "......mmmmmmmd......"], { l: STEEL.light, m: STEEL.middle, d: STEEL.dark });
  if (tier === 3) canvas.rect(x + 6, y - 10, 6, 1, BRASS[2] ?? 0);
}

/** `heat`: wie hell das Feuer brennt, 0 bis 1. `breath`: Stellung des Blasebalgs, 0 zu bis 1 offen. `phase`: 0 bis 1, für die Flammen. */
export interface ForgeState {
  readonly heat: number;
  readonly breath: number;
  readonly phase: number;
  /** Stellung des Kurbelrads in Stufe 3, in Umdrehungen. */
  readonly turn?: number;
}

/** Die Esse samt Amboss. 1: eine Blechwanne voll Kohlen auf Steinen. 2: gemauert, mit Haube und Rohr. 3: in Eisen gefasst, mit höherem Rohr und einem Gebläse statt des Balgs. */
export function paintForge(canvas: Canvas, { x, y }: Vec2, tier: Tier, { breath, turn = 0 }: Pick<ForgeState, "breath" | "turn">): void {
  const hearth = x + 23;
  if (tier === 1) {
    masonry(canvas, hearth + 1, y - 8, 19, 8, (dx, dy) => dx >= 2 - dy / 3 && dx <= 16 + dy / 3);
    // Eine Wanne aus Kesselblech, gerade Wände, dunkel. Rund und rot sähe sie aus wie eine Schüssel.
    for (let row = 0; row < 7; row++) sheetMetal(canvas, hearth - 1 + Math.floor(row / 4), y - 15 + row, 22 - Math.floor(row / 4) * 2, 1, 0.5 - row * 0.03, 0.8);
    for (const dx of [5, 15]) canvas.rect(hearth + dx, y - 15, 1, 7, IRON[1] ?? 0);
    for (const dx of [1, 3, 7, 10, 13, 17, 19]) canvas.set(hearth + dx, y - 14, STEEL.middle);
    canvas.rect(hearth - 2, y - 16, 24, 1, 0x6d7f7c);
    // Hinten steht ein verbogenes Blech gegen den Wind.
    for (let up = 0; up < 11; up++) sheetMetal(canvas, hearth + 15 + Math.floor(up / 4), y - 17 - up, 6, 1, 0.42 + (up === 10 ? 0.2 : 0));
    canvas.set(hearth + 19, y - 25, INK);
    paintBellows(canvas, { x: x + 42, y: y - 9 }, breath);
  } else {
    const height = tier === 2 ? 17 : 21;
    // Gemauert, mit einem Bogen für das Holz darunter.
    masonry(canvas, hearth, y - 15, 23, 15, (dx, dy) => Math.hypot((dx - 11) / 6, (dy - 15) / 8) > 1);
    for (let dx = 5; dx < 18; dx++) for (let dy = 7; dy < 15; dy++) if (Math.hypot((dx - 11) / 6, (dy - 15) / 8) <= 1) canvas.set(hearth + dx, y - 15 + dy, dy > 11 && dx > 7 && dx < 16 ? (WOOD[dy === 12 ? 4 : 2] ?? 0) : INK);
    if (tier === 3) {
      // Eisen hält den Ofen zusammen, denn er wird heißer, als Stein allein aushält.
      for (const dx of [0, 19]) sheetMetal(canvas, hearth + dx, y - 15, 4, 15, 0.6);
      canvas.rect(hearth, y - 13, 23, 1, BRASS[2] ?? 0);
      for (const dx of [1, 20]) for (const up of [10, 6, 2]) canvas.set(hearth + dx, y - up, BRASS[4] ?? 0);
    }
    slab(canvas, hearth - 1, y - 17, 25, 2, DRY_LIME, 0.72);
    // Hinten steigt die Mauer bis unter die Haube.
    masonry(canvas, hearth + 3, y - 17 - height + 5, 17, height - 5);
    for (let dx = 5; dx < 18; dx++) for (let up = 18; up < 17 + height - 6; up++) canvas.set(hearth + dx, y - up, mix(INK, RUST[1] ?? 0, 0.5));
    for (let i = 0; i < 9; i++) sheetMetal(canvas, hearth + 7 - Math.floor(i * 0.8), y - 17 - height - 3 + i, 9 + Math.floor(i * 0.8) * 2, 1, 0.66 - i * 0.02);
    canvas.rect(hearth, y - 17 - height + 6, 23, 1, tier === 3 ? (BRASS[2] ?? 0) : STEEL.light);
    // Das Rohr.
    const pipe = tier === 2 ? 15 : 21;
    sheetMetal(canvas, hearth + 8, y - 20 - height - pipe, 6, pipe, 0.62);
    for (const up of tier === 2 ? [7] : [6, 14]) canvas.rect(hearth + 7, y - 20 - height - up, 8, 1, tier === 3 ? (BRASS[2] ?? 0) : STEEL.middle);
    slab(canvas, hearth + 6, y - 21 - height - pipe, 10, 2, IRON, 0.7);
    if (tier === 2) paintBellows(canvas, { x: x + 42, y: y - 9 }, breath);
    else {
      // Ein Gebläse mit Kurbelrad statt des Balgs.
canvas.sprite(x + 43, y - 5, ["..mm.", ".mmm.", "mmmm.", "mmmmm", "mmmmm"], { m: STEEL.dark });
      wheel(canvas, { x: x + 45, y: y - 9 }, 4, turn, { rim: BRASS[2] ?? 0, spoke: BRASS[4] ?? 0, hub: BRASS[4] ?? 0, inside: BRASS[1] ?? 0 });
    }
    // Zangen an der Seite.
    canvas.sprite(hearth - 3, y - 30, ["bbbb", "s.s.", "s.s.", ".s..", "s.s.", "s.s.", "s.s."], { b: WOOD[4] ?? 0, s: STEEL.middle });
  }
  paintAnvil(canvas, { x, y }, tier);
  canvas.outline(INK);
}

function paintBellows(canvas: Canvas, { x, y }: Vec2, breath: number): void {
  const lift = Math.round(breath * 4);
  canvas.line(x - 3, y + 3, x + 1, y + 3, STEEL.middle);
  for (let dx = 0; dx < 9; dx++) {
    const open = Math.round(((dx + 1) / 9) * (2 + lift));
    canvas.set(x + dx, y + 4, WOOD[3] ?? 0);
    for (let up = 0; up < open; up++) canvas.set(x + dx, y + 3 - up, LEATHER[dx % 3 === 0 ? 1 : up === open - 1 ? 4 : 3] ?? 0);
    canvas.set(x + dx, y + 3 - open, WOOD[5] ?? 0);
  }
  canvas.rect(x + 9, y + 2 - lift - 2, 2, 1, WOOD[5] ?? 0);
  canvas.rect(x + 3, y + 5, 3, 4, WOOD[2] ?? 0);
}

/** Glut und Flammen. Sie leuchten selbst und kommen darum nach dem Licht ins Bild. */
export function paintFire(canvas: Canvas, { x, y }: Vec2, tier: Tier, { heat, phase }: Pick<ForgeState, "heat" | "phase">): void {
  if (tier === 1) {
    paintCoals(canvas, { x, y }, heat, phase);
    return;
  }
  const [left, width, base] = [x + 28, 13, y - 18];
  /** So hoch ist die Öffnung unter der Haube. */
  const room = tier === 2 ? 9 : 13;
  // Die große Esse zieht besser: In Ruhe glimmt sie wie die andere, in Arbeit füllt das Feuer die ganze Öffnung.
  const blaze = tier === 2 ? heat : heat * (0.6 + 1.1 * heat);
  for (let dx = 0; dx < width; dx++) {
    const middle = 1 - Math.abs((dx + 0.5) / width - 0.5) * 2;
    const coal = hash(dx, 0, 1951);
    const pulse = 0.5 + 0.5 * Math.sin((phase * 2 + coal) * 2 * Math.PI);
    canvas.set(left + dx, base, coal < 0.22 ? 0x3a1a18 : pulse * heat > 0.35 ? GLOW : AMBER);
    if (middle > 0.25) canvas.set(left + dx, base - 1, coal > 0.7 - heat * 0.5 ? AMBER : 0xa83a22);
    const dance = noise(dx / 2.2 + Math.cos(phase * 2 * Math.PI) * 1.4, Math.sin(phase * 2 * Math.PI) * 1.4 + 9, 1952);
    const height = Math.round((1 + blaze * room) * middle ** 0.8 * (0.35 + dance));
    // Die Haube hält die Flammen zurück.
    for (let up = 2; up < Math.min(2 + height, 1 + room); up++) {
      const along = (up - 2) / Math.max(1, height);
      canvas.set(left + dx, base - up, along < 0.3 ? HOT : along < 0.55 ? GLOW : along < 0.8 ? AMBER : 0xd8602c);
    }
  }
}

const COAL: Ramp = [0x140f13, 0x211719, 0x35241f, 0x4f372d];
/** Ein Haufen dunkler Kohlen. Zwischen ihnen glimmt es rot, hell ist nur das Herz in der Mitte. */
function paintCoals(canvas: Canvas, { x, y }: Vec2, heat: number, phase: number): void {
  const [middle, base] = [x + 32, y - 16];
  const beat = 0.5 + 0.5 * Math.sin(phase * 2 * Math.PI);
  for (let dx = -4; dx <= 4; dx++) {
    // Flammen nur über dem Herzen, schmal und rot, innen hell.
    const inner = 1 - Math.abs(dx) / 5;
    const dance = noise(dx / 1.8 + Math.cos(phase * 2 * Math.PI) * 1.3, Math.sin(phase * 2 * Math.PI) * 1.3 + 9, 1953);
    const height = Math.round((1 + heat * 10) * inner * (0.3 + dance));
    for (let up = 0; up < height; up++) {
      const along = up / Math.max(1, height);
      canvas.set(middle + dx, base - 4 - up, along < 0.3 && inner > 0.6 ? GLOW : along < 0.6 ? 0xf58a2c : 0xc2401f);
    }
  }
  for (let dx = -10; dx <= 9; dx++) for (let up = 0; up < 2 + 4 * (1 - Math.abs(dx + 0.5) / 10) ** 0.6; up++) coalAt(canvas, middle + dx, base - up, dx, up, heat, beat);
}

/** Die vorderste Reihe Kohlen. Sie liegt vor dem Werkstück, sonst schwebte es über dem Feuer. */
export function paintFrontCoals(canvas: Canvas, { x, y }: Vec2, { heat, phase }: Pick<ForgeState, "heat" | "phase">): void {
  const beat = 0.5 + 0.5 * Math.sin(phase * 2 * Math.PI);
  for (let dx = -10; dx <= 9; dx++) for (let up = 0; up < (hash(Math.floor(dx / 3), 0, 1961) > 0.5 ? 3 : 2); up++) coalAt(canvas, x + 32 + dx, y - 16 - up, dx, up, heat, beat);
}

function coalAt(canvas: Canvas, x: number, y: number, dx: number, up: number, heat: number, beat: number): void {
  // Brocken drei breit und zwei hoch, jede Lage versetzt.
  const course = Math.floor(up / 2);
  const shifted = dx + 12 + (course % 2) * 2;
  const [lump, within] = [Math.floor(shifted / 4), shifted % 4];
  const core = Math.hypot(dx / 7, (up - 2) / 3.2) / (0.45 + heat * 0.55);
  const isGap = within === 3 || (up % 2 === 0 && hash(lump, course, 1962) > 0.6);
  const glow = core < 0.35 ? (beat * heat > 0.3 ? HOT : GLOW) : core < 0.65 ? 0xf27a28 : core < 1 ? 0xc2401f : 0x6e2018;
  canvas.set(x, y, isGap ? glow : core < 0.3 ? 0xf27a28 : (COAL[core < 0.8 && up % 2 === 0 ? 3 : up % 2 === 1 ? 2 : hash(lump, course, 1963) > 0.5 ? 1 : 0] ?? 0));
}

/** Rauch aus dem Rohr, in Stufe 1 von den Kohlen. Er steigt, wird breiter und verliert sich. */
function paintSmoke(canvas: Canvas, { x, y }: Vec2, tier: Tier, { phase, isBusy }: Running): void {
  const [from, top] = tier === 1 ? [x + 32, y - 27] : [x + 34, y - (tier === 2 ? 55 : 65)];
  for (let puff = 0; puff < 4; puff++) {
    const age = (phase + puff / 4) % 1;
    const [cx, cy] = [from + Math.sin((age + puff / 4) * 5) * 2 + age * 3, top - age * 15];
    const radius = 1.2 + age * 2.6;
    const thick = (isBusy ? 0.5 : 0.24) * (1 - age) * Math.min(1, age * 6);
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (Math.hypot(dx, dy) < radius) canvas.wash(cx + dx, cy + dy, 0x8a9691, thick, 6);
  }
}

/** Funken, wenn der Balg in die Glut bläst. */
function paintFireSparks(canvas: Canvas, { x, y }: Vec2, tier: Tier, phase: number): void {
  for (let spark = 0; spark < 6; spark++) {
    const age = (phase * 2 + hash(spark, 0, 1981)) % 1;
    const way = Math.floor((phase * 2 + hash(spark, 0, 1981)) % 2);
    if (age > 0.7) continue;
    const at = { x: x + 33 + (hash(spark, way, 1982) - 0.5) * 9 * (1 + age), y: y - 21 - age * (tier === 1 ? 20 : 14) };
    canvas.set(at.x, at.y, age < 0.25 ? HOT : age < 0.5 ? GLOW : 0xd8602c);
  }
}

/** So heißt die Esse in den Inhalten. */
export const FORGE = "forge";
const LOOP_SECONDS = 2;
const FRAMES = 20;
/** Platz ringsum für Umriss, Rauch und Funken, von der linken Kante und vom Boden aus. */
const BENCH_BOX = { left: -8, top: -58, width: 48, height: 58 };
const FORGE_BOX = { left: -6, top: -86, width: 66, height: 86 };
/** So weit scheint das Feuer, in Feldern: in Ruhe und wenn jemand arbeitet. */
const FIRE_REACH = [3, 5] as const;
const LAMP_REACH = { 2: 3, 3: 4 } as const;

const tierOf = (level: number): Tier => (level >= 3 ? 3 : level === 2 ? 2 : 1);

/** `null`: Für diesen Werkplatz gibt es noch kein Bild zum Hinstellen. */
export function drawStationPicture(station: string, level: number, isBusy: boolean): StationPicture | null {
  if (station !== WORKBENCH && station !== FORGE) return null;
  const tier = tierOf(level);
  const box = station === FORGE ? FORGE_BOX : BENCH_BOX;
  const at = { x: 0, y: 0 };
  const paint = (draw: (canvas: Canvas, running: Running) => void, count: number): readonly PixelImage[] =>
    Array.from({ length: count }, (_, index) => {
      const canvas = new Canvas(box.width, box.height, box.left, box.top);
      draw(canvas, { phase: index / FRAMES, isBusy });
      return canvas.toImage();
    });
  const place = { left: box.left, framesPerSecond: FRAMES / LOOP_SECONDS };
  if (station === WORKBENCH) {
    const lamp = benchLampAt(tier);
    const count = isBusy ? FRAMES : 1;
    return {
      ...place,
      frames: paint((canvas, running) => {
        paintBench(canvas, at, tier, running);
        if (isBusy) paintShavings(canvas, at, tier, running.phase);
      }, count),
      lights: tier === 1 ? [] : paint((canvas) => paintLampGlass(canvas, at, tier, isBusy), count),
      shine: lamp && tier > 1 ? { x: lamp.x / TILE_SIZE, y: lamp.y / TILE_SIZE, reach: LAMP_REACH[tier === 2 ? 2 : 3] } : null,
    };
  }
  /** Ein Atemzug des Balgs je Sekunde. Kurz danach wird das Feuer heller. */
  const pump = (phase: number, late = 0) => (isBusy ? 0.5 + 0.5 * Math.sin((phase * 2 - late) * 2 * Math.PI) : 0);
  return {
    ...place,
    frames: paint((canvas, running) => {
      paintForge(canvas, at, tier, { breath: isBusy ? pump(running.phase) : 0.15, turn: isBusy ? running.phase * 2 : 0.06 });
      paintSmoke(canvas, at, tier, running);
    }, FRAMES),
    lights: paint((canvas, { phase }) => {
      const heat = isBusy ? 0.65 + 0.35 * pump(phase, 0.2) : 0.28;
      paintFire(canvas, at, tier, { heat, phase });
      if (isBusy) paintFireSparks(canvas, at, tier, phase);
    }, FRAMES),
    shine: { x: FIRE.x / TILE_SIZE, y: (FIRE.y - 4) / TILE_SIZE, reach: FIRE_REACH[isBusy ? 1 : 0] },
  };
}
