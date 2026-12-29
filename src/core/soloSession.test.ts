import { describe, expect, it } from "vitest";
import { IDLE_INPUT, type GameState, type InputFrame } from "../contracts";
import { createSoloSession } from "./soloSession";
import { fightContent } from "./testCombat";
import { testContent, testMap } from "./testContent";

function setup() {
  const session = createSoloSession(testContent(testMap(["......", "......", "......", "######"], { x: 1, y: 2 })), { seed: 3 });
  const heard: string[] = [];
  session.events.on("gamePaused", () => heard.push("pause"));
  session.events.on("gameResumed", () => heard.push("weiter"));
  session.events.on("playerJumped", ({ player }) => heard.push(`sprung ${player}`));
  session.events.on("commandRejected", ({ reason }) => heard.push(reason));
  const run = (steps: number, input: Partial<InputFrame> = {}) => {
    for (let i = 0; i < steps; i++) session.step({ ...IDLE_INPUT, ...input });
  };
  return { session, heard, run };
}

describe("Allein spielen", () => {
  it("hat genau einen Spieler, und das ist der eigene", () => {
    const { session } = setup();
    expect(session.mode).toBe("solo");
    expect(session.state.players.map(({ id }) => id)).toEqual([session.localPlayer]);
  });

  it("gibt die Eingabe an die eigene Figur und Ereignisse an die Zuhörer", () => {
    const { session, heard, run } = setup();
    run(1, { moveX: 1, jump: true });
    expect(session.state.players[0]?.position.x).toBeGreaterThan(1.5);
    expect(heard).toEqual([`sprung ${session.localPlayer}`]);
  });

  it("steht in der Pause still und meldet jeden Wechsel einmal", () => {
    const { session, heard, run } = setup();
    session.setPaused(true);
    session.setPaused(true);
    const before = session.state;
    run(10, { moveX: 1 });
    expect(session.paused).toBe(true);
    expect(session.state).toBe(before);
    session.setPaused(false);
    run(10, { moveX: 1 });
    expect(session.state.tick).toBe(10);
    expect(heard).toEqual(["pause", "weiter"]);
  });

  it("führt Befehle im nächsten Schritt aus, nach einer Pause genau einmal", () => {
    const { session, heard, run } = setup();
    session.setPaused(true);
    session.dispatch({ type: "craft", recipe: "x" });
    run(3);
    expect(heard).toEqual(["pause"]);
    session.setPaused(false);
    run(3);
    expect(heard).toEqual(["pause", "weiter", "unknownId"]);
  });

  it("verliert keinen Befehl, den ein Zuhörer mitten im Schritt gibt", () => {
    const { session, heard, run } = setup();
    session.events.on("playerJumped", () => session.dispatch({ type: "craft", recipe: "x" }));
    run(1, { jump: true });
    run(1, { jump: true });
    expect(heard).toEqual([`sprung ${session.localPlayer}`, "unknownId"]);
  });

  it("zeigt Zuhörern schon den neuen Zustand", () => {
    const { session, run } = setup();
    let tick = 0;
    session.events.on("playerJumped", () => (tick = session.state.tick));
    run(1, { jump: true });
    expect(tick).toBe(1);
  });

  it("setzt einen geladenen Stand genau dort fort, wo er aufgehört hat", () => {
    const { session, run } = setup();
    run(30, { moveX: 1 });
    const next = createSoloSession(session.content, { seed: 99, saved: session.state });
    expect(next.state).toBe(session.state);
    run(10, { moveX: 1 });
    for (let i = 0; i < 10; i++) next.step({ ...IDLE_INPUT, moveX: 1 });
    expect(next.state).toEqual(session.state);
  });

  it("steht still, solange niemand da ist, und meldet es wie eine Pause", () => {
    const { session, heard, run } = setup();
    session.setSuspended(true);
    session.setSuspended(true);
    run(10, { moveX: 1 });
    expect(session.paused).toBe(true);
    expect(session.state.tick).toBe(0);
    session.setSuspended(false);
    run(1);
    expect(session.state.tick).toBe(1);
    expect(heard).toEqual(["pause", "weiter"]);
  });

  it("bleibt nach der Rückkehr in der Pause, die jemand selbst eingelegt hat", () => {
    const { session, heard } = setup();
    session.setPaused(true);
    session.setSuspended(true);
    session.setSuspended(false);
    expect(session.paused).toBe(true);
    session.setPaused(false);
    expect(session.paused).toBe(false);
    expect(heard).toEqual(["pause", "weiter"]);
  });

  it("läuft nicht unbeobachtet weiter, wenn die eigene Pause endet, während niemand da ist", () => {
    const { session, heard } = setup();
    session.setPaused(true);
    session.setSuspended(true);
    session.setPaused(false);
    expect(session.paused).toBe(true);
    session.setSuspended(false);
    expect(heard).toEqual(["pause", "weiter"]);
  });
});

