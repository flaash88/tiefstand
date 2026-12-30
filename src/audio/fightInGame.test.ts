import { describe, expect, it } from "vitest";
import type { GameEventName, GameHandle, StrandedState } from "../contracts";
import { fight, fightContent, stranded } from "../core/testCombat";
import { loadContent } from "../engine/content";
import { createFight } from "./fight";
import type { SoundName } from "./sounds";

/** Die echte Simulation und die echten Tiere. Was hier nicht klingt, klingt auch im Spiel nicht. */

const EMPTY = ".".repeat(40);
const FLOOR = "#".repeat(40);
const HALL = [EMPTY, EMPTY, EMPTY, EMPTY, EMPTY, FLOOR];
const species = loadContent().species ?? [];
/** Dieselbe Haltung wie im Gerüst für Tests, aber mit den Werten aus content/. */
const beast = (id: "salt-crab" | "spitting-star" | "lime-urchin", x: number, y: number, change: Partial<StrandedState> = {}): StrandedState => {
  const kin = { "salt-crab": "crab", "spitting-star": "star", "lime-urchin": "urchin" }[id];
  return { ...stranded(kin, x, y), species: id, health: species.find((def) => def.id === id)?.health ?? 1, ...change };
};

function listen(actors: readonly StrandedState[], rows = HALL, x = 10) {
  const content = { ...fightContent(rows, { x, y: rows.length - 2 }), species };
  const g = fight(actors, content);
  const handlers = new Map<GameEventName, (payload: never) => void>();
  const told = new Map<GameEventName, number>();
  const game = {
    content,
    localPlayer: "a",
    get state() {
      return g.state();
    },
    world: g.world(),
    events: {
      on(name: GameEventName, handler: (payload: never) => void) {
        handlers.set(name, handler);
        return () => handlers.delete(name);
      },
    },
  } as unknown as GameHandle;
  const heard: { readonly name: SoundName; readonly tick: number; cutAt: number | null }[] = [];
  const say = (name: SoundName) => {
    const entry: (typeof heard)[number] = { name, tick: g.state().tick, cutAt: null };
    heard.push(entry);
    return { cut: () => void (entry.cutAt ??= g.state().tick) };
  };
  const sounds = createFight(game, { at: say, own: say });
  /** Ein Rechenschritt, dann ein Bild. */
  const pass = (seconds: number, input: Parameters<typeof g.step>[0] = {}, isDone = () => false) => {
    for (let tick = 0; tick < seconds * 60 && !isDone(); tick++) {
      g.step(input);
      for (const [name, handler] of handlers) {
        const all = g.heard(name);
        for (const payload of all.slice(told.get(name) ?? 0)) handler(payload as never);
        told.set(name, all.length);
      }
      sounds.update(false);
    }
  };
  const count = (name: SoundName) => heard.filter((entry) => entry.name === name).length;
  return { g, heard, pass, count, sounds };
}

describe("Kampf hören, mit der echten Simulation", () => {
  it("eine Krabbe, die auf einen zuläuft, hört man an den Beinen, im Takt", () => {
    const { g, heard, pass, count } = listen([beast("salt-crab", 17, 5)]);
    pass(3, {}, () => g.actor()?.action.phase === "announce");
    const walked = heard.filter(({ name }) => name === "scuttle");
    // Knapp fünf Felder mit vier Feldern in der Sekunde.
    expect(walked.length).toBeGreaterThanOrEqual(5);
    expect(walked.length).toBeLessThanOrEqual(12);
    expect(count("warn-crab")).toBe(1);
    const before = count("scuttle");
    pass(0.4);
    expect(count("scuttle")).toBe(before);
  });

  it("ein Igel rasselt, rollt hörbar los und prallt hörbar an die Wand", () => {
    const wall = (row: string) => `#${row.slice(1)}`;
    const { g, heard, pass, count } = listen([beast("lime-urchin", 9, 5)], [...HALL.slice(0, 5).map(wall), FLOOR], 4);
    pass(4, {}, () => g.heard("strandedCrashed").length > 0);
    const order = heard.map(({ name }) => name).filter((name) => ["warn-urchin", "roll", "crash"].includes(name));
    expect(order[0]).toBe("warn-urchin");
    expect(order.at(-1)).toBe("crash");
    expect(count("roll")).toBeGreaterThan(1);
    expect(count("roll")).toBeLessThan(12);
  });

  it.each([["salt-crab", 11.8], ["lime-urchin", 14]] as const)("ein Guss bricht den Angriff ab, und %s warnt nicht weiter", (id, x) => {
    const { g, heard, pass, sounds } = listen([beast(id, x, 5)]);
    pass(3, {}, () => g.actor()?.action.phase === "announce");
    pass(0.1);
    expect(sounds.isWarned()).toBe(true);
    const at = Math.floor(g.actor()!.position.x);
    g.patch({ water: { ...g.state().water, spills: [{ cells: [at - 1, at, at + 1].map((column) => ({ x: column, y: 4 })), secondsLeft: 0.2 }] } });
    pass(0.05);
    expect(g.actor()?.action.phase).not.toBe("announce");
    expect(heard.find(({ name }) => name.startsWith("warn"))?.cutAt).not.toBeNull();
    expect(sounds.isWarned()).toBe(false);
  });

  it("der Seestern schlägt erst auf, wenn er unten ist", () => {
    const { g, heard, pass, count } = listen([beast("spitting-star", 13, 1.7)], [FLOOR, EMPTY, EMPTY, EMPTY, EMPTY, EMPTY, FLOOR]);
    pass(0.1);
    g.patch({ water: { ...g.state().water, spills: [{ cells: [{ x: 12, y: 1 }, { x: 13, y: 1 }], secondsLeft: 0.2 }] } });
    pass(1, {}, () => g.heard("strandedDowned").length > 0);
    expect(g.heard("strandedDowned")).toHaveLength(1);
    const letGo = g.state().tick;
    expect(count("topple")).toBe(0);
    pass(2);
    const landed = heard.filter(({ name }) => name === "topple");
    expect(landed).toHaveLength(1);
    expect(g.actor()?.position.y).toBeCloseTo(6, 1);
    expect(landed[0]!.tick - letGo).toBeGreaterThan(12);
  });
});
