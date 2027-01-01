import { describe, expect, it } from "vitest";
import { TICKS_PER_SECOND, type GameContent, type GameEvent, type GameEventMap, type GameState } from "../contracts";
import { createEventBus } from "../core/eventBus";
import { createBenchEars } from "./benches";
import { BENCH_SOUNDS } from "./benchSounds";
import { materialOfPlaced } from "./home";
import { SOUND_NAMES } from "./sounds";

const fixture = (station: string, width: number) => ({ id: `${station}-item`, kind: "fixture", sets: "station", bench: { station, width, upgrades: [] } });
const content = {
  items: [fixture("workbench", 2), fixture("forge", 3), fixture("kitchen", 2), { id: "chest", kind: "fixture", sets: "storage" }],
  recipes: [{ id: "hook", station: "harbor" }, { id: "blade", station: "harbor", needs: "forge" }, { id: "ladder", station: "anywhere" }],
  upgrades: [{ item: "blade", step: 1, needs: "forge" }],
} as unknown as GameContent;
const station = (id: string, kind: string, x: number) => ({ id, kind: "station", station: kind, item: `${kind}-item`, x, y: 3, level: 1 });

function workshop(placed: readonly object[] = [station("w", "workbench", 2), station("e", "forge", 6)]) {
  const events = createEventBus();
  let state = { tick: 0, players: [{ id: "a", position: { x: 4, y: 4 } }], placed } as unknown as GameState;
  const heard: [string, number][] = [];
  const byHand = new Set<string>();
  const ears = createBenchEars({ events, content, localPlayer: "a", get state() { return state; } }, (name, { x }) => heard.push([name, x]), () => 0.5, (player) => byHand.has(player));
  const emit = <K extends keyof GameEventMap>(name: K, payload: unknown) => events.emit({ name, payload } as unknown as GameEvent);
  return {
    heard,
    byHand,
    ears,
    emit,
    patch: (next: object) => (state = { ...state, ...next } as GameState),
    /** So viele Sekunden, zehnmal je Sekunde umgehört. */
    wait(seconds: number) {
      for (let step = 0; step < seconds * 10; step++) {
        state = { ...state, tick: state.tick + TICKS_PER_SECOND / 10 };
        ears.update();
      }
    },
  };
}

describe("Werkbank und Esse klingen", () => {
  it("jede nach sich selbst: beim Hinstellen, Öffnen und Ausbauen, und zwar aus ihrer Mitte", () => {
    const w = workshop();
    for (const placed of ["w", "e"]) {
      w.emit("fixtureBuilt", { player: "a", placed, item: "egal", x: 0, y: 0 });
      w.emit("stationOpened", { player: "a", placed });
      w.emit("stationUpgraded", { player: "a", placed, level: 2 });
    }
    expect(w.heard).toEqual([["bench-set", 3], ["bench-open", 3], ["bench-grown", 3], ["forge-set", 7.5], ["forge-open", 7.5], ["forge-grown", 7.5]]);
  });

  it("beim Abbauen wird eingepackt, obwohl der Werkplatz schon weg ist", () => {
    const w = workshop([]);
    w.emit("fixtureTaken", { player: "a", placed: "e", item: "forge-item", x: 6, y: 3 });
    w.emit("fixtureTaken", { player: "a", placed: "t", item: "chest", x: 6, y: 3 });
    expect(w.heard).toEqual([["home-pack", 7.5]]);
  });

  it("gecraftet wird am nächsten passenden Werkplatz, ohne Werkplatz bleibt es still", () => {
    const w = workshop([station("fern", "workbench", 9), station("nah", "workbench", 1), station("e", "forge", 6)]);
    for (const recipe of ["hook", "blade", "ladder"]) w.emit("itemCrafted", { player: "a", recipe, result: { item: recipe, count: 1 } });
    expect(w.heard).toEqual([["bench-work", 2], ["forge-work", 7.5]]);
  });

  it("auch eine Aufwertung klingt am Werkplatz, aber wer von Hand arbeitet, hört es nicht noch einmal", () => {
    const w = workshop();
    const both = () => {
      w.emit("itemCrafted", { player: "a", recipe: "blade", result: { item: "blade", count: 1 } });
      w.emit("itemUpgraded", { player: "a", item: "blade", upgrades: 1, isFine: false });
    };
    w.byHand.add("a");
    both();
    expect(w.heard).toEqual([]);
    w.byHand.clear();
    both();
    expect(w.heard.map(([name]) => name)).toEqual(["forge-work", "forge-work"]);
  });

  it("das Feuer knistert von selbst, aber nur in der Nähe und nur die Esse", () => {
    const w = workshop();
    w.ears.update();
    expect(w.heard).toEqual([]);
    w.wait(20);
    expect(new Set(w.heard.map(([name]) => name))).toEqual(new Set(["forge-crackle"]));
    expect(w.heard.length).toBeGreaterThan(7);
    expect(w.heard.length).toBeLessThan(30);
    const before = w.heard.length;
    w.patch({ players: [{ id: "a", position: { x: 60, y: 4 } }] });
    w.wait(20);
    expect(w.heard).toHaveLength(before);
  });

  it("beim Abbauen klopft es auf Holz oder Stein", () => {
    const state = { placed: [station("w", "workbench", 2), station("e", "forge", 6)] } as unknown as GameState;
    expect([materialOfPlaced(state, { x: 2, y: 3 }), materialOfPlaced(state, { x: 6, y: 3 })]).toEqual(["wood", "stone"]);
  });

  it("nach dem Ende ist Ruhe, und jeder Klang ist im Spiel", () => {
    const w = workshop();
    w.ears.destroy();
    w.emit("stationOpened", { player: "a", placed: "w" });
    expect(w.heard).toEqual([]);
    for (const name of Object.keys(BENCH_SOUNDS)) expect(SOUND_NAMES).toContain(name);
  });
});
