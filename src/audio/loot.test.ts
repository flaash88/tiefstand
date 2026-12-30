import { describe, expect, it } from "vitest";
import { STEP_SECONDS, type GameState, type Vec2 } from "../contracts";
import { createSoloSession } from "../core/soloSession";
import { loadContent } from "../engine/content";
import { advanceLoot, springLoot } from "../engine/fight/loot";
import { createLootEars } from "./loot";
import { SOUND_NAMES } from "./sounds";

const content = loadContent();
const session = createSoloSession(content, { seed: 1 });
const FLOOR = 28;
const world = { isSolid: (_: number, y: number) => y >= FLOOR } as unknown as typeof session.world;

function setup() {
  let state: GameState = { ...session.state, players: session.state.players.map((player) => ({ ...player, position: { x: 30, y: FLOOR } })) };
  const heard: { readonly name: string; readonly pitch: number; readonly tick: number }[] = [];
  const start = state.tick;
  const ears = createLootEars({ content, localPlayer: session.localPlayer, world, get state() {
    return state;
  } }, (name, { pitch = 1 } = {}) => void heard.push({ name, pitch, tick: state.tick - start }));
  return {
    heard,
    ears,
    move: (position: Vec2) => (state = { ...state, players: state.players.map((player) => ({ ...player, position })) }),
    pass(seconds: number) {
      for (let i = 0; i < Math.round(seconds / STEP_SECONDS); i++) {
        ears.update();
        state = { ...state, tick: state.tick + 1 };
      }
    },
  };
}

describe("Beute hören", () => {
  const at = { x: 32, y: FLOOR - 0.4 };

  it.each([
    ["shell-shard", "loot-shard"],
    ["crab-claw", "loot-claw"],
    ["venom-sac", "loot-sac"],
  ])("%s klingt nach sich selbst, aber erst, wenn es bei der Figur ist", (item, name) => {
    const { ears, heard, pass } = setup();
    expect(ears.spill(item, 1, at)).toBe(true);
    // Genauso lange fliegt es in der Engine.
    let ticks = 0;
    const target = { x: 30, y: FLOOR - content.tuning.player.height / 2 };
    for (let piece = springLoot(at, 1)[0] ?? null; piece; ticks++) piece = advanceLoot(piece, STEP_SECONDS, target, (_, y) => y >= FLOOR);
    pass((ticks - 2) * STEP_SECONDS);
    expect(heard).toEqual([]);
    pass(0.1);
    expect(heard.map((sound) => sound.name)).toEqual([name]);
    expect(Math.abs((heard[0]?.tick ?? 0) - ticks)).toBeLessThanOrEqual(1);
  });

  it("zwei Stücke kommen nacheinander an, das zweite klingt höher", () => {
    const { ears, heard, pass } = setup();
    ears.spill("shell-shard", 1, at);
    ears.spill("crab-claw", 1, at);
    pass(2);
    expect(heard.map(({ name }) => name)).toEqual(["loot-shard", "loot-claw"]);
    expect(heard[1]!.tick).toBeGreaterThan(heard[0]!.tick);
    expect(heard[1]!.pitch).toBeGreaterThan(heard[0]!.pitch);
  });

  it("was nicht aus einem Tier kommt, klingt wie bisher sofort", () => {
    const { ears, heard, pass } = setup();
    expect(ears.spill("salt", 1, undefined)).toBe(false);
    pass(2);
    expect(heard).toEqual([]);
  });

  it("wacht die Figur woanders auf, klingt nichts mehr nach", () => {
    const { ears, heard, pass, move } = setup();
    ears.spill("venom-sac", 1, at);
    pass(0.3);
    move({ x: 10, y: FLOOR });
    pass(2);
    expect(heard).toEqual([]);
  });

  it("jedes Stück, das ein Gestrandeter fallen lässt, hat einen eigenen Klang", () => {
    const items = [...new Set((content.species ?? []).flatMap(({ drops }) => drops.map(({ item }) => item)))];
    const names = items.map((item) => {
      const { ears, heard, pass } = setup();
      ears.spill(item, 1, at);
      pass(2);
      return heard[0]?.name ?? "";
    });
    expect(new Set(names).size).toBe(items.length);
    expect(names.every((name) => name.startsWith("loot-") && SOUND_NAMES.some((known) => known === name))).toBe(true);
  });
});
