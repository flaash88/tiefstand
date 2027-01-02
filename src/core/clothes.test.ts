import { describe, expect, it } from "vitest";
import type { GameContent, ItemDef, ItemId, RecipeDef } from "../contracts";
import { effectsOf, lightOf } from "./clothes";
import { fight, fightContent, stranded, testSpecies } from "./testCombat";
import { testContent, testItems, testMap } from "./testContent";
import { testGame } from "./testGame";

const clothing: readonly ItemDef[] = [
  { id: "cap", kind: "clothing", slot: "head", protectionPercent: 10, effect: { saltStormSightTiles: 3 } },
  { id: "jacket", kind: "clothing", slot: "chest", protectionPercent: 25, effect: { jellyfishAndMorayAirSavedSeconds: 1 } },
  { id: "coat", kind: "clothing", slot: "chest", protectionPercent: 50, effect: {} },
  { id: "trousers", kind: "clothing", slot: "legs", protectionPercent: 10, effect: { climbSpeedFactor: 1.25 } },
  { id: "boots", kind: "clothing", slot: "feet", protectionPercent: 5, effect: { hearingRangeFactor: 0.5 } },
  { id: "flippers", kind: "clothing", slot: "fins", protectionPercent: 0, effect: { swimSpeedFactor: 1.5 } },
  { id: "belt-lamp", kind: "clothing", slot: "light", protectionPercent: 0, effect: { light: 6 } },
  { id: "glow-cap", kind: "clothing", slot: "head", protectionPercent: 0, effect: { light: 3 } },
];
const made = (item: ItemId): RecipeDef => ({ id: item, station: "anywhere", cost: [{ item: "chalk", count: 1 }], result: { item, count: 1 } });
const recipes = ["jacket", "coat", "bottle", "tank"].map(made);
const dressed = (content: GameContent): GameContent => ({ ...content, items: [...content.items, ...clothing], recipes });
const LAND = ["....", "....", "####"];
const start = (counts: Record<ItemId, number>, ids?: readonly string[], rows = LAND, surfaceY?: number) => {
  const g = testGame(dressed(testContent(testMap(rows, { x: 1, y: 1 }, surfaceY), { items: testItems })), ids);
  for (const id of ids ?? ["a"]) g.dress(id, counts);
  g.step();
  return g;
};
/** Alles liegt in der Tasche, angezogen ist nichts. */
const packed = (counts: Record<ItemId, number>, ids?: readonly string[]) => {
  const g = start({}, ids);
  for (const id of ids ?? ["a"]) g.give(id, counts);
  return g;
};
const NOTHING = { head: null, chest: null, legs: null, feet: null, air: null, light: null };

