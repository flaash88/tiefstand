import { describe, expect, it } from "vitest";
import { houseBenches } from "./testBenches";
import type { GameContent, ItemDef, PlayerState, RecipeDef } from "../contracts";
import texts from "../../content/texte/oberflaeche.json";
import { createSoloSession } from "../core/soloSession";
import { testContent, testMap } from "../core/testContent";
import { amountsFor, filtersOf, groupOf, groupOfItem, GROUPS, moved, pinView, placeOfRecipe, sectionsOf, timesOf, withShades, type Filter } from "./recipes";
import { loadWorld } from "../engine/content";
import { ownPlayer } from "./views";

const make = (id: string, cost: Record<string, number>, change: Partial<RecipeDef> = {}): RecipeDef => ({
  id,
  station: "anywhere",
  cost: Object.entries(cost).map(([item, count]) => ({ item, count })),
  result: { item: id, count: 1 },
  ...change,
});
const items: readonly ItemDef[] = [
  { id: "kalk", kind: "material" },
  { id: "holz", kind: "material" },
  { id: "saege", kind: "tool", miningPower: 1 },
  { id: "tasche", kind: "tool", airBonusSeconds: 15 },
  { id: "block", kind: "placeable", places: "ladder" },
  { id: "suppe", kind: "material" },
];
const names: Record<string, string> = { kalk: "Kalkstein", holz: "Treibholz", saege: "Große Säge", tasche: "Lufttasche", block: "Riffblock", suppe: "Süße Suppe" };
const map = testMap(["....", "####"], { x: 1, y: 0 }, 1);
const contentWith = (recipes: readonly RecipeDef[], all = items, called = names): GameContent => {
  const base = testContent(map, { items: all, recipes });
  return { ...base, texts: { ...base.texts, items: Object.fromEntries(Object.entries(called).map(([id, name]) => [id, { name, description: "" }])) } };
};
const content = contentWith([
  make("saege", { holz: 9 }),
  make("tasche", { kalk: 5 }),
  make("block", { kalk: 2 }),
  make("suppe", { holz: 1 }, { group: "food", station: "harbor" }),
]);
const start = ownPlayer(createSoloSession(content, { seed: 1 }));
const carrying = (counts: Record<string, number>): PlayerState => ({ ...start, inventory: { counts } });
const order = (player: PlayerState, inHarbor = true, liked: readonly string[] = [], query = "", from = content, only: Filter | null = null) =>
  sectionsOf(from, player, houseBenches(inHarbor), new Set(liked), query, only).map(({ id, recipes }) => [id, ...recipes.map((recipe) => recipe.id)]);

describe("Rezepte in Gruppen", () => {
  it("leitet die Gruppe aus dem Ergebnis ab, solange keine dabeisteht", () => {
    expect(content.recipes.map((recipe) => groupOf(content, recipe))).toEqual(["tool", "diving", "building", "food"]);
  });
  it("zählt, was nur in etwas anderem steckt, zum Material und nicht zu den Bauteilen", () => {
    const real = loadWorld();
    const bracket = real.recipes.find(({ id }) => id === "sluice-bracket");
    expect(bracket && groupOf(real, bracket)).toBe("material");
    expect(groupOfItem(real, "sluice-bracket")).toBe("material");
    expect(["limestone", "ladder", "rest-place", "bucket", "air-pouch"].map((id) => groupOfItem(real, id))).toEqual(["material", "building", "building", "tool", "diving"]);
  });
  it("zeigt nur Gruppen, in denen es etwas gibt", () => {
    expect(order(carrying({}))).toEqual([["tool", "saege"], ["diving", "tasche"], ["building", "block"], ["food", "suppe"]]);
  });
  it("stellt nach oben, was gerade geht, und führt es unten nicht noch einmal", () => {
    expect(order(carrying({ kalk: 2 }))).toEqual([["now", "block"], ["tool", "saege"], ["diving", "tasche"], ["food", "suppe"]]);
  });
  it("lässt weg, was nur im Haus geht, wenn man draußen ist", () => {
    expect(order(carrying({ holz: 1 }))[0]).toEqual(["now", "suppe"]);
    expect(order(carrying({ holz: 1 }), false).map(([id]) => id)).not.toContain("now");
  });
  it("sammelt Lieblinge und stellt sie unter „Sofort craftbar“ voran", () => {
    expect(order(carrying({}), true, ["block"])[0]).toEqual(["favourites", "block"]);
    expect(order(carrying({ kalk: 5 }), true, ["block"])[0]).toEqual(["now", "block", "tasche"]);
  });
  it("stellt fertiges Werkzeug ans Ende seiner Gruppe", () => {
    const two = contentWith([make("saege", { holz: 1 }), make("hacke", { holz: 9 })], [...items, { id: "hacke", kind: "tool", miningPower: 1 }]);
    expect(order(carrying({ saege: 1 }), true, [], "", two)).toEqual([["tool", "hacke", "saege"]]);
  });
});

