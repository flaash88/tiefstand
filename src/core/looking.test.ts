import { describe, expect, it } from "vitest";
import type { InputFrame } from "../contracts";
import { fight, stranded } from "./testCombat";
import { testContent, testMap } from "./testContent";
import { testGame } from "./testGame";

const HALL = ["....................", "....................", "....................", "####################"];
const start = (rows = HALL, spawn = { x: 10, y: 2 }, ids?: readonly string[]) => {
  const g = testGame(testContent(testMap(rows, spawn)), ids);
  g.step();
  return g;
};
const LEFT = { x: 4, y: 1 };
const RIGHT = { x: 17, y: 1 };
const moved = (aim: InputFrame["aim"], input: Partial<InputFrame> = {}) => ({ a: { ...input, aim, aimMoved: true } });

describe("Zur Maus schauen", () => {
  it("dreht sich im Stehen, Laufen und Springen zur Maus", () => {
    const g = start();
    g.step(moved(LEFT));
    expect(g.player().facing).toBe("left");
    g.step(moved(RIGHT, { moveX: -1 }));
    expect(g.player()).toMatchObject({ facing: "right", pose: "run" });
    expect(g.player().velocity.x).toBeLessThan(0);
    g.step(moved(LEFT, { moveX: 1, jump: true }));
    expect(g.player()).toMatchObject({ facing: "left", pose: "jump" });
  });

  it("geht rückwärts gleich schnell", () => {
    const way = (aim: InputFrame["aim"]) => {
      const g = start();
      const from = g.player().position.x;
      g.run(0.5, moved(aim, { moveX: -1 }));
      return from - g.player().position.x;
    };
    expect(way(RIGHT)).toBeCloseTo(way(LEFT), 6);
  });

  it("lässt einen Gegner, der es auf sie abgesehen hat, auch mit ruhender Maus nicht aus den Augen", () => {
    const hunter = (target: string | null) => stranded("crab", 16, 4, { action: { phase: "idle", elapsedSeconds: 0, target } });
    const g = fight([hunter("a")]);
    const aim = { x: 16, y: 3 };
    g.step({ a: { aim, aimMoved: true } });
    for (let i = 0; i < 8; i++) {
      g.patch({ actors: [hunter("a")] });
      g.run(0.5, { a: { aim } });
    }
    g.step({ a: { aim, moveX: -1 } });
    expect(g.player("a").facing).toBe("right");
    g.patch({ actors: [] });
    g.run(3.1, { a: { aim } });
    g.step({ a: { aim, moveX: -1 } });
    expect(g.player("a").facing).toBe("left");
  });

  it("dreht sich erst, wenn die Maus deutlich auf der anderen Seite ist", () => {
    const g = start();
    const { x } = g.player().position;
    g.step(moved({ x: x - 0.6, y: 1 }));
    expect(g.player().facing).toBe("right");
    g.step(moved({ x: x - 1, y: 1 }));
    expect(g.player().facing).toBe("left");
    g.step(moved({ x: x + 0.6, y: 1 }));
    expect(g.player().facing).toBe("left");
  });

  it("schaut wieder in die Laufrichtung, wenn die Maus drei Sekunden ruht, auch wenn die Kamera den Zielpunkt mitnimmt", () => {
    const g = start();
    g.step(moved(RIGHT));
    g.run(2.9, { a: { aim: RIGHT } });
    g.step({ a: { aim: RIGHT, moveX: -1 } });
    expect(g.player().facing).toBe("right");
    g.run(0.2, { a: { aim: { x: 18, y: 1 } } });
    g.step({ a: { aim: { x: 18.5, y: 1 }, moveX: -1 } });
    expect(g.player().facing).toBe("left");
    g.step(moved(RIGHT, { moveX: -1 }));
    expect(g.player().facing).toBe("right");
  });

  it("ein Klick zählt wie eine Bewegung", () => {
    const g = start();
    g.step(moved(RIGHT));
    g.run(2.9, { a: { aim: RIGHT } });
    g.step({ a: { aim: RIGHT, mine: true } });
    g.run(2.5, { a: { aim: RIGHT } });
    g.step({ a: { aim: RIGHT, moveX: -1 } });
    expect(g.player().facing).toBe("right");
  });

  it("nur mit Tastatur zählt allein die Laufrichtung, auch gleich nach der Maus", () => {
    const g = start();
    g.step(moved(RIGHT));
    g.step({ a: { moveX: -1 } });
    expect(g.player().facing).toBe("left");
    g.step({ a: { moveX: -1, aim: RIGHT } });
    expect(g.player().facing).toBe("left");
  });

  it("jeder schaut zu seiner eigenen Maus", () => {
    const g = start(HALL, undefined, ["a", "b"]);
    g.step({ a: { aim: LEFT, aimMoved: true }, b: { aim: RIGHT, aimMoved: true } });
    expect([g.player("a").facing, g.player("b").facing]).toEqual(["left", "right"]);
  });

  it("auf der Leiter und beim Schwimmen zählt die Maus nicht", () => {
    const ladder = start(["....................", "..........H.........", "..........H.........", "####################"]);
    ladder.run(0.2, moved(LEFT, { moveY: -1 }));
    expect(ladder.player().pose).toBe("climb");
    ladder.patchPlayer("a", { facing: "right" });
    ladder.step(moved(LEFT, { moveY: -1 }));
    expect(ladder.player().facing).toBe("right");

    const sea = testGame(testContent(testMap(["....................", "....................", "....................", "....................", "...................."], { x: 10, y: 3 }, 0)));
    sea.run(0.2, moved(LEFT, { moveX: 1 }));
    expect(sea.player()).toMatchObject({ facing: "right", pose: "swim" });
  });

  it("am Meeresgrund zählt die Maus wie an Land", () => {
    const g = testGame(testContent(testMap(HALL, { x: 10, y: 2 }, 0)));
    g.step();
    g.step(moved(LEFT));
    expect(g.player()).toMatchObject({ facing: "left", pose: "idle" });
    g.step(moved(RIGHT, { moveX: -1 }));
    expect(g.player()).toMatchObject({ facing: "right", pose: "run" });
  });

  it("im Gespräch zählt die Maus nicht, auch am Funk", () => {
    const g = start();
    g.patch({ dialogs: [{ dialog: "funk", node: "anfang", startedBy: "a", votes: {} }] });
    g.step(moved(LEFT, { moveX: 1 }));
    expect(g.player().facing).toBe("right");
    g.patch({ dialogs: [] });
    g.step(moved(LEFT, { moveX: 1 }));
    expect(g.player().facing).toBe("left");
  });

  it("beim Ausweichen zählt die Richtung des Ausweichens, danach wieder die Maus", () => {
    const g = fight();
    g.step(moved({ x: 18, y: 3 }));
    g.step(moved({ x: 18, y: 3 }, { moveX: -1, dodge: true }));
    expect(g.fighter().action?.kind).toBe("dodge");
    expect(g.player().facing).toBe("left");
    g.runUntil(() => g.fighter().action === null, { a: { aim: { x: 18, y: 3 } } });
    g.step({ a: { aim: { x: 18, y: 3 } } });
    expect(g.player().facing).toBe("right");
  });

  it.each(["mine", "build"] as const)("auch mit dem Werkzeug in der Hand und gehaltener Maustaste (%s)", (button) => {
    const right = { x: 18, y: 3 };
    const g = fight();
    g.command("a", { type: "takeInHand", hand: "tool" });
    g.step(moved(right, { [button]: true }));
    expect(g.player().facing).toBe("right");
    g.step(moved(right, { [button]: true, moveX: -1, dodge: true }));
    expect(g.fighter().action).toMatchObject({ kind: "dodge", direction: "left" });
    while (g.fighter().action?.kind === "dodge") {
      expect(g.player().facing).toBe("left");
      g.step(moved(right, { [button]: true, moveX: -1 }));
    }
    g.step(moved(right, { [button]: true, moveX: -1 }));
    expect(g.player().facing).toBe("right");
  });

  it("während des Schlags bleibt die Richtung des Schlags", () => {
    const g = fight();
    g.step(moved({ x: 18, y: 3 }, { mine: true }));
    g.runUntil(() => g.fighter().action?.kind === "attack" && g.fighter().action?.elapsedSeconds === 0 && g.heard("attackSwung").length > 0, moved({ x: 18, y: 3 }));
    g.step(moved({ x: 2, y: 3 }));
    expect(g.player().facing).toBe("right");
    g.runUntil(() => g.fighter().action === null, moved({ x: 2, y: 3 }));
    g.step(moved({ x: 2, y: 3 }));
    expect(g.player().facing).toBe("left");
  });
});
