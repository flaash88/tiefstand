import { expect, it } from "vitest";
import { fallAt, visibleFrom } from "./falling";

it("rieselt erst, fällt dann immer schneller und ist genau am Ende unten", () => {
  expect(fallAt(1, 1)).toEqual({ share: 0, warning: 0 });
  expect(fallAt(0.8, 1).share).toBe(0);
  const [early, late] = [fallAt(0.4, 1).share, fallAt(0.2, 1).share];
  expect(early).toBeGreaterThan(0);
  expect(late - early).toBeGreaterThan(early);
  expect(fallAt(0, 1)).toEqual({ share: 1, warning: 1 });
});

it("warnt am Boden früh und immer deutlicher", () => {
  expect(fallAt(0.8, 1).warning).toBeGreaterThan(0.3);
  expect(fallAt(0.3, 1).warning).toBeGreaterThan(fallAt(0.8, 1).warning);
});

it("zeigt von einer Säule nur, was schon aus der Decke gekommen ist", () => {
  expect(visibleFrom(100, 0)).toBe(100);
  expect(visibleFrom(100, 0.25)).toBe(75);
  expect(visibleFrom(100, 1)).toBe(0);
});