describe("Eine Gruppe allein", () => {
  const many = contentWith([
    ...content.recipes,
    ...["a", "b", "c"].map((id) => make(id, { holz: 3 }, { group: "building" })),
  ], [...items, ...["a", "b", "c"].map((id) => ({ id, kind: "material" as const }))]);
  const filters = (player: PlayerState, liked: readonly string[] = [], from = many) => filtersOf(from, player, houseBenches(true), new Set(liked));

  it("hat kein Zeichen, wenn nichts darin ist", () => {
    expect(filters(carrying({}))).toEqual(["tool", "diving", "building", "food"]);
  });
  it("stellt „Sofort craftbar“ und Lieblinge voran", () => {
    expect(filters(carrying({ kalk: 2 }), ["saege"])).toEqual(["now", "favourites", "tool", "diving", "building", "food"]);
  });
  it("braucht bei sechs Rezepten keine Zeichen, bei sieben schon", () => {
    const six = { ...many, recipes: many.recipes.slice(0, 6) };
    expect(filters(carrying({ kalk: 2 }), ["saege"], six)).toEqual([]);
    expect(many.recipes).toHaveLength(7);
  });
  it("zeigt sie ganz, auch was gerade geht oder Liebling ist", () => {
    expect(order(carrying({ kalk: 2 }), true, ["b"], "", many, "building")).toEqual([["building", "block", "a", "b", "c"]]);
  });
  it("zeigt alle Lieblinge, auch die, die gerade gehen", () => {
    expect(order(carrying({ kalk: 2 }), true, ["block", "saege"], "", many, "favourites")).toEqual([["favourites", "block", "saege"]]);
  });
});

describe("Suche", () => {
  it.each(["säge", "SAGE", "saege", "  grosse sä", "große säge"])("findet die Große Säge mit „%s“", (query) => {
    expect(order(carrying({}), true, [], query)).toEqual([["named", "saege"]]);
  });
  it("findet auch, wofür man eine Zutat braucht, das Naheliegende zuerst", () => {
    expect(order(carrying({}), true, [], "kalk")).toEqual([["needing", "block", "tasche"]]);
    expect(order(carrying({}), true, [], "holz")).toEqual([["needing", "suppe", "saege"]]);
  });
  it("verbindet Name und Zutat", () => expect(order(carrying({}), true, [], "luft kalk")).toEqual([["needing", "tasche"]]));
  it("bleibt leer, wenn nichts passt", () => expect(order(carrying({}), true, [], "wolke")).toEqual([]));
  it("zeigt bei lauter Leerzeichen wieder alles", () => expect(order(carrying({}), true, [], "   ")).toHaveLength(4));
});

describe("60 erfundene Rezepte", () => {
  const CRAFTED = GROUPS.filter((group) => group !== "material");
  const many = Array.from({ length: 60 }, (_, index) => make(`ding-${index}`, { kalk: 1 + (index % 9), holz: 1 + (index % 4) }, { group: CRAFTED[index % CRAFTED.length] ?? "tool" }));
  const big = contentWith(many, [...items, ...many.map(({ id }): ItemDef => ({ id, kind: "material" }))], { ...names, ...Object.fromEntries(many.map(({ id }) => [id, id])) });

  it.each([0, 4, 99])("stehen mit je %i Kalk und Holz jedes genau einmal da", (count) => {
    const shown = sectionsOf(big, carrying({ kalk: count, holz: count }), houseBenches(true), new Set(["ding-3", "ding-40"])).flatMap(({ recipes }) => recipes.map(({ id }) => id));
    expect(shown.toSorted()).toEqual(many.map(({ id }) => id).toSorted());
  });
  it("lassen sich mit einer Taste ganz durchlaufen, hin und zurück", () => {
    const sections = sectionsOf(big, carrying({ kalk: 4, holz: 4 }), houseBenches(true), new Set());
    const walk = (from: string | null, move: "next" | "previous") => {
      const seen = [from];
      for (let i = 0; i < 80; i++) seen.push(moved(sections, seen.at(-1) ?? null, move));
      return new Set(seen);
    };
    expect(walk(moved(sections, null, "first"), "next").size).toBe(60);
    expect(walk(moved(sections, "ding-0", "last"), "previous").size).toBe(60);
  });
  it("springen gruppenweise", () => {
    const sections = sectionsOf(big, carrying({}), houseBenches(true), new Set());
    const [first, second] = sections;
    const top = first?.recipes[0]?.id ?? "";
    const next = moved(sections, top, "nextSection");
    expect(next).toBe(second?.recipes[0]?.id);
    expect(moved(sections, second?.recipes[1]?.id ?? "", "previousSection")).toBe(next);
    expect(moved(sections, next, "previousSection")).toBe(top);
    expect(moved(sections, top, "previousSection")).toBe(top);
  });
});

