import type { PixelImage, Vec2 } from "../../contracts";
import { AMBER, GLOW, HOT, INK, IRON, RUST, WATER, WOOD } from "../stilprobe/palette";
import { Canvas, clamp, type Color, dither, hash, mix, noise, pick, type Ramp, smooth } from "../stilprobe/pixels";

/**
 * Edda hat ein einziges Boot. Darum malt dieselbe Routine das große der Überfahrt und das kleine in der Spielwelt: Alles
 * rechnet in den Maßen des großen, `scale` macht es klein. Mitschiffs auf der Wasserlinie ist 0, 0, der Bug zeigt nach rechts.
 */
export interface Berth {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  readonly tilt?: number;
  /** Auf dem Trockenen fehlt das Blau unter der Wasserlinie. */
  readonly isAshore?: boolean;
}

const at = (x: number, y: number): Vec2 => ({ x, y });
const lerp = (from: number, to: number, share: number) => from + (to - from) * share;

/** Nasse Wolle: dunkel, aber nie so schwarz, dass Falten und Ärmel verschwinden. */
const COAT: Ramp = [0x0a141d, 0x11202c, 0x1a2f3c, 0x284350, 0x3d5c66, 0x5f8085, 0x8fada6];
const KNIT: Ramp = [0x0b1720, 0x132530, 0x1d3441, 0x2c4854, 0x44626b];
const OAR: Ramp = [0x553a34, 0x8a6547, 0xb8926a, 0xd9bd8e, 0xf0dfb4];
const TRIM: Ramp = [0x6d4c3c, 0x9c744f, 0xcda878, 0xe9cf9d];
const SCARF: Ramp = [0xa85a24, 0xd98432, AMBER, 0xffc868, 0xffe3a4];

const STERN = -84;
const BOW = 86;
/** Die nähere Bordkante: in der Mitte tief, am Bug hochgezogen. */
function rail(x: number): number {
  const along = (x - STERN) / (BOW - STERN);
  return along < 0.42 ? -20 - 7 * ((0.42 - along) / 0.42) ** 2 : -20 - 15 * ((along - 0.42) / 0.58) ** 2.1;
}
/** Die Bordkante gegenüber. Man schaut ein wenig von oben ins Boot. */
function farRail(x: number): number {
  const across = clamp((x - (STERN + BOW) / 2) / ((BOW - STERN) / 2), -1, 1);
  return rail(x) - 6.5 * (1 - across ** 4) ** 0.6;
}
const stern = (y: number) => STERN + 11 * clamp((y + 27) / 37) ** 0.8;
const bow = (y: number) => BOW - 26 * clamp((y + 35) / 45) ** 0.85;
/** Der Kiel: unten rund, zu beiden Steven hin hochgezogen. */
const keelAt = (x: number) => 11 - 13 * Math.abs((x + 3) / 78) ** 5;

export const LOCK = at(-14, -20);
export const MAST = at(52, -66);
/** Hier hängt die Laterne, unten an der Öse. */
export const HOOK = at(MAST.x + 13, MAST.y + 2);

const turned = ({ x, y, scale, tilt = 0 }: Berth, point: Vec2): Vec2 =>
  at(x + (point.x * Math.cos(tilt) - point.y * Math.sin(tilt)) * scale, y + (point.x * Math.sin(tilt) + point.y * Math.cos(tilt)) * scale);