describe("Die sechs Plätze", () => {
  it("sind am Anfang leer", () => {
    expect(start({}).focus().outfit).toEqual(NOTHING);
  });

  it("bleiben leer, bis man etwas anzieht", () => {
    const g = packed({ cap: 1, jacket: 1, trousers: 1, boots: 1, tank: 1 });
    g.run(1);
    expect(g.focus().outfit).toEqual(NOTHING);
    expect(g.player().maxAirSeconds).toBe(30);
    for (const item of ["cap", "jacket", "trousers", "boots"]) g.command("a", { type: "wear", item });
    expect(g.focus().outfit).toEqual({ ...NOTHING, head: "cap", chest: "jacket", legs: "trousers", feet: "boots" });
  });

  it("nehmen auf Befehl etwas anderes auf, das Alte bleibt in der Tasche", () => {
    const g = packed({ jacket: 1, coat: 1 });
    g.command("a", { type: "wear", item: "coat" });
    g.command("a", { type: "wear", item: "jacket" });
    expect(g.focus().outfit?.chest).toBe("jacket");
    expect(g.player().inventory.slots?.filter(Boolean)).toEqual([{ item: "coat", count: 1 }]);
    expect(g.counts()).toEqual({ jacket: 1, coat: 1 });
  });

  it("bleiben leer, wenn man etwas ablegt", () => {
    const g = start({ jacket: 1 });
    g.command("a", { type: "takeOff", slot: "chest" });
    g.run(1);
    expect(g.focus().outfit?.chest).toBeNull();
    expect(g.counts()).toEqual({ jacket: 1 });
    g.command("a", { type: "wear", item: "jacket" });
    expect(g.focus().outfit?.chest).toBe("jacket");
    expect(g.rejections()).toEqual([]);
  });

  it("merken sich jedes Ablegen für sich", () => {
    const g = start({ cap: 1, jacket: 1 });
    g.command("a", { type: "takeOff", slot: "chest" });
    g.command("a", { type: "takeOff", slot: "head" });
    expect(g.focus().outfit).toEqual(NOTHING);
  });

  it("nehmen nichts, was man nicht hat oder nicht anziehen kann", () => {
    const g = start({ chalk: 1 });
    g.command("a", { type: "wear", item: "jacket" });
    g.command("a", { type: "wear", item: "chalk" });
    g.command("a", { type: "wear", item: "pickaxe" });
    g.command("a", { type: "takeOff", slot: "tail" as "head" });
    expect(g.rejections()).toEqual(["missingItems", "unknownId", "unknownId", "unknownId"]);
  });

  it("gehören jedem selbst", () => {
    const g = start({ jacket: 1 }, ["a", "b"]);
    g.command("a", { type: "takeOff", slot: "chest" });
    expect([g.focus("a").outfit?.chest, g.focus("b").outfit?.chest]).toEqual([null, "jacket"]);
  });

  it("geben her, was nicht mehr da ist", () => {
    const g = start({ jacket: 1 });
    g.give("a", { coat: 1 });
    expect(g.focus().outfit?.chest).toBeNull();
    g.step();
    expect(g.focus().outfit?.chest).toBeNull();
  });
});

describe("Frisch Gecraftetes", () => {
  it("liegt in der Tasche, bis man es anzieht", () => {
    const g = start({ chalk: 1 });
    g.command("a", { type: "craft", recipe: "coat" });
    expect(g.focus().outfit?.chest).toBeNull();
    g.command("a", { type: "wear", item: "coat" });
    expect(g.focus().outfit?.chest).toBe("coat");
  });

  it("zieht niemandem aus, was er trägt", () => {
    const g = start({ jacket: 1, chalk: 1 });
    g.command("a", { type: "craft", recipe: "coat" });
    expect(g.focus().outfit?.chest).toBe("jacket");
  });

  it("gibt es nicht zweimal", () => {
    const g = start({ jacket: 1, chalk: 1 });
    g.command("a", { type: "craft", recipe: "jacket" });
    expect(g.rejections()).toEqual(["alreadyDone"]);
  });

  it("lässt bei der Luft das Bessere an", () => {
    const g = start({ tank: 1, chalk: 1 });
    g.command("a", { type: "craft", recipe: "bottle" });
    g.step();
    expect(g.player().maxAirSeconds).toBe(55);
  });

  it("ersetzt auch bei der Luft nichts von selbst", () => {
    const g = start({ bottle: 1, chalk: 1 });
    g.command("a", { type: "craft", recipe: "tank" });
    g.step();
    expect(g.player().maxAirSeconds).toBe(40);
    g.command("a", { type: "wear", item: "tank" });
    g.step();
    expect(g.player().maxAirSeconds).toBe(55);
  });
});

