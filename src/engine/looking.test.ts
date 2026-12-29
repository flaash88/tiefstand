import { describe, expect, it } from "vitest";
import { createGazes, createPointerWatch, isMovingBackward } from "./looking";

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
    expect(isMovingBackward(walking)).toBe(true);
    expect(isMovingBackward({ ...walking, facing: "left" })).toBe(false);
    expect(isMovingBackward({ ...walking, pose: "climb" })).toBe(false);
  });

  it("auch an einer Wand, solange man die Taste hält", () => {
    for (const pose of ["run", "jump", "fall"] as const) {
      expect(isMovingBackward({ ...walking, pose, velocity: { x: 0, y: 0 } })).toBe(true);
      expect(isMovingBackward({ ...walking, pose, velocity: { x: 0, y: 0 }, control: { lastInput: { moveX: 1 } } })).toBe(false);
      expect(isMovingBackward({ ...walking, pose, velocity: { x: 2, y: 0 } })).toBe(false);
    }
  });

  it("auch in der Luft, dort zählt der Flug mehr als die Taste", () => {
    for (const pose of ["jump", "fall"] as const) {
      expect(isMovingBackward({ ...walking, pose })).toBe(true);
      expect(isMovingBackward({ ...walking, pose, control: { lastInput: { moveX: 0 } } })).toBe(true);
      expect(isMovingBackward({ ...walking, pose, velocity: { x: 6, y: 0 } })).toBe(false);
      expect(isMovingBackward({ ...walking, pose, velocity: { x: -0.2, y: 0 }, control: { lastInput: { moveX: 0 } } })).toBe(false);
    }
  });

  it("nicht, wer am Meeresgrund noch ausgleitet oder zu einem Gespräch hingeht", () => {
    expect(isMovingBackward({ ...walking, control: { lastInput: { moveX: 1 } } })).toBe(false);
    expect(isMovingBackward({ ...walking, facing: "left", control: { lastInput: { moveX: 1 } } })).toBe(false);
  });
});

describe("Blick beim Schwimmen", () => {
  const head = { x: 10, y: 10 };
  const look = (angle: number, far = 5) => ({ x: 10 + Math.cos((angle * Math.PI) / 180) * far, y: 10 + Math.sin((angle * Math.PI) / 180) * far });

  it("geht in acht Richtungen, gemeint ist das Bild vor dem Spiegeln", () => {
    const seen = (facing: "left" | "right") => [0, 45, 90, 135, 180, 225, 270, 315].map((angle) => createGazes().of("a", head, look(angle), facing));
    expect(seen("right")).toEqual(["front", "front-down", "down", "back-down", "back", "back-up", "up", "front-up"]);
    expect(seen("left")).toEqual(["back", "back-down", "down", "front-down", "front", "front-up", "up", "back-up"]);
  });

  it("zappelt an der Grenze zwischen zwei Richtungen nicht", () => {
    const gazes = createGazes();
    const at = (angle: number) => gazes.of("a", head, look(angle), "right");
    expect([20, 25, 20, 27, 24].map(at)).toEqual(Array(5).fill("front"));
    expect([35, 20, 18].map(at)).toEqual(Array(3).fill("front-down"));
    expect(at(8)).toBe("front");
    expect(at(-40)).toBe("front-up");
  });

  it("bleibt, wenn die Maus auf dem Kopf steht, und dreht sich mit, wenn sie wendet", () => {
    const gazes = createGazes();
    expect(gazes.of("a", head, look(180), "right")).toBe("back");
    expect(gazes.of("a", head, look(0, 0.3), "right")).toBe("back");
    expect(gazes.of("a", head, look(180), "left")).toBe("front");
    expect(gazes.of("b", head, look(0, 0.3), "right")).toBeUndefined();
  });

  it("schaut geradeaus, wenn niemand zielt", () => {
    const gazes = createGazes();
    gazes.of("a", head, look(90), "right");
    expect(gazes.of("a", head, null, "right")).toBeUndefined();
    expect(gazes.of("a", head, look(0, 0.3), "right")).toBeUndefined();
  });
});