/** Fragt jeden Bildpunkt eines Rechtecks im Boot nach seiner Farbe. So bleibt es auch gekippt und klein sauber. */
function shade(canvas: Canvas, berth: Berth, from: Vec2, to: Vec2, colorAt: (x: number, y: number, column: number, row: number) => Color | null): void {
  const corners = [from, to, at(from.x, to.y), at(to.x, from.y)].map((corner) => turned(berth, corner));
  const [xs, ys] = [corners.map(({ x }) => x), corners.map(({ y }) => y)];
  const [cos, sin] = [Math.cos(berth.tilt ?? 0) / berth.scale, Math.sin(berth.tilt ?? 0) / berth.scale];
  const [last, bottom] = [Math.min(canvas.left + canvas.width - 1, Math.ceil(Math.max(...xs))), Math.min(canvas.top + canvas.height - 1, Math.ceil(Math.max(...ys)))];
  for (let row = Math.max(canvas.top, Math.floor(Math.min(...ys))); row <= bottom; row++) {
    for (let column = Math.max(canvas.left, Math.floor(Math.min(...xs))); column <= last; column++) {
      const [dx, dy] = [column - berth.x, row - berth.y];
      const [x, y] = [dx * cos + dy * sin, dy * cos - dx * sin];
      if (x < from.x || y < from.y || x > to.x || y > to.y) continue;
      const color = colorAt(x, y, column, row);
      if (color !== null) canvas.set(column, row, color);
    }
  }
}

/** Was hinter der Ruderin liegt: die Innenseite drüben mit ihren Spanten, die Bank, der Mast, Tau und Seesack. */
export function paintInside(canvas: Canvas, berth: Berth): void {
  const pixel = 1 / berth.scale;
  const isLarge = berth.scale > 0.8;
  shade(canvas, berth, at(STERN, -46), at(BOW, -12), (x, y, column, row) => {
    const [far, near] = [farRail(x), rail(x)];
    if (y < far - pixel || y > near + pixel || x < stern(y) || x > bow(y)) return null;
    const warm = Math.exp(-Math.abs(x - 58) / 26);
    if (y < far + (isLarge ? 1 : 0)) return mix(y < far ? RUST[4] ?? 0 : RUST[3] ?? 0, GLOW, warm * 0.35);
    // Jeder Spant fängt oben noch Licht, dahinter ist es finster.
    const isRib = isLarge && Math.abs(((x + 200) % 15) - 7) < 1.1;
    const level = (isRib ? 0.5 : 0.26) - (y - far) * 0.045 + warm * 0.34;
    return pick(RUST, level, column, row, 0.6);
  });
  shade(canvas, berth, at(-1, -24), at(24, -18), (_x, y, column, row) => pick(WOOD, y < -22 ? 0.72 : 0.34, column, row, 0.4));
  if (isLarge) {
    // Ein Seesack und ein aufgeschossenes Tau. Mehr hat sie nicht mitgenommen.
    shade(canvas, berth, at(-68, -33), at(-50, -23), (x, y, column, row) => {
      const [dx, dy] = [(x + 59) / 8.6, y + 25.5];
      if (Math.abs(dx) > 1 || dy < -5.4 * Math.sqrt(1 - dx * dx * 0.8)) return null;
      const lay = dy + dx * dx * 1.6;
      return pick(OAR, 0.52 - (Math.abs(lay % 2) < 0.7 ? 0.34 : 0) - dx * 0.12 + (((column + row) & 1) === 0 ? 0.08 : 0), column, row, 0.3);
    });
    tube(canvas, berth, at(33, -22), at(38.5, -31), 7, 5.2, [0x18242a, 0x26383c, 0x3a4f4c, 0x56695c, 0x7b8568], 0.04, true);
    tube(canvas, berth, at(39.5, -36.4), at(41, -38.5), 2, 3, [0x26383c, 0x3a4f4c, 0x56695c, 0x7b8568], 0.1);
    shade(canvas, berth, at(36.6, -36.6), at(43, -34.8), (x) => (x > 41 ? (OAR[3] ?? 0) : (OAR[1] ?? 0)));
  }
  const reach = isLarge ? 3 : 2 * pixel;
  shade(canvas, berth, at(MAST.x - 0.5, MAST.y), at(MAST.x - 0.5 + reach, rail(MAST.x) + 1), (x, y, column, row) =>
    pick(WOOD, x > MAST.x + reach - 1.5 * pixel ? isLarge ? 0.36 + 0.44 * Math.exp((MAST.y + 12 - y) / 14) : 0.3 : 0.12 + noise(x, y / 5, 5) * 0.12, column, row, isLarge ? 0.3 : 0),
  );
  shade(canvas, berth, at(MAST.x - (isLarge ? 2 : 0), MAST.y - pixel / 2), at(HOOK.x + 1.4, MAST.y + (isLarge ? 2 : pixel / 2)), (_x, y) => (y < MAST.y + 1 ? (WOOD[2] ?? 0) : (WOOD[0] ?? 0)));
}

