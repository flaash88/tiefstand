import type { PixelImage } from "../../contracts";
import { IRON, STRAW, WATER, WOOD } from "../stilprobe/palette";
import { Canvas, clamp, clouds, type Color, dither, hash, mix, noise, pick, type Ramp } from "../stilprobe/pixels";
import { type Scene, smooth } from "./scene";

/** Gemalt wird auf 640 × 360. Rundherum geht die Wand so weit, dass auch 864 × 400 mit gleitender Kamera voll ist. */
export const WALL = { left: -124, top: -28, width: 888, height: 418 } as const;

/** Tapete mit Streifen und Rauten, dieselbe wie im Zimmer. `light`: wie hell es an der Stelle ist, 0 bis 1. */
export function wallpaper(x: number, y: number, light: number): Color {
  const strip = Math.floor((x + 1000) / 39);
  const across = (x + 1000) % 39;
  const seam = across === 0 ? -0.09 : across === 1 ? 0.035 : 0;
  // Jede Bahn hat ein wenig anders gealtert, und das Papier liegt nicht ganz glatt.
  const aged = (hash(strip, 3, 71) - 0.5) * 0.07 + (noise(x / 40, y / 70, 72) - 0.5) * 0.13;
  const fibre = hash(x, y >> 2, 73) > 0.93 ? 0.03 : 0;
  // Rauten, von Bahn zu Bahn versetzt, mit einem dünnen Stiel darunter.
  const row = (((y + (strip % 2) * 33 + 1006) % 66) + 66) % 66;
  const dx = Math.abs(across - 20);
  const dy = Math.abs(row - 20);
  const print = dx + dy <= 4 ? (dx + dy <= 1 ? -0.05 : 0.1) : dx + Math.abs(dy - 9) <= 1 ? 0.07 : dx === 0 && dy > 11 && dy < 24 && row % 3 !== 0 ? 0.04 : 0;
  return pick(WATER, 0.06 + light * 0.36 + aged + seam + fibre + print * (0.45 + light), x, y, 0.8);
}

/** Maserung für Bretter, die quer liegen. −0,5 bis 0,5. */
export const grain = (x: number, y: number, seed: number) =>
  noise(x / 38, y / 1.6 + noise(x / 60, y / 14, seed + 1) * 5, seed) * 0.7 + noise(x / 9, y, seed + 2) * 0.3 - 0.5;

/** Für die gerasterte Kante eines Lichtscheins: rundet auf wenige Stufen, das Raster löst den Übergang auf. */
export const stepped = (amount: number, x: number, y: number, steps: number) => Math.floor(clamp(amount) * steps + dither(x, y)) / steps;

const CENTER = { x: 320, y: 154 } as const;
const RIM = 144;
const FACE = 124;
const RAIL = 312;

const PAPER: Ramp = [0x1f4248, 0x31585c, 0x4b7270, 0x6f9189, 0x8aa596, 0xa5b9a4, 0xc3ceb4, 0xdfe0c8, 0xf0ecd4];
const PRINT = 0x0b1f2b;
const FINE_PRINT = 0x2a4c55;

/** Ziffern mit Serifen, vierzehn Zeilen hoch, wie auf alten Bahnhofsuhren. */
const NUMERALS: readonly (readonly string[])[] = [
  ["..####..", ".##..##.", "##....##", "##....##", "##....##", "##....##", "##....##", "##....##", "##....##", "##....##", "##....##", "##....##", ".##..##.", "..####.."],
  ["..##.", ".###.", "####.", "#.##.", "..##.", "..##.", "..##.", "..##.", "..##.", "..##.", "..##.", "..##.", "..##.", "#####"],
  ["..####..", ".#..###.", "#....###", "##...###", "##...###", ".....###", ".....##.", "....##..", "...##...", "..##....", ".##....#", ".#.....#", "########", "########"],
  ["..####..", ".#..###.", "#....##.", "##...##.", ".....##.", "....##..", "..####..", ".....##.", "......##", "......##", "##....##", "##....##", "#....##.", ".####..."],
  [".....##..", "....###..", "....###..", "...####..", "...#.##..", "..#..##..", "..#..##..", ".#...##..", "#....##..", "#########", "#########", ".....##..", ".....##..", "...#####."],
  [".#######", ".######.", ".#......", ".#......", ".#......", ".#####..", ".##..##.", ".....###", "......##", "......##", "##....##", "##....##", "#....##.", ".####..."],
  ["...####.", "..##...#", ".##.....", ".#......", "##......", "##.###..", "###..##.", "##....##", "##....##", "##....##", "##....##", "##....##", ".##..##.", "..####.."],
  ["########", "########", "#.....##", "#.....#.", ".....##.", ".....#..", "....##..", "....##..", "....#...", "...##...", "...##...", "..###...", "..###...", "..###..."],
  ["..####..", ".##..##.", "##....##", "##....##", "##....##", ".##..##.", "..####..", ".##..##.", "##....##", "##....##", "##....##", "##....##", ".##..##.", "..####.."],
  ["..####..", ".##..##.", "##....##", "##....##", "##....##", "##....##", ".##..###", "..###.##", "......##", "......##", ".....##.", ".....##.", "#...##..", ".####..."],
];