describe("Schwierigkeit in der Pause", () => {
  function atRest() {
    const session = createSoloSession(fightContent(["......", "......", "......", "######"], { x: 1, y: 2 }), { seed: 1 });
    const heard: string[] = [];
    session.events.on("difficultyChanged", ({ difficulty }) => heard.push(difficulty));
    session.step(IDLE_INPUT);
    return { session, heard, level: () => session.state.players[0]?.fighter?.difficulty };
  }

  it("gilt sofort, ohne dass Zeit vergeht, und wird genau einmal gemeldet", () => {
    const { session, heard, level } = atRest();
    session.setPaused(true);
    const { tick, clock } = session.state;
    session.dispatch({ type: "setDifficulty", difficulty: "harsh" });
    expect([level(), heard]).toEqual(["harsh", ["harsh"]]);
    expect(session.state).toMatchObject({ tick, clock });
    session.setPaused(false);
    session.step(IDLE_INPUT);
    expect([level(), heard]).toEqual(["harsh", ["harsh"]]);
  });

  it("die letzte Wahl gilt, auch wenn die erste noch unterwegs war", () => {
    const { session, level } = atRest();
    session.dispatch({ type: "setDifficulty", difficulty: "harsh" });
    session.setPaused(true);
    expect(level()).toBe("harsh");
    session.dispatch({ type: "setDifficulty", difficulty: "gentle" });
    session.setPaused(false);
    session.step(IDLE_INPUT);
    expect(level()).toBe("gentle");
  });

  it("alles andere wartet weiter auf das Ende der Pause", () => {
    const { session } = atRest();
    const reasons: string[] = [];
    session.events.on("commandRejected", ({ reason }) => reasons.push(reason));
    session.setPaused(true);
    session.dispatch({ type: "craft", recipe: "x" });
    session.dispatch({ type: "setDifficulty", difficulty: "harsh" });
    expect(reasons).toEqual([]);
    session.setPaused(false);
    session.step(IDLE_INPUT);
    expect(reasons).toEqual(["unknownId"]);
  });
});

describe("Erst sichern, dann absenken", () => {
  const gate = { id: "tor", kind: "sluice" as const, x: 1, y: 2, repairCost: [], lowersToY: 3 };
  const content = testContent(testMap(["......", "......", "......", "######"], { x: 1, y: 2 }, 1, [gate]));
  const agree = { type: "setSluiceConsent", sluice: "tor", consent: true } as const;

  function atGate() {
    let answer: (isSecured: boolean) => void = () => {};
    let fail: () => void = () => {};
    const secured: GameState[] = [];
    const session = createSoloSession(content, {
      seed: 1,
      secure(before) {
        secured.push(before);
        return new Promise((resolve, reject) => {
          answer = resolve;
          fail = () => reject(new Error("weg"));
        });
      },
    });
    const heard: string[] = [];
    session.events.on("sluiceOpened", () => heard.push("offen"));
    session.events.on("sluiceConsentChanged", ({ consent }) => heard.push(consent ? "ja" : "nein"));
    session.events.on("commandRejected", ({ command, reason }) => heard.push(`${command.type} ${reason}`));
    const step = (input: Partial<InputFrame> = {}) => session.step({ ...IDLE_INPUT, ...input });
    session.dispatch({ type: "repairSluice", sluice: "tor" });
    step();
    const settle = async () => {
      for (let i = 0; i < 5; i++) await Promise.resolve();
    };
    return { session, heard, secured, step, answer: async (ok: boolean) => (answer(ok), settle()), fail: async () => (fail(), settle()) };
  }

  it("öffnet erst, wenn die Sicherung liegt, und zwar genau aus dem gesicherten Stand", async () => {
    const { session, heard, secured, step, answer } = atGate();
    const before = session.state;
    session.dispatch(agree);
    for (let i = 0; i < 5; i++) step({ moveX: 1 });
    expect(secured).toEqual([before]);
    expect(session.state).toBe(before);
    expect(heard).toEqual([]);

    await answer(true);
    step();
    expect(heard).toEqual(["ja", "offen"]);
    expect(session.state.tick).toBe(before.tick + 1);
    step();
    expect(secured).toHaveLength(1);
  });

  it.each(["abgelehnt", "abgestürzt"])("lässt sie zu, wenn das Sichern misslingt (%s), sagt warum und spielt weiter", async (how) => {
    const { session, heard, step, answer, fail } = atGate();
    session.dispatch(agree);
    step();
    await (how === "abgelehnt" ? answer(false) : fail());
    step({ moveX: 1 });
    expect(heard).toEqual(["setSluiceConsent notStored"]);
    expect(session.state.progress.openedSluices).toEqual([]);
    expect(session.state.progress.sluiceConsents).toEqual([]);
    expect(session.state.tick).toBe(2);
  });

  it("versucht es beim nächsten Mal wieder", async () => {
    const { session, heard, secured, step, answer } = atGate();
    session.dispatch(agree);
    step();
    await answer(false);
    step();
    session.dispatch(agree);
    step();
    await answer(true);
    step();
    expect(secured).toHaveLength(2);
    expect(heard).toEqual(["setSluiceConsent notStored", "ja", "offen"]);
  });

  it("verliert nichts, was im selben Schritt oder während des Sicherns verlangt wurde", async () => {
    const { session, heard, step, answer } = atGate();
    session.dispatch({ type: "craft", recipe: "x" });
    session.dispatch(agree);
    step();
    session.dispatch({ type: "craft", recipe: "y" });
    step();
    await answer(false);
    step();
    expect(heard).toEqual(["craft unknownId", "craft unknownId", "setSluiceConsent notStored"]);
  });

  it("wartet mit dem Öffnen, wenn inzwischen Pause ist", async () => {
    const { session, heard, step, answer } = atGate();
    session.dispatch(agree);
    step();
    session.setPaused(true);
    await answer(true);
    step();
    expect(heard).toEqual([]);
    session.setPaused(false);
    step();
    expect(heard).toEqual(["ja", "offen"]);
  });

  it("fragt nicht, wenn die Schleuse ohnehin zu bleibt", () => {
    const { session, heard, secured, step } = atGate();
    session.dispatch({ ...agree, sluice: "gibt es nicht" });
    step();
    expect(secured).toEqual([]);
    expect(heard).toEqual(["setSluiceConsent unknownId"]);
  });
});
