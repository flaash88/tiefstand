import { describe, expect, it } from "vitest";
import type { MapObject, TileId, TilePos } from "../contracts";
import { testContent, testMap } from "./testContent";
import { testGame } from "./testGame";
import type { Step } from "./step";
import { afterLowering, changeTiles, drynessOf } from "./water";

const sluice = (lowersToY: number, id = "tor"): MapObject => ({ id, kind: "sluice", x: 1, y: 0, repairCost: [], lowersToY });

/** `surfaceY` am Anfang, gesenkt wird auf `lowersToY`. Die Figur steht oben links außer Reichweite des Wassers. */
function sea(rows: string[], surfaceY: number, lowersToY = surfaceY) {
  const content = testContent(testMap(rows, { x: 0, y: 0 }, surfaceY, [sluice(lowersToY)]));
  const g = testGame(content);
  const open = (...ids: string[]) => g.patch({ progress: { ...g.state().progress, openedSluices: ids } });
  return {
    ...g,
    content,
    open,
    lower() {
      open("tor");
      g.run(20.1);
      expect(g.state().water).toMatchObject({ surfaceY: lowersToY, lowering: null });
    },
    /** Ändert Kacheln wie Abbauen und Bauen, nur ohne Figur in der Nähe. */
    set(tile: TileId | null, ...at: TilePos[]) {
      for (const { x, y } of at) {
        const step: Step = { content, worldOf: g.simulation.worldOf, events: [], state: g.state() };
        changeTiles(step, [{ x, y, tile }]);
        g.patch(step.state);
      }
    },
    /** Die Karte mit `~` für jedes nasse Feld. */
    picture: () => rows.map((row, y) => [...row].map((_, x) => (g.world().isWet(x, y) ? "~" : g.world().isSolid(x, y) ? "#" : ".")).join("")),
  };
}

describe("Meer", () => {
  it("füllt unter der Oberfläche alles, was offen mit dem Kartenrand verbunden ist", () => {
    const g = sea(["......", ".##...", ".#.#..", ".###.#", "...#.#", "######"], 1);
    expect(g.picture()).toEqual(["......", "~##~~~", "~#.#~~", "~###~#", "~~~#~#", "######"]);
  });

  it("lässt einen abgeschlossenen Krater trocken, bis jemand die Wand öffnet", () => {
    const g = sea(["......", ".#..#.", ".#..#.", "######"], 1);
    expect(g.picture()).toEqual(["......", "~#..#~", "~#..#~", "######"]);
    g.set(null, { x: 4, y: 2 });
    expect(g.picture()).toEqual(["......", "~#~~#~", "~#~~~~", "######"]);
  });

  it("fließt nur unterhalb der Oberfläche weiter, nicht über einen Kamm", () => {
    const g = sea(["......", "..##..", "..##..", "######"], 2);
    expect(g.picture()).toEqual(["......", "..##..", "~~##~~", "######"]);
    const crater = sea([".....", ".#.#.", ".#.#.", "#####"], 2);
    expect(crater.picture()).toEqual([".....", ".#.#.", "~#.#~", "#####"]);
  });
});

