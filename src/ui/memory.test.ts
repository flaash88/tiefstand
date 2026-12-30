import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemory, readMemories, type Memories } from "./memory";

const EMPTY: Memories = { owned: [], items: [], recipes: [], pinned: null, talks: {} };

describe("Gedächtnis der Oberfläche", () => {
  const stored = new Map<string, string>();
  beforeEach(() => {
    stored.clear();
    vi.stubGlobal("localStorage", { getItem: (key: string) => stored.get(key) ?? null, setItem: (key: string, value: string) => stored.set(key, value) });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("weiß nach dem Neuladen noch alles", () => {
    createMemory({ mapId: "riff", seed: 7 }, 2, () => EMPTY).change({ pinned: "leiter", talks: { veit: [["hallo"], ["frage", "lange"]] } });
    expect(createMemory({ mapId: "riff", seed: 7 }, 2, () => EMPTY).now()).toEqual({ ...EMPTY, pinned: "leiter", talks: { veit: [["hallo"], ["frage", "lange"]] } });
  });

  it("beginnt in einem neuen Spiel auf demselben Platz von vorn", () => {
    createMemory({ mapId: "riff", seed: 7 }, 1, () => EMPTY).change({ pinned: "leiter" });
    expect(createMemory({ mapId: "riff", seed: 8 }, 1, () => EMPTY).now().pinned).toBeNull();
  });

  it("trennt Plätze und Übungsraum", () => {
    createMemory({ mapId: "riff", seed: 7 }, 1, () => EMPTY).change({ pinned: "leiter" });
    createMemory({ mapId: "raum", seed: 9 }, 1, () => EMPTY).change({ pinned: "steg" });
    expect(createMemory({ mapId: "riff", seed: 7 }, 3, () => EMPTY).now().pinned).toBeNull();
    expect(createMemory({ mapId: "riff", seed: 7 }, 1, () => EMPTY).now().pinned).toBe("leiter");
  });

  it("nimmt nichts Unbrauchbares und kommt ohne Speicher aus", () => {
    for (const text of [null, "", "{", "3", '{"seed":7}', JSON.stringify({ seed: 7, ...EMPTY, talks: { veit: [[1]] } }), JSON.stringify({ seed: 7, ...EMPTY, items: "x" })]) expect(readMemories(text, 7)).toBeNull();
    vi.stubGlobal("localStorage", undefined);
    const memory = createMemory({ mapId: "riff", seed: 7 }, undefined, () => EMPTY);
    memory.change({ pinned: "leiter" });
    expect(memory.now().pinned).toBe("leiter");
  });
});