describe("Luft", () => {
  it("zählt nur am Platz für Luft", () => {
    const g = start({ bottle: 1, tank: 1 });
    expect(g.player().maxAirSeconds).toBe(55);
    g.command("a", { type: "wear", item: "bottle" });
    g.step();
    expect(g.player().maxAirSeconds).toBe(40);
    g.command("a", { type: "takeOff", slot: "air" });
    g.step();
    expect(g.player()).toMatchObject({ maxAirSeconds: 30, airSeconds: 30 });
  });

  it("reicht nach dem Ablegen unter Wasser noch bis zum Auftauchen", () => {
    const g = start({ tank: 1 }, undefined, ["......", "......", "##....", "##....", "##....", "######"], 2);
    const shore = g.player().position;
    g.patchPlayer("a", { position: { x: 4, y: 5 }, airSeconds: 55 });
    g.command("a", { type: "takeOff", slot: "air" });
    g.step();
    expect(g.player().maxAirSeconds).toBe(55);
    expect(g.player().airSeconds).toBeGreaterThan(50);
    expect(g.player().airSeconds).toBeLessThan(55);
    g.patchPlayer("a", { position: shore, velocity: { x: 0, y: 0 } });
    g.step();
    expect(g.player()).toMatchObject({ maxAirSeconds: 30, airSeconds: 30 });
  });

  it("sieht man nur im Wasser", () => {
    expect(start({ bottle: 1 }).focus().outfit?.air).toBeNull();
    expect(start({ bottle: 1 }, undefined, LAND, 0).focus().outfit?.air).toBe("bottle");
  });
});

describe("Stiefel und Flossen", () => {
  /** Rechts tiefes Wasser, links ein Ufer. */
  const SHORE = ["..........", "..........", "###.......", "###.......", "###.......", "##########"];

  it("wechseln an der Wasseroberfläche von selbst, hin und zurück", () => {
    const g = start({ boots: 1, flippers: 1 }, undefined, SHORE, 2);
    expect(g.focus().outfit?.feet).toBe("boots");
    g.patchPlayer("a", { position: { x: 6, y: 5 } });
    g.step();
    expect(g.focus().outfit?.feet).toBe("flippers");
    g.patchPlayer("a", { position: { x: 1.5, y: 2 }, velocity: { x: 0, y: 0 } });
    g.step();
    expect(g.focus().outfit?.feet).toBe("boots");
  });

  it("bleiben an, wenn das andere fehlt oder abgelegt ist", () => {
    expect(start({ boots: 1 }, undefined, LAND, 0).focus().outfit?.feet).toBe("boots");
    expect(start({ flippers: 1 }).focus().outfit?.feet).toBeNull();
    const g = start({ boots: 1, flippers: 1 }, undefined, LAND, 0);
    g.command("a", { type: "takeOff", slot: "fins" });
    expect(g.focus().outfit?.feet).toBe("boots");
  });

  it("machen im Wasser schneller", () => {
    const wayOf = (counts: Record<ItemId, number>) => {
      const g = start(counts, undefined, [".".repeat(20), ".".repeat(20), ".".repeat(20), "#".repeat(20)], 0);
      g.run(0.5, { a: { moveX: 1 } });
      const from = g.player().position.x;
      g.run(0.5, { a: { moveX: 1 } });
      return g.player().position.x - from;
    };
    expect(wayOf({ flippers: 1 }) / wayOf({})).toBeCloseTo(1.5, 1);
  });
});