/** Die Bordwand: helle Kante, blaugrüner Streifen, geklinkerte rostbraune Planken. */
export function paintHull(canvas: Canvas, berth: Berth): void {
  const pixel = 1 / berth.scale;
  const isLarge = berth.scale > 0.8;
  const count = isLarge ? 5 : 3;
  const edge = Math.max(2, pixel);
  const band = isLarge ? 6 : 2 * pixel;
  shade(canvas, berth, at(STERN - 2, -38), at(BOW + 3, 11), (x, y, column, row) => {
    const top = rail(x);
    const depth = y - top;
    if (depth < 0 || y > keelAt(x) || x < stern(y) - (depth < edge ? 2 : 0) || x > bow(y) + (depth < edge ? 3 : 0)) return null;
    const warm = Math.exp(-Math.abs(x - 62) / 20);
    const grain = noise(x / 11, y * 1.3, 71);
    if (depth < edge) return mix(pick(TRIM, (depth < pixel ? 0.92 : 0.45) - (grain > 0.76 ? 0.35 : 0), column, row, 0.4), GLOW, warm * 0.4);
    const [toStern, toBow] = [x - stern(y), bow(y) - x];
    // Steven vorn und hinten: ein eigenes Holz, das die Planken fasst.
    const isPost = toStern < 1.6 * pixel || toBow < 2 * pixel || y > keelAt(x) - pixel;
    const drowned = berth.isAshore || y < 0.4 ? 0 : 0.62;
    const wet = (color: Color) => (drowned > 0 ? mix(color, WATER[2] ?? 0, drowned + y * 0.03) : color);
    if (isPost) return wet(pick(RUST, 0.3 + (toBow < 2 * pixel ? 0.2 : 0) - depth * 0.004, column, row, 0.4));
    if (depth < edge + (isLarge ? 1 : 0)) return WATER[2] ?? 0;
    if (depth < edge + band) {
      const isWorn = isLarge && noise(x / 4.3 + y * 0.4, y / 1.3, 29) > 0.8;
      return mix(isWorn ? (RUST[4] ?? 0) : pick(WATER, 0.72 - (depth - edge) * 0.03 + (grain - 0.5) * 0.18, column, row, 0.6), GLOW, warm * 0.12);
    }
    const under = top + edge + band;
    // Zum Bug und zum Heck hin laufen die Planken zusammen.
    const keel = 11 - 5 * Math.abs((x - 1) / 85) ** 3;
    const strake = ((y - under) / (keel - under)) * count;
    const inside = strake - Math.floor(strake);
    const line = (pixel * count) / (keel - under);
    const plank = Math.floor(strake);
    // Eine Planke ist kürzer als das Boot: Wo zwei aufeinandertreffen, sieht man den Stoß und zwei Nägel.
    const seam = (((x + 200 + plank * 37) % 103) + 103) % 103;
    let level = (isLarge ? 0.7 : 0.64) - plank * 0.05 - inside * 0.12 + (noise(x / 17, plank * 9 + y / 2.4, 72) - 0.5) * 0.3 - 0.12 * smooth(-10, -80, x);
    if (inside < line) level += isLarge ? 0.16 : 0.05;
    if (inside > 1 - line) level -= isLarge ? 0.3 : 0.32;
    if (isLarge && seam < 1) level -= 0.2;
    if (isLarge && (Math.abs(seam - 3) < 0.6 || Math.abs(seam + 3 - 103) < 0.6) && Math.abs(inside - 0.45) < line * 0.6) level -= 0.3;
    // Was von der Kante tropft, zieht Schlieren, und dicht über dem Wasser bleibt das Holz nass.
    if (isLarge) level -= 0.16 * smooth(0.62, 0.9, noise(x / 2.2, 3, 74)) * smooth(1.8, 0, strake);
    const isDamp = y > -3 + noise(x / 9, 1, 75) * 3.4;
    const color = pick(RUST, level - (isDamp ? 0.16 : 0), column, row, 0.6);
    return wet(isDamp && !berth.isAshore ? mix(color, WATER[3] ?? 0, 0.3) : color);
  });
  shade(canvas, berth, at(LOCK.x - 2, LOCK.y - 3.5), at(LOCK.x + 2.4, LOCK.y + 1.5), (x, y) =>
    y > LOCK.y - 0.5 ? (IRON[2] ?? 0) : Math.abs(x - LOCK.x) > 1 ? (IRON[1] ?? 0) : null,
  );
}

