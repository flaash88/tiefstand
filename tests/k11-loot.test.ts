import { describe, expect, it } from "vitest";
import loot from "../content/beute.json";
import type { StrandedState } from "../src/contracts";
import { stranded } from "../src/core/testCombat";
import { testMap } from "../src/core/testContent";
import { testGame } from "../src/core/testGame";
import { loadContent } from "../src/engine/content";

const reef = loadContent();
const plans = new Map(loot.encounters.map((entry) => [entry.id, entry]));
const prices = loot.prices.filter(({ availability }) => availability === "f16");
const creatures = reef.species ?? [];

it.each(creatures)("Beute von $id entspricht der Tabelle", ({ id, drops, bonus }) => {
  const entry = plans.get(id);
  expect(entry).toBeDefined();
  expect(drops).toEqual([{ item: entry?.drop, count: 1 }]);
  expect(bonus ?? drops).toEqual([{ item: entry?.bonus.drop, count: 1 }]);
});

it.each(prices)("$id verwendet den Spielbuchpreis und bleibt unter drei Begegnungen", ({ id, station, cost }) => {
  expect(reef.recipes.find((recipe) => recipe.id === id)).toMatchObject({ station, cost, result: { item: id, count: 1 } });
  const encounters = cost.filter(({ item }) => loot.materials.includes(item)).reduce((count, part) => count + part.count, 0);
  expect(encounters).toBeGreaterThan(0);
  expect(encounters).toBeLessThanOrEqual(loot.rules.maxEncountersPerItem);
});

const open = ".".repeat(30);
const ground = "#".repeat(30);
const withPool = "############....##############";
const pool = { surfaceY: 4, cells: [12, 13, 14, 15].flatMap((x) => [{ x, y: 4 }, { x, y: 5 }]) };
const material = { "scrap-metal": 2, "algae-fiber": 2, limestone: 4 };
const kit = [
  { id: "ledge-clamp", species: "salt-crab", actor: "crab", loot: { "crab-claw": 1, "shell-shard": 1 } },
  { id: "deflector-wedge", species: "lime-urchin", actor: "urchin", loot: { "shell-shard": 2 } },
] as const;

function encounter(trial: typeof kit[number], rescue: boolean, ids: readonly string[]) {
  const floor = rescue ? withPool : ground;
  const map = testMap([open, open, open, open, floor, floor, ground], { x: 10, y: 3 }, 30, [
    { id: "workshop", kind: "harbor", x: 1, y: 1, width: 4, height: 3 },
  ]);
  const game = testGame({ ...reef, map: { ...map, legend: { "#": "rock" } } }, ids);
  for (const id of ids) {
    game.give(id, { ...material, "boat-hook": 1 });
    expect(loot.materials.every((item) => game.counts(id)[item] === undefined)).toBe(true);
    expect(game.counts(id)[trial.id]).toBeUndefined();
  }
  // Ein später dazukommender Mitspieler hat die Beute dieser Begegnung noch nicht erhalten.
  if (ids.length > 1) game.patchPlayer("b", { presence: "gone" });
  game.patch({
    placed: [{ id: "stock", kind: "storage", item: "chest", x: 3, y: 3, inventory: { counts: {} } },
      { id: "bank", kind: "station", station: "workbench", item: "workbench", level: 2, width: 2, x: 1, y: 3 }],
    ...(rescue && { water: { ...game.state().water, pools: [pool] } }),
  });
  expect(game.state().placed?.[0]).toMatchObject({ inventory: { counts: {} } });
  game.command("a", { type: "equip", item: "boat-hook" });
  game.command("a", { type: "takeInHand", hand: "melee" });
  const actor: StrandedState = stranded(trial.actor, rescue ? 13 : 12, rescue ? 5 : 4, {
    species: trial.species,
    health: 1,
    facing: "right",
    // Der Test beginnt unmittelbar vor dem letzten Schlag eines bereits ausgetricksten Gegners.
    isOutwitted: !rescue,
    crust: null,
  });
  game.patch({ actors: [actor] });
  if (!rescue) game.press("a", { mine: true, aim: { x: 12, y: 3.65 } });
  game.runUntil(() => game.heard("itemCollected").some(({ source }) => source === "loot"));
  return game;
}

const setups = [{ mode: "allein", ids: ["a"] }, { mode: "zu zweit", ids: ["a", "b"] }] as const;

describe.each(setups)("Mit leerem Lager, $mode", ({ ids }) => {
  it.each(kit)("$id geht nach einer Begegnung und Rettung gibt dieselbe Beute", (trial) => {
    for (const rescue of [false, true]) {
      const game = encounter(trial, rescue, ids);
      expect(Object.fromEntries(loot.materials.flatMap((item) => game.counts()[item] ? [[item, game.counts()[item]]] : []))).toEqual(trial.loot);
      for (const id of ids) game.patchPlayer(id, { presence: "here", position: { x: 2.5, y: 4 } });
      expect(game.heard("strandedSettled")).toMatchObject([{ outcome: rescue ? "rescued" : "defeated" }]);
      for (const id of ids.slice(1)) game.command(id, { type: "craft", recipe: trial.id });
      expect(game.rejections()).toEqual(ids.slice(1).map(() => "missingItems"));
      const price = prices.find(({ id }) => id === trial.id);
      if (!price) throw new Error(`Preis fehlt für ${trial.id}`);
      for (const id of ids) {
        const before = game.counts(id);
        game.command(id, { type: "craft", recipe: trial.id });
        expect(game.counts(id)[trial.id]).toBe(1);
        expect(game.heard("itemCrafted").at(-1)).toMatchObject({ player: id, recipe: trial.id });
        const bill = price.cost.filter(({ item }) => id === "a" || !loot.materials.includes(item));
        for (const { item, count } of bill) expect(game.counts(id)[item] ?? 0).toBe((before[item] ?? 0) - count);
      }
      expect(game.state().placed?.[0]).toMatchObject({ inventory: { counts: {} } });
    }
  });
});
