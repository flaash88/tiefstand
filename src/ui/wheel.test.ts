import { describe, expect, it } from "vitest";
import type { MapObject } from "../contracts";
import texts from "../../content/texte/oberflaeche.json";
import { testContent, testMap } from "../core/testContent";
import { testGame } from "../core/testGame";
import { fillWithRain } from "../core/water";
import { wheelLabel } from "./wheel";

const { drain, fill } = texts.wheel;
/** Links und rechts vom Damm steht das Meer, das Becken liegt dicht dazwischen. */
const ROWS = ["..............", "..............", "..............", ".####....H###.", ".####....H###.", ".####....H###.", ".####....H###.", ".############.", "##############"];
const objects: readonly MapObject[] = [
  { id: "rad", kind: "wheel", x: 4, y: 2, basin: { x: 5, y: 3, width: 5, height: 4 }, seconds: 4 },
  { id: "tor", kind: "sluice", x: 12, y: 2, repairCost: [], lowersToY: 8 },
];
const content = testContent(testMap(ROWS, { x: 3, y: 2 }, 3, objects));

function game() {
  const g = testGame(content);
  const label = () => wheelLabel(content, g.state(), "rad");
  return {
    ...g,
    label,
    /** Dreht und prüft, dass genau das geschieht, was der Hinweis vorher versprochen hat. */
    turn() {
      const [promised, before] = [label(), g.heard("wheelTurned").length];
      g.press("a", { interact: true });
      const turned = g.heard("wheelTurned").slice(before).map(({ to }) => to);
      expect(turned).toEqual([promised === drain ? "empty" : "full"]);
    },
    turnsIdle() {
      const before = g.heard("wheelStuck").length;
      expect(label()).toBe(fill);
      g.press("a", { interact: true });
      expect(g.heard("wheelStuck")).toHaveLength(before + 1);
    },
    lower() {
      g.patch({ progress: { ...g.state().progress, openedSluices: ["tor"] } });
      g.run(21);
    },
    rain() {
      const step: Parameters<typeof fillWithRain>[0] = { content, worldOf: g.simulation.worldOf, events: [], state: g.state() };
      fillWithRain(step);
      g.patch(step.state);
    },
  };
}

describe("Hinweis am Handrad", () => {
  it("sagt, was der nächste Dreh tut, auch mittendrin", () => {
    const g = game();
    expect(g.label()).toBe(drain);
    g.turn();
    expect(g.label()).toBe(fill);
    g.run(1.5);
    g.turn();
    expect(g.label()).toBe(drain);
    g.run(1);
    g.turn();
    g.run(5);
    g.turn();
  });

  it("verspricht nach dem Absenken kein Ablassen, wenn nichts mehr da ist oder es schon läuft", () => {
    const g = game();
    g.lower();
    expect(g.label()).toBe(drain);
    g.turn();
    g.run(1);
    g.turnsIdle();
    g.run(4);
    g.turnsIdle();
  });

  it("lässt nach dem Absenken auch Regenwasser ab", () => {
    const g = game();
    g.turn();
    g.run(5);
    g.lower();
    g.turnsIdle();
    g.rain();
    g.run(1.1);
    expect(g.label()).toBe(drain);
    g.turn();
  });
});
