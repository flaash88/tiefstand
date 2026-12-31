import type { IncomingArt, IncomingFlight, IncomingPlace, PixelImage, ViewRect } from "../../contracts";
import { INK } from "../stilprobe/palette";
import { Canvas, smooth } from "../stilprobe/pixels";
import { DANGER } from "./beast";

/**
 * Nichts trifft aus dem Nichts, siehe SPIELBUCH.md, Abschnitt 11: Fliegt etwas von außen herein, leuchtet vorher der Rand an der
 * Stelle, an der es ins Bild kommt. Es ist dasselbe kalte Weiß wie der Rand um ein Tier, das gleich angreift.
 */

/** Weiter als das schaut das Zeichen nicht voraus, in Sekunden. Früher weiß noch niemand, was es bedeutet. */
const AHEAD = 1;
const STEP = 1 / 60;
/** Näher rückt es nicht an die Ecke, in Feldern. Dort sähe man nur das halbe Zeichen. */
const FROM_CORNER = 1.5;

const DEEP = 34;
const LONG = 97;
const LEVELS = 6;

/** Liegt links an der Bildkante. Je näher das Geschoss, desto weiter greift das Licht hinein und desto länger wird der Strich. */
function paint(strength: number): PixelImage {
  const middle = (LONG - 1) / 2;
  const canvas = new Canvas(DEEP, LONG, 0, -middle);
  const reach = 12 + 21 * strength;
  const half = 20 + 28 * strength;
  canvas.each((x, y) => {
    const away = Math.hypot(x / reach, y / half);
    if (away < 1) canvas.wash(x, y, DANGER, (1 - away) ** 1.5 * (0.45 + 0.4 * strength), 6);
  });
  // Ein harter Strich an der Kante, zur Mitte hin dicker. Ihn sieht man auch vor hellem Himmel.
  const bar = 8 + 22 * strength;
  for (let y = -Math.round(bar); y <= bar; y++) {
    const thick = Math.round(1 + (1 + 2 * strength) * smooth(1, 0.2, Math.abs(y) / bar));
    canvas.rect(0, y, thick, 1, DANGER);
  }
  // Der Keil zeigt, wohin es fliegt. Er rückt mit dem Geschoss nach innen.
  const tip = Math.round(8 + 7 * strength);
  const size = Math.round(3 + 2 * strength);
  for (let y = -size; y <= size; y++) canvas.rect(tip - Math.abs(y), y, 2, 1, DANGER);
  // Ohne dunklen Saum verschwände beides am Tag vor Salz und Himmel.
  canvas.outline(INK, true);
  return canvas.toImage();
}

function place({ at, velocity, gravity = 0 }: IncomingFlight, view: ViewRect): IncomingPlace | null {
  const isInside = (x: number, y: number) => x >= view.x && y >= view.y && x <= view.x + view.width && y <= view.y + view.height;
  if (isInside(at.x, at.y)) return null;
  let [x, y, fall] = [at.x, at.y, velocity.y];
  for (let seconds = STEP; seconds <= AHEAD; seconds += STEP) {
    const [beforeX, beforeY] = [x, y];
    fall += gravity * STEP;
    x += velocity.x * STEP;
    y += fall * STEP;
    if (!isInside(x, y)) continue;
    // Durch welche Kante? Die, die der letzte Schritt überquert hat.
    const quarter = beforeX < view.x ? 0 : beforeX > view.x + view.width ? 2 : beforeY < view.y ? 1 : 3;
    const isUpright = quarter === 0 || quarter === 2;
    const along = (value: number, from: number, length: number) => {
      const margin = Math.min(FROM_CORNER, length / 2);
      return Math.min(from + length - margin, Math.max(from + margin, value));
    };
    return {
      x: isUpright ? view.x + (quarter === 2 ? view.width : 0) : along(x, view.x, view.width),
      y: isUpright ? along(y, view.y, view.height) : view.y + (quarter === 3 ? view.height : 0),
      quarter,
      image: Math.min(LEVELS - 1, Math.floor((1 - seconds / AHEAD) * LEVELS)),
    };
  }
  return null;
}

export const incoming: IncomingArt = {
  draw: () => Array.from({ length: LEVELS }, (_, i) => paint(i / (LEVELS - 1))),
  place,
};