/** Ein rundes, schattiertes Glied. Licht kommt aus dem Nebel oben links. `isWarm`: Die Kante rechts gehört der Laterne. */
function tube(canvas: Canvas, berth: Berth, from: Vec2, to: Vec2, start: number, end: number, ramp: Ramp, lift = 0, isWarm = false): void {
  const reach = Math.max(start, end) + 1;
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const length = dx * dx + dy * dy || 1;
  const pixel = 1 / berth.scale;
  shade(canvas, berth, at(Math.min(from.x, to.x) - reach, Math.min(from.y, to.y) - reach), at(Math.max(from.x, to.x) + reach, Math.max(from.y, to.y) + reach), (x, y, column, row) => {
    const along = clamp(((x - from.x) * dx + (y - from.y) * dy) / length);
    const [ox, oy] = [x - from.x - dx * along, y - from.y - dy * along];
    const radius = lerp(start, end, along);
    const distance = Math.hypot(ox, oy);
    if (distance > radius) return null;
    const [nx, ny] = [ox / radius, oy / radius];
    const fold = berth.scale > 0.8 ? (noise(x / 2.6 + y / 5, y / 7 - x / 9, 33) - 0.5) * 0.3 : 0;
    const level = 0.36 + lift - nx * 0.16 - ny * 0.3 + fold;
    const color = pick(ramp, level, column, row, 0.5);
    if (distance < radius - pixel) return color;
    return isWarm && nx > 0.45 ? mix(color, GLOW, 0.42 * clamp(nx)) : ny < -0.3 ? mix(color, 0xcfe0d2, 0.34) : color;
  });
}

export interface Stroke {
  /** Oberkörper aus der Senkrechten, in Bogenmaß. Minus: nach vorn zum Heck. */
  readonly lean: number;
  readonly tip: Vec2;
  readonly hand: Vec2;
  /** Wie tief das Blatt im Wasser ist, 0 bis 1. */
  readonly sunk: number;
  /** Auf dem Rückweg liegt das Blatt flach. */
  readonly flat: number;
}

/** Wo der Zug aufhört. Bei 0 sticht das Blatt ein. */
export const RELEASE = 0.4;

/** Ein Ruderschlag. Sie sitzt mit dem Rücken zum Bug, greift zum Heck vor und zieht das Blatt vom Bug nach hinten. */
export function strokeAt(phase: number): Stroke {
  const p = phase - Math.floor(phase);
  const swing = (turnAt: number) => (p < turnAt ? smooth(0, turnAt, p) : 1 - smooth(turnAt + 0.06, 0.98, p));
  const sweep = lerp(0.88, -0.72, swing(RELEASE + 0.02));
  const lift = 8 * smooth(RELEASE - 0.02, 0.56, p) * (1 - smooth(0.84, 1, p));
  const sunk = smooth(0, 0.07, p) * (1 - smooth(RELEASE - 0.03, RELEASE + 0.05, p));
  const tip = at(LOCK.x + Math.sin(sweep) * 44, 4 + sunk * 5 - lift);
  // Der Riemen ist gerade: Die Hand ist das andere Ende derselben Linie.
  return {
    lean: lerp(-0.36, 0.2, swing(RELEASE - 0.06)),
    tip,
    hand: at(LOCK.x + (LOCK.x - tip.x) * 0.5, LOCK.y + (LOCK.y - tip.y) * 0.46),
    sunk,
    flat: smooth(RELEASE + 0.02, 0.55, p) * (1 - smooth(0.8, 0.94, p)),
  };
}