describe("Schutz und Wirkung", () => {
  const FLOOR = [".".repeat(30), ".".repeat(30), ".".repeat(30), ".".repeat(30), "#".repeat(30)];
  const met = (counts: Record<ItemId, number>, x: number, facing: "left" | "right" = "left") => {
    const species = testSpecies.map((def) => ({ ...def, sight: 10 }));
    const g = fight([stranded("crab", x, 4, { facing })], { ...dressed(fightContent(FLOOR, { x: 10, y: 3 })), species });
    g.dress("a", { ...g.counts(), ...counts });
    return g;
  };
  const lostTo = (counts: Record<ItemId, number>) => {
    const g = met(counts, 12);
    g.runUntil(() => g.heard("playerHurt").length > 0);
    return 100 - g.fighter().health;
  };

  it("jedes Teil fängt seinen Anteil ab, zusammen die Summe", () => {
    expect(lostTo({})).toBe(12);
    expect(lostTo({ jacket: 1 })).toBeCloseTo(9);
    expect(lostTo({ cap: 1, jacket: 1, trousers: 1, boots: 1 })).toBeCloseTo(6);
  });

  it("auch ein kleiner Schutz geht nicht beim Runden verloren", () => {
    expect(lostTo({ boots: 1 })).toBeCloseTo(11.4);
  });

  it("die Hose klettert schneller", () => {
    const climbed = (counts: Record<ItemId, number>) => {
      const g = start(counts, undefined, [...Array.from({ length: 12 }, () => ".H.."), "####"]);
      g.patchPlayer("a", { position: { x: 1.5, y: 12 } });
      g.run(0.2, { a: { moveY: -1 } });
      const from = g.player().position.y;
      g.run(1, { a: { moveY: -1 } });
      return from - g.player().position.y;
    };
    expect(climbed({ trousers: 1 }) / climbed({})).toBeCloseTo(1.25, 2);
  });

  describe("Stiefel", () => {
    /** Die Figur steht bei 10,5, die Krabbe sieht zehn Felder weit. */
    const isNoticed = (counts: Record<ItemId, number>, x: number, facing: "left" | "right") => {
      const g = met(counts, x, facing);
      g.step();
      return g.actor()?.action.target === "a";
    };

    it("Wer einem den Rücken kehrt, hört einen erst aus der Nähe", () => {
      expect([isNoticed({}, 18, "right"), isNoticed({ boots: 1 }, 18, "right"), isNoticed({ boots: 1 }, 14, "right")]).toEqual([true, false, true]);
    });

    it("Wer herschaut, sieht einen so weit wie immer", () => {
      expect([isNoticed({ boots: 1 }, 18, "left"), isNoticed({ boots: 1 }, 22, "left")]).toEqual([true, false]);
    });

    it("Wer schon Bescheid weiß, vergisst nichts", () => {
      const g = met({ boots: 1 }, 14, "right");
      g.step();
      g.patch({ actors: [{ ...g.actor()!, facing: "right" }] });
      g.patchPlayer("a", { position: { x: 6, y: 4 } });
      g.step();
      expect(g.actor()?.action.target).toBe("a");
    });
  });

  it("Mütze und Jacke geben ihre Werte her, für Sturm und Quallen", () => {
    const content = dressed(testContent(testMap(LAND, { x: 1, y: 1 })));
    const g = start({ cap: 1, jacket: 1 });
    expect(effectsOf(content, g.player(), false)).toMatchObject({ saltStormSightTiles: 3, jellyfishAndMorayAirSavedSeconds: 1, climbSpeedFactor: 1 });
  });
});

describe("Licht an der Figur", () => {
  const lightAt = (g: ReturnType<typeof start>, id = "a") => lightOf(dressed(testContent(testMap(LAND, { x: 1, y: 1 }), { items: testItems })), g.player(id));

  it("leuchtet, was man angezogen hat, in der Tasche nicht", () => {
    expect(lightAt(start({}))).toBe(0);
    expect(lightAt(packed({ "belt-lamp": 1 }))).toBe(0);
    expect(lightAt(start({ "belt-lamp": 1 }))).toBe(6);
  });

  it("zählt das Weiteste, wenn mehreres leuchtet, an jedem Platz", () => {
    expect(lightAt(start({ "glow-cap": 1 }))).toBe(3);
    expect(lightAt(start({ "glow-cap": 1, "belt-lamp": 1 }))).toBe(6);
  });

  it("gilt für jede Figur einzeln", () => {
    const g = start({}, ["a", "b"]);
    g.dress("b", { "belt-lamp": 1 });
    expect([lightAt(g), lightAt(g, "b")]).toEqual([0, 6]);
  });
});
