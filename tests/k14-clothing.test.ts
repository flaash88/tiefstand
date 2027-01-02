import { describe, expect, it } from "vitest";
import clothing from "../content/kleidung.json";
import loot from "../content/beute.json";
import recipes from "../content/rezepte.json";
import { loadContent } from "../src/engine/content";

const reef = loadContent();
const { pieces } = clothing;
const sum = (cost: readonly {item: string; count: number}[], id: string) =>
  cost.reduce((total, entry) => total + (entry.item === id ? entry.count : 0), 0);

describe("Segeltuchzeug vor F19", () => {
  it("verteilt zehn Prozent auf vier verschiedene Plätze und Wirkungen", () => {
    expect(pieces.map(p => [p.slot, p.protectionPercent, p.effect])).toEqual([
      ["head", 2, {saltStormSightTiles: 3}],
      ["chest", 4, {jellyfishAndMorayAirSavedSeconds: 1}],
      ["legs", 3, {climbSpeedFactor: 1.25}],
      ["feet", 1, {hearingRangeFactor: 0.75}],
    ]);
    expect(new Set(pieces.map(p => p.id)).size).toBe(4);
    expect(recipes.stations.some(({id}) => id === clothing.station)).toBe(true);
    for (const piece of pieces) {
      expect(piece.cost.map(c => c.item)).toEqual(["sailcloth", "algae-fiber"]);
      expect(piece.cost.every(c => Number.isInteger(c.count) && c.count > 0)).toBe(true);
    }
    const cost = pieces.flatMap(p => p.cost);
    expect([sum(cost, "sailcloth"), sum(cost, "algae-fiber")]).toEqual([6, 4]);
  });

  it.each([1, 2])("bezahlt %i Satz/Sätze neben den übrigen Riffrezepten ohne Nachwachsen", players => {
    const finds = reef.map.objects.flatMap(o => o.kind === "pickup" && !o.when ? [o.contents] : []);
    const harvest = reef.map.rows.flatMap(row => [...row].flatMap(sign =>
      reef.tiles.find(tile => tile.id === reef.map.legend[sign])?.mining?.drops ?? []));
    const costs = recipes.stations.flatMap(s => s.cost);
    for (const id of ["rest-place", "lantern", "air-pouch", "harpoon", "sea-bag", "belt-lantern", "algae-soup", "ledge-clamp"]) {
      const recipe = reef.recipes.find(r => r.id === id) ?? loot.prices.find(r => r.id === id);
      if (!recipe) throw new Error(id);
      const n = ["rest-place", "lantern"].includes(id) ? 1 : players;
      for (let i = 0; i < n; i++) {
        costs.push(...recipe.cost);
        const rope = reef.recipes.find(r => r.id === "rope");
        if (!rope) throw new Error("Seil fehlt");
        for (let j = 0; j < sum(recipe.cost, "rope"); j++) costs.push(...rope.cost);
      }
    }
    for (const item of ["sailcloth", "algae-fiber"]) {
      const available = sum([...finds, ...harvest], item);
      expect(available).toBeGreaterThanOrEqual(sum(costs, item) + players * sum(pieces.flatMap(p => p.cost), item));
    }
  });
});
