import { describe, expect, it, vi } from "vitest";
import { IDLE_INPUT, STEP_SECONDS, type InputFrame } from "../../contracts";
import { overlapsSolid } from "../../core/movement";
import { createSoloSession } from "../../core/soloSession";
import { isClinging, strandedOf } from "../../core/stranded";
import { loadWorld } from "../content";
import { createPractice, isPracticeRoom, ROOM, withPracticeRoom } from "./practiceRoom";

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

  it("beginnt im Freien mit der ersten Lage, der Eimer ist überall voll", () => {
    const { session, player, practice } = enter();
    // Bei Schritt 0 käme der Vorspann.
    expect(session.state.tick).toBeGreaterThan(0);
    expect(practice.bout.id).toBe("crab-hook");
    expect(player().fighter).toMatchObject({ health: 100, hand: "melee", equipment: { melee: "boat-hook", ranged: null, gadget: null } });
    expect(player().inventory.counts).toMatchObject({ "algae-soup": 5, "plank-platform": 20 });
    expect(session.state.actors).toHaveLength(1);
  });

  it("hat sieben Lagen, in denen niemand im Fels steckt und jeder an seinem Platz bleibt, bis man kommt", () => {
    const { session, practice, run, player } = enter();
    expect(ROOM.bouts).toHaveLength(7);
    for (const [i, bout] of ROOM.bouts.entries()) {
      practice.choose(i);
      run(STEP_SECONDS);
      expect(practice.bout).toBe(bout);
      expect(overlapsSolid(player().position, session.world, content.tuning.player)).toBe(false);
      const actors = strandedOf(session.state);
      expect(actors.map(({ species }) => species)).toEqual(bout.actors.map(({ species }) => species));
      for (const actor of actors) {
        const def = content.species?.find(({ id }) => id === actor.species);
        if (!def) throw new Error(`Art ${actor.species} fehlt`);
        expect(overlapsSolid(actor.position, session.world, def)).toBe(false);
        expect(isClinging(actor, def, session.world)).toBe(def.behavior === "cling");
        // Man steht außer Sicht und hat einen Augenblick Zeit.
        expect(Math.abs(actor.position.x - player().position.x)).toBeGreaterThan(def.sight);
      }
      const equipped = bout.id === "clamp-wedge" ? ["boat-hook", "ledge-clamp"] : bout.gear.filter((id) => id !== "salt-hammer" || !bout.gear.includes("boat-hook"));
      for (const id of bout.gear) expect(player().inventory.counts[id]).toBe(1);
      expect(Object.values(player().fighter.equipment).filter(Boolean).toSorted()).toEqual(equipped.toSorted());
      expect(player().fighter.charges).toMatchObject({ bucket: 2 });
      run(1);
      for (const [n, actor] of strandedOf(session.state).entries()) expect(Math.abs(actor.position.x - (bout.actors[n]?.x ?? 0))).toBeLessThan(3);
    }
    practice.choose(9);
    run(STEP_SECONDS);
    expect(practice.bout.id).toBe("clamp-wedge");
  });

  it.each(ROOM.bouts.map(({ name }, i) => [name, i] as const))("%s: Wer hingeht, wird angegriffen", (_, i) => {
    const { session, practice, run, player } = enter();
    const hurt = vi.fn<() => void>();
    session.events.on("playerHurt", hurt);
    practice.choose(i);
    for (let n = 0; n < 120; n++) run(0.1, { moveX: player().position.x < 40 ? 1 : 0 });
    expect(hurt).toHaveBeenCalled();
  });

  it("Seestern: Mit der Harpune geht es los, und aus dem Sprung holt ihn der Haken herunter", () => {
    const { session, practice, run, player } = enter();
    practice.choose(3);
    run(STEP_SECONDS);
    expect(player().fighter.hand).toBe("ranged");
    session.dispatch({ type: "takeInHand", hand: "melee" });
    const star = () => strandedOf(session.state)[0];
    for (let n = 0; n < 60 && Math.abs((star()?.position.x ?? 0) - player().position.x) > 0.5; n++) run(0.1, { moveX: 1 });
    const downed = vi.fn<() => void>();
    session.events.on("strandedDowned", downed);
    const aim = star()?.position ?? { x: 0, y: 0 };
    run(0.15, { mine: true, aim });
    run(0.6, { mine: true, jump: true, aim });
    expect(downed).toHaveBeenCalledTimes(1);
  });

  it("Krabbe: Über das Becken gelockt und mit dem Haken hineingezogen, ist sie gerettet", () => {
    const { session, practice, run, player } = enter();
    practice.choose(1);
    run(STEP_SECONDS);
    const outcomes: string[] = [];
    session.events.on("strandedSettled", ({ outcome }) => outcomes.push(outcome));
    const crab = () => strandedOf(session.state)[0]?.position ?? { x: 0, y: 0 };
    for (let n = 0; n < 40 && crab().x - player().position.x > 6; n++) run(0.1, { moveX: 1 });
    for (let n = 0; n < 60 && player().position.x > 25; n++) run(0.1, { moveX: -1, jump: player().position.x < 29.8 && n % 5 < 4 });
    for (let n = 0; n < 40 && crab().x > 29.6; n++) run(0.1, { aim: crab() });
    run(0.6, { mine: true, aim: crab() });
    run(0.6);
    expect(outcomes).toEqual(["rescued"]);
  });

  it("hat Wasser für den Eimer und zum Retten gleich hinter dem Start", () => {
    const { session } = enter();
    expect(session.world.isWet(26, 17)).toBe(true);
    expect(session.world.isWet(31, 15)).toBe(false);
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

  it("bleibt Nacht, auch im ersten Bild nach einem Neubeginn", () => {
    const { practice, session, run } = enter();
    practice.toggleNight();
    run(0.1);
    practice.restart();
    session.step(IDLE_INPUT);
    expect(session.state.clock.minuteOfDay).toBeLessThan(1);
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
