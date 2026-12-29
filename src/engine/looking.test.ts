import { describe, expect, it } from "vitest";
import { createPointerWatch, isWalkingBackward } from "./looking";

describe("Hat sich die Maus bewegt?", () => {
  it("meldet jede neue Stelle genau einem Rechenschritt, auch wenn erst später einer fällig ist", () => {
    const watch = createPointerWatch();
    watch.see({ x: 5, y: 5 });
    watch.see({ x: 5, y: 5 });
    expect([watch.take(), watch.take()]).toEqual([true, false]);
    watch.see({ x: 5, y: 5 });
    expect(watch.take()).toBe(false);
    watch.see({ x: 6, y: 5 });
    expect(watch.take()).toBe(true);
  });

  it("bleibt still, wenn ein Fenster über der ruhenden Maus auf- und zugeht", () => {
    const watch = createPointerWatch();
    watch.see({ x: 5, y: 5 });
    watch.take();
    watch.see(null);
    watch.see({ x: 5, y: 5 });
    expect(watch.take()).toBe(false);
  });
});

describe("Rückwärts gehen", () => {
  const walking = { pose: "run", facing: "right", velocity: { x: -6, y: 0 }, control: { lastInput: { moveX: -1 } } } as const;
  it("wer woandershin schaut, als die Beine gehen", () => {
    expect(isWalkingBackward(walking)).toBe(true);
    expect(isWalkingBackward({ ...walking, facing: "left" })).toBe(false);
    expect(isWalkingBackward({ ...walking, pose: "jump" })).toBe(false);
  });

  it("nicht, wer am Meeresgrund noch ausgleitet oder zu einem Gespräch hingeht", () => {
    expect(isWalkingBackward({ ...walking, control: { lastInput: { moveX: 1 } } })).toBe(false);
    expect(isWalkingBackward({ ...walking, facing: "left", control: { lastInput: { moveX: 1 } } })).toBe(false);
  });
});
