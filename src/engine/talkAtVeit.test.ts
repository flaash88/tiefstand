import { describe, expect, it } from "vitest";
import { gazeOf } from "../core/talks";
import { testGame } from "../core/testGame";
import { loadContent } from "./content";

/** Ansprechen auf der echten Karte, mit der Maus auf Veit: Ohne sie gewinnt auf der Stufe der warme Stein, der ist näher. */
describe("Gespräch mit Veit", () => {
  const content = loadContent();
  const veit = content.map.objects.find((object) => object.kind === "voice" && object.voice === "veit");
  if (veit?.kind !== "voice") throw new Error("Veit fehlt auf der Karte");
  const middle = veit.x + 0.5;
  const aim = { x: middle, y: veit.y + 0.5 };

  /** Nach der Schleuse, so weit neben oder über Veit. */
  function beside(dx: number, dy: number) {
    const g = testGame(content);
    const { state } = g;
    const sluice = content.map.objects.find(({ kind }) => kind === "sluice");
    if (sluice?.kind !== "sluice") throw new Error("Schleuse fehlt");
    g.patch({ water: { ...state().water, surfaceY: sluice.lowersToY, pools: [] }, progress: { ...state().progress, openedSluices: [sluice.id] } });
    g.patchPlayer("a", { position: { x: middle + dx, y: aim.y + 0.5 + dy } });
    g.run(0.2);
    return g;
  }

  it.each([
    ["links auf der Stufe", -2.4, -1],
    ["links neben ihm", -1.1, 0],
    ["in seiner Mitte", 0, 0],
    ["rechts", 1.3, 0],
    ["rechts, weiter weg", 2.2, 0],
  ])("%s: beide stehen nebeneinander und sehen sich an", (_, dx, dy) => {
    const g = beside(dx, dy);
    const { state } = g;
    g.press("a", { interact: true, aim });
    g.run(1.5);
    const { position, facing } = g.player();
    expect(g.player().talk?.with).toBe(veit.id);
    expect(Math.abs(position.x - middle)).toBeGreaterThan(1.5);
    expect(Math.abs(position.x - middle)).toBeLessThan(2.6);
    const side = position.x < middle ? "left" : "right";
    expect(facing).toBe(side === "left" ? "right" : "left");
    expect(gazeOf(state(), veit)).toBe(side);
  });

  it.each([-0.4, 0, 0.7])("im Sprung bei %s: Danach steht niemand in ihm", (dx) => {
    for (const steps of [1, 8, 15, 22, 28, 35]) {
      const g = beside(dx, 0);
      for (let i = 0; i < steps; i++) g.step({ a: { jump: true } });
      g.step({ a: { jump: true, interact: true, aim } });
      g.run(1.5);
      expect(g.player().talk?.with, `nach ${steps} Schritten`).toBe(veit.id);
      expect(Math.abs(g.player().position.x - middle), `nach ${steps} Schritten`).toBeGreaterThan(1.5);
    }
  });
});
