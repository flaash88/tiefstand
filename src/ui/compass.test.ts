import { afterEach, expect, it, vi } from "vitest";
import { remember } from "./compass";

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