/** Kleine, gerade Ziffern für den zweiten Ring und für die Skala am Funkgerät. */
const FIGURES: readonly (readonly string[])[] = [
  [".###.", "##.##", "##.##", "##.##", "##.##", "##.##", ".###."],
  [".##", "###", ".##", ".##", ".##", ".##", ".##"],
  [".###.", "##.##", "...##", "..##.", ".##..", "##...", "#####"],
  ["####.", "...##", "...##", ".###.", "...##", "...##", "####."],
  ["...##.", "..###.", ".####.", "##.##.", "######", "...##.", "...##."],
  ["#####", "##...", "####.", "...##", "...##", "##.##", ".###."],
  [".###.", "##...", "####.", "##.##", "##.##", "##.##", ".###."],
  ["#####", "...##", "...##", "..##.", "..##.", ".##..", ".##.."],
  [".###.", "##.##", "##.##", ".###.", "##.##", "##.##", ".###."],
  [".###.", "##.##", "##.##", ".####", "...##", "..##.", ".##.."],
];

/** Malt eine Zahl mittig um `x`, `y`. */
function paintNumber(canvas: Canvas, font: readonly (readonly string[])[], value: number, x: number, y: number, color: Color, isBold = false): void {
  const glyphs = [...String(value)].map((sign) => font[Number(sign)] ?? []);
  const widths = glyphs.map((rows) => (rows[0]?.length ?? 0) + (isBold ? 1 : 0));
  let left = Math.round(x - (widths.reduce((sum, width) => sum + width + 1, -1) - 1) / 2);
  for (const [index, rows] of glyphs.entries()) {
    const top = Math.round(y - (rows.length - 1) / 2);
    canvas.sprite(left, top, rows, { "#": color });
    if (isBold) canvas.sprite(left + 1, top, rows, { "#": color });
    left += (widths[index] ?? 0) + 1;
  }
}

export const paintFigures = (canvas: Canvas, value: number, x: number, y: number, color: Color) => paintNumber(canvas, FIGURES, value, x, y, color);

/** Das Fenster spiegelt sich schräg im Glas: zwei Scheiben, dazwischen der Rahmen, und noch ein schmaler Streif. 0 bis 1. */
function glare(x: number, y: number): number {
  const dx = x - CENTER.x;
  const dy = y - CENTER.y;
  const from = Math.hypot(dx, dy);
  if (from > 116) return 0;
  const across = dx * 0.8 + dy * 0.6;
  const along = dy * 0.8 - dx * 0.6;
  const fade = smooth(116, 100, from) * smooth(-70, -20, along) * smooth(112, 70, along);
  if (across > -91 && across < -58) return fade;
  if (across > -54 && across < -45) return fade * 0.8;
  if (across > -38 && across < -34) return fade * 0.5;
  return 0;
}

/** Ein Ring, rund gedreht: `t` läuft von −1 innen bis 1 außen, das Licht kommt von links oben. 0 bis 1. */
function turned(nx: number, ny: number, t: number): number {
  const up = Math.sqrt(Math.max(0, 1 - t * t));
  return clamp(0.36 + (-nx * 0.62 - ny * 0.66) * t * 0.62 + up * 0.2);
}

