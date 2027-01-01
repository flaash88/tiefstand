import { describe, expect, it } from "vitest";
import { CAVE_HEIGHT, CAVE_WIDTH, paintCave } from "./cave";

describe("Entwurf M39: Kalkhöhlen", () => {
  it.each(["wet", "dry"] as const)("zeigen die Adern blau statt rosa, im Dunkeln schwächer als im Licht und heller als den Fels daneben (%s)", (tide) => {
    const { lit, dark } = paintCave(tide);
    const [bright, dim] = [lit.toImage(), dark.toImage()];
    expect([bright.width, bright.height]).toEqual([CAVE_WIDTH, CAVE_HEIGHT]);
    const mean = ({ data }: typeof dim, left: number, top: number) => {
      const sum = [0, 0, 0];
      for (let y = top; y < top + 12; y++) for (let x = left; x < left + 12; x++) for (const channel of [0, 1, 2]) sum[channel] = (sum[channel] ?? 0) + (data[(y * CAVE_WIDTH + x) * 4 + channel] ?? 0) / 144;
      const [red = 0, green = 0, blue = 0] = sum;
      return { red, blue, all: red + green + blue };
    };
    // Eine Ader rechts oben, daneben fester Fels.
    const [vein, rock, shown] = [mean(dim, 500, 108), mean(dim, 590, 108), mean(bright, 500, 108)];
    expect(vein.all).toBeGreaterThan(rock.all * 1.3);
    expect(vein.all).toBeLessThan(shown.all * 0.8);
    for (const { red, blue } of [vein, shown]) expect(blue).toBeGreaterThan(red * 1.25);
  });
});