function paintOar(canvas: Canvas, berth: Berth, hand: Vec2, tip: Vec2, flat: number, sunk: number): void {
  const pixel = 1 / berth.scale;
  const [dx, dy] = [tip.x - hand.x, tip.y - hand.y];
  const length = Math.hypot(dx, dy);
  const isLarge = berth.scale > 0.8;
  const blade = Math.min(isLarge ? 17 : 15, length * 0.42);
  const shaft = isLarge ? 1.25 : 0.55 * pixel;
  shade(canvas, berth, at(Math.min(hand.x, tip.x) - 6, Math.min(hand.y, tip.y) - 6), at(Math.max(hand.x, tip.x) + 6, Math.max(hand.y, tip.y) + 6), (x, y, column, row) => {
    const along = ((x - hand.x) * dx + (y - hand.y) * dy) / length;
    const across = ((y - hand.y) * dx - (x - hand.x) * dy) / length;
    if (along < -3 || along > length) return null;
    const toBlade = along - (length - blade);
    const width = toBlade < 0 ? shaft : Math.max(shaft, lerp(isLarge ? 3.6 : 1.45 * pixel, isLarge ? 2.1 : pixel, flat) * clamp(toBlade / 5 + 0.35) * (toBlade > blade - 1.5 && isLarge ? 0.75 : 1));
    if (Math.abs(across) > width) return null;
    const isUpper = across * Math.sign(dx || 1) < -width + 1.2 * pixel;
    const color = pick(OAR, (toBlade > 0 ? 0.72 : 0.5) + (isUpper ? 0.24 : -0.1) - (Math.abs(across) < 0.6 && toBlade > 0 && isLarge ? 0.18 : 0), column, row, 0.4);
    // Was eingetaucht ist, wird grün und löst sich auf.
    if (y < 3 || sunk <= 0.1) return color;
    return dither(column, row) < (y - 3) * 0.13 ? null : mix(color, WATER[5] ?? 0, 0.62);
  });
}

/** Ellbogen zwischen Schulter und Hand, immer nach unten abgewinkelt. */
function elbow(shoulder: Vec2, hand: Vec2, upper: number): Vec2 {
  const [dx, dy] = [hand.x - shoulder.x, hand.y - shoulder.y];
  const distance = Math.max(1, Math.hypot(dx, dy));
  const bend = Math.sqrt(Math.max(4, upper * upper - (distance / 2) ** 2));
  return at(shoulder.x + dx / 2 + (-dy / distance) * -bend * 0.35 + bend * 0.45, shoulder.y + dy / 2 + bend * 0.75);
}

const HIP = at(9, -15);
interface Body {
  readonly shoulder: Vec2;
  readonly neck: Vec2;
  readonly head: Vec2;
}
function bodyAt(lean: number): Body {
  const up = (height: number, bend = 1): Vec2 => at(HIP.x + Math.sin(lean * bend) * height, HIP.y - Math.cos(lean * bend) * height);
  // Der Blick bleibt am Heck, darum neigt sich der Kopf weniger als der Rücken.
  const neck = up(34);
  return { shoulder: up(27.5), neck, head: at(neck.x - 1.5 - lean * 1.5, neck.y - 8.5) };
}

