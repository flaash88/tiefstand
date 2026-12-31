import { describe, expect, it } from "vitest";
import type { ItemStack } from "../src/contracts";
import { isPresent } from "../src/core/objects";
import { testGame } from "../src/core/testGame";
import { loadContent } from "../src/engine/content";
import { requireContent } from "./content-format";

const reef = loadContent();
const gate = reef.map.objects.find(({ id }) => id === "riffschleuse");
if (gate?.kind !== "sluice") throw new Error("Die erste Schleuse fehlt");
/** Alles, was F17 zum Bauen dazubringt. */
const fittings = ["limestone-wall", "wood-wall", "door", "railing", "lantern", "waymark", "chest"];

// Ein Durchgang mit leerer Tasche, ohne nachwachsende oder mehrfach gezählte Funde.
const beforeSluice = ["ladder", "pickaxe", "air-pouch", "plank-platform", "sluice-bracket"];
const beforeCombat = ["reef-block", "boat-hook", "salt-hammer", "harpoon", "bucket", "rest-place", "algae-soup"];
const afterCombat = ["ledge-clamp", "deflector-wedge"];
const futureUses = {
  "venom-sac": "Köder für große Fische braucht Angeln, später Verbesserung in der Esse",
};

describe("Materialkette im Riff", () => {
  it("bezahlt jedes Rezept und die Schleuse aus den Funden des richtigen Abschnitts", () => {
    const game = testGame(reef);
    expect(game.counts()).toEqual({});
    expect(reef.recipes.map(({ id }) => id).toSorted()).toEqual([...beforeSluice, ...beforeCombat, ...afterCombat, ...fittings].toSorted());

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

    function setUp(id: string) {
      game.command("a", { type: "buildStation", station: id });
      requireContent(game.state().progress.stations?.includes(id) === true, `${id} geht mit den Funden dieses Abschnitts nicht: ${game.rejections().at(-1)}`);
    }

    collect(0);
    expect(game.counts().salt).toBeUndefined();
    for (const id of beforeSluice) {
      if (id === "air-pouch") setUp("sewing-table");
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

    game.command("a", { type: "craft", recipe: "algae-soup" });
    expect(game.rejections().at(-1)).toBe("wrongPlace");
    setUp("kitchen");
    // Eine Salz-Fundstelle braucht ein eigenes Bild. Nur diese Zutat kommt aus der Testvorgabe.
    game.give("a", { ...game.counts(), salt: 1 });
    for (const id of beforeCombat) craft(id);
    // Wände, Türen und Licht kommen nach Hauptweg und Waffen. Wie viel davon das Riff hergibt, stimmt K12 ab.
    const wanted = fittings.flatMap((id) => reef.recipes.find((recipe) => recipe.id === id)?.cost ?? []);
    for (const { item, count } of wanted) game.give("a", { ...game.counts(), [item]: (game.counts()[item] ?? 0) + count });
    for (const id of fittings) craft(id);
    // K11 prüft separat, dass die beiden Stücke aus echten Begegnungen kommen.
    game.give("a", { ...game.counts(), "crab-claw": 1, "shell-shard": 1 });
    for (const id of afterCombat) craft(id);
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
