import { describe, expect, it } from "vitest";
import { lyingAt } from "./sleeper";

const objects = [{ id: "bett", kind: "bed", x: 53, y: 7 }] as const;
const player = { position: { x: 55, y: 8 } };

describe("Wo eine schlafende Figur liegt", () => {
  it("im Bett, mit dem Kopf auf dem Kissen, egal wo sie davor stand", () => {
    const lying = lyingAt(objects, { ...player, sleep: { in: "bett", isBed: true, seconds: 0 } });
    expect(lying?.x).toBeCloseTo(53 + 28 / 16, 1);
    expect(lying?.y).toBeLessThan(8 - 0.5);
  });

  it("am Rastplatz auf dem Boden, dort, wo sie saß", () => {
    const lying = lyingAt(objects, { ...player, sleep: { in: "camp-1", isBed: false, seconds: 0 } });
    expect(lying?.x).toBeCloseTo(55.9, 1);
    expect(lying?.y).toBeGreaterThan(8 - 0.5);
    expect(lying?.floor).toBe(8);
  });

  it("nirgends, solange sie auf ist", () => {
    expect(lyingAt(objects, player)).toBeNull();
    expect(lyingAt(objects, { ...player, sleep: null })).toBeNull();
  });
});
