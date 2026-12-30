import { beforeAll, describe, expect, it } from "vitest";
import type { PixelImage } from "../../contracts";
import { SHORE } from "../landscape/props";
import { drawScenery } from "../landscape/scenery";
import { type Arrival, CLEAR_AT, createArrival, LANDED, whiteout } from "./arrival";
import { drawBoatFrames } from "./boat";
import { TEARS_AT, type Surface, type View } from "./scene";

const VIEWS: readonly View[] = [{ width: 640, height: 360 }, { width: 455, height: 256 }, { width: 864, height: 400 }];
const originOf = ({ width }: View) => ({ x: 872 - width / 2, y: 0 });

let arrival: Arrival;
beforeAll(() => {
  arrival = createArrival();
}, 30_000);

/** Deckkraft der Fläche an ein paar Stellen, so wie eine Zeichenfläche sie ausrechnet. */
function paint(seconds: number, view: View) {
  const points = Array.from({ length: 12 * 9 }, (_, i) => ({ x: Math.min(view.width - 1, ((i % 12) * view.width) / 11), y: Math.min(view.height - 1, (Math.floor(i / 12) * view.height) / 8), alpha: 0 }));
  const images: PixelImage[] = [];
  let calls = 0;
  const cover = (amount: number, isHole: boolean) => (alpha: number) => (isHole ? alpha * (1 - amount) : alpha + (1 - alpha) * amount);
  const surface: Surface = {
    draw(image, x, y, { alpha = 1, isHole = false } = {}) {
      if (alpha <= 0) return;
      calls++;
      images.push(image);
      for (const point of points) {
        const [column, row] = [Math.floor(point.x - Math.round(x)), Math.floor(point.y - Math.round(y))];
        if (column < 0 || row < 0 || column >= image.width || row >= image.height) continue;
        point.alpha = cover((alpha * (image.data[(row * image.width + column) * 4 + 3] ?? 0)) / 255, isHole)(point.alpha);
      }
    },
    rect(x, y, width, height, _color, alpha = 1) {
      calls++;
      for (const point of points) if (point.x >= x && point.x < x + width && point.y >= y && point.y < y + height) point.alpha = cover(alpha, false)(point.alpha);
    },
    fade(amount) {
      for (const point of points) point.alpha = cover(amount, true)(point.alpha);
    },
  };
  arrival.paint(surface, seconds, view, originOf(view));
  return { points, calls, images };
}

describe("Ankunft im Hafen", () => {
  it("verdeckt die Welt lückenlos, bis der Nebel aufreißt", () => {
    for (const view of VIEWS) for (const seconds of [38, 39.3, 40.2, 40.7, 41, TEARS_AT]) for (const { alpha, x, y } of paint(seconds, view).points) expect(alpha, `${seconds} s bei ${x}, ${y}`).toBeGreaterThan(0.99);
  });

  it("gibt die Welt Stück für Stück frei, und am Ende liegt nichts mehr darüber", () => {
    for (const view of VIEWS) {
      const covered = [TEARS_AT, 42.5, 43.5, 44.5, 45.5, CLEAR_AT].map((seconds) => paint(seconds, view).points.reduce((sum, { alpha }) => sum + alpha, 0));
      expect(covered).toEqual(covered.toSorted((a, b) => b - a));
      expect(paint(CLEAR_AT, view).calls).toBe(0);
    }
  });

  it("kommt mit so wenigen Aufrufen aus, dass 60 Bilder in der Sekunde gehen", () => {
    for (let seconds = 38; seconds < CLEAR_AT; seconds += 0.3) expect(paint(seconds, { width: 864, height: 400 }).calls).toBeLessThan(120);
  });

  it("taucht den Schnitt vom Meer her ganz in Weiß und ist vor dem Anstoßen wieder klar", () => {
    expect(whiteout(38.02)).toBe(1);
    expect(whiteout(37.4)).toBe(0);
    expect(whiteout(LANDED)).toBe(0);
  });

  it("im Hafen liegt danach dasselbe leere Boot, Bildpunkt für Bildpunkt", () => {
    const { empty, waterline, width, height } = drawBoatFrames();
    const [boat] = drawScenery("boot");
    expect(waterline).toBeGreaterThan(0);
    const alphaAt = (image: PixelImage, column: number, row: number) => image.data.slice((row * image.width + column) * 4, (row * image.width + column) * 4 + 4).join();
    // Das Bild der Kulisse beginnt 54 Zeilen über dem Meer und endet rechts mit dem Boot.
    const left = boat!.width - width;
    for (let row = 3; row < height - 8; row++) for (let column = 0; column < width; column += 3) expect(alphaAt(boat!, left + column, row - (waterline - 54))).toBe(alphaAt(empty, column, row));
    expect(SHORE).toBe(176);
  });
});
