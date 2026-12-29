import { describe, expect, it } from "vitest";
import type { ItemStack } from "../src/contracts";
import { isPresent } from "../src/core/objects";
import { testGame } from "../src/core/testGame";
import { loadContent } from "../src/engine/content";
import { requireContent } from "./content-format";

const reef = loadContent();
const gate = reef.map.objects.find(({ id }) => id === "riffschleuse");
if (gate?.kind !== "sluice") throw new Error("Die erste Schleuse fehlt");
const kitchen = reef.stations?.find(({ id }) => id === "kitchen");
if (!kitchen) throw new Error("Die Küche fehlt");

// Ein Durchgang mit leerer Tasche, ohne nachwachsende oder mehrfach gezählte Funde.
const beforeSluice = ["ladder", "pickaxe", "air-pouch", "plank-platform", "sluice-bracket"];
const beforeCombat = ["reef-block", "boat-hook", "salt-hammer", "harpoon", "bucket", "rest-place", "algae-soup"];
const futureUses = {
  "shell-shard": "Haken und Hammer verbessern, Panzerjacke braucht Eisen und ihre Rezepte",
  "crab-claw": "Scharfer Krebs braucht Moorkraut, Klammern und Haken kommen mit der Einrichtung",
  "venom-sac": "Köder für große Fische braucht Angeln, später Verbesserung in der Esse",
};

describe("Materialkette im Riff", () => {
  it("bezahlt jedes Rezept und die Schleuse aus den Funden des richtigen Abschnitts", () => {
    const game = testGame(reef);
    expect(game.counts()).toEqual({});
    expect(reef.recipes.map(({ id }) => id).toSorted()).toEqual([...beforeSluice, ...beforeCombat].toSorted());

    const gathered = new Set<string>();
    const tiles = new Map(reef.tiles.map((tile) => [tile.id, tile]));
    const collect = (power: number) => {
      const finds: Record<string, number> = {};
      function take(source: string, stack: ItemStack) {
        const key = `${source}/${stack.item}`;
        if (gathered.has(key)) return;
        gathered.add(key);
        finds[stack.item] = (finds[stack.item] ?? game.counts()[stack.item] ?? 0) + stack.count;
      }
      for (const object of reef.map.objects) {
        if (object.kind === "pickup" && isPresent(game.state(), object)) take(object.id, object.contents);
      }
      const world = game.world();
      reef.map.rows.forEach((row, y) => {
        for (let x = 0; x < row.length; x++) {
          const mining = tiles.get(world.tileAt(x, y) ?? "")?.mining;
          if (mining && mining.power <= power) {
            for (const stack of mining.drops) take(`${x},${y}`, stack);
          }
        }
      });
      game.give("a", { ...game.counts(), ...finds });
    };
    function craft(id: string) {
      requireContent(reef.recipes.some((recipe) => recipe.id === id), `Rezept fehlt: ${id}`);
      const before = game.heard("itemCrafted").length;
      game.command("a", { type: "craft", recipe: id });
      requireContent(game.heard("itemCrafted").slice(before).some(({ recipe }) => recipe === id),
        `${id} geht mit den Funden dieses Abschnitts nicht: ${game.rejections().at(-1)}`);
    }

    collect(0);
    expect(game.counts().salt).toBeUndefined();
    for (const id of beforeSluice) {
      craft(id);
      if (id === "pickaxe") collect(1);
    }
    const brackets = gate.repairCost.find(({ item }) => item === "sluice-bracket")?.count ?? 0;
    for (let i = 1; i < brackets; i++) craft("sluice-bracket");
    const harbor = game.player().position;
    game.patchPlayer("a", { position: { x: gate.x + 0.5, y: gate.y + 1 } });
    game.command("a", { type: "repairSluice", sluice: gate.id });
    game.command("a", { type: "setSluiceConsent", sluice: gate.id, consent: true });
    expect(game.rejections()).toEqual([]);
    game.patchPlayer("a", { position: harbor });
    game.run(reef.tuning.water.loweringSeconds + 8);
    expect(game.heard("waterLoweringFinished").at(-1)?.sluice).toBe(gate.id);
    collect(1);
    expect(game.counts().salt).toBeUndefined();

    // F12 prüft den Werkplatz beim Craften. Die Spielfunktion zum Aufbauen der Küche kommt separat.
    game.command("a", { type: "craft", recipe: "algae-soup" });
    expect(game.rejections().at(-1)).toBe("wrongPlace");
    const stock = { ...game.counts() };
    for (const { item, count } of kitchen.cost) {
      requireContent((stock[item] ?? 0) >= count, `Küche braucht ${count} × ${item}`);
      stock[item] = (stock[item] ?? 0) - count;
    }
    // Eine Salz-Fundstelle braucht ein eigenes Bild. Nur diese Zutat kommt aus der Testvorgabe.
    game.give("a", { ...stock, salt: 1 });
    game.patch({ progress: { ...game.state().progress, stations: [kitchen.id] } });
    for (const id of beforeCombat) craft(id);
    const beforeMealAir = game.player().airSeconds;
    game.command("a", { type: "eat", item: "algae-soup" });
    game.run(1.3 + reef.tuning.air.refillSeconds);
    expect(game.counts()["algae-soup"] ?? 0).toBe(0);
    expect(game.player().fighter?.boost).toMatchObject({ food: "algae-soup" });
    expect(game.player().airSeconds).toBeCloseTo(beforeMealAir + 10);
  });

  it("nennt für jedes Beutestück einen Verwendungszweck und den fehlenden Teil im Riff", () => {
    const drops = new Set(reef.species?.flatMap((enemy) => enemy.drops.map(({ item }) => item)));
    const used = new Set(reef.recipes.flatMap(({ cost }) => cost.map(({ item }) => item)));
    expect([...drops].filter((item) => !used.has(item)).toSorted()).toEqual(Object.keys(futureUses).toSorted());
    for (const purpose of Object.values(futureUses)) expect(purpose).not.toBe("");
  });
});
