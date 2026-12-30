import { describe, expect, it } from "vitest";
import type { InputFrame } from "../contracts";
import { isHeadUnderWater, isSwimming } from "./movement";
import { testContent, testMap, testTuning } from "./testContent";
import { testGame } from "./testGame";

const game = (rows: string[], spawn: { x: number; y: number }, surfaceY?: number) => testGame(testContent(testMap(rows, spawn, surfaceY)));
const DOWN: Partial<InputFrame> = { moveY: 1, jump: true };

describe("Stege", () => {
  /** Der Steg liegt zwei Felder über dem Boden. */
  const HALL = ["......", "......", "......", "......", "pppppp", "......", "......", "######"];
  const feet = (g: ReturnType<typeof game>) => g.player().position.y;

  it("lassen einen von unten hindurch und tragen danach", () => {
    const g = game([...HALL.slice(0, 6), "######"], { x: 2, y: 5 });
    g.run(0.1);
    g.run(0.8, { a: { jump: true } });
    expect(feet(g)).toBe(4);
    expect(g.player().pose).toBe("idle");
    expect(g.heard("playerLanded").length).toBeGreaterThan(0);
  });

  it("mit S und Leertaste geht es hinunter, ohne Sprung und genau eine Lage", () => {
    const g = game(["......", "......", "......", "pppppp", "......", "......", "pppppp", "......", "......", "######"], { x: 2, y: 2 });
    g.run(0.1);
    g.run(1, { a: DOWN });
    expect(feet(g)).toBe(6);
    expect(g.heard("playerJumped")).toEqual([]);
    // Erst ein neuer Druck geht weiter.
    g.run(0.1, { a: { moveY: 1 } });
    g.run(1, { a: DOWN });
    expect(feet(g)).toBe(9);
  });

  it("wer nur S oder nur die Leertaste drückt, bleibt oben", () => {
    const g = game(HALL, { x: 2, y: 3 });
    g.run(0.5, { a: { moveY: 1 } });
    expect(feet(g)).toBe(4);
    g.press("a", { jump: true });
    g.run(1);
    expect(feet(g)).toBe(4);
    expect(g.heard("playerJumped")).toHaveLength(1);
  });

  it("durch festen Boden geht es nicht, dort springt man wie immer", () => {
    const g = game(["......", "......", "......", "..#...", "......", "######"], { x: 2, y: 2 });
    g.run(0.1);
    g.press("a", DOWN);
    expect(g.heard("playerJumped")).toHaveLength(1);
    // Ein Fuß auf Fels genügt.
    const edge = game(["......", "......", "......", "ppp###", "......", "######"], { x: 2, y: 2 });
    edge.patchPlayer("a", { position: { x: 2.8, y: 3 } });
    edge.press("a", DOWN);
    edge.run(1);
    expect(feet(edge)).toBe(3);
  });

  it("nach dem Durchfallen zählt kein später Sprung mehr", () => {
    const g = game(HALL, { x: 2, y: 3 });
    g.run(0.1);
    g.press("a", DOWN);
    g.press("a", { jump: true });
    g.run(1);
    expect(feet(g)).toBe(7);
  });

  it("in Sprunghöhe kommt man auf ebenem Boden darunter, hinauf und wieder heraus", () => {
    const g = game([".......", ".......", ".......", "..ppp..", ".......", "#######"], { x: 0, y: 4 });
    g.runUntil(() => g.player().position.x > 3.4, { a: { moveX: 1 } });
    expect(feet(g)).toBe(5);
    g.run(0.8, { a: { jump: true } });
    expect(feet(g)).toBe(3);
    g.step();
    g.run(0.5, { a: DOWN });
    expect(feet(g)).toBe(5);
    g.run(0.6, { a: { moveX: 1 } });
    expect(g.player().position.x).toBeGreaterThan(5.5);
  });

  it("bleiben übereinander gesetzt eine Wand, auch für jemanden, der gerade durch das Dach springt", () => {
    const g = game(["......", ".pppp.", ".p..p.", ".p..p.", "######"], { x: 2, y: 3 });
    g.run(0.5, { a: { moveX: 1 } });
    expect(g.player().position.x).toBeCloseTo(3.6);
    g.run(0.15, { a: { moveX: 1, jump: true } });
    expect(g.player().position.x).toBeCloseTo(3.6);
  });

  it("wer mitten in einer Reihe steckt, kommt darin auch zur Seite", () => {
    const g = game(HALL, { x: 2, y: 6 });
    g.patchPlayer("a", { position: { x: 2.5, y: 4.9 } });
    g.run(0.1, { a: { moveX: 1 } });
    expect(g.player().position.x).toBeGreaterThan(2.9);
  });

  it("wer auf einem Steg gegen eine Stufe drängt, steigt nicht von selbst hinauf", () => {
    const g = game(["......", "......", "...###", "pppppp", "......", "######"], { x: 1, y: 2 });
    g.run(1, { a: { moveX: 1 } });
    expect(feet(g)).toBe(3);
  });

  it("aus dem Wasser zieht man sich seitlich hinauf wie auf Fels", () => {
    const g = game(["......", "......", "...ppp", "...ppp", "......", "######"], { x: 1, y: 3 }, 2);
    g.run(1.5, { a: { moveX: 1, jump: true } });
    expect(feet(g)).toBe(2);
  });

  it("die Leiter führt hinauf, auch wenn sie unter dem Steg endet", () => {
    const g = game(["......", "......", "......", "pppppp", "..H...", "..H...", "..H...", "######"], { x: 2, y: 6 });
    g.run(3, { a: { moveY: -1 } });
    expect(feet(g)).toBe(3);
  });

  it("beim Ausweichen hält man vor der Kante, nicht auf dem Steg", () => {
    const g = game(["......", "......", "pppp..", "......", "......", "######"], { x: 1, y: 1 });
    g.run(0.3, { a: { moveX: 1 } });
    expect(feet(g)).toBe(2);
  });
});

