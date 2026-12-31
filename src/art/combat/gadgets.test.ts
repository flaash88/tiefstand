import { describe, expect, it } from "vitest";
import { TILE_SIZE, type FigureAction, type PixelImage } from "../../contracts";
import { art } from "../index";
import { DANGER } from "./beast";
import { BOAT_HOOK } from "./boatHook";
import { DEFLECTOR_WEDGE, gadgets, LEDGE_CLAMP } from "./gadgets";

const { fold, raise } = gadgets.drawWedge();
const { bite, slip, eye, depth } = gadgets.drawClamp();
const last = (images: readonly PixelImage[]) => images.at(-1)!;

/** Rand des Gemalten, von der Mitte der Unterkante aus. */
function bounds({ width, height, data }: PixelImage) {
  let [left, right, top, low] = [Infinity, -Infinity, 0, Infinity];
  for (let i = 0; i < width * height; i++) {
    if ((data[i * 4 + 3] ?? 0) < 255) continue;
    const [x, up] = [(i % width) - width / 2, height - Math.floor(i / width)];
    [left, right, top, low] = [Math.min(left, x), Math.max(right, x), Math.max(top, up), Math.min(low, up)];
  }
  return { left, right, top, low };
}
const at = ({ width, height, data }: PixelImage, x: number, y: number) => data[((height + y) * width + x + width / 2) * 4 + 3] ?? 0;

describe("Prallkeil", () => {
  it("steht auf dem Boden, ist so hoch wie ein Feld und nach beiden Seiten gleich breit", () => {
    const { left, right, top, low } = bounds(last(raise));
    expect(low).toBe(1);
    expect(Math.abs(top - TILE_SIZE)).toBeLessThanOrEqual(3);
    expect(Math.abs(left + right)).toBeLessThanOrEqual(1);
  });

  it("umgeklappt liegt er flach und breiter da, so sieht man von weitem, dass er nicht hält", () => {
    const [up, flat] = [bounds(last(raise)), bounds(last(fold))];
    expect(flat.top).toBeLessThan(up.top * 0.45);
    expect(flat.right - flat.left).toBeGreaterThan((up.right - up.left) * 1.3);
    expect(bounds(raise[0]!).top).toBe(flat.top);
  });

  it("schon das erste Bild des Aufpralls weicht zurück, denn es steht kurz still", () => {
    const middle = (image: PixelImage) => {
      const y = -13;
      const xs = Array.from({ length: 24 }, (_, i) => i - 12).filter((x) => at(image, x, y) === 255 && x > -6);
      return xs.reduce((sum, x) => sum + x, 0) / xs.length;
    };
    expect(middle(fold[0]!)).toBeGreaterThan(middle(last(raise)) + 2);
  });

  it("beim Aufrichten wird er mit jedem Bild höher, erst zuletzt federt er zurück", () => {
    const heights = raise.map((image) => bounds(image).top);
    expect(heights.slice(0, -1)).toEqual(heights.slice(0, -1).toSorted((a, b) => a - b));
    expect(heights.at(-2)).toBeGreaterThanOrEqual(heights.at(-1) ?? 0);
  });
});

describe("Hangklemme", () => {
  it("beißt von oben zu und sitzt dann im Fels, die Öse schaut heraus", () => {
    expect(bounds(bite[0]!).low).toBeGreaterThan(depth);
    expect(bounds(last(bite)).low).toBe(1);
    expect(bounds(bite[0]!).right - bounds(bite[0]!).left).toBeGreaterThan(bounds(last(bite)).right - bounds(last(bite)).left);
    expect(at(last(bite), eye.x, eye.y)).toBe(255);
    expect(-eye.y).toBeGreaterThan(depth);
  });

  it("bevor sie nachgibt, kippt sie zum Zug hin und steigt aus dem Fels", () => {
    for (const image of slip) expect(bounds(image).low).toBeGreaterThan(bounds(last(bite)).low);
  });
});

it("alle Bilder einer Liste sind gleich groß, nichts sieht nach Gefahr aus", () => {
  for (const list of [[...fold, ...raise], [...bite, ...slip], [gadgets.drawRope()]]) {
    expect(new Set(list.map(({ width, height }) => `${width}x${height}`)).size).toBe(1);
    for (const { data } of list) {
      const colors = Array.from({ length: data.length / 4 }, (_, i) => (data[i * 4] ?? 0) * 65536 + (data[i * 4 + 1] ?? 0) * 256 + (data[i * 4 + 2] ?? 0));
      expect(colors).not.toContain(DANGER);
    }
  }
});

describe("Figur", () => {
  const draw = (action: FigureAction) => art.drawPlayer("idle", { slot: 0, local: true, holds: BOAT_HOOK, action });

  it("hält das Ding nur im ersten Bild, danach steht es in der Welt, und die Hände sind leer", () => {
    const [clamp, wedge] = [LEDGE_CLAMP, DEFLECTOR_WEDGE].map((gadget) => draw({ kind: "place", gadget }));
    expect(clamp?.[0]).not.toEqual(wedge?.[0]);
    expect(clamp?.slice(1)).toEqual(wedge?.slice(1));
  });

  it("die Leine geht genau dort weiter, wo die Engine sie enden lässt", () => {
    const { x, y } = gadgets.ropeHand;
    for (const moving of [true, false]) for (const wall of [true, false]) for (const image of draw({ kind: "rope", moving, wall })) expect(at(image, x, y)).toBe(255);
  });

  it("an der Wand stützt sie sich ab, ohne Wand hängen die Beine", () => {
    const [wall, free] = [true, false].map((isWall) => {
      const image = draw({ kind: "rope", moving: false, wall: isWall })[0]!;
      return Array.from({ length: 14 }, (_, i) => i).filter((x) => Array.from({ length: 8 }, (_, up) => at(image, x, -8 + up)).some((alpha) => alpha === 255)).at(-1) ?? 0;
    });
    expect(wall).toBeGreaterThan((free ?? 0) + 2);
  });
});
