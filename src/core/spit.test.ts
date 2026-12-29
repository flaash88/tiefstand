import { describe, expect, it } from "vitest";
import type { Vec2 } from "../contracts";
import { spitAt } from "./spit";
import { fight, fightContent } from "./testCombat";

const chest = { x: 10.5, y: 3.1 };
const shotAt = (target: Vec2, from: Vec2 = { x: 16.5, y: 2 }) =>
  ({ id: "spucke", kind: "spit", actor: "loch", species: "star", position: from, velocity: spitAt(from, target, 9), flown: 0 }) as const;

describe("Spucke", () => {
  it("fliegt im Bogen und trifft, wohin sie gezielt ist", () => {
    const g = fight();
    g.patch({ projectiles: [shotAt(chest)] });
    g.runUntil(() => g.state().projectiles?.length === 0);
    expect(g.heard("playerHurt")).toMatchObject([{ by: "star", damage: 12, health: 88 }]);
    expect(g.heard("projectileLanded")).toMatchObject([{ projectile: "spit", on: "player" }]);
    // Der Stoß trägt einen ein Stück weg.
    g.run(0.3);
    expect(g.player().position.x).toBeLessThan(10.2);
  });

  it("kommt auch hinauf und hinunter an", () => {
    for (const from of [{ x: 4, y: 0.5 }, { x: 15, y: 3.8 }, { x: 10.6, y: 0.2 }]) {
      const g = fight();
      g.patch({ projectiles: [shotAt(chest, from)] });
      g.runUntil(() => g.state().projectiles?.length === 0);
      expect(g.heard("playerHurt")).toHaveLength(1);
    }
  });

  it("geht durch, wer ausweicht, und zerplatzt danach am Boden", () => {
    const g = fight();
    g.patch({ projectiles: [shotAt(chest, { x: 12.5, y: 2.9 })] });
    g.step({ a: { dodge: true, moveX: 1 } });
    g.runUntil(() => g.state().projectiles?.length === 0);
    expect(g.heard("playerHurt")).toEqual([]);
    expect(g.heard("projectileLanded")).toMatchObject([{ on: "ground" }]);
  });

  it("verschwindet im Wasser und außerhalb der Welt", () => {
    const wet = fight([], fightContent([...Array.from({ length: 8 }, () => ".".repeat(30)), "#".repeat(30)], { x: 2, y: 2 }, [], 4));
    wet.patch({ projectiles: [shotAt({ x: 10, y: 5 }), { ...shotAt({ x: 40, y: 1 }, { x: 29.5, y: 1 }), id: "weg" }] });
    wet.run(2);
    expect(wet.heard("projectileLanded")).toMatchObject([{ on: "ground" }, { on: "water" }]);
    expect(wet.state().projectiles).toEqual([]);
  });
});