describe("Restseen", () => {
  it("bleiben bis zum niedrigsten Rand stehen, wenn das Meer sinkt", () => {
    const g = sea(["........", ".#......", ".#...#..", ".#...#..", ".#####..", "........", "########"], 1, 5);
    g.lower();
    expect(g.picture()).toEqual(["........", ".#......", ".#~~~#..", ".#~~~#..", ".#####..", "~~~~~~~~", "########"]);
    expect(g.state().water.pools).toEqual([
      { surfaceY: 2, cells: [2, 3, 4].flatMap((x) => [{ x, y: 2 }, { x, y: 3 }]).toSorted((a, b) => a.y - b.y || a.x - b.x) },
    ]);
  });

  it("teilen sich, wenn ein Becken tiefere Mulden hat", () => {
    const g = sea([".......", ".......", "#..#..#", "#..#..#", "#######", ".......", "#######"], 1, 5);
    g.lower();
    expect(g.state().water.pools.map(({ surfaceY, cells }) => [surfaceY, cells.length])).toEqual([[2, 4], [2, 4]]);
  });

  it("laufen durch einen Gang aus, der tiefer liegt als der Rand", () => {
    const g = sea(["......", ".#..#.", ".#....", ".#..#.", ".####.", "......", "######"], 1, 5);
    g.lower();
    expect(g.picture()).toEqual(["......", ".#..#.", ".#....", ".#~~#.", ".####.", "~~~~~~", "######"]);
  });

  const BASIN = ["........", ".#...#..", ".#...#..", ".#...#..", ".######.", ".#..###.", ".######.", "........", "########"];
  const basin = () => {
    const g = sea(BASIN, 0, 7);
    g.lower();
    expect(g.picture().slice(0, 5)).toEqual(["........", ".#~~~#..", ".#~~~#..", ".#~~~#..", ".######."]);
    return g;
  };

  it("sinken bis zum Loch, wenn jemand den Rand aufbricht", () => {
    const g = basin();
    g.set(null, { x: 5, y: 2 });
    expect(g.picture().slice(0, 5)).toEqual(["........", ".#...#..", ".#......", ".#~~~#..", ".######."]);
    g.set(null, { x: 5, y: 3 });
    expect(g.state().water.pools).toEqual([]);
  });

  it("füllen eine Grube im eigenen Grund und laufen in eine Höhle darunter aus", () => {
    const g = basin();
    g.set(null, { x: 4, y: 4 });
    expect(g.picture().slice(1, 5)).toEqual([".#~~~#..", ".#~~~#..", ".#~~~#..", ".###~##."]);
    g.set(null, { x: 2, y: 4 });
    // Die Höhle liegt trocken. Das Wasser verteilt sich dort und versickert, statt sich zu vermehren.
    expect(g.state().water.pools).toEqual([{ surfaceY: 4, cells: [{ x: 4, y: 4 }] }]);
  });

  it("werden durch eine gebaute Wand geteilt und durch deren Abbau wieder eins", () => {
    const g = basin();
    const wall = [1, 2, 3].map((y) => ({ x: 3, y }));
    g.set("chalk", ...wall);
    expect(g.state().water.pools).toHaveLength(2);
    expect(g.picture()[2]).toBe(".#~#~#..");
    g.set(null, ...wall.toReversed());
    expect(g.state().water.pools).toHaveLength(1);
    // Die Felder der Wand oben waren trocken: Das Wasser hat sich nicht vermehrt.
    expect(g.world().isWet(3, 3)).toBe(true);
    expect(g.world().isWet(2, 2)).toBe(true);
  });

  it("gleichen sich auf den tieferen Stand an, wenn zwei verschieden hohe verbunden werden", () => {
    const g = sea(["........", ".#..#...", ".#..#..#", ".#..#..#", ".#######", "........", "########"], 0, 5);
    g.lower();
    expect(g.state().water.pools.map(({ surfaceY }) => surfaceY)).toEqual([1, 2]);
    g.set(null, { x: 4, y: 3 });
    expect(g.state().water.pools).toMatchObject([{ surfaceY: 2 }]);
    expect(g.picture().slice(1, 4)).toEqual([".#..#...", ".#~~#~~#", ".#~~~~~#"]);
  });

  it("entstehen auch, wenn jemand das Meer mit einer Wand abtrennt", () => {
    const g = sea(["......", ".....#", ".....#", "######"], 1);
    g.set("chalk", { x: 2, y: 1 }, { x: 2, y: 2 });
    expect(g.picture()).toEqual(["......", "~~#~~#", "~~#~~#", "######"]);
    expect(g.state().water.pools).toMatchObject([{ surfaceY: 1 }]);
    g.set(null, { x: 2, y: 2 });
    expect(g.state().water.pools).toEqual([]);
    expect(g.picture()).toEqual(["......", "~~#~~#", "~~~~~#", "######"]);
  });

  it("gibt es nicht am offenen Kartenrand", () => {
    const g = sea(["....", "..#.", "..#.", "####", "....", "####"], 1, 4);
    g.lower();
    expect(g.state().water.pools).toEqual([]);
  });
});

