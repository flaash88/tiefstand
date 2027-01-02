import { describe, expect, it } from "vitest";
import type { ItemStack } from "../src/contracts";
import { isPresent } from "../src/core/objects";
import { testGame } from "../src/core/testGame";
import { loadContent, loadWorld } from "../src/engine/content";
import { requireContent } from "./content-format";

const loadedReef = loadWorld();
/** Hier geht es nur ums Material. Die Funde des ganzen Riffs trägt sonst niemand auf einmal, dafür gibt es Truhen. */
const reef = { ...loadedReef, items: loadedReef.items.map(i => i.kind === "bag" ? { ...i, slots: 508 } : i), tuning: { ...loadedReef.tuning, bag: { storageSlots: 24, stacks: {}, ...loadedReef.tuning.bag, slots: 500 } } };
const gate = reef.map.objects.find(({ id }) => id === "riffschleuse");
if (gate?.kind !== "sluice") throw new Error("Die erste Schleuse fehlt");
/** Alles, was F17 zum Bauen dazubringt. */
const fittings = ["limestone-wall", "wood-wall", "door", "railing", "lantern", "waymark", "chest"];

// Ein Durchgang mit leerer Tasche, ohne nachwachsende oder mehrfach gezählte Funde.
const beforeSluice = ["ladder", "pickaxe", "air-pouch", "plank-platform", "sluice-bracket"];
const beforeCombat = ["reef-block", "boat-hook", "salt-hammer", "harpoon", "bucket", "rest-place", "algae-soup"];
/** Kleidung aus F19 und K14. Jeder braucht seine eigene. */
const clothes = ["sailcloth-cap", "sailcloth-jacket", "sailcloth-trousers", "sailcloth-boots"];
const parts = ["board", "metal-plate", "rope", "mortar", "fitting"];
const workshop = ["workbench", "stool", "shelf", "sea-bag", "belt-lantern", "forge"];
const walls = ["hearth-wall", "pedestal", "display-case"];
const afterCombat = ["ledge-clamp", "deflector-wedge"];
/** Lernt man erst nach dem Boss, siehe `kalkruecken-belohnungen.json`. */
const afterBoss = ["tilt-step", "lure-stone", "limeback-memento"];

const players = [{ mode: "allein", ids: ["a"] }, { mode: "zu zweit", ids: ["a", "b"] }] as const;

