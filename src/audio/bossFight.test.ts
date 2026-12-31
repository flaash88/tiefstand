import { describe, expect, it } from "vitest";
import type { BossState, GameEventName, GameHandle, Vec2 } from "../contracts";
import { bossFight, bossSpot } from "../core/testBoss";
import { createWorld } from "../core/world";
import { CARRIES, createBossEars } from "./bossFight";
import { rankOf } from "./crowd";
import { levelOf, type SoundName } from "./sounds";

/** Die echte Simulation. Was hier nicht klingt, klingt auch im Spiel nicht. */
function listen(options: Parameters<typeof bossFight>[0] = {}) {
  const f = bossFight(options);
  const handlers = new Map<GameEventName, (payload: never) => void>();
  const told = new Map<GameEventName, number>();
  const world = createWorld(f.content.map, f.content.tiles);
  let paused = false;
  const game = {
    content: f.content,
    localPlayer: "a",
    get state() {
      return f.state();
    },
    get world() {
      return world(f.state());
    },
    events: {
      on(name: GameEventName, handler: (payload: never) => void) {
        handlers.set(name, handler);
        return () => handlers.delete(name);
      },
    },
  } as unknown as GameHandle;
  const heard: { readonly name: SoundName; readonly at: Vec2; readonly tick: number; readonly atLeast: number; readonly gain: number; cutAt: number | null }[] = [];
  const say = (name: SoundName, at: Vec2, { atLeast = 0, gain = 1 }: { readonly atLeast?: number; readonly gain?: number } = {}) => {
    const entry: (typeof heard)[number] = { name, at, tick: f.state().tick, atLeast, gain, cutAt: null };
    heard.push(entry);
    return { cut: () => void (entry.cutAt ??= f.state().tick) };
  };
  const ears = createBossEars(game, { at: say, own: (name) => say(name, { x: 0, y: 0 }) });
  const tell = () => {
    for (const [name, handler] of handlers) {
      const all = f.heard(name);
      for (const payload of all.slice(told.get(name) ?? 0)) handler(payload as never);
      told.set(name, all.length);
    }
  };
  const pass = (seconds: number, isDone = () => false) => {
    for (let tick = 0; tick < seconds * 60 && !isDone(); tick++) {
      f.step();
      tell();
      if (!paused) ears.update();
    }
  };
  const pause = (next: boolean) => {
    paused = next;
    handlers.get(next ? "gamePaused" : "gameResumed")?.(undefined as never);
  };
  const count = (name: SoundName) => heard.filter((entry) => entry.name === name).length;
  return { f, ears, heard, pass, pause, count, handlers, clear: () => void heard.splice(0) };
}

const phase = (boss: BossState) => boss.action.phase;

