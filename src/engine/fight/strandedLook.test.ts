import { describe, expect, it } from "vitest";
import type { SpeciesDef, StrandedState } from "../../contracts";
import { stranded, testCombat, testSpecies } from "../../core/testCombat";
import { frameAt, keyOf, likelyLooks, lookOf } from "./strandedLook";

const calm = { isMoving: false, isClinging: false, sinceHit: Infinity, sinceBroken: Infinity };
const crab = (change: Partial<StrandedState> = {}) => stranded("crab", 0, 0, change);
const defOf = (id: string): SpeciesDef => testSpecies.find((def) => def.id === id) ?? testSpecies[0]!;

describe("Wie ein Gestrandeter aussieht", () => {
  it("zeigt Kruste, Haarrisse, Nässe und dass sie gleich wiederkommt", () => {
    expect(lookOf(crab(), calm)).toMatchObject({ crust: "whole", wet: false, hurt: false });
    expect(lookOf(crab({ crust: { hits: 1, brokenSeconds: 0 } }), calm).crust).toBe("cracked");
    expect(lookOf(crab({ crust: { hits: 1, brokenSeconds: 7 } }), calm).crust).toBe("none");
    expect(lookOf(crab({ crust: { hits: 1, brokenSeconds: 1 } }), calm).crust).toBe("fading");
    expect(lookOf(crab({ wetSeconds: 14 }), calm)).toMatchObject({ crust: "none", wet: true });
    expect(lookOf(crab({ wetSeconds: 1 }), calm)).toMatchObject({ crust: "fading", wet: true });
    expect(lookOf(stranded("star", 0, 0), calm).crust).toBe("none");
  });

  it("beim Brechen sieht man erst die Risse im Stehen, dann fällt er", () => {
    const broken = crab({ crust: { hits: 1, brokenSeconds: 8 }, action: { phase: "down", elapsedSeconds: 0, target: null } });
    expect(lookOf(broken, { ...calm, sinceHit: 0, sinceBroken: 0 })).toMatchObject({ phase: "idle", crust: "cracked", hurt: false });
    expect(lookOf(broken, { ...calm, sinceHit: 0.12, sinceBroken: 0.12 })).toMatchObject({ phase: "down", crust: "none", hurt: true });
  });

  it("läuft nur, wenn er ruhig ist, und Gerettete sehen immer gleich aus", () => {
    expect(lookOf(crab(), { ...calm, isMoving: true }).moving).toBe(true);
    expect(lookOf(crab({ action: { phase: "open", elapsedSeconds: 0, target: null } }), { ...calm, isMoving: true }).moving).toBe(false);
    const saved = lookOf(crab({ isRescued: true, wetSeconds: 3 }), calm);
    expect(keyOf("crab", saved)).toBe(keyOf("crab", lookOf(crab({ isRescued: true }), calm)));
  });
});

describe("Welches Bild gerade dran ist", () => {
  const at = (phase: StrandedState["action"]["phase"], elapsedSeconds: number, way = 0, species = "crab") =>
    frameAt(lookOf(stranded(species, 0, 0, { action: { phase, elapsedSeconds, target: null } }), { ...calm, isMoving: way > 0 }), defOf(species), { elapsedSeconds, way, seconds: 10 }, 8);

  it("Ankündigung, Angriff und Offenstehen laufen genau einmal durch", () => {
    expect(at("announce", 0)).toBe(0);
    expect(at("announce", 0.26)).toBe(4);
    expect(at("announce", 0.499)).toBe(7);
    expect(at("announce", 0.6)).toBe(7);
    expect(at("attack", 0.1)).toBe(4);
    expect(at("open", 0.69)).toBe(7);
  });

  it("ein Durchgang der Gehbilder ist ein Feld Weg, eine Umdrehung beim Rollen sind vier", () => {
    expect(at("idle", 0, 0.5)).toBe(4);
    expect(at("idle", 0, 1.13)).toBe(1);
    expect(at("attack", 1.5, 2, "urchin")).toBe(4);
  });

  it("geht er rückwärts, laufen die Gehbilder rückwärts", () => {
    const look = lookOf(crab(), { ...calm, isMoving: true });
    const frames = [0, -0.13, -0.26, -1].map((way) => frameAt(look, defOf("crab"), { elapsedSeconds: 0, way, seconds: 0 }, 8));
    expect(frames).toEqual([0, 6, 5, 0]);
  });
});

describe("Vorher malen", () => {
  it("kennt jeden Zustand genau einmal, auch den ersten Treffer", () => {
    for (const def of testSpecies) {
      const keys = likelyLooks(def).map((look) => keyOf(def.id, look));
      expect(new Set(keys).size).toBe(keys.length);
      const first = stranded(def.id, 0, 0);
      for (const facts of [calm, { ...calm, sinceHit: 0 }, { ...calm, isMoving: true }]) {
        expect(keys).toContain(keyOf(def.id, lookOf(first, { ...facts, isClinging: def.behavior === "cling" })));
      }
    }
    expect(testCombat.crust.wetSeconds).toBeGreaterThan(2);
  });
});
