import { describe, expect, it } from "vitest";
import type { GameContent, StorageState } from "../contracts";
import { loadWorld } from "../engine/content";
import { createSoloSession } from "../core/soloSession";
import { almostReady, carriedGroups, lootToShow, sorted, storedText, stepped, usesOf } from "./carried";
import { ownPlayer, pricedFor } from "./views";

const content = loadWorld();
const start = ownPlayer(createSoloSession(content, { seed: 1 }));
const carrying = (counts: Record<string, number>) => ({ ...start, inventory: { counts } });

describe("Tasche", () => {
  const all = carrying({ driftwood: 6, "sluice-bracket": 2, ladder: 3, pickaxe: 1, "air-pouch": 1, "algae-soup": 1, "boat-hook": 1 });
  it("ordnet in denselben Gruppen wie das Craften, Halterungen beim Material", () => {
    expect(carriedGroups(content, all).map(({ id, items }) => [id, ...items])).toEqual([
      ["tool", "pickaxe"],
      ["diving", "air-pouch"],
      ["weapon", "boat-hook"],
      ["building", "ladder"],
      ["food", "algae-soup"],
      ["material", "driftwood", "sluice-bracket"],
    ]);
    expect(carriedGroups(content, carrying({}))).toEqual([]);
  });
  it("sucht im Namen", () => {
    expect(carriedGroups(content, all, "HOLZ")).toEqual([{ id: "material", items: ["driftwood"] }]);
    expect(carriedGroups(content, all, "wolke")).toEqual([]);
  });
  it("weiß, wofür man etwas braucht", () => {
    expect(usesOf(content, "driftwood", all, true)).toContainEqual({ recipe: content.recipes.find(({ id }) => id === "ladder"), need: 1, status: "ready", missing: [] });
    expect(usesOf(content, "ladder", all, true)).toEqual([]);
  });
});

/** Die Preise aus dem Spielbuch, Abschnitt 9, als Rezepte. */
const withLoot: GameContent = {
  ...content,
  recipes: [
    ...content.recipes,
    { id: "jacke", station: "harbor", cost: [{ item: "shell-shard", count: 3 }], result: { item: "bucket", count: 1 } },
  ],
};

describe("Neue Beute", () => {
  const ids = (counts: Record<string, number>, inHarbor = true) => usesOf(withLoot, "shell-shard", carrying(counts), inHarbor).map(({ recipe, status }) => [recipe.id, status]);

  it("nennt zuerst, was gleich geht, auch wenn man dafür noch ins Haus muss", () => {
    expect(ids({ "shell-shard": 1, limestone: 2 })).toEqual([["deflector-wedge", "ready"], ["jacke", "missingItems"]]);
    expect(ids({ "shell-shard": 1, limestone: 2 }, false)[0]).toEqual(["deflector-wedge", "harborOnly"]);
    expect(ids({ "shell-shard": 3 })).toEqual([["jacke", "ready"], ["deflector-wedge", "missingItems"]]);
  });

  it("stellt nach unten, was man schon hat", () => {
    expect(ids({ "shell-shard": 1, limestone: 2, "deflector-wedge": 1 })).toEqual([["jacke", "missingItems"], ["deflector-wedge", "owned"]]);
  });

  it("sagt, was noch fehlt", () => {
    expect(usesOf(withLoot, "crab-claw", carrying({ "crab-claw": 1, "scrap-metal": 1 }), true)[0]?.missing).toEqual([{ item: "algae-fiber", need: 1, have: 0 }]);
  });

  it("legt die Beute vor, aus der gleich etwas wird", () => {
    const player = carrying({ "crab-claw": 1, "shell-shard": 1, limestone: 2, salt: 3 });
    expect(lootToShow(withLoot, new Set(["crab-claw", "shell-shard", "salt"]), player, false)).toBe("shell-shard");
    expect(lootToShow(withLoot, new Set(["crab-claw", "salt"]), player, false)).toBe("crab-claw");
    expect(lootToShow(withLoot, new Set(["salt"]), player, false)).toBeNull();
    // Schon wieder ausgegeben.
    expect(lootToShow(withLoot, new Set(["venom-sac"]), player, false)).toBeNull();
  });
});

describe("Preis zu zweit", () => {
  const session = createSoloSession(withLoot, { seed: 1 });
  const priceFor = (players: readonly string[], id = "ledge-clamp") => {
    const state = { ...session.state, progress: { ...session.state.progress, crafted: [{ recipe: "ledge-clamp", players }] } };
    return pricedFor({ content: withLoot, state, localPlayer: start.id }).recipes.find((recipe) => recipe.id === id)?.cost.map(({ item }) => item);
  };

  it("lässt die Tierbeute weg, wenn der andere es schon gebaut hat", () => {
    expect(priceFor(["zweiter"])).toEqual(["scrap-metal", "algae-fiber"]);
    expect(priceFor(["zweiter"], "deflector-wedge")).toEqual(["shell-shard", "limestone"]);
  });

  it("verlangt sonst den vollen Preis", () => {
    expect(priceFor(["zweiter", start.id])).toEqual(["crab-claw", "scrap-metal", "algae-fiber"]);
    expect(pricedFor({ content: withLoot, state: session.state, localPlayer: start.id }).recipes).toEqual(withLoot.recipes.filter(({ lesson }) => !lesson));
  });
});

