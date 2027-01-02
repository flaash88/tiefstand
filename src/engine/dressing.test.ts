import { describe, expect, it } from "vitest";
import type { Outfit } from "../contracts";
import { createDressing, SOAKED_SECONDS, type Whereabouts } from "./dressing";

const NOTHING: Outfit = { head: null, chest: null, legs: null, feet: null, air: null, light: null };
const JACKET: Outfit = { ...NOTHING, chest: "jacket" };

describe("Kleidung im Bild", () => {
  it("kommt vom Kern, Platz für Platz", () => {
    expect(createDressing().of("a", { ...NOTHING, head: "cap", feet: "boots", air: "pouch" }, "dry", 0)).toEqual({ wears: { head: "cap", chest: null, legs: null, feet: "boots", light: null } });
  });

  it("zeigt auch die Laterne am Gürtel und die Tasche am Rücken, und beides wird nass", () => {
    const dressing = createDressing();
    expect(dressing.of("a", { ...NOTHING, light: "lamp" }, "dry", 0).wears).toMatchObject({ light: "lamp" });
    expect(dressing.of("a", NOTHING, "dry", 1, "sack")).toEqual({ bag: "sack" });
    expect(dressing.of("a", NOTHING, "swims", 2, "sack")).toEqual({ bag: "sack" });
    expect(dressing.of("a", NOTHING, "dry", 3, "sack")).toEqual({ bag: "sack", soaked: true });
  });

  it("ändert ohne Kleidung nichts am Bild, auch nass nicht", () => {
    const dressing = createDressing();
    expect(dressing.of("a", NOTHING, "swims", 0)).toEqual({});
    expect(dressing.of("a", NOTHING, "dry", 1)).toEqual({});
  });

  it("bleibt nach dem Auftauchen eine Weile nass", () => {
    const dressing = createDressing();
    const isSoaked = (where: Whereabouts, seconds: number) => dressing.of("a", JACKET, where, seconds).soaked === true;
    // Im Wasser malt sie sich von selbst nass.
    expect([isSoaked("dry", 0), isSoaked("swims", 5), isSoaked("dry", 5.1), isSoaked("dry", 4.9 + SOAKED_SECONDS), isSoaked("dry", 5.1 + SOAKED_SECONDS)]).toEqual([false, false, true, true, false]);
  });

  it("sagt der Tasche dasselbe wie dem Bild, im Wasser auch beim Schwimmen", () => {
    const dressing = createDressing();
    const soakedAt = (where: Whereabouts, seconds: number) => {
      dressing.of("a", JACKET, where, seconds);
      return dressing.isSoaked("a", seconds);
    };
    expect([soakedAt("dry", 0), soakedAt("swims", 5), soakedAt("under", 6), soakedAt("dry", 5.9 + SOAKED_SECONDS), soakedAt("dry", 6 + SOAKED_SECONDS)]).toEqual([false, true, true, true, false]);
  });

  it("kennt die Nässe auch ohne Kleidung, falls man sich gleich anzieht, und nur je Figur", () => {
    const dressing = createDressing();
    expect(dressing.isSoaked("a", 0)).toBe(false);
    dressing.of("a", NOTHING, "swims", 0);
    dressing.of("b", JACKET, "dry", 0);
    expect([dressing.isSoaked("a", 1), dressing.isSoaked("b", 1)]).toEqual([true, false]);
  });

  it("bleibt am Meeresboden nass, egal wie lange man dort steht", () => {
    const dressing = createDressing();
    const under = [0, 5, 60].map((seconds) => dressing.of("a", JACKET, "under", seconds).soaked);
    expect([...under, dressing.of("a", JACKET, "dry", 61).soaked]).toEqual([true, true, true, true]);
  });

  it("gilt je Figur, und wer sich im Trockenen umzieht, bleibt nass", () => {
    const dressing = createDressing();
    dressing.of("a", JACKET, "swims", 0);
    expect(dressing.of("b", JACKET, "dry", 1).soaked).toBeUndefined();
    expect(dressing.of("a", { ...JACKET, head: "cap" }, "dry", 1)).toEqual({ wears: { head: "cap", chest: "jacket", legs: null, feet: null, light: null }, soaked: true });
  });

  it("meldet nur dann etwas Neues, wenn sich etwas ändert", () => {
    const dressing = createDressing();
    const first = dressing.of("a", JACKET, "dry", 0).wears;
    expect(dressing.of("a", { ...JACKET }, "dry", 1).wears).toBe(first);
    expect(dressing.of("a", { ...JACKET, legs: "trousers" }, "dry", 2).wears).not.toBe(first);
    expect(dressing.of("a", { ...JACKET, light: "lamp" }, "dry", 3).wears).toMatchObject({ light: "lamp" });
  });
});
