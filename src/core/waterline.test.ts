import { describe, expect, it } from "vitest";
import type { MapObject, SluiceObject } from "../contracts";
import { testContent, testMap } from "./testContent";
import { testGame } from "./testGame";
import { changeTiles } from "./water";
import { createWaterline, foreseeWater } from "./waterline";
import type { Step } from "./step";

/** Rechts eine Mulde, die danach voll bleibt, links geht es offen hinunter. In der Mitte unten liegt eine Kammer, die niemand kennt. */
const ROWS = [
  "............",
  "............",
  ".....###....",
  ".....###.#..",
  "......##.#..",
  "....#.####..",
  "....###..#..",
  "....#######.",
  "############",
];
const tor = (change: Partial<SluiceObject> = {}): SluiceObject => ({ id: "tor", kind: "sluice", x: 6, y: 1, repairCost: [], lowersToY: 6, ...change });
const ALL = Object.fromEntries([0, 1].map((x) => [`${x},0`, "#"]));

function game(objects: readonly MapObject[] = [tor()], ids: readonly string[] = ["a"]) {
  const content = testContent(testMap(ROWS, { x: 5, y: 1 }, 2, objects));
  const g = testGame(content, ids);
  const see = (seen: Readonly<Record<string, string>>) => g.patch({ chart: { seen, signs: [] } });
  return {
    ...g,
    content,
    see,
    touch: (id = "a") => g.press(id, { interact: true }),
    build(x: number, y: number) {
      const step: Step = { content, worldOf: g.simulation.worldOf, events: [], state: g.state() };
      changeTiles(step, [{ x, y, tile: "rock" }]);
      g.patch(step.state);
    },
    line: () => foreseeWater(content, g.simulation.worldOf, g.state()),
    /** `:` liegt danach trocken. */
    picture() {
      const line = foreseeWater(content, g.simulation.worldOf, g.state());
      return ROWS.map((row, y) => [...row].map((sign, x) => (line?.dries(x, y) ? ":" : sign)).join(""));
    },
  };
}

describe("Künftige Wasserlinie", () => {
  it("gibt es erst, wenn jemand die Schleuse berührt hat, dann für alle", () => {
    const g = game([tor()], ["a", "b"]);
    expect(g.line()).toBeNull();
    g.touch("b");
    expect(g.state().progress.knownSluices).toEqual(["tor"]);
    expect(g.line()).toMatchObject({ sluice: "tor", surfaceY: 6 });
    g.touch("a");
    expect(g.state().progress.knownSluices).toEqual(["tor"]);
  });

  it("zeigt auch, wer sie in einem alten Stand schon repariert hat", () => {
    const g = game();
    g.patch({ progress: { ...g.state().progress, repairedSluices: ["tor"] } });
    expect(g.line()?.sluice).toBe("tor");
  });

  it("nennt jedes Feld, das danach trocken liegt, und keines, in dem Wasser stehen bleibt", () => {
    const g = game();
    g.touch();
    g.see(ALL);
    expect(g.picture()).toEqual([
      "............",
      "............",
      ":::::###::::",
      ":::::###.#::",
      "::::::##.#::",
      "::::#.####::",
      "....###..#..",
      "....#######.",
      "############",
    ]);
  });

  it("stimmt mit dem überein, was dann wirklich geschieht", () => {
    const g = game();
    g.touch();
    g.see(ALL);
    const [line, before] = [g.line(), g.world()];
    g.patch({ progress: { ...g.state().progress, openedSluices: ["tor"] } });
    g.run(21);
    const wrong = ROWS.flatMap((row, y) => [...row].map((_, x) => ({ x, y }))).filter(({ x, y }) => line?.dries(x, y) !== (before.isWet(x, y) && !g.world().isWet(x, y)));
    expect(g.state().water.surfaceY).toBe(6);
    expect(wrong).toEqual([]);
  });

  it("zieht den Strich, wo das Wasser danach steht, auch in Mulden", () => {
    const g = game();
    g.touch();
    g.see(ALL);
    expect(g.line()?.marks).toEqual([
      { left: 8, right: 9, y: 3 },
      { left: 5, right: 6, y: 5 },
      { left: 0, right: 4, y: 6 },
      { left: 10, right: 12, y: 6 },
    ]);
  });

  it("bleibt weg, wo das Wasser schon jetzt genauso steht", () => {
    const g = game();
    g.touch();
    g.see(ALL);
    // Die Mulde rechts steht nach einem früheren Absenken schon für sich.
    g.patch({ water: { ...g.state().water, surfaceY: 5, pools: [{ surfaceY: 3, cells: [{ x: 8, y: 3 }, { x: 8, y: 4 }] }] } });
    expect(g.line()?.marks).toEqual([{ left: 0, right: 4, y: 6 }, { left: 10, right: 12, y: 6 }]);
  });

  it("verrät nichts, was noch niemand gesehen hat", () => {
    const g = game();
    g.touch();
    g.see({});
    expect(g.line()?.marks).toEqual([]);
    expect(g.picture()).toEqual(ROWS);
    // Vom ersten Block nur die Reihen 2 und 3, dort die Spalten 0 bis 3.
    g.see({ "0,0": `${"0".repeat(8)}f000f000${"0".repeat(48)}` });
    expect(g.picture().slice(2, 5)).toEqual(["::::.###....", "::::.###.#..", "......##.#.."]);
    expect(g.line()?.marks).toEqual([]);
  });

  it("rechnet mit, was man vorher baut", () => {
    const g = game();
    g.touch();
    g.see(ALL);
    // Eine Wand links macht aus der offenen Bucht eine Mulde.
    for (const y of [4, 5, 6, 7]) g.build(1, y);
    expect(g.picture().slice(3, 7)).toEqual([":::::###.#::", ":.....##.#::", ":...#.####::", "....###..#.."]);
    expect(g.line()?.marks).toContainEqual({ left: 2, right: 6, y: 4 });
  });

  it("gilt der nächsten Schleuse, nicht der übernächsten, und nicht mehr, wenn sie offen ist", () => {
    const g = game([tor(), tor({ id: "tief", x: 5, lowersToY: 7 })]);
    g.patch({ progress: { ...g.state().progress, knownSluices: ["tief", "tor"] } });
    expect(g.line()?.sluice).toBe("tor");
    g.patch({ progress: { ...g.state().progress, openedSluices: ["tor"] } });
    g.run(21);
    expect(g.line()?.sluice).toBe("tief");
  });

  it("fehlt bei der letzten Schleuse", () => {
    const g = game([tor({ isLast: true })]);
    g.touch();
    expect(g.line()).toBeNull();
  });
});

