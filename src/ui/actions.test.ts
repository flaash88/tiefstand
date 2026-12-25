import { describe, expect, it } from "vitest";
import { MIN_PRESS_MS, createActionPresses, nearestAction, type Action } from "./actions";

function setup() {
  let time = 1000;
  const heard: Action[] = [];
  const presses = createActionPresses(() => time, (action) => heard.push(action));
  return { presses, heard, wait: (ms: number) => (time += ms) };
}

describe("Aktionen drücken", () => {
  it("hält auch den kürzesten Tipp lange genug für das nächste Bild", () => {
    const { presses, wait } = setup();
    presses.press("jump", 1);
    presses.lift(1);
    expect(presses.isDown("jump")).toBe(true);
    wait(MIN_PRESS_MS);
    expect(presses.isDown("jump")).toBe(false);
  });

  it("bleibt gedrückt, bis der letzte Finger oben ist, und meldet nur einen Druck", () => {
    const { presses, heard, wait } = setup();
    presses.press("mine", 1);
    presses.press("mine", "KeyJ");
    wait(500);
    presses.lift(1);
    expect(presses.isDown("mine")).toBe(true);
    presses.lift("KeyJ");
    expect(presses.isDown("mine")).toBe(false);
    expect(heard).toEqual(["mine"]);
  });

  it("lässt den Daumen von einem Knopf zum anderen rutschen", () => {
    const { presses, heard, wait } = setup();
    presses.press("mine", 1);
    wait(500);
    presses.press("jump", 1);
    expect(presses.isDown("mine")).toBe(false);
    expect(presses.isDown("jump")).toBe(true);
    expect(heard).toEqual(["mine", "jump"]);
  });

  it("vergisst beim App-Wechsel alles sofort", () => {
    const { presses } = setup();
    presses.press("jump", 1);
    presses.releaseAll();
    expect(presses.isDown("jump")).toBe(false);
  });
});

describe("Daumen neben dem Knopf", () => {
  const targets = [
    { action: "jump", x: 100, y: 100, radius: 39 },
    { action: "mine", x: 20, y: 100, radius: 30 },
  ] as const;

  it("trifft den nächsten Knopf, auch knapp daneben", () => {
    expect(nearestAction({ x: 100, y: 100 }, targets)).toBe("jump");
    expect(nearestAction({ x: 100, y: 155 }, targets)).toBe("jump");
    expect(nearestAction({ x: 52, y: 100 }, targets)).toBe("mine");
  });

  it("macht weit daneben nichts", () => {
    expect(nearestAction({ x: 100, y: 200 }, targets)).toBeNull();
  });
});
