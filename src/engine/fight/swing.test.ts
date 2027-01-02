import { describe, expect, it } from "vitest";
import { fightContent } from "../../core/testCombat";
import { bagOf, forgeUpgrades } from "../../core/testForge";
import { testGame } from "../../core/testGame";
import { liftOf, swingAt, SWING_SECONDS, TRAIL } from "./swing";

const RIGHT = { x: 1, y: 0 };
const angleOf = (swing: ReturnType<typeof swingAt>) => swing?.angle ?? NaN;

describe("Hieb mit der Spitzhacke", () => {
  it("trifft im ersten Bild genau das Feld, hebt sich danach wieder und ist schnell vorbei", () => {
    for (const toward of [RIGHT, { x: 0.6, y: 0.8 }, { x: 0.6, y: -0.8 }]) {
      const aim = Math.atan2(toward.y, toward.x);
      expect(angleOf(swingAt(0, toward))).toBeCloseTo(aim);
      expect(angleOf(swingAt(SWING_SECONDS * 0.8, toward))).toBeLessThan(aim - 0.3);
    }
    expect(swingAt(SWING_SECONDS, RIGHT)).toBeNull();
    expect(swingAt(Infinity, RIGHT)).toBeNull();
    expect(SWING_SECONDS).toBeLessThan(0.35);
  });

  it("zieht im Treffer einen Bogen von oben hinter sich her, der gleich verblasst", () => {
    const trail = swingAt(0, RIGHT)?.trail ?? [];
    expect(trail).toHaveLength(TRAIL);
    expect(trail[0]?.angle).toBeLessThan(-1.5);
    expect(trail.map(({ alpha }) => alpha)).toEqual(trail.map(({ alpha }) => alpha).toSorted((a, b) => a - b));
    expect(swingAt(0.05, RIGHT)?.trail.at(-1)?.alpha).toBeLessThan(trail.at(-1)?.alpha ?? 0);
    expect(swingAt(0.12, RIGHT)?.trail).toEqual([]);
    expect(swingAt(-0.05, RIGHT)?.trail).toEqual([]);
  });

  it("schlägt nach links gespiegelt, immer von oben", () => {
    const [right, left] = [swingAt(SWING_SECONDS / 2, RIGHT), swingAt(SWING_SECONDS / 2, { x: -1, y: 0 })];
    expect(Math.cos(angleOf(left))).toBeCloseTo(-Math.cos(angleOf(right)));
    expect(Math.sin(angleOf(left))).toBeCloseTo(Math.sin(angleOf(right)));
    expect(Math.sin(angleOf(right))).toBeLessThan(0);
    expect([right?.isLeft, left?.isLeft]).toEqual([false, true]);
  });

  it("die Figur geht im ersten Bild mit, zum Feld hin, und steht am Ende wieder, wo sie war", () => {
    expect(swingAt(0, RIGHT)?.lunge).toBeGreaterThanOrEqual(2);
    expect(swingAt(0, { x: -1, y: 0 })?.lunge).toBeLessThanOrEqual(-2);
    expect(Math.abs(swingAt(0, { x: 0, y: 1 })?.lunge ?? 9)).toBeLessThan(0.01);
    expect(Math.abs(swingAt(SWING_SECONDS - 0.001, RIGHT)?.lunge ?? 9)).toBeLessThan(0.5);
  });

  it("holt nur kurz vor dem Bruch aus, und nur bei dem, wofür man die Spitzhacke braucht", () => {
    const rows = ["......", "......", "..o.k.", "######"];
    const content = fightContent(rows, { x: 3, y: 2 });
    const g = testGame(content);
    g.give("a", { pickaxe: 1 });
    const lifts: (number | null)[] = [];
    for (let i = 0; i < 300 && g.heard("tileMined").length === 0; i++) {
      g.step({ a: { mine: true, aim: { x: 2.5, y: 2.5 } } });
      lifts.push(liftOf(content, g.state(), g.world(), g.player("a"))?.age ?? null);
    }
    const shown = lifts.filter((age) => age !== null);
    expect(g.heard("tileMined")).toHaveLength(1);
    expect(shown.length).toBeGreaterThan(1);
    expect(shown.length).toBeLessThan(10);
    // Von oben hinunter: Je näher am Bruch, desto näher am Feld.
    const heights = shown.map((age) => angleOf(swingAt(age, RIGHT)));
    expect(heights).toEqual(heights.toSorted((a, b) => a - b));
    expect(heights[0]).toBeLessThan(-0.6);
    // Kalk bricht auch mit der Hand.
    let isLifted = false;
    for (let i = 0; i < 300 && g.heard("tileMined").length === 1; i++) {
      g.step({ a: { mine: true, aim: { x: 4.5, y: 2.5 } } });
      isLifted ||= liftOf(content, g.state(), g.world(), g.player("a")) !== null;
    }
    expect(g.heard("tileMined")).toHaveLength(2);
    expect(isLifted).toBe(false);
  });

  it("holt auch mit einer verbesserten Spitzhacke aus, die schneller bricht", () => {
    const content = { ...fightContent(["......", "......", "..o...", "######"], { x: 3, y: 2 }), upgrades: forgeUpgrades };
    const g = testGame(content);
    g.patchPlayer("a", { inventory: bagOf({ item: "pickaxe", count: 1, piece: { upgrades: 1 } }) });
    let lifts = 0;
    for (let i = 0; i < 300 && g.heard("tileMined").length === 0; i++) {
      g.step({ a: { mine: true, aim: { x: 2.5, y: 2.5 } } });
      if (liftOf(content, g.state(), g.world(), g.player("a"))) lifts++;
    }
    expect(lifts).toBeGreaterThan(1);
  });
});