describe("Trockenfallen", () => {
  it("verwandelt Koralle und Algen Reihe für Reihe, im Restsee bleibt alles lebendig", () => {
    const g = sea([".......", ".......", "w#w.#c.", ".#.c#..", ".####..", "c......", "#######"], 1, 5);
    g.open("tor");
    g.runUntil(() => g.state().water.surfaceY > 2.5);
    expect(g.world().tileAt(5, 2)).toBe("coral");
    g.run(20);
    const at = (x: number, y: number) => g.world().tileAt(x, y);
    expect([at(0, 2), at(5, 2)]).toEqual(["dry-weed", "dead-coral"]);
    // Im Becken und an seinem Grund, und noch unter dem neuen Meeresspiegel.
    expect([at(2, 2), at(3, 3), at(0, 5)]).toEqual(["weed", "coral", "coral"]);
    // Läuft das Becken aus, trocknet auch das.
    g.set(null, { x: 1, y: 3 });
    expect([at(2, 2), at(3, 3)]).toEqual(["dry-weed", "dead-coral"]);
  });

  it("lässt alles, was schon vorher über Wasser war, wie es ist", () => {
    const g = sea(["....", ".wc.", "....", "....", "####"], 2, 3);
    g.lower();
    expect([g.world().tileAt(1, 1), g.world().tileAt(2, 1)]).toEqual(["weed", "coral"]);
  });
});

describe("Absenken", () => {
  const DEEP = Array.from({ length: 12 }, (_, y) => (y === 11 ? "######" : "......"));

  it("beginnt mit dem Öffnen, sinkt stetig und endet genau auf dem Ziel", () => {
    const g = testGame(testContent(testMap(["......", "###...", ...DEEP], { x: 0, y: 0 }, 3, [sluice(9)])));
    g.step();
    g.command("a", { type: "repairSluice", sluice: "tor" });
    g.command("a", { type: "setSluiceConsent", sluice: "tor", consent: true });
    expect(g.heard("waterLoweringStarted")).toEqual([{ sluice: "tor", fromY: 3, toY: 9, durationSeconds: 20 }]);
    g.run(20);
    const levels = g.heard("waterLevelChanged");
    expect(levels.length).toBe(20 * 60);
    expect(levels.every(({ surfaceY, progress }, i) => i === 0 || (surfaceY > levels[i - 1]!.surfaceY && progress > levels[i - 1]!.progress))).toBe(true);
    expect(levels.at(-1)).toEqual({ surfaceY: 9, progress: 1 });
    expect(g.heard("waterLoweringFinished")).toEqual([{ sluice: "tor", surfaceY: 9 }]);
    expect(g.state().water).toEqual({ surfaceY: 9, lowering: null, pools: [] });
    g.run(1);
    expect(g.heard("waterLoweringStarted")).toHaveLength(1);
  });

  it("führt mehrere Schleusen nacheinander aus und senkt nie wieder an", () => {
    const g = testGame(testContent(testMap(DEEP, { x: 0, y: 0 }, 3, [sluice(8, "tief"), sluice(5, "flach"), sluice(10, "tiefer")])));
    g.patch({ progress: { ...g.state().progress, openedSluices: ["tief", "flach", "tiefer"] } });
    g.run(41);
    expect(g.heard("waterLoweringFinished").map((done) => done.sluice)).toEqual(["tief", "tiefer"]);
    expect(g.state().water.surfaceY).toBe(10);
  });

  it("nimmt Schwimmer an der Oberfläche mit hinunter", () => {
    const g = sea(DEEP, 2, 8);
    g.patchPlayer("a", { position: { x: 3, y: 3 } });
    g.run(1);
    g.open("tor");
    for (let i = 0; i < 20 * 60; i++) {
      g.step();
      const { position } = g.player();
      const depth = position.y - g.state().water.surfaceY;
      expect(depth).toBeGreaterThan(0.4);
      expect(depth).toBeLessThan(1.8);
    }
    expect(g.player().airSeconds).toBe(30);
  });

  it("merkt sich nichts außerhalb des Zustands: mittendrin geladen geht es gleich weiter", () => {
    const rows = [".......", ".......", "#.w#..#", "#..#c.#", "#######", ".......", "#######"];
    const g = sea(rows, 1, 5);
    g.open("tor");
    g.run(7);
    const loaded = sea(rows, 1, 5);
    loaded.patch(JSON.parse(JSON.stringify(g.state())) as object);
    g.run(14);
    loaded.run(14);
    expect(loaded.state()).toEqual(g.state());
  });
});