it("wählt das erste Rezept, wenn das bisherige nicht mehr dasteht", () => {
  const sections = sectionsOf(content, carrying({}), houseBenches(true), new Set(), "kalk");
  expect(moved(sections, "saege", "next")).toBe("block");
  expect(moved([], "saege", "next")).toBeNull();
});

describe("Angeheftetes Rezept", () => {
  const recipeOf = (id: string) => content.recipes.find((recipe) => recipe.id === id) as RecipeDef;
  it("nennt nur, was noch fehlt", () => {
    expect(pinView(content, recipeOf("tasche"), carrying({ kalk: 2 }), houseBenches(false))).toEqual({ status: "missingItems", missing: [{ item: "kalk", need: 5, have: 2 }] });
    expect(pinView(content, recipeOf("tasche"), carrying({ kalk: 5 }), houseBenches(false))).toEqual({ status: "ready", missing: [] });
  });
  it("sagt, wenn es am Ort liegt, und verschwindet, wenn man es hat", () => {
    expect(pinView(content, recipeOf("suppe"), carrying({ holz: 1 }), houseBenches(false))).toEqual({ status: "harborOnly", missing: [] });
    expect(pinView(content, recipeOf("tasche"), carrying({ tasche: 1 }), houseBenches(false))).toBeNull();
    expect(pinView(content, recipeOf("block"), carrying({ block: 3 }), houseBenches(false))?.status).toBe("missingItems");
  });
});

describe("Mengen", () => {
  it("bietet nur an, wofür es reicht", () => {
    expect([0, 1, 2, 4, 5].map(amountsFor)).toEqual([["one"], ["one"], ["one", "most"], ["one", "most"], ["one", "five", "most"]]);
  });
  it("craftet nie mehr, als möglich ist, und nie weniger als einmal", () => {
    expect([timesOf("one", 7), timesOf("five", 7), timesOf("five", 3), timesOf("most", 7), timesOf("most", 0), timesOf("most", 5000)]).toEqual([1, 5, 3, 7, 1, 99]);
  });
});

describe("Werkplätze", () => {
  it("weiß, wo man etwas macht", () => {
    expect([make("a", {}), make("b", {}, { station: "harbor" }), make("c", {}, { station: "harbor", needs: "kitchen" })].map(placeOfRecipe)).toEqual(["hand", "workbench", "kitchen"]);
  });
  it("zeigt alles von einem Werkplatz auf einmal, auch was gerade geht", () => {
    expect(order(carrying({ kalk: 2 }), true, [], "", content, "at:hand").flat()).toEqual(["at:hand", "block", "tasche", "saege"]);
    expect(order(carrying({}), true, [], "", content, "at:workbench")).toEqual([["at:workbench", "suppe"]]);
  });
});

describe("Werkplätze im Spiel", () => {
  const real = loadWorld();
  it("haben alle Namen und Beschreibung", () => {
    const named = texts.desk.places as Readonly<Record<string, object>>;
    for (const id of ["workbench", "forge", ...(real.stations ?? []).map((station) => station.id)]) expect({ id, ...named[id] }).toMatchObject({ name: expect.any(String), about: expect.any(String) });
  });
});

describe("Schattenrisse", () => {
  const veiled = ["x1", "x2", "x3", "x4"].map((id) => make(id, { kalk: 1 }, { group: "tool" }));
  const rum = make("rum", { kalk: 1 }, { group: "clothing", needs: "sewing-table" });
  const shaded = (player: PlayerState, query = "", only: Filter | null = null) =>
    withShades(content, sectionsOf(content, player, houseBenches(true), new Set(), query, only), [...veiled, rum], query, only).map(({ id, recipes, shades }) => [id, recipes.length, shades.length]);

  it("stehen in ihrer Gruppe, höchstens drei, auch wo man noch nichts kennt", () => {
    expect(shaded(carrying({}))).toEqual([["tool", 1, 3], ["diving", 1, 0], ["building", 1, 0], ["food", 1, 0], ["clothing", 0, 1]]);
  });
  it("verraten nichts unter „Sofort craftbar“ und beim Suchen", () => {
    expect(shaded(carrying({ kalk: 2 }))[0]).toEqual(["now", 1, 0]);
    expect(shaded(carrying({}), "x1")).toEqual([]);
    expect(shaded(carrying({}), "holz").every(([, , shades]) => shades === 0)).toBe(true);
  });
  it("stehen auch bei ihrem Werkplatz", () => {
    expect(shaded(carrying({}), "", "at:sewing-table")).toEqual([["at:sewing-table", 0, 1]]);
    expect(shaded(carrying({}), "", "at:workbench")).toEqual([["at:workbench", 1, 0]]);
  });
});
