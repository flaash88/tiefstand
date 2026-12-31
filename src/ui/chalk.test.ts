import { describe, expect, it } from "vitest";
import type { GameState, MapObject } from "../contracts";
import { testContent, testMap } from "../core/testContent";
import { testGame } from "../core/testGame";
import { chalkAt, chalkedSince, createChalk, hasChalk, seenRock, strokesOf, type Stroke } from "./chalk";

const shelf = (saved: string | null = null) => {
  let value = saved;
  return { getItem: () => value, setItem: (_: string, next: string) => void (value = next), read: () => value };
};
const tor: MapObject = { id: "tor", kind: "sluice", x: 2, y: 1, repairCost: [], lowersToY: 4 };
const ROWS = ["......", "......", "......", "......", "......", "######"];

function game(objects: readonly MapObject[] = [tor]) {
  const content = testContent(testMap(ROWS, { x: 2, y: 1 }, 2, objects));
  const g = testGame(content);
  g.patch({ chart: { seen: { "0,0": "#" }, signs: [] } });
  return { content, get state(): GameState { return g.state(); }, touch: () => g.patch({ progress: { ...g.state().progress, knownSluices: ["tor"] } }) };
}
const settle = (chalk: ReturnType<typeof createChalk>) => {
  for (let i = 0; i < 12; i++) chalk.update();
};

describe("Eddas Strich", () => {
  it("ist da, sobald jemand die Schleuse berührt hat", () => {
    const g = game();
    const chalk = createChalk(g, () => shelf());
    settle(chalk);
    expect(chalk.line()).toBeNull();
    g.touch();
    settle(chalk);
    expect(chalk.line()).toMatchObject({ sluice: "tor", surfaceY: 4 });
  });

  it("lässt sich wegwischen und nachziehen, und das Gerät merkt es sich", () => {
    const g = game();
    g.touch();
    const store = shelf();
    const chalk = createChalk(g, () => store);
    settle(chalk);
    chalk.toggle();
    expect(chalk.line()).toBeNull();
    expect(chalk.drawn()).not.toBeNull();
    expect(createChalk(g, () => store).isWiped()).toBe(true);
    chalk.toggle();
    expect(chalk.line()).not.toBeNull();
    expect(createChalk(g, () => store).isWiped()).toBe(false);
  });

  it("geht auch ohne Speicher, dann bis zum Neuladen", () => {
    const chalk = createChalk(game(), () => {
      throw new Error("gesperrt");
    });
    chalk.toggle();
    expect(chalk.isWiped()).toBe(true);
  });
});

describe("Das Fenster der Schleuse", () => {
  it("spricht nur vom Strich, wenn er zu ihr gehört, und nie bei der letzten", () => {
    expect(hasChalk({ id: "tor" }, { sluice: "tor" }, false)).toBe(true);
    // Einen Augenblick lang rechnet der Kern noch.
    expect(hasChalk({ id: "tor" }, null, false)).toBe(true);
    expect(hasChalk({ id: "tor" }, { sluice: "andere" }, false)).toBe(false);
    expect(hasChalk({ id: "tor", isLast: true }, null, false)).toBe(false);
    expect(hasChalk({ id: "tor" }, { sluice: "tor" }, true)).toBe(false);
  });
});

describe("Kreide in der Welt", () => {
  it("greift an beiden Enden auf den Fels über", () => {
    const strokes = strokesOf([{ left: 3, right: 6, y: 9 }], () => true);
    expect(strokes).toEqual([
      { left: 2.25, right: 3, y: 9, on: "rock" },
      { left: 3, right: 6, y: 9, on: "water" },
      { left: 6, right: 6.75, y: 9, on: "rock" },
    ]);
  });

  it("bleibt offen, wo niemand Fels gesehen hat", () => {
    expect(strokesOf([{ left: 3, right: 6, y: 9 }], (x) => x < 3).map(({ on }) => on)).toEqual(["rock", "water"]);
  });

  it("teilt lange Striche an festen Stellen der Welt, so bleibt beim Wachsen alles bis auf den Rand", () => {
    const spans = (left: number, right: number) => strokesOf([{ left, right, y: 9 }], () => false).map((stroke) => [stroke.left, stroke.right]);
    expect(spans(-3, 60)).toEqual([[-3, 0], [0, 24], [24, 48], [48, 60]]);
    expect(spans(-9, 61).slice(1, 3)).toEqual(spans(-3, 60).slice(1, 3));
  });

  it("erscheint nur einmal: Wächst sie, geht sie weiter, wo sie war", () => {
    const water = (left: number, right: number, y = 9): Stroke => ({ left, right, y, on: "water" });
    const before = [{ stroke: water(10, 14), since: 500 }, { stroke: water(14, 14.75), since: 700 }];
    expect(chalkedSince(water(9, 14), before)).toBe(500);
    expect(chalkedSince(water(14, 16), before)).toBe(500);
    expect(chalkedSince(water(20, 22), before)).toBeNull();
    expect(chalkedSince(water(10, 14, 8), before)).toBeNull();
  });

  it("verrät keinen Fels, den niemand gesehen hat", () => {
    const world = { isSolid: (x: number) => x > 2, isSeen: (x: number) => x < 5 };
    expect([1, 3, 6].map((x) => seenRock(world)(x, 0))).toEqual([false, true, false]);
  });

  it("ist am Fels immer zu sehen, über dem Wasser mit Lücken", () => {
    const along = Array.from({ length: 200 }, (_, px) => px - 100);
    expect(along.every((px) => chalkAt(px, 9, "rock") > 0)).toBe(true);
    const gaps = along.filter((px) => chalkAt(px, 9, "water") === 0).length;
    expect(gaps).toBeGreaterThan(40);
    expect(gaps).toBeLessThan(110);
  });
});
