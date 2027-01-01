import { describe, expect, it } from "vitest";
import type { GameContent } from "../contracts";
import { createSimulation } from "../core/simulation";
import { afterLowering } from "../core/water";
import { createWorld } from "../core/world";
import { loadContent, loadWorld } from "./content";
import { withTestWorld } from "./testWorld";

const content = loadWorld();
const big = withTestWorld(content, "?testkarte");

describe("Große Testkarte über die Adresse", () => {
  it("gibt es nur auf Wunsch", () => {
    for (const search of ["", "?tag=12", "?testkarten"]) expect(withTestWorld(content, search)).toBe(content);
  });

  it("ist so groß wie die fertige Welt, mit dem Riff an seiner Stelle", () => {
    const world = createWorld(big.map, big.tiles)({ water: { surfaceY: 11, lowering: null, pools: [] }, tileChanges: [] });
    expect(world.width - world.left).toBeGreaterThanOrEqual(1200);
    expect(world.height).toBeGreaterThanOrEqual(300);
    expect(world.left).toBeLessThan(-500);
    const reef = createWorld(loadContent().map, content.tiles)({ water: { surfaceY: 11, lowering: null, pools: [] }, tileChanges: [] });
    for (let y = 0; y < reef.height; y++) for (let x = 0; x < reef.width; x++) expect(world.tileAt(x, y)).toBe(reef.tileAt(x, y));
  });

  it("hat Gräben, in denen das Meer bis tief hinunter steht, und trockene Höhlen", () => {
    const world = createWorld(big.map, big.tiles)({ water: { surfaceY: 11, lowering: null, pools: [] }, tileChanges: [] });
    let [wet, dry] = [0, 0];
    for (let y = 200; y < world.height; y++) {
      for (let x = world.left; x < world.width; x++) {
        if (world.isWet(x, y)) wet++;
        else if (!world.isSolid(x, y)) dry++;
      }
    }
    expect(wet).toBeGreaterThan(1000);
    expect(dry).toBeGreaterThan(1000);
  });

  // Das Meer kommt nur vom linken und rechten Kartenrand. Zwischen zwei Inseln, die bis übers Wasser reichen und darunter keine
  // Öffnung haben, bliebe es trocken. Das gilt auch für jeden neuen Abschnitt der echten Welt.
  it.each([["die echte Welt", content], ["die Testkarte", big]])("hat beim Start überall Wasser, wo der Himmel bis zur Oberfläche reicht: %s", (_, game) => {
    const { map } = game;
    const { start, worldOf } = createSimulation(game);
    const world = worldOf(start({ seed: 1, players: ["a"] }));
    const columns = Array.from({ length: world.width - world.left }, (__, i) => world.left + i);
    expect(columns.filter((x) => !world.isSolid(x, map.startSurfaceY) && !world.isWet(x, map.startSurfaceY))).toEqual([]);
  });

  // Verglichen wird mit dem Riff allein, nicht mit der echten Welt: Dort halten die Nachbarn das Meer an anderen Stellen ab.
  it("lässt das Riff beim Absenken genauso trocken fallen, wie wenn es allein wäre", () => {
    const reef = loadContent();
    const after = (all: GameContent) => {
      const { step, start, worldOf } = createSimulation(all);
      const fresh = start({ seed: 1, players: ["a"] });
      const opened = { ...fresh, progress: { ...fresh.progress, openedSluices: ["riffschleuse"] } };
      const world = worldOf(afterLowering(all, worldOf, step(opened, { inputs: [], commands: [] }).state));
      return reef.map.rows.map((row, y) => Array.from(row, (_, x) => `${world.tileAt(x, y)} ${world.isWet(x, y)}`));
    };
    expect(after(big)).toEqual(after(reef));
  });
});