describe("Künftige Wasserlinie, Bild für Bild", () => {
  it("ist nach wenigen Aufrufen da und bleibt dann dieselbe", () => {
    const g = game();
    g.see(ALL);
    const waterline = createWaterline(g.content);
    expect(waterline(g.state())).toBeNull();
    g.touch();
    g.see(ALL);
    let calls = 0;
    while (!waterline(g.state()) && calls < 20) calls++;
    expect(calls).toBeGreaterThan(1);
    expect(calls).toBeLessThan(8);
    const line = waterline(g.state());
    expect(line?.marks).toEqual(g.line()?.marks);
    expect(waterline(g.state())).toBe(line);
  });

  it("zeigt beim Umbauen die alte weiter, bis die neue fertig ist", () => {
    const g = game();
    g.touch();
    g.see(ALL);
    const waterline = createWaterline(g.content);
    const settle = () => Array.from({ length: 12 }, () => waterline(g.state())).at(-1);
    const old = settle();
    g.build(1, 4);
    for (const y of [5, 6, 7]) g.build(1, y);
    expect(waterline(g.state())?.marks).toEqual(old?.marks);
    expect(settle()?.marks).toContainEqual({ left: 2, right: 6, y: 4 });
  });

  it("wächst mit, wenn man mehr von der Welt sieht", () => {
    const g = game();
    g.touch();
    g.see({});
    const waterline = createWaterline(g.content);
    const settle = () => Array.from({ length: 12 }, () => waterline(g.state())).at(-1);
    expect(settle()?.marks).toEqual([]);
    g.see(ALL);
    expect(waterline(g.state())?.marks).toHaveLength(4);
  });

  it("bleibt stehen, während das Meer auf sie zu sinkt, und ist danach fort", () => {
    const g = game();
    g.touch();
    g.see(ALL);
    const waterline = createWaterline(g.content);
    const settle = () => Array.from({ length: 12 }, () => waterline(g.state())).at(-1);
    const line = settle();
    g.patch({ progress: { ...g.state().progress, openedSluices: ["tor"] } });
    g.run(10);
    expect(g.state().water.lowering).not.toBeNull();
    expect(waterline(g.state())?.marks).toEqual(line?.marks);
    g.run(11);
    expect(settle()).toBeNull();
  });
});