function paintWall(canvas: Canvas): void {
  canvas.each((x, y) => {
    const fromClock = Math.hypot(x - CENTER.x, y - CENTER.y);
    if (fromClock < RIM - 2) return;
    // Von links kommt der letzte Schein vom Fenster, rechts verliert sich das Zimmer.
    const window = clamp(1 - (x + 40) / 880) * (0.82 + 0.18 * smooth(330, 60, y));
    const shadow = smooth(149, 141, Math.hypot(x - CENTER.x - 16, y - CENTER.y - 19)) * 0.62 + smooth(182, 146, Math.hypot(x - CENTER.x - 10, y - CENTER.y - 12)) * 0.3;
    if (y < RAIL) {
      const underRail = smooth(RAIL - 9, RAIL, y) * 0.1;
      canvas.set(x, y, wallpaper(x, y, clamp(window * (1 - shadow) - shadow * 0.22 - underRail)));
      return;
    }
    const down = y - RAIL;
    const wood = grain(x, y, 81);
    const worn = clouds(x / 30, 4, 82) - 0.5;
    const profile = [0.62, 0.74, 0.66, 0.52, 0.42, 0.36, 0.3, 0.2, 0.06, 0.03, 0.09];
    let level = profile[down] ?? 0;
    if (down >= profile.length) {
      // Kassetten: außen der Rahmen, innen die Füllung, dazwischen eine Kehle, die oben Schatten und unten Licht fängt.
      const across = (((x + 38) % 138) + 138) % 138;
      const side = Math.min(across, 138 - across);
      const deep = Math.min(side - 12, down - 24);
      level = side < 1 ? 0.02 : deep < 0 ? 0.24 : deep < 2 ? 0.05 : deep < 4 ? 0.13 : 0.2;
      if (deep >= 0 && deep < 4 && across > 100 && side - 12 < down - 24) level += 0.1;
      if (side === 1) level += 0.07;
      level -= smooth(RAIL + 24, RAIL + 78, y) * 0.07;
    }
    const lit = 0.46 + window * 0.62;
    canvas.set(x, y, pick(WOOD, level * lit * (1 - shadow * 0.55) + wood * (down < 8 ? 0.14 : 0.1) + (down < 4 ? worn * 0.12 : 0), x, y, 0.8));
  });
}

function paintRim(canvas: Canvas): void {
  canvas.each((x, y) => {
    const dx = x - CENTER.x;
    const dy = y - CENTER.y;
    const from = Math.hypot(dx, dy);
    if (from > RIM + 0.3 || from < FACE - 1) return;
    const nx = dx / from;
    const ny = dy / from;
    const angle = Math.atan2(dy, dx);
    // Der Kranz ist aus sechs Stücken geleimt, die Maserung läuft in jedem ein Stück am Bogen entlang.
    const piece = Math.floor(((angle + Math.PI) / Math.PI) * 3 + 0.35);
    const bent = noise(angle * 9 + piece * 7, from * 0.75 + Math.sin(angle * 5 + piece) * 1.6, 90 + piece) - 0.5;
    const fine = noise(angle * 42, from * 1.4, 97) - 0.5;
    if (from > 129) {
      const t = (from - 136.6) / 7.6;
      const joint = Math.abs((((angle + Math.PI) / Math.PI) * 3 + 0.35) % 1) * from * (Math.PI / 3);
      // Rechts unten liegt der Kranz im eigenen Schatten, das Fenster steht links.
      const away = clamp((nx * 0.72 + ny * 0.62 + 0.35) / 1.3);
      let level = turned(nx, ny, t) * (1.08 - away * 0.62) + 0.03 + bent * 0.2 + fine * 0.08;
      if (t < -0.55 && away > 0.5) level += 0.16;
      if (from > RIM - 1) level -= 0.14;
      // Die Kante oben links ist vom Abstauben blank.
      if (t > 0.35 && t < 0.72) level += clamp(-nx * 0.6 - ny * 0.7) * 0.16;
      if (joint < 1) level -= 0.16;
      canvas.set(x, y, pick(WOOD, level, x, y, 0.75));
      return;
    }
    if (from > 127.4) {
      canvas.set(x, y, WOOD[0] ?? 0);
      return;
    }
    // Der Messingreif, der das Glas hält. Matt und dunkel, Bernstein bleibt den Lampen.
    const level = clamp(0.3 - (-nx * 0.62 - ny * 0.66) * (from < 125.6 ? 0.42 : -0.2) + fine * 0.12);
    canvas.set(x, y, mix(pick(STRAW, level, x, y, 0.7), 0x2b5a62, 0.45));
  });
  // Eine kleine Macke im Holz.
  for (const [x, y, color] of [[432, 76, 1], [433, 77, 0], [434, 77, 0], [434, 78, 0], [433, 78, 1], [435, 79, 4], [436, 79, 4], [434, 79, 4], [436, 80, 3]] as const) canvas.set(x, y, WOOD[color] ?? 0);
}