describe("Den Boss hören", () => {
  it("sein Atem trägt weit über den Bildrand hinaus und wird mit jedem Schritt deutlicher", () => {
    const loudness = (x: number) => {
      const { f, pass, heard } = listen();
      f.stand(x);
      pass(0.1);
      return heard.find(({ name }) => name === "boss-breath")?.atLeast ?? 0;
    };
    const { x } = bossSpot;
    expect(loudness(x - 34)).toBeGreaterThan(0.08);
    expect(loudness(x - 20)).toBeGreaterThan(loudness(x - 34) * 1.5);
    expect(CARRIES).toBeGreaterThan(40);
  });

  it("er atmet, solange er wartet, und weckt sich nicht selbst", () => {
    const { f, pass, count } = listen();
    f.stand(16);
    pass(16);
    expect(count("boss-breath")).toBeGreaterThanOrEqual(3);
    expect(count("boss-breath")).toBeLessThanOrEqual(4);
    expect(count("boss-wake")).toBe(0);
    f.stand(33);
    f.shield();
    pass(0.5);
    expect(count("boss-wake")).toBe(1);
  });

  it.each([
    [0, "sweep", "warn-sweep", "boss-swipe"],
    [0, "hammer", "warn-hammer", "boss-slam"],
    [1, "roll", "warn-roll", "boss-rumble"],
    [2, "pinch", "warn-pinch", "boss-snap"],
  ] as const)("Abschnitt %i: %s kündigt sich eigen an, deutlich und mit Vorrang", (section, attack, warning, strike) => {
    const { f, ears, heard, pass, pause, count } = listen();
    f.shield();
    f.enter(section);
    f.stand(33);
    f.setBoss({ action: { phase: "announce", elapsedSeconds: 0, attack }, hunts: ["a"] });
    // Mitten hineingesetzt, darum fehlt das Ereignis. Nach einer Pause kündigt er noch einmal an.
    pause(false);
    expect(heard.map(({ name }) => name)).toEqual([warning]);
    expect(rankOf(warning)).toBe("warning");
    expect(ears.isWarned()).toBe(true);
    pass(1.6);
    expect(heard.filter(({ name }) => name === strike).length).toBeGreaterThan(0);
    expect(count("boss-breath")).toBe(0);
  });

  it("jede Ankündigung ist lauter als alles, was er sonst von sich gibt", () => {
    const { f, heard, pass } = listen();
    f.shield();
    f.enter(0, { pauseSeconds: 0 });
    f.stand(33);
    pass(12);
    const warnings = heard.filter(({ name }) => name.startsWith("warn-"));
    expect(warnings.length).toBeGreaterThan(2);
    for (const { name, atLeast } of warnings) expect(atLeast * levelOf(name)).toBeGreaterThan(0.5);
    expect(levelOf("boss-step")).toBeLessThan(levelOf("warn-hammer") * 0.6);
  });

  it("nach der Pause warnt er noch einmal, und die alte Warnung bricht ab", () => {
    const { f, heard, pass, pause, ears } = listen();
    f.shield();
    f.enter(0, { pauseSeconds: 0 });
    f.stand(33);
    pass(5, () => phase(f.boss()) === "announce");
    pass(0.2);
    pause(true);
    const [first] = heard.filter(({ name }) => name.startsWith("warn-"));
    expect(first?.cutAt).not.toBeNull();
    pause(false);
    expect(heard.filter(({ name }) => name === first?.name)).toHaveLength(2);
    expect(ears.isWarned()).toBe(true);
    pass(2, () => phase(f.boss()) === "attack");
    pass(0.05);
    expect(heard.filter(({ name }) => name === first?.name).at(-1)?.cutAt).not.toBeNull();
  });

  it("liegt er offen, hört man ihn die ganze Zeit schnaufen", () => {
    const { f, heard, pass, count, clear } = listen();
    f.shield();
    f.enter(0, { pauseSeconds: 0, attacks: 2 });
    f.stand(33);
    pass(6, () => phase(f.boss()) === "open");
    clear();
    pass(4, () => phase(f.boss()) !== "open");
    expect(count("boss-pant")).toBeGreaterThanOrEqual(3);
    expect(heard.some(({ name }) => name.startsWith("warn-"))).toBe(false);
  });

  it("er rollt hörbar und ohne Lücke, dann kracht es", () => {
    const { f, heard, pass, count } = listen();
    f.shield();
    f.enter(1, { pauseSeconds: 0, pillars: [true, false, false, true, true] });
    f.stand(18);
    pass(8, () => f.heard("bossBumped").length > 0);
    pass(0.05);
    const rolls = heard.filter(({ name }) => name === "boss-rumble").map(({ tick }) => tick);
    expect(rolls.length).toBeGreaterThan(3);
    for (let i = 1; i < rolls.length; i++) expect(rolls[i]! - rolls[i - 1]!).toBeLessThanOrEqual(16);
    expect(count("boss-bump")).toBe(1);
    expect(count("pillar-break")).toBe(f.heard("bossBumped")[0]?.on === "pillar" ? 1 : 0);
  });

  it("ein Stein über dem eigenen Kopf warnt, einer weit weg nicht", () => {
    const { f, ears, pass, count } = listen();
    f.shield();
    f.enter(0);
    f.stand(33);
    f.setBoss({ rocks: [{ x: 50, secondsLeft: 0.8 }] });
    pass(0.1);
    expect(ears.isWarned()).toBe(false);
    f.setBoss({ rocks: [{ x: 33.5, secondsLeft: 0.8 }] });
    pass(0.1);
    expect(ears.isWarned()).toBe(true);
    pass(1);
    expect(count("rock-land")).toBe(1);
  });

  it("wo nichts wirkt, klingt es hohl, wo etwas wirkt, nach Treffer", () => {
    const { handlers, heard, clear, f } = listen();
    f.enter(0);
    const hit = { boss: "boss-1", kind: "shellback", at: { x: 38, y: 11 }, player: "a", weapon: "boat-hook", heavy: false, damage: 12, crusted: false, weakSpot: false, glanced: false, isLast: false };
    const names = (change: Partial<typeof hit>) => {
      clear();
      handlers.get("bossHit")?.({ ...hit, ...change } as never);
      return heard.map(({ name }) => name);
    };
    expect(names({ glanced: true, damage: 0 })).toEqual(["bite-hook", "blow-hull"]);
    expect(names({ crusted: true })).toEqual(["bite-hook", "blow-crust", "salt-dust"]);
    expect(names({})).toEqual(["bite-hook", "blow-shell", "blow-soft"]);
    expect(names({ weakSpot: true })).toContain("weak");
    expect(names({ isLast: true })).toContain("last");
    f.enter(2);
    // Den letzten Treffer feiert niemand.
    expect(names({ isLast: true })).toEqual(["bite-hook", "blow-soft"]);
  });

  it("im Wasser wird er hörbar ruhig, und sitzt er am Ende da, warnt nichts mehr", () => {
    const { f, ears, pass, count, clear } = listen();
    f.shield();
    f.enter(2, { wetSeconds: 8, pauseSeconds: 99 });
    f.stand(33);
    pass(6);
    expect(count("boss-sigh")).toBeGreaterThan(1);
    expect(count("boss-whimper")).toBe(0);
    f.setBoss({ health: 0, wetSeconds: 0 });
    clear();
    pass(6);
    expect(f.boss().mode).toBe("yielded");
    expect(ears.isWarned()).toBe(false);
    expect(count("boss-whimper")).toBeGreaterThan(1);
    expect(count("boss-whimper")).toBeLessThan(4);
  });

  it("beide Enden klingen, aber nur eines nach ihm", () => {
    const end = (fate: "slay" | "release") => {
      const { f, handlers, heard, clear } = listen();
      f.enter(2, { mode: "yielded" });
      clear();
      handlers.get("bossFateChosen")?.({ boss: "boss-1", kind: "shellback", at: { x: 38, y: 11 }, fate } as never);
      return heard.map(({ name }) => name);
    };
    expect(end("slay")).toEqual(["boss-gone"]);
    expect(end("release")).toEqual(["boss-house"]);
  });

  it("ist er fort, ist es still", () => {
    const { f, pass, heard, clear } = listen();
    f.enter(2, { mode: "settled" });
    f.stand(33);
    clear();
    pass(8);
    expect(heard).toEqual([]);
  });
});
