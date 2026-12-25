import { describe, expect, it } from "vitest";
import { IDLE_INPUT, type InputFrame } from "../contracts";
import { createSoloSession } from "./soloSession";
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
    expect(heard).toEqual(["pause", "weiter", "notImplemented"]);
  });

  it("verliert keinen Befehl, den ein Zuhörer mitten im Schritt gibt", () => {
    const { session, heard, run } = setup();
    session.events.on("playerJumped", () => session.dispatch({ type: "craft", recipe: "x" }));
    run(1, { jump: true });
    run(1, { jump: true });
    expect(heard).toEqual([`sprung ${session.localPlayer}`, "notImplemented"]);
  });

  it("zeigt Zuhörern schon den neuen Zustand", () => {
    const { session, run } = setup();
    let tick = 0;
    session.events.on("playerJumped", () => (tick = session.state.tick));
    run(1, { jump: true });
    expect(tick).toBe(1);
  });
});
