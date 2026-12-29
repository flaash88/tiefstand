import { describe, expect, it } from "vitest";
import { harborView } from "./harbor";

const HOUSE = 56;
const SHORE = 11;

describe("Bild am Startbildschirm", () => {
  it.each([
    [1366, 768, 1],
    [1920, 1080, 1],
    [1536, 864, 1.25],
    [3440, 1440, 1],
    [3840, 2160, 1],
    [1280, 600, 1],
    [1366, 625, 1],
    [2560, 945, 1],
  ])("füllt %i × %i bei Dichte %f mit ganzen Bildpunkten", (width, height, density) => {
    const view = harborView(width, height, density, HOUSE, SHORE);
    expect(view.pixel * density).toBeCloseTo(Math.round(view.pixel * density), 9);
    expect(view.width * view.pixel).toBeGreaterThanOrEqual(width - 1e-6);
    expect(view.height * view.pixel).toBeGreaterThanOrEqual(height - 1e-6);
    // Weiter reichen Himmel und Ferne nicht, danach käme eine Naht.
    expect(view.width).toBeLessThanOrEqual(54 * 16);
    expect(view.height).toBeLessThanOrEqual(25 * 16);
    // Das Haus steht ganz im Bild, rechts von den Spielständen, und darunter ist Wasser zu sehen.
    expect((HOUSE - 5) * 16 - view.x).toBeGreaterThan(view.width / 2);
    expect((HOUSE + 5) * 16).toBeLessThan(view.x + view.width);
    expect(view.y).toBeLessThan(0);
    expect(view.y + view.height).toBeGreaterThan((SHORE + 3) * 16);
  });
});