const SECONDS = { x: CENTER.x, y: CENTER.y + 35, radius: 17 } as const;

function paintFace(canvas: Canvas): void {
  canvas.each((x, y) => {
    const dx = x - CENTER.x;
    const dy = y - CENTER.y;
    const from = Math.hypot(dx, dy);
    if (from > FACE) return;
    // Oben links liegt Licht auf dem Blatt, der Rahmen wirft von dort seinen Schatten hinein.
    const light = 0.5 - (dx * 0.62 + dy * 0.5) / 400;
    const thrown = smooth(110, 121, Math.hypot(dx - 5, dy - 6)) * 0.36 + smooth(118, 124, from) * 0.1;
    const aged = (clouds(x / 34, y / 34, 101) - 0.5) * 0.1 + smooth(84, 122, from) * -0.05;
    let level = light + aged - thrown;
    // Das Sekundenblatt liegt eine Spur tiefer.
    const small = Math.hypot(x - SECONDS.x, y - SECONDS.y);
    if (small < SECONDS.radius + 1.5) {
      const edge = small - SECONDS.radius;
      const slope = (x - SECONDS.x) * 0.6 + (y - SECONDS.y) * 0.7;
      level += edge > -1 ? (slope > 0 ? 0.14 : -0.16) : -0.05 + clamp(-slope / 80, -0.06, 0.02);
    }
    const speck = hash(x, y, 105) > 0.9965 ? 0.1 : 0;
    canvas.set(x, y, pick(PAPER, level + glare(x, y) * 0.24 - speck, x, y, 0.85));

    // Striche für die Minuten. Gerechnet statt gezogen, damit auch die schrägen gleich dick sind.
    const turn = (Math.atan2(dx, -dy) / (Math.PI * 2)) * 60;
    const minute = Math.round(turn);
    const aside = Math.abs(turn - minute) * from * (Math.PI / 30);
    const isHour = ((minute % 5) + 5) % 5 === 0;
    if (from < 117.5 && from > (isHour ? 107 : 113.2) && aside < (isHour ? 1.7 : 0.62)) canvas.set(x, y, isHour ? PRINT : 0x1d3b45);
    const beat = Math.round((Math.atan2(x - SECONDS.x, -(y - SECONDS.y)) / Math.PI) * 6);
    const beatAngle = (beat / 6) * Math.PI;
    const besideBeat = Math.abs((x - SECONDS.x) * Math.cos(beatAngle) + (y - SECONDS.y) * Math.sin(beatAngle));
    if (small < SECONDS.radius - 1.6 && small > SECONDS.radius - (beat % 3 === 0 ? 5.4 : 3.6) && besideBeat < 0.55) canvas.set(x, y, FINE_PRINT);
  });
  for (let hour = 1; hour <= 12; hour++) {
    const angle = (hour / 12) * Math.PI * 2;
    paintNumber(canvas, NUMERALS, hour, CENTER.x + Math.sin(angle) * 91, CENTER.y - Math.cos(angle) * 89, PRINT, true);
    // Die 18 stünde sonst im Sekundenblatt, darum liegt der ganze Ring weit außen.
    paintFigures(canvas, hour + 12, CENTER.x + Math.sin(angle) * 65, CENTER.y - Math.cos(angle) * 64, FINE_PRINT);
  }
}

interface Hand {
  readonly length: number;
  readonly tail: number;
  /** Halbe Breite an einer Stelle, gemessen von der Achse nach außen. */
  readonly half: (along: number) => number;
  readonly colors: { readonly body: Color; readonly bright: Color };
}