/** Ein wehendes Ende des Schals: vom Nacken weg, die Welle läuft hindurch und wird nach außen größer. */
function paintTail(canvas: Canvas, berth: Berth, neck: Vec2, reach: Vec2, width: number, phase: number, turns: number): void {
  const pixel = 1 / berth.scale;
  const length = Math.hypot(reach.x, reach.y);
  const isLarge = berth.scale > 0.8;
  for (let step = 0; step <= length * berth.scale * 2; step++) {
    const along = step / (length * berth.scale * 2);
    const angle = along * 6.4 - phase * turns * 2 * Math.PI;
    const wave = Math.sin(angle) * 4.6 * along ** 0.8;
    const spot = at(neck.x + reach.x * along, neck.y + reach.y * along + 5 * along * (1 - along) + wave);
    // Dreht sich die Welle weg, sieht man die Bahn schmaler und dunkler.
    const face = Math.cos(angle);
    const breadth = Math.max(isLarge ? 2 : 1.9 * pixel, width * (0.78 + 0.22 * face) * (1 - along * 0.15));
    const isFringe = along > 1 - 3.2 / length;
    for (let across = 0; across < breadth; across += pixel * 0.5) {
      const place = turned(berth, at(spot.x, spot.y + across));
      const [column, row] = [Math.round(place.x), Math.round(place.y)];
      if (isFringe && isLarge && (row & 1) === 0) continue;
      const level = 0.52 + face * 0.2 - (across / breadth - 0.35) * 0.62 - (isLarge && Math.abs(along * length - Math.round(along * length / 7) * 7) < 0.6 ? 0.14 : 0);
      canvas.set(column, row, pick(SCARF, level, column, row, 0.3));
    }
  }
}

/** Alles hinter der näheren Bordwand: Beine, Mantel, Kopf, Schal, der Arm drüben. */
export function paintRower(canvas: Canvas, berth: Berth, phase: number): void {
  const { lean, hand } = strokeAt(phase);
  const { shoulder, neck, head } = bodyAt(lean);
  const isLarge = berth.scale > 0.8;
  const far = at(hand.x + 5, hand.y - 3.5);
  shade(canvas, berth, at(far.x - 1, far.y - 0.6), at(far.x + 14, far.y + 4), (x, y, column, row) => (Math.abs(y - far.y - (x - far.x) * 0.16) < 1 ? pick(OAR, 0.3, column, row) : null));
  const behind = elbow(shoulder, far, 14);
  tube(canvas, berth, at(shoulder.x - 3, shoulder.y + 1), behind, 4, 3.2, COAT, -0.22);
  tube(canvas, berth, behind, far, 3.1, 2.1, COAT, -0.22);
  paintTail(canvas, berth, at(neck.x + 3, neck.y), at(19, 15), 4.4, phase + 0.35, 2);
  // Knie, dann der Rücken. Der Mantel wird nach unten weiter.
  tube(canvas, berth, HIP, at(-15, -21), 7, 4.6, COAT, -0.12);
  tube(canvas, berth, at(HIP.x + 1, HIP.y), shoulder, 10.4, 8.4, COAT, 0, true);
  tube(canvas, berth, shoulder, at(neck.x, neck.y + 3), 7.6, 5, COAT, 0.06, true);
  if (isLarge) {
    // Naht am Rücken und ein Riegel: Der Mantel ist geliehen und zu groß.
    for (let y = 0; y < 17; y++) {
      const place = turned(berth, at(lerp(shoulder.x + 4, HIP.x + 7, y / 17), lerp(shoulder.y + 1, HIP.y - 3, y / 17)));
      canvas.set(place.x, place.y, COAT[1] ?? 0);
    }
  }
  paintHead(canvas, berth, head);
  // Der Schal liegt über dem Kragen, in zwei Lagen gewickelt.
  shade(canvas, berth, at(neck.x - 9, neck.y - 4), at(neck.x + 8, neck.y + 4), (x, y, column, row) => {
    const [dx, dy] = [(x - neck.x + 0.6) / 8.2, y - neck.y - (x - neck.x) * 0.09];
    if (Math.abs(dx) > 1 || Math.abs(dy) > 3.2 * (1 - dx ** 4 * 0.6)) return null;
    const isCrease = isLarge && Math.abs(dy - 0.6 - dx * 0.9) < 0.6;
    return pick(SCARF, 0.6 - dy * 0.12 - (isCrease ? 0.34 : 0) + dx * 0.08, column, row, 0.35);
  });
  paintTail(canvas, berth, at(neck.x + 5, neck.y - 1.5), at(35, 4), 5.4, phase, 2);
}

