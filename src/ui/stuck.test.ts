import { describe, expect, it } from "vitest";
import { IDLE_INPUT, STEP_SECONDS, type PlayerState } from "../contracts";
import { createSoloSession } from "../core/soloSession";
import { loadContent } from "../engine/content";
import { whyNotBack } from "./stuck";

describe("„Ich stecke fest“", () => {
  const content = loadContent();
  const ready = () => {
    const { state } = createSoloSession(content, { seed: 1 });
    const saved = { ...state, players: state.players.map((player) => ({ ...player, trail: [{ x: player.position.x - 5, y: player.position.y }] })) };
    return createSoloSession(content, { seed: 1, saved });
  };
  const own = (game: ReturnType<typeof ready>): PlayerState => {
    const player = game.state.players[0];
    if (!player) throw new Error("Niemand da");
    return player;
  };

  it("geht, solange nichts dagegen spricht", () => {
    expect(whyNotBack(own(ready()), false)).toBeNull();
  });

  it("nennt den Grund, den auch der Kern hat", () => {
    const player = own(ready());
    expect(whyNotBack(player, true)).toBe("hunted");
    expect(whyNotBack({ ...player, unstickSeconds: 3 }, false)).toBe("soon");
    expect(whyNotBack({ ...player, unstickSeconds: 3 }, true)).toBe("hunted");
    expect(whyNotBack({ ...player, talk: { with: "veit", standX: 0 } }, false)).toBe("talking");
  });

  it("passt zu dem, was der Kern dann wirklich tut", () => {
    const game = ready();
    const answers: string[] = [];
    game.events.on("playerUnstuck", () => answers.push("back"));
    game.events.on("commandRejected", ({ reason }) => answers.push(reason));
    game.step(IDLE_INPUT);
    game.dispatch({ type: "unstick" });
    game.step(IDLE_INPUT);
    expect(whyNotBack(own(game), false)).toBe("soon");
    game.dispatch({ type: "unstick" });
    game.step(IDLE_INPUT);
    for (let i = 0; i < 5.1 / STEP_SECONDS; i++) game.step(IDLE_INPUT);
    expect(whyNotBack(own(game), false)).toBeNull();
    expect(answers).toEqual(["back", "notReady"]);
  });
});