const MINUTE: Hand = {
  length: 101,
  tail: 19,
  half: (along) => (along < 0 ? 1.4 + smooth(-6, -19, along) * 1.2 : along < 62 ? 1.8 + along * 0.025 : 3.35 * (1 - (along - 62) / 41)),
  colors: { body: 0x091824, bright: 0x35565e },
};
const HOUR: Hand = {
  length: 63,
  tail: 15,
  half: (along) => (along < 0 ? 2 + smooth(-5, -15, along) : along < 36 ? 2 + smooth(8, 36, along) * 2.6 : 4.6 * (1 - (along - 36) / 28)),
  colors: { body: 0x0c1e2a, bright: 0x3d6066 },
};
const SECOND: Hand = { length: 14, tail: 5, half: (along) => (along < -2 ? 1.1 : 0.62), colors: { body: 0x4a2c2c, bright: 0x774538 } };

/** Ein Zeiger bei einem Winkel in Grad, dazu sein Schatten auf dem Blatt. `left` und `top` rechnen vom Drehpunkt aus. */
function paintHand(hand: Hand, degrees: number): { readonly hand: PixelImage; readonly shadow: PixelImage; readonly left: number; readonly top: number } {
  const angle = (degrees / 180) * Math.PI;
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
  // Nur so groß wie nötig: Vom langen Zeiger gibt es viele Stellungen.
  const [endX, endY] = [[sin * hand.length, -sin * hand.tail], [-cos * hand.length, cos * hand.tail]] as const;
  const [left, top] = [Math.floor(Math.min(...endX)) - 6, Math.floor(Math.min(...endY)) - 6];
  const [width, height] = [Math.ceil(Math.max(...endX)) + 7 - left, Math.ceil(Math.max(...endY)) + 7 - top];
  const canvas = new Canvas(width, height, left, top);
  const shadow = new Canvas(width, height, left, top);
  canvas.each((x, y) => {
    const along = x * sin - y * cos;
    if (along > hand.length || along < -hand.tail) return;
    const across = x * cos + y * sin;
    const half = hand.half(along);
    if (Math.abs(across) > Math.max(0.55, half)) return;
    // In der Mitte ein Grat: Die Seite zum Fenster hin ist heller.
    const toLight = -(cos * 0.62 + sin * 0.66);
    const isBright = half > 1.2 && across * toLight > 0.35 && Math.abs(across) < half - 0.35;
    canvas.set(x, y, isBright ? hand.colors.bright : hand.colors.body);
    shadow.wash(x, y, 0x16363e, 0.36, 8);
  });
  return { hand: canvas.toImage(), shadow: shadow.toImage(), left, top };
}

function paintHub(): PixelImage {
  const canvas = new Canvas(15, 15, -7, -7);
  canvas.each((x, y) => {
    const from = Math.hypot(x, y);
    if (from > 6.4) return;
    if (from > 5.2) canvas.set(x, y, 0x071420);
    else canvas.set(x, y, pick(IRON, 0.5 - (x * 0.62 + y * 0.66) / 11 + (from < 2 ? -0.12 : 0), x, y, 0.6));
  });
  canvas.rect(-2, -3, 2, 1, 0xc3ceb4);
  return canvas.toImage();
}

/** Der Schlag: Bei 9,9 Sekunden wird es 19 Uhr. */
const STRIKE = 9.9;

/** Stand des Minutenzeigers in Grad, 0 ist senkrecht. Er spannt sich vor, springt, schwingt einmal nach und steht. */
export function minuteAngle(seconds: number): number {
  if (seconds < STRIKE) return -6 - 0.9 * smooth(STRIKE - 0.22, STRIKE - 0.06, seconds);
  const since = seconds - STRIKE;
  const jump = -6.9 + 8.2 * smooth(0, 0.06, since);
  return since < 0.06 ? jump : 1.3 * Math.exp(-(since - 0.06) * 13) * Math.cos((since - 0.06) * 27);
}

/** Das kleine Sekundenwerk geht in halben Sekunden, so wie es ticken würde, und zeigt beim Schlag genau nach oben. */
export function secondAngle(seconds: number): number {
  const beats = (seconds - STRIKE) * 2;
  const beat = Math.floor(beats + 1e-6);
  const since = (beats - beat) / 2;
  return beat * 3 - 3 * Math.exp(-since * 38) * Math.cos(since * 60);
}

