import { describe, expect, it } from "vitest";
import type { MapObject } from "../contracts";
import { testContent, testMap } from "./testContent";
import { testGame } from "./testGame";

const deep = (middle = "............") => ["............", ...Array.from({ length: 12 }, () => middle), "kkkkkkkkkkkk"];
const sluice: MapObject = { id: "tor", kind: "sluice", x: 0, y: 0, repairCost: [], lowersToY: 4, saltY: 11 };
const sea = (rows = deep()) => {
  const g = testGame(testContent({ ...testMap(rows, { x: 0, y: 0 }, 1, [sluice]), saltY: 7 }));
  g.patchPlayer("a", { position: { x: 6.5, y: 5 }, airSeconds: 30 });
  return g;
};
/** Wie tief die Mitte der Schwimmenden unter der Oberkante der Schicht liegt. */
const sunk = (g: ReturnType<typeof sea>, saltY = 7) => g.player().position.y - 1.8 * 0.4 - saltY;

describe("Salzschicht", () => {
  it("trägt jeden wieder hinauf, auch wer mit aller Kraft hinuntertaucht", () => {
    const g = sea();
    g.run(5, { a: { moveY: 1 } });
    expect(sunk(g)).toBeGreaterThan(0.2);
    expect(sunk(g)).toBeLessThan(0.7);
    g.run(2);
    expect(sunk(g)).toBeLessThan(0.15);
  });

  it("tut das sanft: ohne Ruck und ohne Zittern an der Grenze", () => {
    const g = sea();
    g.run(5, { a: { moveY: 1 } });
    const speeds: number[] = [];
    for (let i = 0; i < 240; i++) {
      g.step();
      speeds.push(g.player().velocity.y);
    }
    const jolts = speeds.slice(1).map((speed, i) => Math.abs(speed - (speeds[i] ?? 0)));
    expect(Math.max(...jolts)).toBeLessThan(0.7);
    expect(Math.max(...speeds.slice(-60).map(Math.abs))).toBeLessThan(0.02);
  });

  it("lässt sich mit einer Leiter nicht umgehen", () => {
    const g = sea(deep("......H....."));
    g.run(6, { a: { moveY: 1 } });
    expect(sunk(g)).toBeLessThan(0.7);
  });

  it("nimmt darunter nichts Gebautes an und lässt dort nicht graben", () => {
    const g = sea(["............", ...Array.from({ length: 6 }, () => "............"), ...Array.from({ length: 6 }, () => "kkkk......kk"), "kkkkkkkkkkkk"]);
    g.patchPlayer("a", { position: { x: 3.5, y: 7 } });
    g.give("a", { block: 1 });
    g.command("a", { type: "selectPlaceable", item: "block" });
    g.press("a", { build: true, aim: { x: 4.5, y: 7.5 } });
    g.run(0.7, { a: { mine: true, aim: { x: 3.5, y: 7.5 } } });
    expect(g.state().tileChanges).toEqual([]);
  });

  it("hebt auch ein Bündel wieder heraus", () => {
    const g = sea();
    g.patch({ bundles: [{ id: "a-1", owner: "a", position: { x: 2.5, y: 9 }, items: [{ item: "ore", count: 1 }] }] });
    g.run(5);
    expect(g.state().bundles?.[0]?.position.y).toBeCloseTo(7.3, 1);
  });

  it("weicht mit der Schleuse eine Stufe tiefer, bevor das Meer dort ist", () => {
    const g = sea();
    g.patch({ progress: { ...g.state().progress, openedSluices: ["tor"] } });
    g.run(1);
    expect(g.state().water.surfaceY).toBeLessThan(1.5);
    g.run(5, { a: { moveY: 1 } });
    expect(sunk(g)).toBeGreaterThan(3);
    expect(sunk(g, 11)).toBeLessThan(0.7);
  });
});
