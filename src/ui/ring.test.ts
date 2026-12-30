import { describe, expect, it } from "vitest";
import { drawRing, RING_STEPS, ringStep } from "./ring";

const ON = [255, 255, 255] as const;
const OFF = [10, 10, 10] as const;
const lit = ({ data, width }: ReturnType<typeof drawRing>) => {
  const found: { x: number; y: number }[] = [];
  for (let at = 0; at < data.length; at += 4) if (data[at] === 255) found.push({ x: (at / 4) % width, y: Math.floor(at / 4 / width) });
  return found;
};

describe("Ring", () => {
  it("ist am Anfang voll und geht erst am Ende ganz aus", () => {
    expect(ringStep(300, 300)).toBe(RING_STEPS);
    expect(ringStep(0.01, 300)).toBe(1);
    expect(ringStep(0, 300)).toBe(0);
    expect(ringStep(400, 300)).toBe(RING_STEPS);
    expect(ringStep(5, 0)).toBe(0);
  });

  it("läuft im Uhrzeigersinn ab: Zur Hälfte leuchtet nur noch links", () => {
    const { width } = drawRing(0, ON, OFF);
    expect(lit(drawRing(RING_STEPS, ON, OFF))).toHaveLength(RING_STEPS);
    expect(lit(drawRing(RING_STEPS / 2, ON, OFF)).every(({ x }) => x < width / 2)).toBe(true);
  });
});