describe("Stege im Wasser", () => {
  const DEEP = ["......", "......", "......", "......", "pppppp", "......", "......", "......", "######"];
  const { player: tuning } = testTuning;

  it("man schwimmt in beide Richtungen hindurch, ohne dass das Wasser kurz fehlt", () => {
    const g = game(DEEP, { x: 2, y: 7 }, 0);
    const wasDry: boolean[] = [];
    const swim = (input: Partial<InputFrame>, isThere: () => boolean) =>
      g.runUntil(() => {
        wasDry.push(!isSwimming(g.player(), g.world(), tuning) || !isHeadUnderWater(g.player(), g.world(), tuning));
        return isThere();
      }, { a: input });
    swim({ jump: true }, () => g.player().position.y < 3.8);
    g.runUntil(() => g.player().position.y >= 4, {});
    expect(g.player().position.y).toBe(4);
    swim(DOWN, () => g.player().position.y > 6.5);
    expect(wasDry).not.toContain(true);
  });

  it("wo darunter Luft ist, endet das Wasser im Steg", () => {
    const g = game(["#....#", "#....#", "#....#", "#pppp#", "#....#", "#....#", "#....#", "######"], { x: 2, y: 6 });
    g.patch({ water: { ...g.state().water, pools: [{ surfaceY: 0, cells: [0, 1, 2].flatMap((y) => [1, 2, 3, 4].map((x) => ({ x, y }))) }] } });
    g.patchPlayer("a", { position: { x: 2.5, y: 4.4 } });
    expect(isSwimming(g.player(), g.world(), tuning)).toBe(false);
    g.patchPlayer("a", { position: { x: 2.5, y: 4 } });
    expect(isSwimming(g.player(), g.world(), tuning)).toBe(true);
  });

  it("dichten ab wie bisher", () => {
    const g = game(["......", "......", "#pppp#", "#....#", "######"], { x: 2, y: 1 }, 0);
    expect(g.world().isWet(2, 1)).toBe(true);
    expect(g.world().isWet(2, 3)).toBe(false);
    expect(g.world().isSolid(2, 2)).toBe(true);
  });
});
