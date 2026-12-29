import { describe, expect, it, vi } from "vitest";
import { TILE_SIZE, type GameState } from "../../contracts";
import { allHold } from "../../core/conditions";
import { testGame } from "../../core/testGame";
import { loadContent } from "../../engine/content";
import { AFTERMATH, DRYING, SETTLED } from "./drying";
import { landscape } from "./index";
import { Scene } from "./testScene";

vi.setConfig({ testTimeout: 30_000 });

const content = loadContent();
const { map } = content;
const NAMES = ["naesse", "glanz", "feucht", "lache", "salzring"] as const;

function stateWith(openedSluices: readonly string[], receivedMessages: readonly string[]): GameState {
  const g = testGame(content);
  g.patch({ progress: { ...g.state().progress, openedSluices, receivedMessages } });
  return g.state();
}
const shownIn = (state: GameState) =>
  NAMES.filter((name) => AFTERMATH.some(([id, { def }]) => id.startsWith(`${name}-`) && allHold(state, def.when, null)));

describe("Frisch trocken und lange trocken", () => {
  it("sehen verschieden aus: erst Glanz und Nässe, dann Pfützen und Schlamm, dann Salzringe", () => {
    expect(shownIn(stateWith([], []))).toEqual([]);
    expect(shownIn(stateWith(["riffschleuse"], []))).toEqual(["naesse", "glanz", "feucht"]);
    expect(shownIn(stateWith(["riffschleuse"], [SETTLED, DRYING.shine]))).toEqual(["lache"]);
    expect(shownIn(stateWith(["riffschleuse"], [DRYING.shine, DRYING.puddles]))).toEqual(["salzring"]);
  });

  it("wer die Schleuse kurz vor der Durchsage öffnet, sieht den Glanz trotzdem, bis das Meer unten ist", () => {
    expect(shownIn(stateWith(["riffschleuse"], [DRYING.shine]))).toEqual(["naesse", "glanz", "feucht"]);
    const g = testGame(content);
    g.patch({ progress: { ...g.state().progress, openedSluices: ["riffschleuse"] }, clock: { ...g.state().clock, minuteOfDay: 19 * 60 - 10 } });
    g.run(15);
    expect(g.state().progress.receivedMessages).toContain(DRYING.shine);
    expect(shownIn(g.state())).toContain("glanz");
    g.run(20);
    expect(shownIn(g.state())).toEqual(["lache"]);
  });

  it("was auf dem Boden liegt, verschwindet hinter gebauten Blöcken und unter gestautem Wasser", () => {
    const floor = AFTERMATH.filter(([id]) => /^(feucht|lache|salzring)-/.test(id));
    expect(floor.length).toBeGreaterThan(30);
    expect(floor.filter(([, { def }]) => def.place !== "behindTerrain" || def.only !== "dry").map(([id]) => id)).toEqual([]);
  });

  it("jede Stufe verändert das Bild in der Höhle deutlich", () => {
    const stages = [[], [SETTLED, DRYING.shine], [DRYING.shine, DRYING.puddles]];
    const changed = (from: number, to: number, top: number, height: number) => {
      const [a, b] = [stages[from], stages[to]].map((receivedMessages) => new Scene("trocken", 720, { x: 33 * TILE_SIZE, y: top, width: 320, height }, { receivedMessages }).pixels);
      return a && b ? a.filter((value, i) => Math.abs(value - (b[i] ?? 0)) > 8).length / a.length : 0;
    };
    expect(changed(0, 1, 19 * TILE_SIZE, 96)).toBeGreaterThan(0.05);
    // Pfützen und Salz liegen nur auf dem Boden, darum zählt dort bloß ein schmaler Streifen darüber.
    expect(changed(1, 2, 23 * TILE_SIZE - 5, 5)).toBeGreaterThan(0.15);
  });

  it("die beiden Durchsagen kommen an zwei verschiedenen Abenden", () => {
    const g = testGame(content);
    g.patch({ progress: { ...g.state().progress, openedSluices: ["riffschleuse"] }, clock: { ...g.state().clock, minuteOfDay: 19 * 60 - 1 } });
    g.run(20);
    expect(g.state().progress.receivedMessages).toContain(DRYING.shine);
    expect(g.state().progress.receivedMessages).not.toContain(DRYING.puddles);
    g.patch({ clock: { ...g.state().clock, minuteOfDay: 19 * 60 - 1 } });
    g.run(20);
    expect(g.state().progress.receivedMessages).toContain(DRYING.puddles);
  });

  it("nichts davon hängt später in der Luft: Auf Abbaubarem liegt nichts", () => {
    const wrong: string[] = [];
    let looked = 0;
    for (const [id, { left, top }] of AFTERMATH.filter(([name]) => !name.startsWith("glanz-"))) {
      const image = landscape.drawScenery(id)[0];
      if (!image) continue;
      for (let y = 0; y < image.height; y++) {
        for (let x = 0; x < image.width; x++) {
          const [column, row] = [Math.floor((left + x) / TILE_SIZE), Math.floor((top + y) / TILE_SIZE)];
          // Ganz in Kalk, nicht nur an seinem ausgefransten Rand.
          const isLoose = [-7, 7].every((dx) => map.rows[row]?.[Math.floor((left + x + dx) / TILE_SIZE)] === "K") && map.rows[row]?.[column] === "K";
          if (!isLoose) continue;
          looked++;
          if ((image.data[(y * image.width + x) * 4 + 3] ?? 0) > 0) wrong.push(`${id} ${column},${row}`);
        }
      }
    }
    expect(looked).toBeGreaterThan(100);
    expect([...new Set(wrong)]).toEqual([]);
  });
});