describe("Vorschau auf das Ende des Absenkens", () => {
  it("zeigt schon mittendrin die Welt, die am Ende wirklich herauskommt", () => {
    const g = sea(["........", ".#......", ".#...#..", ".#.c.#..", ".#####..", "..w.....", "########"], 1, 6);
    const preview = () => afterLowering(g.content, g.simulation.worldOf, g.state());
    expect(preview()).toBe(g.state());
    g.open("tor");
    g.run(8);
    const { water, tileChanges } = preview();
    expect(g.state().water.surfaceY).toBeLessThan(6);
    g.run(12.1);
    expect(g.state().water).toEqual(water);
    expect(g.state().tileChanges.toSorted((a, b) => a.y - b.y || a.x - b.x)).toEqual(tileChanges.toSorted((a, b) => a.y - b.y || a.x - b.x));
    expect(tileChanges.length).toBeGreaterThan(0);
  });
});

describe("Trockenheit", () => {
  it("geht von 0 am Anfang bis 1 nach der tiefsten Schleuse", () => {
    const map = testMap(["..."], { x: 0, y: 0 }, 3, [sluice(7, "flach"), sluice(11, "tief")]);
    expect([3, 5, 7, 11].map((surfaceY) => drynessOf(map, surfaceY))).toEqual([0, 0.25, 0.5, 1]);
    expect(drynessOf({ ...map, objects: [] }, 3)).toBe(0);
  });
});

describe("Zufällige Welten", () => {
  /** Kleiner Zufall mit festem Startwert, damit ein Fehler wiederholbar bleibt. */
  const random = (seed: number) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;

  it("halten nach jedem Absenken, Graben und Bauen die Regel ein", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const next = random(seed);
      const pick = (count: number) => Math.floor(next() * count);
      const [width, height] = [12, 10];
      const rows = Array.from({ length: height }, (_, y) =>
        y < 2 ? ".".repeat(width) : Array.from({ length: width }, () => (next() < 0.45 ? "k" : ".")).join(""),
      );
      const g = sea(rows, 2, 8);
      g.open("tor");
      for (let i = 0; i < 45; i++) {
        g.run(0.5);
        g.set(next() < 0.6 ? null : "chalk", { x: pick(width), y: 2 + pick(height - 2) });
        const { water } = g.state();
        const world = g.world();
        const inPool = new Set(water.pools.flatMap(({ cells }) => cells.map(({ x, y }) => `${x},${y}`)));
        expect(inPool.size).toBe(water.pools.reduce((sum, { cells }) => sum + cells.length, 0));
        const top = Math.floor(water.surfaceY);
        // Meer: von jedem Randfeld aus naiv geflutet.
        const flooded = new Set<string>();
        const visit = (x: number, y: number) => {
          if (y < top || world.isSolid(x, y) || flooded.has(`${x},${y}`)) return;
          flooded.add(`${x},${y}`);
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) visit(x + dx, y + dy);
        };
        for (let y = 0; y < height; y++) [0, width - 1].forEach((x) => visit(x, y));
        for (let y = 0; y < height; y++) {
          for (let x = 0; x < width; x++) {
            const isSea = flooded.has(`${x},${y}`) && y >= water.surfaceY;
            expect(world.isWet(x, y), `Startwert ${seed}, Runde ${i}, Feld ${x},${y}`).toBe(isSea || inPool.has(`${x},${y}`));
          }
        }
        for (const { surfaceY, cells } of water.pools) {
          for (const { x, y } of cells) {
            expect(world.isSolid(x, y) || flooded.has(`${x},${y}`) || y < surfaceY || x === 0 || x === width - 1).toBe(false);
            // Nichts läuft aus: Neben und unter dem Wasser ist es fest oder selbst Teil des Sees.
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1]] as const) {
              expect(world.isSolid(x + dx, y + dy) || inPool.has(`${x + dx},${y + dy}`)).toBe(true);
            }
          }
        }
      }
    }
  });
});
