import { describe, expect, it } from "vitest";
import type { GameContent, GameEvent, GameEventMap, GameState } from "../contracts";
import { createEventBus } from "../core/eventBus";
import { createBasinEars } from "./basin";
import { BASIN_SOUNDS } from "./basinSounds";
import { SOUND_NAMES } from "./sounds";

const wheel = { id: "rad", kind: "wheel", x: 38, y: 10, basin: { x: 40, y: 11, width: 8, height: 5 }, seconds: 5 };

function harbor() {
  const events = createEventBus();
  const content = { map: { objects: [wheel] } } as unknown as GameContent;
  let state = { tick: 0, water: { basins: [{ wheel: "rad", to: "full", stands: "full", surfaceY: 11 }] } } as unknown as GameState;
  const heard: { readonly name: string; readonly x: number; readonly y: number; readonly pitch: number }[] = [];
  const ears = createBasinEars({ content, events, get state() { return state; } }, (name, { x, y }, how) => heard.push({ name, x, y, pitch: how?.pitch ?? 1 }));
  const emit = <K extends keyof GameEventMap>(name: K, payload: unknown) => events.emit({ name, payload } as unknown as GameEvent);
  /** Lässt das Wasser in 300 Rechenschritten von hier nach dort laufen, zwei Bilder je Schritt. */
  const flow = (to: "empty" | "full", from: number, target: number) => {
    for (let i = 1; i <= 300; i++) {
      state = { ...state, tick: state.tick + 1, water: { ...state.water, basins: [{ wheel: "rad", to, stands: null, surfaceY: from + ((target - from) * i) / 300 }] } };
      ears.update();
      ears.update();
    }
  };
  const rest = () => {
    for (let i = 0; i < 300; i++) {
      state = { ...state, tick: state.tick + 1 };
      ears.update();
    }
  };
  return { heard, ears, emit, flow, rest };
}

describe("Handrad und Becken klingen", () => {
  it("das Rad klingt, wo es steht, und anders, wenn nichts mehr nachkommt", () => {
    const h = harbor();
    h.emit("wheelTurned", { player: "a", wheel: "rad", to: "empty" });
    h.emit("wheelStuck", { player: "a", wheel: "rad" });
    h.emit("wheelTurned", { player: "a", wheel: "woanders", to: "empty" });
    expect(h.heard.map(({ name, x, y }) => [name, x, y])).toEqual([["wheel-turn", 38.5, 10.5], ["wheel-stuck", 38.5, 10.5]]);
  });

  it("solange Wasser läuft, hört man es ohne Lücke, steht es, ist Ruhe", () => {
    const h = harbor();
    h.rest();
    expect(h.heard).toEqual([]);
    h.flow("empty", 11, 16);
    expect(new Set(h.heard.map(({ name }) => name))).toEqual(new Set(["basin-drain"]));
    // Fünf Sekunden, alle halbe Sekunde ein Stück.
    expect(h.heard).toHaveLength(10);
    const pieces = h.heard.length;
    h.rest();
    expect(h.heard).toHaveLength(pieces);
  });

  it("es klingt immer tiefer, je leerer das Becken wird, und kommt von der Oberfläche", () => {
    const h = harbor();
    h.flow("empty", 11, 16);
    const down = h.heard.splice(0);
    h.flow("full", 16, 11);
    const up = h.heard.splice(0);
    expect(down.map(({ pitch }) => pitch)).toEqual(down.map(({ pitch }) => pitch).toSorted((a, b) => b - a));
    expect(up.map(({ pitch }) => pitch)).toEqual(up.map(({ pitch }) => pitch).toSorted((a, b) => a - b));
    expect(up.every(({ name }) => name === "basin-fill")).toBe(true);
    expect(down.every(({ x, y }) => x === 44 && y > 11 && y <= 16)).toBe(true);
  });

  it("am Ende gluckst es einmal, voll schwappt es", () => {
    const h = harbor();
    h.emit("basinSettled", { wheel: "rad", to: "empty" });
    h.emit("basinSettled", { wheel: "rad", to: "full" });
    expect(h.heard.map(({ name, y }) => [name, y])).toEqual([["basin-empty", 16], ["basin-full", 11]]);
    h.ears.destroy();
    h.emit("basinSettled", { wheel: "rad", to: "full" });
    expect(h.heard).toHaveLength(2);
  });

  it("jeder dieser Klänge ist im Spiel", () => {
    for (const name of Object.keys(BASIN_SOUNDS)) expect(SOUND_NAMES).toContain(name);
  });
});
