import { describe, expect, it } from "vitest";
import type { BossState, GameState } from "../contracts";
import { readSave, writeSave } from "./saves";
import { bossContent, FLOOR, testBoss } from "./testBoss";
import { testGame } from "./testGame";

const content = bossContent();
const boss: BossState = {
  id: "boss-1",
  boss: "shellback",
  mode: "fighting",
  section: 1,
  health: 77,
  position: { x: 30, y: FLOOR },
  facing: "right",
  moving: 12,
  action: { phase: "attack", elapsedSeconds: 0.4, attack: "roll", struck: ["solo"] },
  hunts: ["solo"],
  attacks: 4,
  pauseSeconds: 0,
  wetSeconds: 3,
  crust: { hits: 1, brokenSeconds: 0 },
  pillars: [true, false, true, true, false],
  bumps: 2,
  rocks: [{ x: 27, secondsLeft: 0.5, pillar: 1 }],
  healthFactor: 1,
  losses: 2,
  hitAtTick: 5,
  votes: {},
};

const reload = (change: Partial<BossState> | null, more: Partial<GameState> = {}) => {
  const g = testGame(content, ["solo"]);
  g.patch({ ...more, ...(change && { bosses: [{ ...boss, ...change }] }) });
  return { before: g.state(), result: readSave(JSON.stringify(JSON.parse(writeSave(g.state(), "2026-12-30T12:00:00.000Z"))), content) };
};

describe("Ein Boss im Spielstand", () => {
  it("steht nach dem Laden mitten im Kampf genauso da, in jedem Abschnitt", () => {
    for (const change of [{ section: 0, health: 30 }, {}, { section: 2, crust: null, wreckX: 31 }, { mode: "resting" }, { mode: "yielded", section: 2, health: 0, votes: { solo: "release" } }, { mode: "settled", fate: "slay" }] satisfies Partial<BossState>[]) {
      const { before, result } = reload(change);
      expect(result).toMatchObject({ state: { bosses: before.bosses } });
    }
  });

  it("fehlt in alten Ständen, ohne dass etwas fehlt", () => {
    expect(reload(null).result).toHaveProperty("state");
  });

  it("merkt sich, wer in der Arena gebaut hat", () => {
    const tileChanges = [{ x: 30, y: 7, tile: "plank", by: "solo", day: 1 }];
    expect(reload({}, { tileChanges }).result).toMatchObject({ state: { tileChanges } });
  });

  it("passt sich einer geänderten Arena an", () => {
    const { result } = reload({ section: 9, health: 5000, position: { x: 400, y: 2 }, pillars: [false], action: { phase: "announce", elapsedSeconds: 0, attack: "gone" } });
    expect(result).toMatchObject({
      state: { bosses: [{ section: 2, health: testBoss.sections[2]?.health, position: { x: 59, y: FLOOR }, pillars: [false, true, true, true, true], action: { phase: "idle" } }] },
    });
  });

  it("verschwindet, wenn es ihn nicht mehr gibt", () => {
    expect(reload({ boss: "nobody" }).result).toMatchObject({ state: { bosses: [] } });
  });

  it("macht den Stand unbrauchbar, wenn sein Eintrag beschädigt ist", () => {
    expect(reload({ mode: "sulking" as never }).result).not.toHaveProperty("state");
  });
});
