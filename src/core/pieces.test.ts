import { describe, expect, it } from "vitest";
import type { PieceState } from "../contracts";
import { weaponInHand } from "./fighter";
import { bonusOf, toolOf } from "./pieces";
import { fight, stranded } from "./testCombat";
import { bagOf, forgeContent, smithy } from "./testForge";
import { valuesOf } from "./values";

const AHEAD = { x: 20, y: 3 };
const SPARE = [{ item: "harpoon", count: 1 }, { item: "bucket", count: 1 }];

/** Kämpft mit genau diesem Stück in der Hand. */
function armed(item: string, piece: PieceState | undefined, ...actors: Parameters<typeof fight>[0] & object) {
  const g = fight(actors, forgeContent());
  const others = SPARE.filter((stack) => stack.item !== item);
  g.patchPlayer("a", { inventory: bagOf({ item, count: 1, ...(piece && { piece }) }, ...others) });
  g.command("a", { type: "equip", item });
  g.command("a", { type: "takeInHand", hand: item === "harpoon" ? "ranged" : "melee" });
  return g;
}
const damageOf = (g: ReturnType<typeof armed>) => g.heard("strandedHit").map(({ damage }) => damage);

describe("Was ein Stück mehr kann", () => {
  it("zählt Verbesserungen und gut Gelungenes zusammen", () => {
    const content = forgeContent();
    expect(bonusOf(content, "hook", undefined)).toBeNull();
    expect(bonusOf(content, "hook", { upgrades: 1 })).toMatchObject({ damageFactor: 1.25, reach: 1 });
    expect(bonusOf(content, "hook", { upgrades: 2, isFine: true })?.damageFactor).toBeCloseTo(1.25 * 1.2 * 1.1);
  });

  it("arbeitet mit dem härtesten Werkzeug und davon mit dem besten Stück", () => {
    const content = forgeContent();
    const steel = { ...content, items: [...content.items, { id: "steel-pickaxe", kind: "tool", miningPower: 9 } as const] };
    expect(toolOf(content, bagOf({ item: "bucket", count: 1 }))).toBeNull();
    expect(toolOf(content, bagOf({ item: "pickaxe", count: 1 }, { item: "pickaxe", count: 1, piece: { upgrades: 1 } }))).toEqual({ item: "pickaxe", piece: { upgrades: 1 } });
    expect(toolOf(steel, bagOf({ item: "pickaxe", count: 1, piece: { upgrades: 1 } }, { item: "steel-pickaxe", count: 1 }))).toEqual({ item: "steel-pickaxe" });
  });

  it("trifft mit dem verbesserten Haken fester und ein Feld weiter", () => {
    // 12,5, und gerundet wird der Rest an Leben.
    const urchin = () => stranded("urchin", 14.9, 4, { crust: null });
    const plain = armed("hook", undefined, urchin());
    plain.tap(AHEAD);
    const better = armed("hook", { upgrades: 1 }, urchin());
    better.tap(AHEAD);
    expect([damageOf(plain), damageOf(better)]).toEqual([[], [12]]);
  });

  it("holt mit dem verbesserten Hammer schneller zum schweren Schlag aus", () => {
    const seconds = (piece?: PieceState) => {
      const g = armed("hammer", piece);
      g.step({ a: { mine: true, aim: AHEAD } });
      return g.runUntil(() => g.heard("attackSwung").length > 0, { a: { mine: true, aim: AHEAD } });
    };
    expect(seconds() - seconds({ upgrades: 1 })).toBe(6);
  });

  it("wirft die verbesserte Harpune schneller", () => {
    const speed = (piece?: PieceState) => {
      const g = armed("harpoon", piece);
      g.step({ a: { mine: true, aim: AHEAD } });
      g.runUntil(() => (g.state().projectiles ?? []).length > 0, { a: { aim: AHEAD } });
      const [shot] = g.state().projectiles ?? [];
      const before = shot?.position.x ?? 0;
      g.step();
      return (g.state().projectiles?.[0]?.position.x ?? 0) - before;
    };
    expect(speed({ upgrades: 1 })).toBeCloseTo(speed() * 1.5);
  });

  it("baut mit der verbesserten Spitzhacke schneller ab", () => {
    const seconds = (piece?: PieceState) => {
      const g = smithy([{ item: "pickaxe", count: 1, ...(piece && { piece }) }], forgeContent([...Array.from({ length: 4 }, () => ".".repeat(40)), "k".repeat(40), "#".repeat(40)]));
      return g.runUntil(() => g.heard("tileMined").length > 0, { a: { mine: true, aim: { x: 10.5, y: 4.5 } } });
    };
    expect(seconds() / seconds({ upgrades: 1 })).toBeCloseTo(2, 0);
  });

  it("zählt das beste Stück, das man bei sich hat", () => {
    const g = armed("hook", undefined);
    const content = forgeContent();
    const damage = () => weaponInHand(content, g.player())?.light.damage;
    expect(damage()).toBe(10);
    g.patchPlayer("a", { inventory: bagOf({ item: "hook", count: 1 }, { item: "hook", count: 1, piece: { upgrades: 1 } }) });
    expect(damage()).toBe(12.5);
  });
});

describe("Werte zum Vergleichen", () => {
  const valueOf = (g: ReturnType<typeof armed>, piece?: PieceState) => {
    const found = valuesOf(forgeContent(), g.player(), "hook", piece);
    return { damage: found.values.find(({ kind }) => kind === "damage"), against: found.against, isWorn: found.isWorn };
  };

  it("rechnen das eigene Stück mit", () => {
    expect(valueOf(armed("hook", { upgrades: 1 }))).toEqual({ damage: { kind: "damage", value: 12.5, worn: null, difference: null }, against: null, isWorn: true });
  });

  it("vergleichen ein anderes Stück derselben Art mit dem eigenen", () => {
    expect(valueOf(armed("hook", undefined), { upgrades: 1 })).toEqual({ damage: { kind: "damage", value: 12.5, worn: 10, difference: 2.5 }, against: "hook", isWorn: false });
  });
});
