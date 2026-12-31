import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemory, readMemories, type Memories } from "./memory";

const EMPTY: Memories = { owned: [], items: [], recipes: [], pinned: null, talks: {}, found: {} };

describe("Gedächtnis der Oberfläche", () => {
  const stored = new Map<string, string>();
  beforeEach(() => {
    stored.clear();
    vi.stubGlobal("localStorage", { getItem: (key: string) => stored.get(key) ?? null, setItem: (key: string, value: string) => stored.set(key, value) });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("weiß nach dem Neuladen noch alles", () => {
    createMemory({ mapId: "riff", seed: 7, tick: 9 }, 2, () => EMPTY).change({ pinned: "leiter", talks: { veit: [[3, "hallo"], [5, "frage", "lange"]] } });
    expect(createMemory({ mapId: "riff", seed: 7, tick: 9 }, 2, () => EMPTY).now()).toMatchObject({ ...EMPTY, pinned: "leiter", talks: { veit: [[3, "hallo"], [5, "frage", "lange"]] } });
  });

  it("merkt sich, wo man etwas gefunden hat, und liest auch Stände von früher", () => {
    createMemory({ mapId: "riff", seed: 7, tick: 9 }, 1, () => EMPTY).change({ found: { kalk: [12.5, 30] } });
    expect(createMemory({ mapId: "riff", seed: 7, tick: 9 }, 1, () => EMPTY).now().found).toEqual({ kalk: [12.5, 30] });
    const { found: _, ...before } = EMPTY;
    expect(readMemories(JSON.stringify({ seed: 7, at: 0, ...before }), { seed: 7, tick: 9 })?.found).toEqual({});
  });

  it("beginnt in einem neuen Spiel auf demselben Platz von vorn", () => {
    createMemory({ mapId: "riff", seed: 7, tick: 9 }, 1, () => EMPTY).change({ pinned: "leiter" });
    expect(createMemory({ mapId: "riff", seed: 8, tick: 9 }, 1, () => EMPTY).now().pinned).toBeNull();
  });

  it("vergisst nach der Rückkehr zu einer Sicherung, was danach gesagt wurde", () => {
    const talks = { veit: [[3, "hallo"], [50, "frage", "lange"]], brett: [[60, "zug", "bauer"]] } as const;
    createMemory({ mapId: "riff", seed: 7, tick: 70 }, 1, () => EMPTY).change({ items: ["kalk"], talks });
    expect(createMemory({ mapId: "riff", seed: 7, tick: 49 }, 1, () => EMPTY).now()).toMatchObject({ items: ["kalk"], talks: { veit: [[3, "hallo"]] } });
  });

  it("mischt nichts, wenn man zwischen zwei Sicherungen springt", () => {
    const at = (tick: number) => createMemory({ mapId: "riff", seed: 7, tick }, 1, () => EMPTY);
    const early = at(10);
    early.change({ talks: { veit: [[8, "hallo"]] } });
    early.change({ talks: { veit: [[8, "hallo"]], brett: [[70, "zug", "bauer"]] } });
    early.saved(90);
    // Zurück, anders geantwortet, und dann doch der spätere Stand von vorhin.
    const again = at(60);
    again.change({ talks: { ...again.now().talks, brett: [[64, "zug", "springer"]] } });
    again.saved(100);
    expect(at(90).now().talks).toEqual({ veit: [[8, "hallo"]] });
  });

  it("vergisst, was nach dem letzten Speichern gesagt wurde, wenn genau dieser Stand geladen wird", () => {
    const at = (tick: number) => createMemory({ mapId: "riff", seed: 7, tick }, 1, () => EMPTY);
    const before = at(900);
    before.change({ talks: { brett: [[950, "zug", "nein"]] } });
    before.saved(972);
    before.change({ talks: { brett: [[950, "zug", "nein"], [1067, "zug", "springer"]] } });
    const again = at(972);
    expect(again.now().talks).toEqual({ brett: [[950, "zug", "nein"]] });
    // Der verworfene Verlauf kann noch als Datei kommen. Was seither gesagt wurde, gehört nicht zu ihm.
    again.change({ talks: { ...again.now().talks, veit: [[1000, "hallo"]] } });
    again.saved(1100);
    expect(at(1070).now().talks).toEqual({ brett: [[950, "zug", "nein"]] });
  });

  it("behält beim normalen Weiterspielen alles, auch nach einer Rückkehr", () => {
    const at = (tick: number) => createMemory({ mapId: "riff", seed: 7, tick }, 1, () => EMPTY);
    at(90);
    const back = at(60);
    back.change({ talks: { veit: [[75, "hallo"]] } });
    back.saved(80);
    expect(at(80).now().talks).toEqual({ veit: [[75, "hallo"]] });
    expect(at(80).now().talks).toEqual({ veit: [[75, "hallo"]] });
  });

  it("hält gleich fest, womit ein alter Stand beginnt", () => {
    createMemory({ mapId: "riff", seed: 7, tick: 9 }, 1, () => ({ ...EMPTY, owned: ["holz"] }));
    expect(createMemory({ mapId: "riff", seed: 7, tick: 9 }, 1, () => EMPTY).now().owned).toEqual(["holz"]);
  });

  it("lässt den echten Platz auf der Testkarte in Ruhe", () => {
    createMemory({ mapId: "riff", seed: 7, tick: 9 }, 1, () => EMPTY).change({ pinned: "leiter" });
    const trial = createMemory({ mapId: "riff", seed: 8, tick: 0 }, 1, () => EMPTY, () => null);
    trial.change({ pinned: "steg" });
    expect(trial.now().pinned).toBe("steg");
    expect(createMemory({ mapId: "riff", seed: 7, tick: 9 }, 1, () => EMPTY).now().pinned).toBe("leiter");
  });

  it("trennt Plätze und Karten", () => {
    createMemory({ mapId: "riff", seed: 7, tick: 9 }, 1, () => EMPTY).change({ pinned: "leiter" });
    createMemory({ mapId: "raum", seed: 9, tick: 9 }, 1, () => EMPTY).change({ pinned: "steg" });
    expect(createMemory({ mapId: "riff", seed: 7, tick: 9 }, 3, () => EMPTY).now().pinned).toBeNull();
    expect(createMemory({ mapId: "riff", seed: 7, tick: 9 }, 1, () => EMPTY).now().pinned).toBe("leiter");
  });

  it("nimmt nichts Unbrauchbares und kommt ohne Speicher aus", () => {
    for (const text of [null, "", "{", "3", '{"seed":7}', JSON.stringify({ seed: 7, ...EMPTY, talks: { veit: [[1]] } }), JSON.stringify({ seed: 7, ...EMPTY, items: "x" })]) expect(readMemories(text, { seed: 7, tick: 9 })).toBeNull();
    vi.stubGlobal("localStorage", undefined);
    const memory = createMemory({ mapId: "riff", seed: 7, tick: 9 }, undefined, () => EMPTY);
    memory.change({ pinned: "leiter" });
    expect(memory.now().pinned).toBe("leiter");
  });
});
