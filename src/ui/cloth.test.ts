import { describe, expect, it } from "vitest";
import type { PixelImage } from "../contracts";
import { drawItem } from "../art/icons";
import { contrast, luminance } from "../art/landscape/testScene";
import { loadWorld } from "../engine/content";
import { COLUMNS, dotFor, drawCloth, drawWood, FIGURE, heightOf, pocketAt, rowsFor, widthOf, POCKET } from "./cloth";

const SLOTS = 24;
/** So viel heller oder dunkler muss sein, was sich abhebt. Wie bei der Kante, auf der man steht. */
const CLEAR = 3;

const at = ({ width, height, data }: PixelImage, x: number, y: number) => {
  const from = (y * width + x) * 4;
  return x < 0 || y < 0 || x >= width || y >= height || (data[from + 3] ?? 0) < 128 ? null : luminance([data[from] ?? 0, data[from + 1] ?? 0, data[from + 2] ?? 0]);
};
const AROUND = [-1, 0, 1].flatMap((x) => [-1, 0, 1].map((y) => [x, y] as const));
const BESIDE = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

/** Der Umriss eines Dings: je Randpunkt, wie stark er oder der Punkt gleich daneben sich vom Fach abhebt, das Schwächste zuerst. */
function outline(image: PixelImage, ground: number): readonly number[] {
  const rim: number[] = [];
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
      if (at(image, x, y) === null || BESIDE.every(([dx, dy]) => at(image, x + dx, y + dy) !== null)) continue;
      rim.push(Math.max(...AROUND.flatMap(([dx, dy]) => at(image, x + dx, y + dy) ?? []).map((light) => contrast(light, ground))));
    }
  }
  return rim.toSorted((a, b) => a - b);
}

describe("Fächer im Segeltuch und in der Truhe", () => {
  const { items } = loadWorld();
  const grounds = { Tuch: drawCloth(SLOTS, true), Holz: drawWood(SLOTS) };
  it.each(Object.entries(grounds))("%s: Jedes Ding hebt sich klar vom Fach ab", (name, image) => {
    const { x, y } = pocketAt(0, name === "Tuch" ? FIGURE : 0);
    const ground = at(image, x + POCKET / 2, y + POCKET / 2) ?? 1;
    const weak = items.flatMap((item) => {
      const rim = outline(drawItem(item), ground);
      const middle = rim[Math.floor(rim.length / 2)] ?? 0;
      return middle < CLEAR || rim.filter((value) => value >= CLEAR).length < rim.length * 0.6 ? [`${item.id} ${middle.toFixed(1)}`] : [];
    });
    expect(weak).toEqual([]);
  });
  it("sind selbst klar vom Tuch zu unterscheiden", () => {
    const { x, y } = pocketAt(0, FIGURE);
    const cloth = at(grounds.Tuch, x - 2, y + 8) ?? 0;
    expect(contrast(cloth, at(grounds.Tuch, x + 9, y + 9) ?? 0)).toBeGreaterThan(CLEAR);
  });
});

describe("Größe des Tuchs", () => {
  const top = (width: number, height: number, zoom = 1, density = 1) => {
    const [columns, rows] = [widthOf(FIGURE), heightOf(rowsFor(SLOTS))];
    const dot = dotFor(columns, rows, { width, height, density, zoom }) / density;
    return { dot, top: height - 70 * zoom - rows * dot, width: columns * dot };
  };
  it("hat für jede Reihe acht Fächer", () => {
    expect([rowsFor(24), rowsFor(32), rowsFor(33), COLUMNS]).toEqual([3, 4, 5, 8]);
  });
  it.each([[1280, 800], [1366, 768], [1920, 1080], [2560, 1440], [3440, 1440]])("lässt bei %i × %i die Mitte frei, dort steht die Figur", (width, height) => {
    const roll = top(width, height);
    // Ein Feld ist höchstens ein Sechzehntel der Höhe, die Figur knapp zwei Felder hoch.
    expect(roll.top).toBeGreaterThanOrEqual(height / 2 + 40);
    expect(roll.width).toBeLessThan(width);
  });
  it("bleibt auf ganzen Bildpunkten und groß genug zum Treffen", () => {
    for (const density of [1, 1.25, 1.5, 2]) {
      const { dot } = top(1280, 720, 1, density);
      expect(Number.isInteger(dot * density)).toBe(true);
      expect(dot * POCKET).toBeGreaterThanOrEqual(44);
    }
  });
});