/** Mütze und ein Gesicht im Schatten: Wer darunter steckt, entscheidet erst, wer spielt. */
function paintHead(canvas: Canvas, berth: Berth, head: Vec2): void {
  const isLarge = berth.scale > 0.8;
  const pixel = 1 / berth.scale;
  shade(canvas, berth, at(head.x - 10, head.y - 14), at(head.x + 9, head.y + 8), (x, y, column, row) => {
    const [dx, dy] = [x - head.x, y - head.y];
    // Der Bommel.
    if (isLarge ? Math.hypot(dx - 1, dy + 11) < 2.7 : Math.abs(dx - 0.6) < pixel && Math.abs(dy + 10.6) < pixel) return pick(KNIT, (isLarge ? 0.72 : 0.95) - dx * 0.08 - (dy + 11) * 0.12 + (hash(column, row, 3) - 0.5) * 0.4, column, row);
    if (dy < -1.5) {
      if (Math.hypot(dx / 7.4, (dy + 1.5) / 8.4) > 1) return null;
      const rib = isLarge && (Math.round(dx * (1 + (dy + 6) * 0.03)) & 1) === 0 ? 0.12 : 0;
      const color = pick(KNIT, 0.52 - dx * 0.035 - (dy + 5) * 0.04 + rib, column, row, 0.4);
      return dx > 5.4 ? mix(color, GLOW, 0.34) : color;
    }
    // Der umgeschlagene Rand steht ein wenig vor.
    if (dy < 2) return Math.abs(dx) > 7.9 ? null : dx > 6.6 ? mix(KNIT[3] ?? 0, GLOW, 0.4) : pick(KNIT, (isLarge && (Math.round(dx) & 1) === 0 ? 0.62 : 0.86) - (dy > 1 ? 0.3 : 0), column, row, 0.2);
    const nose = isLarge && dy > 2.6 && dy < 5.4 ? 1.4 : 0;
    if (dx < -6.4 - nose || dx > 6.4) return null;
    if (dx > 5.2) return mix(COAT[2] ?? 0, GLOW, 0.3);
    return pick(COAT, 0.2 + (dx < -4.6 ? 0.2 : 0) - dy * 0.01, column, row, 0.4);
  });
}

/** Der Arm und der Riemen auf der näheren Seite, über der Bordwand. */
export function paintArm(canvas: Canvas, berth: Berth, phase: number): void {
  const { lean, hand, tip, flat, sunk } = strokeAt(phase);
  const { shoulder } = bodyAt(lean);
  const joint = elbow(shoulder, hand, 16);
  paintOar(canvas, berth, hand, tip, flat, sunk);
  const isLarge = berth.scale > 0.8;
  // Erst ein dunkler Saum, sonst geht der Ärmel im Mantel unter.
  const seam: Ramp = [COAT[0] ?? 0];
  if (isLarge) {
    tube(canvas, berth, shoulder, joint, 6, 5, seam);
    tube(canvas, berth, joint, hand, 4.8, 3.4, seam);
  }
  tube(canvas, berth, shoulder, joint, 5.2, 4.2, COAT, 0.12);
  tube(canvas, berth, joint, hand, 4.2, 2.8, COAT, 0.12);
  // Fäustling mit Stulpe.
  tube(canvas, berth, at(hand.x + 1, hand.y - 0.4), at(hand.x - 1, hand.y + 0.6), 3.1, 2.8, [INK, 0x1c2a30, 0x33474a, 0x5a6d68]);
}

