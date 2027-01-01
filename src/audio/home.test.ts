import { describe, expect, it } from "vitest";
import type { GameEvent, GameEventMap, GameState } from "../contracts";
import { createEventBus } from "../core/eventBus";
import { loadContent } from "../engine/content";
import { createHomeEars, materialOfPlaced, setSound, turnSound } from "./home";
import { HOME_SOUNDS } from "./homeSounds";
import { SOUND_NAMES } from "./sounds";

function house() {
  const events = createEventBus();
  const place = { x: 3.5, y: 4 };
  let state = { players: [{ id: "a", position: place }], placed: [{ id: "t", kind: "storage", item: "chest", x: 3, y: 3 }] } as unknown as GameState;
  const heard: [string, number, number][] = [];
  const ears = createHomeEars({ events, get state() { return state; } }, (name, { x, y }) => heard.push([name, x, y]));
  const emit = <K extends keyof GameEventMap>(name: K, payload: unknown) => events.emit({ name, payload } as unknown as GameEvent);
  return { heard, ears, emit, move: (x: number) => (state = { ...state, players: [{ id: "a", position: { x, y: 4 } }] } as unknown as GameState) };
}

describe("Was man selbst gebaut hat, klingt", () => {
  it("die Tür klingt auf und zu verschieden und stößt an, wenn jemand darin steht", () => {
    const h = house();
    h.emit("tileTurned", { player: "a", x: 5, y: 3, from: "door", to: "door-open" });
    h.emit("tileTurned", { player: "a", x: 5, y: 3, from: "door-open", to: "door" });
    h.emit("tileTurnBlocked", { player: "a", x: 5, y: 3, tile: "door-open" });
    expect(h.heard).toEqual([["door-open", 5.5, 3.5], ["door-shut", 5.5, 3.5], ["door-stuck", 5.5, 3.5]]);
  });

  it("die Truhe geht einmal auf und fällt zu, sobald man weggeht", () => {
    const h = house();
    for (let i = 0; i < 2; i++) h.emit("storageOpened", { player: "a", storage: "t" });
    h.emit("itemsStored", { player: "a", storage: "t", items: [] });
    h.ears.update();
    expect(h.heard.map(([name]) => name)).toEqual(["chest-open", "chest-store"]);
    h.move(6);
    h.ears.update();
    h.ears.update();
    expect(h.heard.map(([name]) => name)).toEqual(["chest-open", "chest-store", "chest-shut"]);
  });

  it("was hinein- und herauswandert, klingt nach Holz, umsortieren nicht", () => {
    const h = house();
    const bag = { at: "bag", slot: 0 };
    const chest = (slot: number) => ({ at: "storage", storage: "t", slot });
    for (const [from, to] of [[bag, chest(1)], [chest(1), bag], [chest(1), chest(2)], [bag, { at: "bag", slot: 3 }]]) h.emit("itemMoved", { player: "b", item: "driftwood", count: 1, from, to });
    expect(h.heard.map(([name]) => name)).toEqual(["chest-store", "chest-take"]);
  });

  it("Aufstellen und Abbauen hört man, der Keil hat dafür sein eigenes Ereignis", () => {
    const h = house();
    h.emit("fixtureBuilt", { player: "a", x: 1, y: 1, placed: "t", item: "chest" });
    h.emit("fixtureTaken", { player: "a", x: 1, y: 1, placed: "t", item: "rest-place" });
    h.emit("fixtureBuilt", { player: "a", x: 1, y: 1, placed: "k", item: "deflector-wedge" });
    expect(h.heard.map(([name]) => name)).toEqual(["chest-shut", "home-pack"]);
  });

  it("was nach einem Boss dazukommt, hört man beim Hinstellen und beim Einpacken, jedes nach seinem Material", () => {
    const { items } = loadContent();
    for (const sets of ["tiltStep", "lureStone", "memento"] as const) {
      const item = items.find((def) => def.kind === "fixture" && def.sets === sets)?.id;
      const h = house();
      h.emit("fixtureBuilt", { player: "a", x: 1, y: 1, placed: "k", item });
      h.emit("fixtureTaken", { player: "a", x: 1, y: 1, placed: "k", item });
      expect(h.heard.map(([name]) => name)).toEqual([sets === "lureStone" ? "hit-stone" : "hit-wood", "home-pack"]);
    }
  });

  it("beim Abbauen klopft es auf das, woraus es ist, am Steg auf jedem seiner Felder", () => {
    const at = { id: "k", x: 4, y: 2 };
    const state = (thing: object) => ({ placed: [thing] }) as unknown as GameState;
    const step = state({ ...at, kind: "tiltStep", item: "tilt-step", side: 1, fields: 3, drop: 0 });
    for (const x of [4, 5, 6]) expect(materialOfPlaced(step, { x, y: 2 })).toBe("wood");
    expect(materialOfPlaced(step, { x: 7, y: 2 })).toBeNull();
    expect(materialOfPlaced(state({ ...at, kind: "lureStone", item: "lure-stone" }), at)).toBe("stone");
  });

  it("nach dem Ende ist Ruhe", () => {
    const h = house();
    h.ears.destroy();
    h.emit("tileTurned", { player: "a", x: 5, y: 3, from: "door", to: "door-open" });
    expect(h.heard).toEqual([]);
  });

  it("Laterne und Wegzeichen haben ihren eigenen Ton beim Hinstellen, eine Wand nicht", () => {
    expect([setSound("lantern"), setSound("waymark-right"), setSound("wood-wall")]).toEqual(["lantern-set", "waymark-turn", null]);
    expect([turnSound("waymark-up", "waymark-right"), turnSound("rock", "coral")]).toEqual(["waymark-turn", null]);
  });

  it("jeder dieser Klänge ist im Spiel", () => {
    for (const name of Object.keys(HOME_SOUNDS)) expect(SOUND_NAMES).toContain(name);
  });
});
