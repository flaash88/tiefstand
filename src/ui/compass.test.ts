import { afterEach, expect, it, vi } from "vitest";
import { createSwing, remember } from "./compass";

const KEY = "tiefstand.kompass.1";
const storing = (quest: string) => {
  const saved = new Map([[KEY, quest]]);
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => saved.set(key, value),
    removeItem: (key: string) => saved.delete(key),
  });
  return saved;
};
const yes = () => true;
const no = () => false;
afterEach(() => vi.unstubAllGlobals());

it("folgt der gemerkten Aufgabe, solange sie läuft", () => {
  storing("direktor");
  expect(remember(1, yes, yes).picked()).toBe("direktor");
});

it("vergisst eine Aufgabe, die nicht mehr läuft", () => {
  const saved = storing("direktor");
  expect(remember(1, no, yes).picked()).toBeNull();
  expect(saved.has(KEY)).toBe(false);
});

it("lässt im Übungsraum stehen, was im echten Spiel gewählt ist", () => {
  const saved = storing("direktor");
  expect(remember(1, no, no).picked()).toBeNull();
  expect(saved.get(KEY)).toBe("direktor");
});

it("schwingt über das Ziel hinaus, und ohne Wackeln steht die Nadel sofort dort, auch mitten im Schwung", () => {
  let isCalm = false;
  const needleAt = createSwing({ isOn: () => isCalm });
  const swung = Array.from({ length: 120 }, (_, frame) => needleAt(0.5, frame * 16));
  expect(Math.max(...swung)).toBeGreaterThan(0.5);
  expect(swung.at(-1)).toBeCloseTo(0.5);
  needleAt(-0.5, 2000);
  isCalm = true;
  expect([needleAt(-0.5, 2016), needleAt(0.3, 2032)]).toEqual([-0.5, 0.3]);
});
