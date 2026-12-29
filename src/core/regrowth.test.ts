import { describe, expect, it } from "vitest";
import type { MapFile, TileDef } from "../contracts";
import { testContent, testMap, testTiles } from "./testContent";
import { testGame } from "./testGame";

/** Büsche brauchen zwei Tage, Erz drei. Alles andere wächst nie nach. */
const tiles: readonly TileDef[] = testTiles.map((tile) =>
  tile.id === "bush" ? { ...tile, regrowDays: 2 } : tile.id === "ore" ? { ...tile, regrowDays: 3 } : tile.id === "dry-weed" ? { ...tile, regrowDays: 2, mining: { seconds: 0.2, power: 0, drops: [] } } : tile,
);
const world = (rows: string[], extra: Partial<MapFile> = {}, spawn = { x: 0, y: 1 }) => {
  const g = testGame(testContent({ ...testMap(rows, spawn), ...extra }, { tiles }));
  return {
    ...g,
    mine(x: number, y: number) {
      g.run(1.1, { a: { mine: true, aim: { x: x + 0.5, y: y + 0.5 } } });
      expect(g.world().tileAt(x, y)).toBeNull();
    },
    /** Springt kurz vor Mitternacht und lässt den nächsten Tag anbrechen. */
    sleep(nights = 1) {
      for (let night = 0; night < nights; night++) {
        g.patch({ clock: { day: g.state().clock.day, minuteOfDay: 1439.99 } });
        g.step();
      }
    },
  };
};

describe("Nachwachsen", () => {
  it("merkt sich den Tag und bringt Pflanzen nach zwei, Vorkommen nach drei Tagen zurück", () => {
    const g = world(["....", ".bo.", "kkkk"]);
    g.give("a", { pickaxe: 1 });
    g.mine(1, 1);
    g.mine(2, 1);
    expect(g.state().tileChanges).toEqual([{ x: 1, y: 1, tile: null, day: 1 }, { x: 2, y: 1, tile: null, day: 1 }]);
    g.sleep();
    expect(g.world().tileAt(1, 1)).toBeNull();
    g.sleep();
    expect([g.world().tileAt(1, 1), g.world().tileAt(2, 1)]).toEqual(["bush", null]);
    g.sleep();
    expect(g.world().tileAt(2, 1)).toBe("ore");
    expect(g.state().tileChanges).toEqual([]);
  });

  it("lässt selbst Gegrabenes, wie es ist", () => {
    const g = world(["....", "....", "kkkk"]);
    g.mine(1, 2);
    g.sleep(9);
    expect(g.world().tileAt(1, 2)).toBeNull();
  });

  it("wartet, solange der Boden fehlt, etwas im Weg steht oder jemand dort ist", () => {
    const g = world(["....", ".b..", "kkkk"]);
    g.mine(1, 1);
    g.mine(1, 2);
    g.sleep(3);
    expect(g.world().tileAt(1, 1)).toBeNull();
    g.give("a", { block: 1 });
    g.command("a", { type: "selectPlaceable", item: "block" });
    g.press("a", { build: true, aim: { x: 1.5, y: 2.5 } });
    g.sleep();
    expect(g.world().tileAt(1, 1)).toBe("bush");

    const ore = world(["....", ".o..", "kkkk"]);
    ore.give("a", { pickaxe: 1 });
    ore.mine(1, 1);
    ore.patchPlayer("a", { position: { x: 1.5, y: 2 } });
    ore.sleep(3);
    expect(ore.world().tileAt(1, 1)).toBeNull();
    ore.patchPlayer("a", { position: { x: 3.5, y: 2 } });
    ore.sleep();
    expect(ore.world().tileAt(1, 1)).toBe("ore");
  });

  it("macht vor Bauten halt: Im geschlossenen Zimmer wächst nichts", () => {
    const g = world([".....", ".....", ".b...", "kkkkk"], {}, { x: 0, y: 2 });
    g.mine(1, 2);
    const wall = [[0, 0], [1, 0], [2, 0], [3, 0], [3, 1], [3, 2], [0, 1]].map(([x = 0, y = 0]) => ({ x, y, tile: "chalk", day: 1 }));
    g.patch({ tileChanges: [...g.state().tileChanges, ...wall, { x: 0, y: 2, tile: "hatch", day: 1 }] });
    g.patchPlayer("a", { position: { x: 4.5, y: 3 } });
    g.sleep(4);
    expect(g.world().tileAt(1, 2)).toBeNull();
    g.patch({ tileChanges: g.state().tileChanges.filter(({ x, y }) => !(x === 3 && y === 0)) });
    g.patch({ tileChanges: g.state().tileChanges.filter(({ x, y }) => !(x === 2 && y === 0)) });
    g.sleep();
    expect(g.world().tileAt(1, 2)).toBe("bush");
  });

  it("bringt auf trockenem Grund die trockene Pflanze zurück", () => {
    const g = world(["....", ".w..", "kkkk"], { startSurfaceY: 3 });
    g.patch({ tileChanges: [{ x: 1, y: 1, tile: "dry-weed" }] });
    g.mine(1, 1);
    g.sleep(2);
    expect(g.world().tileAt(1, 1)).toBe("dry-weed");
    expect(g.state().tileChanges).toEqual([{ x: 1, y: 1, tile: "dry-weed" }]);
  });

  it("holt nach, was in alten Ständen ohne Tag abgebaut wurde", () => {
    const g = world(["....", ".b..", "kkkk"]);
    g.patch({ clock: { day: 5, minuteOfDay: 600 }, tileChanges: [{ x: 1, y: 1, tile: null }] });
    g.sleep();
    expect(g.world().tileAt(1, 1)).toBe("bush");
  });
});
