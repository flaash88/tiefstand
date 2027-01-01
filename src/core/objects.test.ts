import { describe, expect, it } from "vitest";
import type { MapObject } from "../contracts";
import { fight, fightContent } from "./testCombat";

const FLAT = ["............", "............", "............", "############"];
const sight: MapObject = { id: "view", kind: "prop", x: 5, y: 2, look: "view", usable: true };
const wood: MapObject = { id: "wood", kind: "pickup", x: 6, y: 2, contents: { item: "claw", count: 1 } };
const place = (x: number) => ({ id: "rast", kind: "restPlace", item: "rest", isUpgraded: false, x, y: 2 }) as const;

const start = (objects: readonly MapObject[]) => {
  const g = fight([], fightContent(FLAT, { x: 1, y: 2 }, objects));
  g.patchPlayer("a", { position: { x: 5.5, y: 3 } });
  return g;
};

describe("Was E nimmt, wenn mehreres da ist", () => {
  it("hebt erst auf und sieht dann an, auch wenn das Ansehen näher wäre", () => {
    const g = start([sight, wood]);
    g.step();
    expect(g.focus().nearbyObject).toBe("wood");
    g.press("a", { interact: true });
    g.step();
    expect(g.focus().nearbyObject).toBe("view");
  });

  it("nimmt mit der Maus, worauf man zeigt", () => {
    const g = start([sight, wood]);
    g.step({ a: { aim: { x: 5.5, y: 2.5 } } });
    expect(g.focus().nearbyObject).toBe("view");
  });

  it("lässt an einem näheren Rastplatz ruhen, obwohl daneben etwas anzusehen ist", () => {
    const g = start([sight]);
    g.patch({ placed: [place(6)] });
    g.patchPlayer("a", { position: { x: 6.3, y: 3 } });
    g.step();
    expect(g.focus()).toMatchObject({ nearbyObject: null, nearbyRestPlace: "rast" });
    g.press("a", { interact: true });
    expect(g.player("a").resting).toBe("rast");
    g.patchPlayer("a", { position: { x: 5.6, y: 3 }, resting: null });
    g.step();
    expect(g.focus().nearbyObject).toBe("view");
  });
});
