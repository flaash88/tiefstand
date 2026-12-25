import { describe, expect, it } from "vitest";
import { bubbleAt, BUBBLES, BUBBLES_SIZE, drawBubbles, shellOf, type BubblesView, type Shell } from "./bubbles";

const view = (change: Partial<BubblesView> = {}): BubblesView => ({
  fills: Array.from({ length: BUBBLES }, () => 1),
  shell: "skin",
  scale: 1,
  facing: 1,
  low: false,
  pulse: 0,
  seconds: 0,
  pops: [],
  ...change,
});
const SHELLS: readonly Shell[] = ["skin", "kelp", "copper", "brass"];
const centers = (change: Partial<BubblesView>) => Array.from({ length: BUBBLES }, (_, index) => bubbleAt(index, view(change)));
const distances = (points: readonly { x: number; y: number }[]) => points.slice(1).map((point, index) => Math.hypot(point.x - (points[index]?.x ?? 0), point.y - (points[index]?.y ?? 0)));
const opaque = ({ data }: { data: Uint8ClampedArray }) => data.filter((_, index) => index % 4 === 3).reduce((sum, alpha) => sum + Number(alpha === 255), 0);

describe("Blasen an der Figur", () => {
  it("bekommen je Ausrüstung ihre Hülle", () => {
    expect([0, 15, 40, 65, 90].map(shellOf)).toEqual(["skin", "kelp", "kelp", "copper", "brass"]);
  });

  it("überlappen weder einander noch die Figur und passen ins Bild, auch groß am Handy", () => {
    for (const shell of SHELLS) {
      for (const scale of [1, 1.5]) {
        const points = centers({ shell, scale });
        const [gap = 0] = distances(points);
        // Eine Blase wächst beim Herzschlag, darum bleibt etwas Luft dazwischen.
        expect(Math.min(...distances(points))).toBeGreaterThan(gap * 0.99);
        for (const { x, y } of points) {
          expect(Math.hypot(x, y)).toBeGreaterThan(24);
          expect(Math.max(Math.abs(x), Math.abs(y)) + gap / 2 + 2).toBeLessThan(BUBBLES_SIZE / 2);
        }
      }
    }
  });

  it("liegen hinter der Figur und verdecken nicht, worauf sie zielt", () => {
    for (const facing of [1, -1]) for (const { x } of centers({ facing }).slice(1)) expect(x * facing).toBeLessThan(0);
  });

  it("sind bei besserer Ausrüstung größer, aber gleich viele", () => {
    const sizes = SHELLS.map((shell) => opaque(drawBubbles(view({ shell }))));
    expect(sizes).toEqual(sizes.toSorted((a, b) => a - b));
    expect(new Set(sizes).size).toBe(4);
  });

  it("schrumpfen, bevor sie verschwinden, und lassen eine Spur zurück", () => {
    const fills = (last: number) => view({ fills: [1, 1, last, 0, 0, 0, 0, 0, 0, 0] });
    expect(opaque(drawBubbles(fills(1)))).toBeGreaterThan(opaque(drawBubbles(fills(0.3))));
    expect(opaque(drawBubbles(fills(0.3)))).toBeGreaterThan(opaque(drawBubbles(fills(0))));
    expect(drawBubbles(view({ fills: view().fills.map(() => 0) })).data.some((value) => value > 0)).toBe(true);
  });

  it("werden rostrot, wenn die Luft knapp wird, bei jeder Ausrüstung gleich", () => {
    const redness = (change: Partial<BubblesView>) => {
      const { data } = drawBubbles(view(change));
      let sum = 0;
      for (let index = 0; index < data.length; index += 4) if (data[index + 3] === 255) sum += (data[index] ?? 0) - (data[index + 2] ?? 0);
      return sum;
    };
    for (const shell of SHELLS) {
      expect(redness({ shell, low: true })).toBeGreaterThan(0);
      expect(redness({ shell, low: true })).toBeGreaterThan(redness({ shell }));
    }
  });
});