/** Die Laterne hängt mit ihrer Öse an `hook`. */
export function paintLamp(canvas: Canvas, berth: Berth, hook: Vec2, isLit: boolean): void {
  const isLarge = berth.scale > 0.8;
  if (isLarge) {
    const { x, y } = turned(berth, hook);
    const glass = isLit ? { b: 0xf09a3a, g: AMBER, h: GLOW, w: HOT } : { b: 0x33474a, g: 0x4a6264, h: 0x8aa099, w: 0x8aa099 };
    canvas.sprite(
      Math.round(x) - 5,
      Math.round(y),
      ["....kk.....", "...k..k....", "...kkkk....", "..kiiiik...", ".kiiiiiik..", ".kkkkkkkk..", ".kbbggbbk..", ".kbghhgbk..", ".kghwwhgk..", ".kghwwhgk..", ".kghwwhgk..", ".kbghhgbk..", ".kbbggbbk..", ".kkkkkkkk..", "..kiiiik..."],
      { k: IRON[0] ?? 0, i: IRON[2] ?? 0, ...glass },
    );
    return;
  }
  const { x, y } = turned(berth, hook);
  canvas.sprite(Math.round(x) - 2, Math.round(y), ["..k..", ".kkk.", "kkkkk", "kghgk", "kghgk", "kbgbk", "kkkkk"], isLit ? { k: INK, g: GLOW, h: HOT, b: AMBER } : { k: INK, g: 0x4a6264, h: 0x8aa099, b: 0x33474a });
}

/** Warmer Schein in gerasterten Ringen. `amount` in der Mitte. */
export function paintGlow(canvas: Canvas, x: number, y: number, radius: number, amount: number, steps: number): void {
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const near = 1 - Math.hypot(dx, dy) / radius;
      if (near > 0) canvas.wash(x + dx, y + dy, mix(AMBER, GLOW, near * 1.3 - 0.3), near ** 1.9 * amount, steps);
    }
  }
}

/** 170 Bildpunkte groß, 80 in der Welt. */
const SMALL = 0.47;

export interface BoatOptions {
  /** Stelle im Ruderschlag, 0 bis 1. `null`: leer, die Riemen liegen quer über der Bank. */
  readonly rower: null | number;
  readonly isLit: boolean;
  /** Nur fürs aufgelaufene Boot, in Bogenmaß. Dann liegt es trocken. Plus senkt den Bug. */
  readonly tilt?: number;
}

/** Das Boot in der Größe der Spielwelt. Was unter `waterY` liegt, ist schon vom Wasser gefärbt. */
export function paintBoat(canvas: Canvas, centerX: number, waterY: number, { rower, isLit, tilt }: BoatOptions): void {
  const berth: Berth = { x: centerX, y: waterY, scale: SMALL, tilt: tilt ?? 0, isAshore: tilt !== undefined };
  if (isLit) {
    const { x, y } = turned(berth, at(HOOK.x, HOOK.y + 9));
    paintGlow(canvas, Math.round(x), Math.round(y), 17, 0.5, 8);
  }
  paintInside(canvas, berth);
  if (rower !== null) paintRower(canvas, berth, rower);
  paintHull(canvas, berth);
  // Eingezogen: Der Riemen liegt schräg über beiden Bordkanten, das Blatt schaut heraus.
  if (rower === null) paintOar(canvas, berth, at(-46, -34), at(38, -19), 0, 0);
  else paintArm(canvas, berth, rower);
  paintLamp(canvas, berth, HOOK, isLit);
}

export const BOAT_FRAMES = 12;
const FRAME = { width: 112, height: 66, waterline: 56 } as const;

export function drawBoatFrames(): {
  readonly rowing: readonly PixelImage[];
  readonly empty: PixelImage;
  readonly width: number;
  readonly height: number;
  readonly waterline: number;
  /** Mitte des Lichts, von der linken oberen Ecke aus. */
  readonly lantern: Vec2;
} {
  const draw = (rower: null | number) => {
    const canvas = new Canvas(FRAME.width, FRAME.height, -FRAME.width / 2, -FRAME.waterline);
    paintBoat(canvas, 0, 0, { rower, isLit: true });
    return canvas.toImage();
  };
  return { rowing: Array.from({ length: BOAT_FRAMES }, (_, i) => draw(i / BOAT_FRAMES)), empty: draw(null), lantern: at(FRAME.width / 2 + HOOK.x * SMALL, FRAME.waterline + HOOK.y * SMALL + 5), ...FRAME };
}

export function drawBeached(): PixelImage {
  const canvas = new Canvas(104, 68, -52, -68);
  paintBoat(canvas, 0, -9, { rower: null, isLit: true, tilt: -0.18 });
  return canvas.toImage();
}
