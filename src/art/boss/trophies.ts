import type { PixelImage, Vec2 } from "../../contracts";
import { lerp } from "../combat/beast";
import { DRY_LIME, INK, IRON, WOOD } from "../stilprobe/palette";
import { Canvas, hash, noise, pick } from "../stilprobe/pixels";
import { PAINT } from "./hull";
import { paintClaw, type Skin } from "./limbs";

/** Die zwei Stücke, die vom Kalkrücken bleiben. Man trägt sie in der Hand, darum kennt diese Datei die Figur nicht. */
export const HULL_PLATE = "hull-plate";
export const OLD_CLAW = "limeback-claw";
export const TILT_STEP = "tilt-step";
export const LURE_STONE = "lure-stone";
export const MEMENTO = "limeback-memento";

export const STEEL = { light: 0xd5e2da, middle: IRON[4] ?? 0, dark: IRON[2] ?? 0 };

/** Von einem Punkt aus gemessen, `along` in Richtung des Winkels und `across` quer dazu, nach unten positiv. */
export type Place = (along: number, across: number) => Vec2;
export const turned = ({ x, y }: Vec2, angle: number): Place => {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  return (along, across) => ({ x: x + along * cos - across * sin, y: y + along * sin + across * cos });
};

// ---- Rumpfplatte ----

const PLANK = 5;
interface PlateShape {
  /** Halbe Breite und halbe Höhe. */
  readonly half: readonly [number, number];
  /** So weit wölbt sich die Mitte nach vorn. */
  readonly bow: number;
  /** Glanz, solange sie etwas abfängt: 0 oben bis 1 unten. */
  readonly gleam?: number | undefined;
}

/** Ein Stück Bordwand: Planken mit alter Farbe, oben dick verkalkt, an den Enden abgebrochen. */
export function paintPlate(canvas: Canvas, place: Place, { half: [wide, high], bow, gleam }: PlateShape): void {
  const isBoard = (f: number, d: number): boolean => {
    const plank = Math.floor((d + high) / PLANK);
    const [left, right] = [0, 1].map((side) => 1 - 0.3 * hash(plank, side, 981)) as [number, number];
    return Math.abs(d) <= high && f >= -wide * left && f <= wide * right;
  };
  const shift = (d: number) => bow * (1 - (d / high) ** 2);
  const lime = (f: number, d: number) => noise(f / 3.4 + 20, d / 3.4 + 20, 982) - ((d + high) / high) * 0.42 > 0.2;
  const each = (grow: number, paint: (x: number, y: number, f: number, d: number) => void) => {
    for (let d = -high - 2; d <= high + 2; d += 0.5) {
      for (let f = -wide - 2; f <= wide + 2; f += 0.5) {
        const isIn = [[0, 0], [grow, 0], [-grow, 0], [0, grow], [0, -grow]].some(([a = 0, b = 0]) => isBoard(f + a, d + b));
        if (!isIn) continue;
        const { x, y } = place(f + shift(d), d);
        paint(x, y, f, d);
      }
    }
  };
  each(1, (x, y) => canvas.set(x, y, INK));
  each(0, (x, y, f, d) => {
    const row = (d + high) / PLANK;
    const [plank, seam] = [Math.floor(row), row - Math.floor(row)];
    // Oben fängt jede Planke Licht, darunter liegt die Fuge.
    const lit = (seam < 0.25 ? 0.24 : seam > 0.78 ? -0.62 : 0) + 0.14 * (1 - d / high) - 0.1 * (f / wide);
    if (lime(f, d)) {
      const isEdge = !lime(f, d + 1.2);
      return canvas.set(x, y, pick(DRY_LIME, isEdge ? 0.42 : 0.72 + 0.18 * lit + 0.2 * (hash(Math.round(f / 1.5), Math.round(d / 1.5), 983) - 0.5), 0, 0, 0));
    }
    const isBare = noise(f / 4 + 50, plank * 3 + 50, 984) > 0.56;
    canvas.set(x, y, pick(isBare ? WOOD : PAINT, (isBare ? 0.66 : 0.72) + lit, 0, 0, 0));
  });
  if (gleam === undefined) return;
  const middle = lerp(-high - 2, high + 2, gleam);
  each(0, (x, y, f, d) => {
    const off = d - middle + f * 0.5;
    if (Math.abs(off) < 1.7 || Math.abs(off + 4) < 0.6) canvas.set(x, y, 0xfff6da);
  });
}

/** Als Schild von der Seite: ein gewölbtes, hohes Stück. Die Hand hält innen einen Riemen aus Leder. */
export function paintShield(canvas: Canvas, grip: Vec2, angle: number, gleam?: number): void {
  // Auf dem Rücken ist sie gespiegelt statt gedreht, sonst stünde sie kopf.
  const isBehind = Math.cos(angle) < 0;
  const upright = turned(grip, isBehind ? angle - Math.PI : angle);
  const place: Place = (along, across) => upright(isBehind ? -along : along, across);
  for (const side of [-4, 4]) {
    const [from, to] = [place(0, side * 0.3), place(3, side)];
    canvas.line(from.x, from.y, to.x, to.y, INK, 3);
    canvas.line(from.x, from.y, to.x, to.y, WOOD[4] ?? 0);
  }
  paintPlate(canvas, (along, across) => place(along + 5, across), { half: [3.4, 12], bow: 3, gleam });
}

// ---- Die alte Schere ----

const SHED: Skin = { crust: "fading", isWet: false, isHurt: false };

/** Zahnlos vor Alter, rosa und voller Kalk. `angle`: Dorthin zeigt sie. */
export function paintOldClaw(canvas: Canvas, wrist: Vec2, angle: number, size: number, open = 0.9): void {
  const small = new Canvas(canvas.width, canvas.height, canvas.left, canvas.top);
  const back = { x: -2 * Math.cos(angle), y: -2 * Math.sin(angle) };
  paintClaw(small, SHED, wrist, { elbow: back, wrist: { x: 0, y: 0 }, angle, open }, { size, arm: 2.2 * size }, 987);
  small.outline(INK, true);
  stamp(canvas, small.toImage(), canvas.left, canvas.top);
}

/** Am Kopf des Salzhammers, mit den Spitzen in Schlagrichtung nach hinten. */
export function paintFittedClaw(canvas: Canvas, { x, y }: Vec2, angle: number): void {
  paintOldClaw(canvas, { x, y }, angle, 0.72);
}

export function stamp(canvas: Canvas, { width, height, data }: PixelImage, left: number, top: number): void {
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if ((data[i + 3] ?? 0) > 0) canvas.set(left + x, top + y, ((data[i] ?? 0) << 16) | ((data[i + 1] ?? 0) << 8) | (data[i + 2] ?? 0));
    }
  }
}