/** Tropfen auf der Fensterscheibe, mit im Spiegelbild. Sie stocken und rinnen weiter. */
const DROPS = Array.from({ length: 9 }, (_, index) => ({
  x: 225 + hash(index, 1, 120) * 92,
  y: 58 + hash(index, 2, 120) * 60,
  speed: 9 + hash(index, 3, 120) * 15,
  phase: hash(index, 4, 120) * 7,
}));

/** Wanduhr, ganz nah: eine Minute vor sieben am Abend, dann Schlag 19 Uhr. */
export function createClock(): Scene {
  const wall = new Canvas(WALL.width, WALL.height, WALL.left, WALL.top);
  paintWall(wall);
  // Uhr und Zeiger liegen getrennt von der Wand: Beim Gleiten der Kamera rückt sie ein wenig langsamer nach.
  const body = new Canvas(RIM * 2 + 3, RIM * 2 + 3, CENTER.x - RIM - 1, CENTER.y - RIM - 1);
  paintFace(body);
  paintRim(body);
  const shine = new Canvas(FACE * 2, FACE * 2, CENTER.x - FACE, CENTER.y - FACE);
  shine.each((x, y) => {
    const amount = glare(x, y);
    if (amount > 0) shine.wash(x, y, 0xdfe0c8, amount * 0.17, 12);
  });
  const drop = new Canvas(2, 4);
  drop.sprite(0, 0, ["#.", "##", "##", "o#"], { "#": 0x6f9189, o: 0xf0ecd4 });

  const wallImage = wall.toImage();
  const bodyImage = body.toImage();
  const shineImage = shine.toImage();
  const dropImage = drop.toImage();
  const hub = paintHub();
  const hour = paintHand(HOUR, 209.8);
  // Ein Drittel Grad ist am Ende des Minutenzeigers gut ein halber Bildpunkt, feiner sieht es niemand.
  const minutes = Array.from({ length: 28 }, (_, index) => paintHand(MINUTE, index / 3 - 7));
  const beats = Array.from({ length: 180 }, (_, index) => paintHand(SECOND, index * 2));

  return {
    paint(surface, seconds, view) {
      const glide = smooth(8.6, 12, seconds) * 3 - 1.5;
      const left = view.width / 2 - 320;
      // Auf niedrigen Bildern bleibt der Rahmen oben ganz, dafür rückt die Täfelung hinaus.
      const top = view.height < 360 ? (view.height - 360) / 5 : (view.height - 360) / 2;
      const x = left - glide;
      surface.draw(wallImage, left - glide * 0.6 + WALL.left, top + WALL.top);
      surface.draw(bodyImage, x + CENTER.x - RIM - 1, top + CENTER.y - RIM - 1);
      const pivot = (parts: ReturnType<typeof paintHand>, at: { readonly x: number; readonly y: number }, height: number) => {
        surface.draw(parts.shadow, x + at.x + parts.left + height * 0.8, top + at.y + parts.top + height);
        surface.draw(parts.hand, x + at.x + parts.left, top + at.y + parts.top);
      };
      const beat = beats[((Math.round(secondAngle(seconds) / 2) % 180) + 180) % 180];
      if (beat) pivot(beat, SECONDS, 1);
      pivot(hour, CENTER, 3);
      const minute = minutes[clamp(Math.round((minuteAngle(seconds) + 7) * 3), 0, minutes.length - 1)];
      if (minute) pivot(minute, CENTER, 4);
      surface.draw(hub, x + CENTER.x - 7, top + CENTER.y - 7);
      surface.draw(shineImage, x + CENTER.x - FACE, top + CENTER.y - FACE);
      for (const { x: dropX, y: dropY, speed, phase } of DROPS) {
        const run = seconds * speed + Math.sin(seconds * 2.1 + phase) * speed * 0.45;
        const y = dropY + ((((run + phase * 20) % 130) + 130) % 130);
        const alpha = glare(dropX, y) * 0.7;
        if (alpha > 0.05) surface.draw(dropImage, x + dropX, top + y, { alpha });
      }
    },
  };
}
