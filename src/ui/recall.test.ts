import { describe, expect, it } from "vitest";
import { IDLE_INPUT, type InputFrame } from "../contracts";
import { createSoloSession } from "../core/soloSession";
import { testContent, testMap } from "../core/testContent";
import { createRecall } from "./recall";

const plain = testMap(["............", "............", "............", "############"], { x: 1, y: 2 }, 3);
const content = testContent({
  ...plain,
  objects: [
    ...plain.objects,
    { id: "brett", kind: "prop", x: 4, y: 2, look: "chessboard", usable: true },
    { id: "funk", kind: "radio", x: 7, y: 2 },
  ],
});
const LEFT: InputFrame = { ...IDLE_INPUT, moveX: -1 };

/** Spielt ab `x` mit gehaltener Taste, drückt nach `before` Rechenschritten den Knopf und meldet, was benutzt wurde. */
function play(x: number, held: InputFrame, before = 0) {
  const { state } = createSoloSession(content, { seed: 1 });
  const saved = { ...state, players: state.players.map((player) => ({ ...player, position: { x, y: 3 } })) };
  const session = createSoloSession(content, { seed: 1, saved });
  const used: string[] = [];
  session.events.on("objectUsed", ({ object }) => used.push(object));
  const recall = createRecall(session);
  const run = (steps: number) => {
    for (let i = 0; i < steps; i++) {
      recall.update();
      session.step(recall.input() ?? held);
    }
  };
  run(before);
  recall.call("funk");
  run(40);
  return { used, isDone: recall.input() === null, x: session.state.players[0]?.position.x ?? x };
}

describe("Noch einmal funken", () => {
  it("benutzt das Funkgerät genau einmal", () => {
    expect(play(7, IDLE_INPUT)).toMatchObject({ used: ["funk"], isDone: true });
  });

  it("trifft auch im Laufen nie etwas anderes, egal wo man den Knopf drückt", () => {
    const uses = new Set<string>();
    for (let x = 5.5; x < 6.6; x += 0.01) for (const before of [0, 3]) for (const id of play(x, LEFT, before).used) uses.add(id);
    expect([...uses]).toEqual(["funk"]);
  });

  it("hält die Figur nur kurz auf", () => {
    expect(play(7, LEFT).x).toBeLessThan(6);
  });

  it("gibt auf, wenn etwas anderes näher steht", () => {
    expect(play(5, IDLE_INPUT)).toMatchObject({ used: [], isDone: true });
  });
});
