import { describe, expect, it, vi } from "vitest";
import { TILE_SIZE, type GameState } from "../../contracts";
import { allHold } from "../../core/conditions";
import { testGame } from "../../core/testGame";
import { loadContent } from "../../engine/content";
import { AFTERMATH, DRYING } from "./drying";
import { landscape } from "./index";
import { Scene } from "./testScene";

vi.setConfig({ testTimeout: 30_000 });

const content = loadContent();
const { map } = content;
const NAMES = ["naesse", "glanz", "lache", "salzring"] as const;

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
    expect(shownIn(stateWith(["riffschleuse"], []))).toEqual(["naesse", "glanz", "lache"]);
    expect(shownIn(stateWith(["riffschleuse"], [DRYING.shine]))).toEqual(["lache"]);
    expect(shownIn(stateWith(["riffschleuse"], [DRYING.shine, DRYING.puddles]))).toEqual(["salzring"]);
  });

  it("jede Stufe verändert das Bild in der Höhle deutlich", () => {
    const view = { x: 33 * TILE_SIZE, y: 19 * TILE_SIZE, width: 320, height: 96 };
    const [fresh, drying, dry] = [[], [DRYING.shine], [DRYING.shine, DRYING.puddles]].map((receivedMessages) => new Scene("trocken", 720, view, { receivedMessages }));
    const changed = (a?: Scene, b?: Scene) => (a && b ? a.pixels.filter((value, i) => Math.abs(value - (b.pixels[i] ?? 0)) > 8).length / a.pixels.length : 0);
    expect(changed(fresh, drying)).toBeGreaterThan(0.05);
    expect(changed(drying, dry)).toBeGreaterThan(0.01);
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
