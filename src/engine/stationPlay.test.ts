import { describe, expect, it } from "vitest";
import { WORKBENCH, type GameContent, type StationState } from "../contracts";
import { createBusy, stationLamp } from "./stationPlay";

const bench = (id: string, x: number, station: string = WORKBENCH): StationState => ({ id, kind: "station", station, item: station, x, y: 3, width: 2, level: 1 });
const recipes = [{ id: "pickaxe", station: "harbor" }, { id: "hook", station: "harbor", needs: "forge" }, { id: "ladder", station: "anywhere" }] as unknown as GameContent["recipes"];
const near = { id: "a", position: { x: 6, y: 4 } };
const state = (placed: readonly StationState[], handiwork: object | null = null) => ({ placed, players: [{ ...near, handiwork }] }) as never;

describe("Wer arbeitet wo", () => {
  it("nach dem Craften ist am nächsten passenden Werkplatz zwei Sekunden lang Leben", () => {
    const busy = createBusy(recipes);
    const placed = [bench("far", 20), bench("near", 4), bench("forge", 7, "forge")];
    busy.crafted("a", "pickaxe", state(placed), 10);
    const working = (seconds: number) => placed.filter(({ id }) => busy.isBusy(id, state(placed), seconds)).map(({ id }) => id);
    expect([working(10.1), working(11.9), working(12.1)]).toEqual([["near"], ["near"], []]);
    busy.crafted("a", "hook", state(placed), 20);
    expect(working(20.5)).toEqual(["forge"]);
  });

  it("nicht bei dem, was überall geht, und nicht, wenn gar kein Werkplatz in der Nähe ist", () => {
    const busy = createBusy(recipes);
    const placed = [bench("far", 40)];
    busy.crafted("a", "ladder", state([bench("near", 4)]), 1);
    busy.crafted("a", "pickaxe", state(placed), 1);
    expect([busy.isBusy("near", state([bench("near", 4)]), 1.5), busy.isBusy("far", state(placed), 1.5)]).toEqual([false, false]);
  });

  it("nach dem Verbessern genauso, sonst ginge das Feuer mit dem letzten Schlag aus", () => {
    const busy = createBusy(recipes, [{ id: "hook-1", item: "hook", step: 1, needs: "forge", cost: [], gives: {} }]);
    const placed = [bench("near", 4), bench("forge", 7, "forge")];
    busy.upgraded("a", "hook", 1, state(placed), 20);
    expect(placed.map(({ id }) => busy.isBusy(id, state(placed), 21))).toEqual([false, true]);
  });

  it("von zwei nebeneinander nur die, an der geschmiedet wurde", () => {
    const busy = createBusy(recipes);
    const placed = [bench("links", 6, "forge"), bench("rechts", 2, "forge")];
    busy.worked("rechts", 20, "a");
    busy.crafted("a", "hook", state(placed), 20);
    expect(["links", "rechts"].map((id) => busy.isBusy(id, state(placed), 21))).toEqual([false, true]);
    busy.crafted("a", "hook", state(placed), 30);
    expect(["links", "rechts"].map((id) => busy.isBusy(id, state(placed), 31))).toEqual([true, false]);
  });

  it("nach jedem Handgriff noch zwei Sekunden, auch wenn das Nachbessern nicht gelang", () => {
    const busy = createBusy(recipes);
    const placed = [bench("forge", 7, "forge")];
    busy.worked("forge", 20, "a");
    expect([21.9, 22.1].map((seconds) => busy.isBusy("forge", state(placed), seconds))).toEqual([true, false]);
  });

  it("solange jemand dort von Hand arbeitet", () => {
    const placed = [bench("near", 4)];
    expect(createBusy(recipes).isBusy("near", state(placed, { placed: "near" }), 99)).toBe(true);
  });
});

it("das Licht sitzt in dem Feld, in dem die Lampe hängt", () => {
  expect(stationLamp(bench("w", 4), { x: 0.9, y: -2.3, reach: 3 })).toEqual({ x: 4, y: 1, reach: 3 });
  expect(stationLamp(bench("w", 4), { x: 2.1, y: -1.3, reach: 5 })).toEqual({ x: 6, y: 2, reach: 5 });
});
