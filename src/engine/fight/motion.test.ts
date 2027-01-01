import { expect, it } from "vitest";
import { isMuted, jitterAt, paleness } from "./motion";

/** Zwei Sekunden in Bildern. */
const over = <T>(at: (seconds: number) => T) => Array.from({ length: 120 }, (_, i) => at(i / 60));

it("das Bild wackelt nach einem schweren Schlag und steht im ruhigen Bild still", () => {
  const swings = (isCalm: boolean) => over((left) => jitterAt(Math.min(left, 0.2), 3, isCalm)).map(({ x, y }) => Math.abs(x) + Math.abs(y));
  expect(Math.max(...swings(false))).toBeGreaterThan(2);
  expect(Math.max(...swings(true))).toBe(0);
});

it("nach einem Treffer flackert die Figur, im ruhigen Bild ist sie so lange gleichmäßig blass", () => {
  expect(new Set(over((seconds) => paleness(seconds + 0.01, false))).size).toBe(2);
  const calm = new Set(over((seconds) => paleness(seconds + 0.01, true)));
  expect(calm.size).toBe(1);
  expect([...calm][0]).toBeLessThan(1);
  for (const isCalm of [false, true]) expect(paleness(0, isCalm)).toBe(1);
});

it("im ruhigen Bild ist gedämpft, was aufblitzt, nur das Zeichen für die Schwachstelle nicht", () => {
  for (const kind of ["flesh", "heavy", "caught", "crust", "shatter", "chips"] as const) expect([isMuted(kind, false), isMuted(kind, true)]).toEqual([false, true]);
  expect(isMuted("weak", true)).toBe(false);
});