describe.each(players)("Materialkette im Riff, $mode", ({ ids }) => {
  it("bezahlt jedes Rezept und die Schleuse aus den Funden des richtigen Abschnitts", () => {
    const game = testGame(reef, ids);
    expect(game.counts()).toEqual({});
    expect(reef.recipes.map(({ id }) => id).toSorted()).toEqual([...beforeSluice, ...beforeCombat, ...afterCombat, ...afterBoss, ...fittings, ...clothes, ...parts, ...workshop, ...walls].toSorted());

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
      // Keine Vorräte vom Vorplatz der Arena einrechnen.
      for (const object of loadContent().map.objects) {
        if (object.kind === "pickup" && isPresent(game.state(), object)) take(object.id, object.contents);
      }
      const world = game.world();
      reef.map.rows.forEach((row, y) => {
        for (let x = 0; x < row.length; x++) {
          const mining = tiles.get(world.tileAt(x, y + (reef.map.y ?? 0)) ?? "")?.mining;
          if (mining && mining.power <= power) {
            for (const stack of mining.drops) take(`${x},${y}`, stack);
          }
        }
      });
      game.give("a", { ...game.counts(), ...finds });
    };
    const harbor = game.player().position;
    const smithy = { x: 51.5, y: 31 };
    game.command("a", { type: "craftByButton", isOn: true });
    function craft(id: string, player = "a") {
      requireContent(reef.recipes.some((recipe) => recipe.id === id), `Rezept fehlt: ${id}`);
      const recipe = reef.recipes.find(r => r.id === id)!;
      if (player === "a") {
        for (const { item, count } of recipe.cost) {
          if (parts.includes(item)) for (let i = game.counts()[item] ?? 0; i < count; i++) craft(item);
        }
        game.patchPlayer("a", { position: recipe.needs === "forge" ? smithy : harbor });
      }
      game.step();
      const before = game.heard("itemCrafted").length;
      game.command(player, { type: "craft", recipe: id });
      requireContent(game.heard("itemCrafted").slice(before).some(({ recipe: made, player: by }) => made === id && by === player),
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
    for (const id of ids) game.patchPlayer(id, { position: { x: gate.x + 0.5, y: gate.y + 1 } });
    game.command("a", { type: "repairSluice", sluice: gate.id });
    for (const id of ids) game.command(id, { type: "setSluiceConsent", sluice: gate.id, consent: true });
    expect(game.rejections()).toEqual([]);
    for (const id of ids) game.patchPlayer(id, { position: harbor });
    game.run(reef.tuning.water.loweringSeconds + 8);
    expect(game.heard("waterLoweringFinished").at(-1)?.sluice).toBe(gate.id);
    const salt = reef.map.objects.find(o => o.id === "salz-bei-veit");
    if (salt?.kind !== "pickup") throw new Error("Salzfund fehlt");
    expect(game.world().isWet(salt.x, salt.y)).toBe(false);
    game.patchPlayer("a", { position: { x: salt.x + 0.5, y: salt.y + 1 } });
    game.press("a", { interact: true, aim: { x: salt.x + 0.5, y: salt.y + 0.5 } });
    expect(game.counts().salt).toBe(1);
    expect(isPresent(game.state(), salt)).toBe(false);
    game.patchPlayer("a", { position: harbor });
    collect(1);
    expect(game.counts().salt).toBe(8);
    game.step();

    game.command("a", { type: "craft", recipe: "algae-soup" });
    expect(game.rejections().at(-1)).toBe("wrongPlace");
    setUp("kitchen");
    for (const part of ["board", "board", "metal-plate"]) craft(part);
    const bench = game.state().placed?.find(b => b.kind === "station" && b.station === "workbench");
    if (!bench) throw new Error("Werkbank fehlt");
    game.command("a", { type: "upgradeStation", placed: bench.id, level: 2 });
    expect(game.rejections().slice(-1)).toEqual(["wrongPlace"]);
    for (const id of workshop) craft(id);
    game.patchPlayer("a", { position: smithy });
    game.command("a", { type: "selectPlaceable", item: "forge" });
    game.press("a", { build: true, aim: { x: 52.5, y: 30.5 } });
    expect(game.state().placed).toContainEqual(expect.objectContaining({ station: "forge" }));
    const plan = reef.map.objects.find(o => o.id === "display-case-plan")!;
    game.patchPlayer("a", { position: { x: plan.x + 0.5, y: plan.y + 1 } });
    game.press("a", { interact: true });
    for (const id of walls) craft(id);
    for (const id of beforeCombat) craft(id);
    for (const id of fittings) craft(id);
    for (const id of clothes) {
      craft(id);
      game.command("a", { type: "wear", item: id });
    }
    expect(game.focus().outfit).toMatchObject({ head: "sailcloth-cap", chest: "sailcloth-jacket", legs: "sailcloth-trousers", feet: "sailcloth-boots" });
    // K11 prüft separat, dass die beiden Stücke aus echten Begegnungen kommen.
    game.give("a", { ...game.counts(), "crab-claw": 1, "shell-shard": 1 });
    for (const id of afterCombat) craft(id);
    // Hier zählen die Kosten aller vier Verbesserungen, nicht die Wartezeit bis zur nächsten Begegnung.
    game.give("a", { ...game.counts(), "crab-claw": 1, "shell-shard": 3 });
    expect(reef.upgrades).toHaveLength(4);
    for (const { id, item } of reef.upgrades ?? []) {
      craft("fitting");
      const slot = game.player().inventory.slots?.findIndex(stack => stack?.item === item) ?? -1;
      game.command("a", { type: "upgradeItem", upgrade: id, at: { at: "bag", slot } });
      expect(game.heard("itemUpgraded").at(-1)?.item).toBe(item);
    }
    game.patchPlayer("a", { position: harbor });
    game.run(reef.tuning.air.refillSeconds);
    const beforeMealAir = game.player().airSeconds;
    game.command("a", { type: "eat", item: "algae-soup" });
    game.run(1.3 + reef.tuning.air.refillSeconds);
    expect(game.counts()["algae-soup"] ?? 0).toBe(0);
    expect(game.player().fighter?.boost).toMatchObject({ food: "algae-soup" });
    expect(game.player().airSeconds).toBeCloseTo(beforeMealAir + 10);
    for (const id of ids.slice(1)) {
      for (const part of [...Array<string>(5).fill("metal-plate"), "rope", "rope"]) craft(part);
      game.command("a", { type: "selectPlaceable", item: "chest" });
      const chestTile = { x: Math.floor(harbor.x) + 6, y: Math.floor(harbor.y) - 1 };
      game.press("a", { build: true, aim: { x: chestTile.x + 0.5, y: chestTile.y + 0.5 } });
      const storage = game.state().placed?.find(({ kind }) => kind === "storage");
      if (!storage) throw new Error("Die Truhe steht noch nicht im Hafen");
      game.patchPlayer("a", { position: { x: chestTile.x - 0.5, y: harbor.y } });
      const personal = ["pickaxe", "air-pouch", "boat-hook", "salt-hammer", "harpoon", "bucket", ...clothes];
      const ingredients = new Set(reef.recipes.filter(({ id: recipe }) => personal.includes(recipe)).flatMap(({ cost }) => cost.map(({ item }) => item)));
      for (const item of ingredients) {
        const count = game.counts()[item] ?? 0;
        if (count > 0) game.command("a", { type: "storeItem", storage: storage.id, item, count });
      }
      for (const recipe of personal) craft(recipe, id);
    }
  });

});

it("erreicht jede Zutat von den Quellen im Riff aus, ohne Rezeptkreise als Quelle zu zählen", () => {
  const sources = new Set<string>();
  const collect = (items: readonly ItemStack[]) => items.forEach(({ item }) => sources.add(item));
  const game = testGame(reef);
  const gather = () => {
    const world = game.world();
    const tiles = new Set(reef.map.rows.flatMap((row, y) => Array.from(row, (_, x) => world.tileAt(x, y + (reef.map.y ?? 0)))));
    for (const tile of reef.tiles) if (tiles.has(tile.id)) collect(tile.mining?.drops ?? []);
    for (const o of reef.map.objects) {
      if (!isPresent(game.state(), o)) continue;
      if (o.kind === "pickup") collect([o.contents]);
      if (o.kind === "stranded") {
        const enemy = reef.species?.find(({ id }) => id === o.species);
        if (enemy) collect([...enemy.drops, ...(enemy.bonus ?? [])]);
      }
    }
  };
  gather();
  game.patch({ progress: { ...game.state().progress, openedSluices: [gate.id] } });
  game.run(reef.tuning.water.loweringSeconds + 1);
  gather();
  const possible = (cost: readonly ItemStack[]) => cost.every(({ item }) => sources.has(item));
  for (let size = -1; size !== sources.size;) {
    size = sources.size;
    for (const recipe of reef.recipes) {
      const station = !recipe.needs || sources.has(recipe.needs) || reef.stations?.some(s => s.id === recipe.needs && possible(s.cost));
      if (station && possible(recipe.cost)) sources.add(recipe.result.item);
    }
  }
  for (const { id, cost } of [...reef.recipes, ...(reef.stations ?? []), { id: gate.id, cost: gate.repairCost }]) {
    expect(cost.filter(({ item }) => !sources.has(item)).map(({ item }) => `${id}: ${item}`)).toEqual([]);
  }
});

it("verwendet jeden Stoff in Rezepten oder Reparaturen und meldet veraltete Ausnahmen", () => {
  const costs = [...reef.recipes, ...(reef.stations ?? [])].flatMap(({ cost }) => cost);
  const used = new Set([...costs, ...gate.repairCost].map(({ item }) => item));
  const unused = reef.items.filter(i => i.kind === "material" && !used.has(i.id)).map(i => i.id);
  // F16, Nachtrag nach Daniels Test des Riffs: Erst der Spuckbalg verbraucht die Giftblase.
  expect(unused).toEqual(["venom-sac"]);
});

describe.each(players)("Nachwuchs im gemeinsamen Riff, $mode", ({ ids }) => {
  it("ersetzt in fünf Tagen Algen nach zwei und Kalk nach drei Nächten, ohne die Rippe zu schließen", () => {
    const g = testGame(reef, ids);
    const home = g.player().position;
    // Die Pflanze braucht ihren Boden. Den Kalk ein Feld daneben abbauen.
    const mine = (x: number, y: number) => {
      g.patchPlayer("a", { position: { x: x + 0.5, y }, velocity: { x: 0, y: 0 } });
      g.run(0.9, { a: { mine: true, aim: { x: x + 0.5, y: y + 0.5 } } });
      expect(g.world().tileAt(x, y), `${x},${y}`).toBeNull();
      g.patchPlayer("a", { position: home });
      g.step();
    };
    g.give("a", { pickaxe: 1 });
    mine(41, 15);
    mine(43, 14);
    g.patchPlayer("a", { position: { x: 55.5, y: 22 } });
    g.run(0.1, { a: { mine: true, aim: { x: 54.5, y: 21.5 } } });
    g.patchPlayer("a", { position: home });
    for (let day = 2; day <= 6; day++) {
      g.patch({ clock: { day: day - 1, minuteOfDay: 1439.999 } });
      g.step();
      expect(g.state().clock.day).toBe(day);
      expect(g.world().tileAt(54, 21)).toBeNull();
      expect(g.world().tileAt(41, 15)).toBe(day % 2 === 1 ? "algae" : null);
      expect(g.world().tileAt(43, 14)).toBe(day === 4 ? "limestone" : null);
      if (day % 2 === 1) mine(41, 15);
      if (day === 4) mine(43, 14);
    }
    expect(g.counts()["algae-fiber"]).toBe(6);
    expect(g.counts().limestone).toBe(3);
    expect(ids.slice(1).map(id => g.counts(id))).toEqual(ids.slice(1).map(() => ({})));
    expect(g.state().progress.repairedSluices).toEqual([]);
    expect(g.state().progress.openedSluices).toEqual([]);
  });
});
