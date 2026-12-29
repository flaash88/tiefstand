import { describe, expect, it } from "vitest";
import type { StrandedState } from "../contracts";
import { isCrusted } from "./stranded";
import { testContent, testMap } from "./testContent";
import { testGame } from "./testGame";

const crab: StrandedState = {
  id: "krabbe-1",
  kind: "stranded",
  species: "salzkrabbe",
  position: { x: 2.5, y: 3 },
  velocity: { x: 0, y: 0 },
  facing: "left",
  home: { x: 2.5, y: 3 },
  health: 24,
  wetSeconds: 0,
  crust: { hits: 0, brokenSeconds: 0 },
  action: { phase: "idle", elapsedSeconds: 0, target: null },
};
const world = (change: Partial<StrandedState> = {}) => {
  const g = testGame(testContent(testMap(["......", "......", "......", "kkkkkk"], { x: 0, y: 2 })));
  g.patch({ actors: [{ ...crab, ...change }] });
  const actor = () => {
    const [found] = g.state().actors ?? [];
    if (found?.kind !== "stranded") throw new Error("Krabbe fehlt");
    return found;
  };
  return { ...g, actor };
};

describe("Gestrandete", () => {
  it("bleiben 15 Sekunden ab der letzten Berührung mit Wasser nass und so lange ohne Kruste", () => {
    const g = world();
    expect(isCrusted(g.actor())).toBe(true);
    g.patch({ water: { ...g.state().water, spills: [{ cells: [{ x: 2, y: 2 }], secondsLeft: 3 }] } });
    g.run(2.9);
    expect(g.actor().wetSeconds).toBe(15);
    expect(isCrusted(g.actor())).toBe(false);
    g.run(14.9);
    expect(isCrusted(g.actor())).toBe(false);
    g.run(0.3);
    expect(g.actor().wetSeconds).toBe(0);
    expect(isCrusted(g.actor())).toBe(true);
  });

  it("werden auch in einem Becken nass", () => {
    const g = world();
    g.patch({ water: { ...g.state().water, pools: [{ surfaceY: 2, cells: [{ x: 2, y: 2 }] }] } });
    g.step();
    expect(g.actor().wetSeconds).toBe(15);
  });

  it("bekommen eine aufgebrochene Kruste nach der Zeit wieder und zählen die Treffer dann neu", () => {
    const g = world({ crust: { hits: 2, brokenSeconds: 8 } });
    expect(isCrusted(g.actor())).toBe(false);
    g.run(7.9);
    expect(g.actor().crust?.hits).toBe(2);
    g.run(0.2);
    expect(g.actor().crust).toEqual({ hits: 0, brokenSeconds: 0 });
    expect(isCrusted(g.actor())).toBe(true);
  });

  it("ohne Kruste haben nie eine", () => {
    expect(isCrusted({ ...crab, crust: null })).toBe(false);
  });

  it("lassen den Zustand in Ruhe, solange sich nichts ändert", () => {
    const g = world();
    const before = g.state().actors;
    g.step();
    expect(g.state().actors).toBe(before);
  });
});
