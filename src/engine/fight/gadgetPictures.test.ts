import { expect, it } from "vitest";
import { TILE_SIZE, type PixelImage } from "../../contracts";
import { drawClamp, drawWedge } from "./gadgetPictures";

const outline = ({ width, height, data }: PixelImage) => Array.from({ length: height }, (_, y) => Array.from({ length: width }, (__, x) => ((data[(y * width + x) * 4 + 3] ?? 0) > 0 ? "#" : ".")).join(""));
const mirrored = (rows: readonly string[]) => rows.map((row) => [...row].toReversed().join(""));

it("der aufrechte Keil füllt sein Feld und sieht von beiden Seiten gleich aus", () => {
  const wedge = drawWedge("upright");
  expect(wedge.width).toBe(TILE_SIZE);
  expect(wedge.height).toBeLessThanOrEqual(TILE_SIZE);
  expect(outline(wedge)).toEqual(mirrored(outline(wedge)));
});

it("umgeklappt liegt er flach, dazwischen richtet er sich sichtbar auf", () => {
  const [flat, half, upright] = [drawWedge("flat"), drawWedge("half"), drawWedge("upright")].map(({ height }) => height);
  expect(flat).toBeLessThan(6);
  expect(half).toBeGreaterThan(flat ?? 0);
  expect(upright).toBeGreaterThan(2 * (half ?? 0));
});

it("jede Zeile ist gleich lang und nichts davon ist leer", () => {
  for (const image of [drawWedge("upright"), drawWedge("half"), drawWedge("flat"), drawClamp()]) {
    expect(image.data).toHaveLength(image.width * image.height * 4);
    for (const row of outline(image)) expect(row).toContain("#");
  }
});
