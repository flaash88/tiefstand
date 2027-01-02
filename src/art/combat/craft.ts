import type { PieceState, Vec2 } from "../../contracts";
import { AMBER, HOT, INK, IRON, SPAR } from "../stilprobe/palette";
import type { Canvas } from "../stilprobe/pixels";

/** Woran man ein Stück erkennt, an dem gearbeitet wurde. Beides sitzt am Stiel, damit der Umriss der Waffe bleibt, wie er ist. */
const STEEL = { light: 0xe6f0ea, dark: IRON[3] ?? 0 };
/** Der Splitter Panzer, der mit dem Beschlag verbaut ist. */
const SHELL = { light: 0xf7b283, main: 0xe07450 };

/** Ort am Stiel: so weit vor der Hand, so weit quer dazu. */
type Spot = (far: number, across: number) => Vec2;

/** `places`: Mitte des Beschlags und des Zeichens, von der Hand aus. Öfter Verbessertes trägt mehr Ringe. */
export function paintCraft(canvas: Canvas, spot: Spot, places: { readonly fitting: number; readonly mark: number }, { upgrades = 0, isFine }: PieceState): void {
  const cells = (from: number, to: number, half: number, color: (far: number, across: number) => number) => {
    for (let far = from; far <= to; far += 0.5) {
      for (let across = -half; across <= half; across += 0.5) {
        const { x, y } = spot(far, across);
        canvas.set(x, y, color(far, across));
      }
    }
  };
  for (let ring = 0; ring < Math.min(3, upgrades); ring++) {
    const middle = places.fitting - ring * 6;
    cells(middle - 2, middle + 2, 2, () => INK);
    // Blech an beiden Enden, dazwischen auf der einen Seite Spat, auf der anderen Panzer.
    cells(middle - 1.5, middle + 1.5, 1.5, (far, across) => {
      if (Math.abs(far - middle) > 0.9) return across > 0.9 ? STEEL.dark : STEEL.light;
      return across < 0 ? (SPAR[4] ?? 0) : across < 1 ? (SPAR[2] ?? 0) : SHELL.main;
    });
  }
  if (!isFine) return;
  // Zwei Kerben, die sich an der Spitze treffen, dieselben wie auf dem heißen Stück an der Esse.
  const tip = places.mark;
  cells(tip - 2, tip + 1.5, 1.5, () => INK);
  cells(tip - 1.5, tip + 1, 1, (far, across) => (Math.abs(far - tip) < 0.6 && Math.abs(across) < 0.6 ? HOT : AMBER));
}
