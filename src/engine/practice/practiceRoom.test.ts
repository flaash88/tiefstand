import { describe, expect, it } from "vitest";
import { IDLE_INPUT, STEP_SECONDS, type InputFrame } from "../../contracts";
import { overlapsSolid } from "../../core/movement";
import { createSoloSession } from "../../core/soloSession";
import { loadWorld } from "../content";
import { createPractice, isPracticeRoom, withPracticeRoom } from "./practiceRoom";

const content = withPracticeRoom(loadWorld(), "?kampf");

function enter() {
  const practice = createPractice(content);
  const session = createSoloSession(content, { seed: 1, saved: practice.start(1), before: practice.before });
  const run = (seconds: number, input: Partial<InputFrame> = {}) => {
    for (let i = 0; i < Math.round(seconds / STEP_SECONDS); i++) session.step({ ...IDLE_INPUT, ...input });
  };
  const player = () => {
    const [own] = session.state.players;
    if (!own?.fighter) throw new Error("Figur fehlt");
    return { ...own, fighter: own.fighter };
  };
  return { practice, session, run, player };
}

describe("Übungsraum über die Adresse", () => {
  it("gibt es nur auf Wunsch", () => {
    const world = loadWorld();
    for (const search of ["", "?testkarte", "?kampfer"]) {
      expect(isPracticeRoom(search)).toBe(false);
      expect(withPracticeRoom(world, search)).toBe(world);
    }
  });

  it("nimmt Zahlen und Dinge aus content, sobald es sie dort gibt", () => {
    const world = loadWorld();
    const { combat } = content.tuning;
    if (!combat) throw new Error("Keine Kampfwerte");
    const items = [...world.items.filter(({ id }) => id !== "bucket"), { id: "bucket", kind: "material" as const }];
    const own = { ...world, tuning: { ...world.tuning, combat: { ...combat, health: 7 } }, items };
    const room = withPracticeRoom(own, "?kampf");
    expect(room.tuning.combat?.health).toBe(7);
    expect(room.items.filter(({ id }) => id === "bucket")).toEqual([{ id: "bucket", kind: "material" }]);
  });

  it("beginnt im Freien, mit allem in der Tasche und dem Bootshaken in der Hand", () => {
    const { session, player } = enter();
    // Bei Schritt 0 käme der Vorspann.
    expect(session.state.tick).toBeGreaterThan(0);
    expect(overlapsSolid(player().position, session.world, content.tuning.player)).toBe(false);
    expect(player().fighter).toMatchObject({ health: 100, hand: "melee", equipment: { melee: "boat-hook", ranged: "harpoon", gadget: "bucket" } });
    expect(player().inventory.counts).toMatchObject({ "salt-hammer": 1, "algae-soup": 9 });
  });

  it("hat Wasser für den Eimer", () => {
    const { session } = enter();
    expect(session.world.isWet(5, 18)).toBe(true);
    expect(session.world.isWet(25, 15)).toBe(false);
  });

  it("lässt einen vom Start bis ans Wasser, wo sich der Eimer füllt, und zurück bis zur Wand", () => {
    const { run, player } = enter();
    const walk = (moveX: 1 | -1, until: number) => {
      for (let i = 0; i < 40 && (player().position.x - until) * moveX < 0; i++) run(0.2, { moveX, jump: i % 2 === 0 });
      expect((player().position.x - until) * moveX).toBeGreaterThanOrEqual(0);
      run(0.6);
    };
    walk(-1, 11);
    run(0.7, { aim: { x: 8, y: 17.6 }, build: true });
    expect(player().fighter.charges).toEqual({ bucket: 2 });
    walk(1, 38);
  });

  it("die Wand spuckt auf Wunsch, trifft, und Ausweichen hilft", () => {
    const { practice, session, run, player } = enter();
    const heard: string[] = [];
    session.events.on("playerHurt", () => heard.push("getroffen"));
    session.events.on("projectileLanded", ({ on }) => heard.push(on ?? ""));
    // Näher heran, sonst kommt sie nicht so weit.
    run(0.6, { moveX: 1 });
    practice.toggleSpit();
    expect(practice.isSpitting).toBe(true);
    run(2);
    expect(heard).toContain("getroffen");
    practice.toggleSpit();
    run(3);
    const { length } = heard;
    run(3);
    expect(heard).toHaveLength(length);
    expect(player().fighter.health).toBeLessThan(100);
  });

  it("macht auf Wunsch Nacht und wieder Tag", () => {
    const { practice, session, run } = enter();
    const noon = session.state.clock.minuteOfDay;
    practice.toggleNight();
    run(0.1);
    expect(session.state.clock.minuteOfDay).toBeLessThan(60);
    practice.restart();
    run(0.1);
    expect(session.state.clock.minuteOfDay).toBeLessThan(60);
    practice.toggleNight();
    run(0.1);
    expect(session.state.clock.minuteOfDay).toBeCloseTo(noon, 0);
  });

  it("wer zu oft getroffen wird, wird ohnmächtig und wacht am Anfang wieder auf", () => {
    const { practice, session, run, player } = enter();
    const start = player().position;
    const causes: string[] = [];
    session.events.on("playerBlackedOut", ({ cause }) => causes.push(cause));
    session.dispatch({ type: "setDifficulty", difficulty: "harsh" });
    practice.toggleSpit();
    for (let i = 0; i < 300 && causes.length === 0; i++) run(0.1, { moveX: player().position.x < 30 ? 1 : 0 });
    expect(causes).toEqual(["health"]);
    practice.toggleSpit();
    run(3);
    expect(player()).toMatchObject({ blackout: null, position: { x: start.x }, fighter: { health: 100 } });
  });

  it("fängt auf Wunsch von vorn an, die Schwierigkeit bleibt", () => {
    const { practice, session, run, player } = enter();
    const { position } = player();
    session.dispatch({ type: "setDifficulty", difficulty: "harsh" });
    run(1, { moveX: -1 });
    practice.restart();
    run(STEP_SECONDS);
    expect(player()).toMatchObject({ position, fighter: { health: 100, difficulty: "harsh" } });
  });
});