describe("Rezepte, die erst jemand lernen muss", () => {
  const withLesson: GameContent = { ...content, recipes: [...content.recipes, { id: "geheim", station: "harbor", cost: [{ item: "limestone", count: 1 }], result: { item: "ladder", count: 1 }, lesson: { boss: "limeback", option: "slain" } }] };
  const { state } = createSoloSession(content, { seed: 1 });
  const names = (lessons: readonly { readonly boss: string; readonly option: string }[]) =>
    pricedFor({ content: withLesson, state: { ...state, progress: { ...state.progress, lessons } }, localPlayer: start.id }).recipes.map(({ id }) => id);

  it("zeigt niemand an, bis es so weit ist", () => {
    expect(names([])).not.toContain("geheim");
    expect(names([{ boss: "limeback", option: "slain" }])).toContain("geheim");
    expect(names([{ boss: "limeback", option: "released" }])).not.toContain("geheim");
  });
});

describe("Mit den Pfeiltasten durch die Felder", () => {
  // Zwei kleine Gruppen nebeneinander, darunter eine mit fünf Feldern in zwei Reihen.
  const spots = [{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 0, y: 5 }, { x: 1, y: 5 }, { x: 2, y: 5 }, { x: 3, y: 5 }, { x: 0, y: 7 }];
  it("seitlich der Reihe nach, hinauf und hinunter zum nächstgelegenen", () => {
    expect([stepped(spots, 1, "right"), stepped(spots, 2, "left")]).toEqual([2, 1]);
    expect([stepped(spots, 1, "down"), stepped(spots, 5, "down"), stepped(spots, 5, "up"), stepped(spots, 6, "up")]).toEqual([4, 6, 1, 2]);
  });
  it("bleibt an den Enden stehen und beginnt vorn", () => {
    expect([stepped(spots, 0, "left"), stepped(spots, 0, "up"), stepped(spots, 6, "right"), stepped(spots, 6, "down")]).toEqual([0, 0, 6, 6]);
    expect([stepped(spots, -1, "down"), stepped(spots, 3, "first"), stepped(spots, 3, "last")]).toEqual([0, 0, 6]);
  });
});

describe("Sortieren", () => {
  const all = carrying({ driftwood: 6, ladder: 3, pickaxe: 1, limestone: 9 });
  it("nach Name, Menge und Neuem", () => {
    expect(sorted(content, all, "name", [])).toEqual(["limestone", "ladder", "pickaxe", "driftwood"]);
    expect(sorted(content, all, "amount", [])).toEqual(["limestone", "driftwood", "ladder", "pickaxe"]);
    expect(sorted(content, all, "new", ["pickaxe", "limestone", "ladder", "driftwood"])).toEqual(["driftwood", "ladder", "limestone", "pickaxe"]);
  });
  it("lässt nichts weg und findet auch hier", () => {
    for (const by of ["name", "amount", "new"] as const) expect(sorted(content, all, by, []).toSorted()).toEqual(["driftwood", "ladder", "limestone", "pickaxe"]);
    expect(sorted(content, all, "amount", [], "holz")).toEqual(["driftwood"]);
  });
});

describe("Fast beisammen", () => {
  const small = { ...content, recipes: content.recipes.filter(({ id }) => ["ladder", "boat-hook", "air-pouch"].includes(id)), stations: [] };
  it("nennt, wofür am wenigsten fehlt, zuerst", () => {
    const near = almostReady(small, carrying({ driftwood: 2, sailcloth: 1, "scrap-metal": 1 }));
    expect(near.map(({ id }) => id)).toEqual(["boat-hook", "air-pouch"]);
    expect(near[0]).toMatchObject({ kind: "recipe", need: 4, have: 3, missing: [{ item: "scrap-metal" }] });
  });
  it("schweigt zu Fertigem, zu Vorhandenem und zu dem, wofür man noch gar nichts hat", () => {
    expect(almostReady(small, carrying({ driftwood: 1 })).map(({ id }) => id)).toEqual(["boat-hook"]);
    expect(almostReady(small, carrying({ driftwood: 1, "boat-hook": 1 }))).toEqual([]);
    expect(almostReady(small, carrying({}))).toEqual([]);
  });
  it("nennt auch Werkplätze, solange sie nicht stehen", () => {
    const only = { ...content, recipes: [] };
    const near = (stations: readonly string[]) => almostReady(only, carrying({ driftwood: 4 }), stations).map(({ kind, id }) => [kind, id]);
    expect(near([])).toContainEqual(["station", "sewing-table"]);
    expect(near(["sewing-table"])).not.toContainEqual(["station", "sewing-table"]);
  });
});

describe("Woher eine Zutat käme", () => {
  const session = createSoloSession(content, { seed: 1 });
  const { x, y } = start.position;
  const chest = (id: string, count: number, name?: string) =>
    ({ id, kind: "storage", item: "chest", x: Math.floor(x), y: Math.floor(y) - 1, inventory: { counts: { limestone: count } }, ...(name === undefined ? {} : { name }) }) as unknown as StorageState;
  const said = (counts: Record<string, number>, ...placed: readonly StorageState[]) => storedText({ content, state: { ...session.state, placed } }, carrying(counts), "limestone");

  it("braucht keinen Hinweis, solange alles in der Tasche liegt", () => {
    expect(said({ limestone: 3 })).toBe("");
    expect(said({ limestone: 3 }, chest("a", 0, "Steine"))).toBe("");
  });
  it("nennt die Truhe beim Namen, sonst das Lager", () => {
    expect(said({ limestone: 7 }, chest("a", 4))).toBe("Tasche 7, Lager 4");
    expect(said({ limestone: 7 }, chest("a", 4, "Steine"))).toBe("Tasche 7, Steine 4");
    expect(said({}, chest("a", 4, "Steine"), chest("b", 9, "Keller"))).toBe("Keller 9, Steine 4");
  });
  it("fasst ab der dritten Truhe zusammen, ohne ein Stück zu verlieren", () => {
    expect(said({}, chest("a", 1, "Rest"), chest("b", 9, "Keller"), chest("c", 5, "Steine"), chest("d", 2))).toBe("Keller 9, Steine 5, Lager 3");
  });
});
