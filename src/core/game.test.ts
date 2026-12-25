import { describe, expect, it } from "vitest";
import { IDLE_INPUT, type InputFrame } from "../contracts";
import { createGame, STEP_SECONDS } from "./game";
import { testContent, testMap, testTuning } from "./testContent";

const HALL = ["............", "............", "............", "............", "............", "############"];

function setup(rows = HALL, spawn = { x: 2, y: 4 }) {
  const game = createGame(testContent(testMap(rows, spawn)));
  const run = (seconds: number, input: Partial<InputFrame> = {}) => {
    for (let i = 0; i < Math.round(seconds / STEP_SECONDS); i++) game.step({ ...IDLE_INPUT, ...input });
  };
  return { game, run, player: () => game.state.player };
}

describe("Spielfigur", () => {
  it("beginnt mittig im Startfeld und bleibt auf dem Boden stehen", () => {
    const { run, player } = setup();
    expect(player().position).toEqual({ x: 2.5, y: 5 });
    run(1);
    expect(player().position).toEqual({ x: 2.5, y: 5 });
    expect(player().pose).toBe("idle");
  });

  it("läuft mit der Geschwindigkeit aus den Spielwerten und schaut in Laufrichtung", () => {
    const { run, player } = setup();
    run(0.5, { moveX: 1 });
    expect(player().position.x).toBeCloseTo(5.5);
    expect([player().facing, player().pose]).toEqual(["right", "run"]);
    run(0.25, { moveX: -1 });
    expect(player().position.x).toBeCloseTo(4);
    run(0.1);
    expect([player().facing, player().pose]).toEqual(["left", "idle"]);
  });

  it("läuft bei halb ausgelenktem Stick halb so schnell, aber nie schneller als erlaubt", () => {
    const half = setup();
    half.run(0.5, { moveX: 0.5 });
    expect(half.player().position.x).toBeCloseTo(4);
    const over = setup();
    over.run(0.5, { moveX: 3 });
    expect(over.player().position.x).toBeCloseTo(5.5);
  });

  it("hält an Wänden und am Kartenrand", () => {
    const { run, player } = setup(["......", "...#..", "...#..", "######"], { x: 1, y: 2 });
    run(1, { moveX: 1 });
    expect(player().position.x).toBeCloseTo(3 - 0.4);
    run(1, { moveX: -1 });
    expect(player().position.x).toBeCloseTo(0.4);
  });

  it("fällt, landet auf der Kachel und meldet die Landung einmal", () => {
    const { game, run, player } = setup(HALL, { x: 2, y: 1 });
    const speeds: number[] = [];
    game.events.on("playerLanded", ({ speed }) => speeds.push(speed));
    run(0.1);
    expect(player().pose).toBe("fall");
    run(1);
    expect(player().position.y).toBe(5);
    expect(speeds).toHaveLength(1);
    expect(speeds[0]).toBeGreaterThan(5);
  });

  it("springt so hoch wie in den Spielwerten und je Tastendruck nur einmal", () => {
    const { game, player } = setup();
    let jumps = 0;
    let top = 5;
    game.events.on("playerJumped", () => jumps++);
    for (let i = 0; i < 120; i++) {
      game.step({ ...IDLE_INPUT, jump: true });
      top = Math.min(top, player().position.y);
    }
    expect(5 - top).toBeCloseTo(testTuning.player.jumpHeight, 1);
    expect(jumps).toBe(1);
    expect(player().position.y).toBe(5);
    game.step(IDLE_INPUT);
    game.step({ ...IDLE_INPUT, jump: true });
    expect(jumps).toBe(2);
  });

  it("springt nicht in der Luft", () => {
    const { game, run } = setup(HALL, { x: 2, y: 1 });
    let jumps = 0;
    game.events.on("playerJumped", () => jumps++);
    run(0.05);
    run(0.05, { jump: true });
    expect(jumps).toBe(0);
  });

  it("stößt sich den Kopf an der Decke", () => {
    const { game, player } = setup(["######", "......", "......", "######"], { x: 1, y: 2 });
    let top = 3;
    for (let i = 0; i < 60; i++) {
      game.step({ ...IDLE_INPUT, jump: i === 0 });
      top = Math.min(top, player().position.y);
    }
    expect(top).toBeCloseTo(1 + 1.8);
    expect(player().position.y).toBe(3);
  });

  it("fällt nie schneller als erlaubt und nicht durch dünnen Boden", () => {
    const deep = [...Array.from({ length: 60 }, () => "..."), "###", "..."];
    const { game, run, player } = setup(deep, { x: 1, y: 1 });
    let speed = 0;
    game.events.on("playerLanded", (e) => (speed = e.speed));
    run(6);
    expect(player().position.y).toBe(60);
    expect(speed).toBe(testTuning.player.maxFallSpeed);
  });
});

describe("Spiel", () => {
  it("steht in der Pause still und meldet jeden Wechsel einmal", () => {
    const { game, run, player } = setup();
    const heard: string[] = [];
    game.events.on("gamePaused", () => heard.push("pause"));
    game.events.on("gameResumed", () => heard.push("weiter"));
    expect(game.dispatch({ type: "setPaused", paused: true })).toEqual({ ok: true });
    game.dispatch({ type: "setPaused", paused: true });
    const before = game.state;
    run(0.5, { moveX: 1 });
    expect(game.paused).toBe(true);
    expect(game.state).toEqual(before);
    game.dispatch({ type: "setPaused", paused: false });
    run(0.5, { moveX: 1 });
    expect(player().position.x).toBeGreaterThan(before.player.position.x);
    expect(heard).toEqual(["pause", "weiter"]);
  });

  it("zählt die Spielzeit und bleibt verlustfrei als JSON speicherbar", () => {
    const { game, run } = setup();
    run(1, { moveX: 1 });
    expect(game.state.playSeconds).toBeCloseTo(1);
    expect(JSON.parse(JSON.stringify(game.state))).toEqual(game.state);
  });

  it("sagt bei Befehlen ohne Spiellogik ehrlich, dass sie fehlen", () => {
    const { game } = setup();
    expect(game.dispatch({ type: "craft", recipe: "x" })).toEqual({ ok: false, reason: "notImplemented" });
  });

  it("startet nicht ohne eindeutigen Startpunkt", () => {
    const map = testMap(HALL, { x: 1, y: 1 });
    expect(() => createGame(testContent({ ...map, objects: [] }))).toThrow(/spawn/);
  });
});
