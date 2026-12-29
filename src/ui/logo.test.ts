import { describe, expect, it } from "vitest";
import { drawLogo } from "./logo";

/** Bildpunkte in Blaugrün, also der Teil des Namens unter Wasser. */
const wet = ({ data }: ReturnType<typeof drawLogo>) => {
  let count = 0;
  for (let i = 0; i < data.length; i += 4) if ((data[i + 3] ?? 0) > 0 && (data[i + 2] ?? 0) > (data[i] ?? 0) + 40) count++;
  return count;
};

describe("Schriftzug", () => {
  it("behält seine Größe, während das Wasser darin sinkt", () => {
    const [high, low] = [drawLogo(0), drawLogo(1)];
    expect([low.width, low.height]).toEqual([high.width, high.height]);
    expect(wet(low)).toBeGreaterThan(0);
    expect(wet(low)).toBeLessThan(wet(high) / 2);
  });

  it("ist immer gleich gemalt", () => {
    expect(drawLogo(0.4).data).toEqual(drawLogo(0.4).data);
  });
});
