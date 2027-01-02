import { describe, expect, it } from "vitest";
import type { ItemDef, ItemValues } from "../contracts";
import { fightingItems, testCombat } from "./testCombat";
import { testContent, testItems, testMap, testTuning } from "./testContent";
import { testGame } from "./testGame";
import { valuesOf } from "./values";

const extra: readonly ItemDef[] = [
  { id: "drill", kind: "tool", miningPower: 2 },
  { id: "lamp", kind: "placeable", places: "lamp" },
  { id: "clamp", kind: "gadget", use: { kind: "clamp", holdSeconds: 4, ropeLength: 9, descendSpeed: 3 } },
  { id: "belt-lamp", kind: "clothing", slot: "light", protectionPercent: 0, effect: { light: 5 } },
];
const content = testContent(testMap(["....", "####"], { x: 1, y: 0 }), {
  items: [...testItems, ...fightingItems, ...extra],
  tuning: { ...testTuning, combat: testCombat },
});

function valued(item: string, counts: Record<string, number> = {}, worn: { melee?: string; gadget?: string } = {}): ItemValues {
  const g = testGame(content);
  g.dress("a", counts);
  const { fighter } = g.player();
  if (!fighter) throw new Error("Ohne Kämpfer lässt sich nichts tragen");
  g.patchPlayer("a", { fighter: { ...fighter, equipment: { ...fighter.equipment, ...worn } } });
  return valuesOf(content, g.player(), item);
}
const short = ({ values }: ItemValues) => values.map(({ kind, value, difference }) => [kind, value, difference]);

describe("Werte der Dinge", () => {
  it("vergleicht eine Waffe mit der, die am selben Platz steckt", () => {
    const hammer = valued("hammer", { hook: 1 }, { melee: "hook" });
    expect(hammer).toMatchObject({ against: "hook", isWorn: false });
    expect(short(hammer)).toEqual([["damage", 20, 10], ["heavyDamage", 30, 18], ["pace", 1.25, -1.25], ["reach", 2, -1]]);
    expect(hammer.values[0]).toEqual({ kind: "damage", value: 20, worn: 10, difference: 10 });
  });

  it("vergleicht nichts mit sich selbst und nichts mit einem leeren Platz", () => {
    for (const [values, isWorn] of [[valued("hook", { hook: 1 }, { melee: "hook" }), true], [valued("harpoon", { hook: 1 }, { melee: "hook" }), false]] as const) {
      expect(values).toMatchObject({ against: null, isWorn });
      expect(values.values.map(({ difference }) => difference)).toEqual([null, null, null, null]);
    }
  });

  it("rechnet das Tempo einer Fernwaffe von Schuss zu Schuss", () => {
    expect(short(valued("harpoon"))).toEqual([["damage", 18, null], ["heavyDamage", 18, null], ["pace", 0.71, null], ["reach", 10, null]]);
  });

  it("vergleicht Tauchzeug mit dem getragenen und Werkzeug mit dem besten, das man hat", () => {
    expect(valued("tank", { bottle: 1 })).toEqual({ against: "bottle", isWorn: false, values: [{ kind: "airSeconds", value: 25, worn: 10, difference: 15 }] });
    expect(valued("bottle", { bottle: 1, tank: 1 })).toMatchObject({ against: "tank", isWorn: false, values: [{ difference: -15 }] });
    expect(valued("tank", { bottle: 1, tank: 1 })).toMatchObject({ against: null, isWorn: true });
    expect(valued("drill", { pickaxe: 1, tank: 1 })).toMatchObject({ against: "pickaxe", values: [{ kind: "miningPower", value: 2, difference: 1 }] });
  });

  it("nennt bei Verschiedenem nur, was beide können", () => {
    const clamp = valued("clamp", { bucket: 1 }, { gadget: "bucket" });
    expect(clamp).toMatchObject({ against: "bucket", values: [{ kind: "holdSeconds", worn: null, difference: null }, { kind: "ropeLength" }] });
    expect(short(valued("bucket"))).toEqual([["charges", 2, null], ["reach", 3, null]]);
  });

  describe("bei Kleidung", () => {
    const jacket: ItemDef = { id: "jacket", kind: "clothing", slot: "chest", protectionPercent: 4, effect: { jellyfishAndMorayAirSavedSeconds: 1 } };
    const coat: ItemDef = { id: "coat", kind: "clothing", slot: "chest", protectionPercent: 7, effect: {} };
    const boots: ItemDef = { id: "boots", kind: "clothing", slot: "feet", protectionPercent: 1, effect: { hearingRangeFactor: 0.75 } };
    const closet = { ...content, items: [...content.items, jacket, coat, boots] };
    const at = (item: string, counts: Record<string, number>, worn?: Record<string, string | null>) => {
      const g = testGame(closet);
      g.dress("a", counts);
      if (worn) g.patchPlayer("a", { worn });
      return valuesOf(closet, g.player(), item);
    };

    it("vergleicht sie mit dem Teil am selben Platz", () => {
      expect(at("coat", { jacket: 1, boots: 1 })).toEqual({ against: "jacket", isWorn: false, values: [{ kind: "protection", value: 7, worn: 4, difference: 3 }] });
      expect(short(at("jacket", { coat: 1 }))).toEqual([["protection", 4, -3], ["hazardAirSeconds", 1, null]]);
      expect(at("jacket", { jacket: 1 })).toMatchObject({ against: null, isWorn: true });
      expect(short(at("boots", {}))).toEqual([["protection", 1, null], ["stealth", 25, null]]);
    });

    it("vergleicht nichts mit einem leeren Platz", () => {
      expect(at("coat", { jacket: 1 }, { chest: null })).toMatchObject({ against: null, isWorn: false });
      expect(at("jacket", { jacket: 1 }, { chest: null })).toMatchObject({ against: null, isWorn: false });
    });
  });

  it("vergleicht Tauchzeug mit dem am Platz für Luft, auch wenn man Besseres dabeihat", () => {
    const g = testGame(content);
    g.give("a", { bottle: 1, tank: 1 });
    g.command("a", { type: "wear", item: "bottle" });
    expect(valuesOf(content, g.player(), "tank")).toMatchObject({ against: "bottle", values: [{ kind: "airSeconds", difference: 15 }] });
  });

  it("kennt Essen und Licht, bei Material bleibt es leer", () => {
    expect(short(valued("soup"))).toEqual([["heals", 30, null], ["airSeconds", 10, null], ["damageFactor", 2, null], ["boostSeconds", 300, null]]);
    expect(short(valued("lamp"))).toEqual([["light", 6, null]]);
    expect(short(valued("belt-lamp"))).toContainEqual(["light", 5, null]);
    for (const item of ["ore", "block", "gibt es nicht"]) expect(valued(item)).toEqual({ values: [], against: null, isWorn: false });
  });
});
