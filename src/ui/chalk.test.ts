import { describe, expect, it } from "vitest";
import type { GameState, MapObject } from "../contracts";
import { testContent, testMap } from "../core/testContent";
import { testGame } from "../core/testGame";
import { chalkAt, createChalk, strokesOf } from "./chalk";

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

  it("teilt lange Striche ohne Lücke", () => {
    const strokes = strokesOf([{ left: 0, right: 60, y: 9 }], () => false);
    expect(strokes.map(({ left, right }) => [left, right])).toEqual([[0, 24], [24, 48], [48, 60]]);
  });

  it("ist am Fels immer zu sehen, über dem Wasser mit Lücken", () => {
    const along = Array.from({ length: 200 }, (_, px) => px - 100);
    expect(along.every((px) => chalkAt(px, 9, "rock") > 0)).toBe(true);
    const gaps = along.filter((px) => chalkAt(px, 9, "water") === 0).length;
    expect(gaps).toBeGreaterThan(40);
    expect(gaps).toBeLessThan(110);
  });
});
