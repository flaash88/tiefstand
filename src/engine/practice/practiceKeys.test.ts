import { describe, expect, it } from "vitest";
import { createDodgeKey } from "./practiceKeys";

function setup() {
  let now = 0;
  const key = createDodgeKey(() => now);
  return { key, wait: (ms: number) => (now += ms) };
}

describe("Ausweichen mit Tasten", () => {
  it("gilt, solange Umschalt gedrückt ist, und mindestens kurz", () => {
    const { key, wait } = setup();
    key.down("ShiftLeft");
    expect(key.isDown()).toBe(true);
    key.up("ShiftLeft");
    expect(key.isDown()).toBe(true);
    wait(100);
    expect(key.isDown()).toBe(false);
  });

  it("gilt bei zweimal kurz in dieselbe Richtung", () => {
    const { key, wait } = setup();
    const tap = (code: string) => {
      key.down(code);
      wait(60);
      key.up(code);
      wait(60);
    };
    tap("KeyD");
    key.down("KeyD");
    expect(key.isDown()).toBe(true);
    wait(100);
    key.up("KeyD");
    expect(key.isDown()).toBe(false);
  });

  it("nicht bei verschiedenen Richtungen, zu langsam oder nach langem Laufen", () => {
    for (const [first, held, pause, second] of [["KeyD", 60, 60, "KeyA"], ["KeyD", 60, 400, "KeyD"], ["KeyD", 900, 60, "KeyD"]] as const) {
      const { key, wait } = setup();
      key.down(first);
      wait(held);
      key.up(first);
      wait(pause);
      key.down(second);
      expect(key.isDown()).toBe(false);
    }
  });
});
