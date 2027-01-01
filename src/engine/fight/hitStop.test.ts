import { describe, expect, it } from "vitest";
import { loadWorld } from "../content";
import { createHitStops, type Hit } from "./hitStop";

const { items } = loadWorld();
/** In Bildern bei 60 Bildern pro Sekunde. */
const framesOf = (hit: Partial<Hit> & Pick<Hit, "weapon">) => createHitStops(items, "a").of({ player: "a", heavy: false, isLast: false, ...hit }, 1) * 60;

describe("So lange hält ein Treffer das Bild an", () => {
  it("der Haken so kurz wie immer, leicht und schwer", () => {
    for (const heavy of [false, true]) expect(framesOf({ weapon: "boat-hook", heavy })).toBeCloseTo(3);
    expect(framesOf({ weapon: "harpoon" })).toBeCloseTo(3);
  });

  it("der Hammer mehr als doppelt so lange, auch der Gegenschlag mit dem Ruderblatt", () => {
    for (const hit of [{ weapon: "salt-hammer" }, { weapon: "salt-hammer", heavy: true }, { weapon: "oar-blade", heavy: true }]) {
      expect(framesOf(hit)).toBeGreaterThanOrEqual(7);
      expect(framesOf(hit)).toBeLessThanOrEqual(8);
    }
    expect(framesOf({ weapon: "oar-blade" })).toBeCloseTo(3);
  });

  it("der Schlusstreffer am längsten, mit dem Hammer noch etwas länger", () => {
    const [hook, hammer] = ["boat-hook", "salt-hammer"].map((weapon) => framesOf({ weapon, isLast: true })) as [number, number];
    expect(hook).toBeGreaterThanOrEqual(10);
    expect(hammer).toBeGreaterThan(hook);
    expect(hammer).toBeLessThanOrEqual(12 + 1e-9);
  });

  it("prallt er ab, steckt keine Wucht dahinter", () => {
    expect(framesOf({ weapon: "salt-hammer", heavy: true, glanced: true })).toBeCloseTo(3);
  });
});

describe("Ein Schlag", () => {
  const hit: Hit = { player: "a", weapon: "salt-hammer", heavy: true, isLast: false };

  it("hält nur einmal an, egal wie viele er nacheinander trifft", () => {
    const stops = createHitStops(items, "a");
    expect(stops.of(hit, 1)).toBeGreaterThan(0);
    expect(stops.of(hit, 4)).toBe(0);
    stops.swung("a", hit.weapon);
    expect(stops.of(hit, 60)).toBeGreaterThan(0);
  });

  it("holt nur nach, was fehlt, wenn der zweite davon der letzte war", () => {
    const last = createHitStops(items, "a").of({ ...hit, isLast: true }, 1);
    const stops = createHitStops(items, "a");
    const first = stops.of(hit, 1);
    expect(first + stops.of({ ...hit, isLast: true }, 4)).toBeCloseTo(last);
  });

  it("gilt im selben Schritt ganz, denn dort zählt der längste Stillstand und nicht die Summe", () => {
    const last = createHitStops(items, "a").of({ ...hit, isLast: true }, 1);
    const stops = createHitStops(items, "a");
    stops.of(hit, 1);
    expect(stops.of({ ...hit, isLast: true }, 1)).toBeCloseTo(last);
  });

  it("nimmt der Harpune nichts weg, die noch fliegt", () => {
    const stops = createHitStops(items, "a");
    stops.swung("a", "harpoon");
    stops.swung("a", "boat-hook");
    expect(stops.of({ ...hit, weapon: "boat-hook" }, 1)).toBeGreaterThan(0);
    expect(stops.of({ ...hit, weapon: "harpoon", heavy: false }, 20)).toBeGreaterThan(0);
  });

  it("eines anderen hält das eigene Bild nicht an", () => {
    const stops = createHitStops(items, "a");
    expect(stops.of({ ...hit, player: "b" }, 1)).toBe(0);
    expect(stops.of(hit, 1)).toBeGreaterThan(0);
    stops.swung("b", hit.weapon);
    expect(stops.of(hit, 4)).toBe(0);
  });
});
