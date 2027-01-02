import type { ForgeTuning, GameContent, InputFrame, ItemDef, PlacedState, RecipeDef, SlotStack, UpgradeDef } from "../contracts";
import { fightContent, fightingItems } from "./testCombat";
import { testItems } from "./testContent";
import { testGame } from "./testGame";

/** Runde Werte für Tests. Im Spiel stehen sie in content/spielwerte.json. */
export const testForge: ForgeTuning = { heatSeconds: 2, coolSeconds: 6, beatSeconds: 1, windowSeconds: 0.1, blows: 4, fineBlows: 3 };

export const forgeRecipes: readonly RecipeDef[] = [
  { id: "hook", station: "harbor", needs: "forge", handiwork: "forge", cost: [{ item: "ore", count: 2 }], result: { item: "hook", count: 1 } },
  { id: "harpoon", station: "harbor", needs: "forge", handiwork: "forge", level: 2, cost: [{ item: "ore", count: 1 }], result: { item: "harpoon", count: 1 } },
  { id: "ladder", station: "anywhere", cost: [{ item: "chalk", count: 1 }], result: { item: "ladder", count: 1 } },
];
export const forgeUpgrades: readonly UpgradeDef[] = [
  { id: "hook-1", item: "hook", step: 1, needs: "forge", handiwork: "forge", cost: [{ item: "ore", count: 1 }, { item: "claw", count: 1 }], gives: { damageFactor: 1.25, reach: 1 } },
  { id: "hook-2", item: "hook", step: 2, needs: "forge", cost: [{ item: "ore", count: 1 }], gives: { damageFactor: 1.2 } },
  { id: "hammer-1", item: "hammer", step: 1, needs: "forge", cost: [{ item: "ore", count: 1 }], gives: { damageFactor: 1.25, heavySoonerSeconds: 0.1 } },
  { id: "harpoon-1", item: "harpoon", step: 1, needs: "forge", cost: [{ item: "ore", count: 1 }], gives: { damageFactor: 1.25, shotSpeedFactor: 1.5 } },
  { id: "pickaxe-1", item: "pickaxe", step: 1, needs: "forge", cost: [{ item: "ore", count: 1 }], gives: { miningSpeedFactor: 2 } },
];
const FINE = { gives: { damageFactor: 1.1 }, refineCost: [{ item: "chalk", count: 1 }] };
const items: readonly ItemDef[] = [
  ...testItems,
  ...fightingItems.map((item): ItemDef => (item.id === "hook" ? { ...item, fine: FINE } : item)),
  { id: "forge", kind: "fixture", sets: "station", takeSeconds: 0.5, bench: { station: "forge", width: 3, upgrades: [{ cost: [] }] } },
  { id: "chest", kind: "fixture", sets: "storage", takeSeconds: 0.5 },
];

const AIR = ".".repeat(40);
export const YARD = [AIR, AIR, AIR, AIR, "#".repeat(40)];
export function forgeContent(rows: readonly string[] = YARD, surfaceY?: number): GameContent {
  const base = fightContent(rows, { x: 10, y: 3 }, [], surfaceY);
  return { ...base, items, recipes: forgeRecipes, upgrades: forgeUpgrades, tuning: { ...base.tuning, stationReach: 8, handiwork: { forge: testForge }, bag: { slots: 6, storageSlots: 4, stacks: { material: 20 } } } };
}

export const bagOf = (...stacks: readonly (SlotStack | null)[]) => {
  const slots = [...stacks, ...Array.from({ length: 6 - stacks.length }, () => null)];
  const counts: Record<string, number> = {};
  for (const stack of stacks) if (stack) counts[stack.item] = (counts[stack.item] ?? 0) + stack.count;
  return { counts, slots, aside: [] };
};

export const FORGE: PlacedState = { id: "esse", item: "forge", kind: "station", station: "forge", x: 12, y: 3, width: 3, level: 1 };

/** Die Figur steht bei x = 10,5, die Esse bei (12,3). */
export function smithy(stacks: readonly (SlotStack | null)[] = [{ item: "ore", count: 5 }, { item: "claw", count: 2 }, { item: "chalk", count: 3 }], content = forgeContent(), ids: readonly string[] = ["a"]) {
  const g = testGame(content, ids);
  for (const id of ids) g.patchPlayer(id, { inventory: bagOf(...stacks) });
  g.patch({ placed: [FORGE] });
  const work = (id = "a") => g.player(id).handiwork ?? null;
  const momentOf = (id: string) => work(id)?.momentInSeconds ?? Infinity;
  return {
    ...g,
    work,
    /** Wartet, bis das Eisen auf dem Amboss liegt. */
    untilHot: (id = "a", inputs?: Readonly<Record<string, Partial<InputFrame>>>) => g.runUntil(() => work(id)?.phase === "working", inputs),
    /** Schlägt so weit neben dem richtigen Moment: über 0 zu früh, unter 0 zu spät. */
    strike(offSeconds = 0, id = "a") {
      g.runUntil(() => momentOf(id) <= offSeconds + 1 / 120);
      g.command(id, { type: "strikeWork" });
    },
    /** Alle Schläge, die noch fehlen. */
    finish(offSeconds = 0, id = "a") {
      while (work(id)) {
        g.runUntil(() => work(id)?.phase === "working");
        g.runUntil(() => momentOf(id) <= offSeconds + 1 / 120 || work(id)?.phase === "heating");
        if (work(id)?.phase === "working") g.command(id, { type: "strikeWork" });
      }
    },
    forge(command: Parameters<typeof g.command>[1] & { type: "startWork" }, offSeconds = 0, id = "a") {
      g.command(id, command);
      this.finish(offSeconds, id);
    },
  };
}
