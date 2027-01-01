import { describe, expect, it } from "vitest";
import { IDLE_INPUT, STEP_SECONDS, type GameState } from "../contracts";
import { createSoloSession } from "../core/soloSession";
import { loadContent } from "../engine/content";
import { callingRadio } from "./views";

/** Mit den echten Inhalten: Wer ans Funkgerät geht, soll danach wissen, wohin. */
describe("Anfang", () => {
  const content = loadContent();
  const radio = content.map.objects.find(({ kind }) => kind === "radio");
  if (!radio) throw new Error("Kein Funkgerät auf der Karte");

  const atRadio = () => {
    const { state } = createSoloSession(content, { seed: 1 });
    const saved: GameState = { ...state, players: state.players.map((player) => ({ ...player, position: { x: radio.x + 0.5, y: radio.y + 1 } })) };
    const game = createSoloSession(content, { seed: 1, saved });
    const run = (seconds: number) => {
      for (let i = 0; i < Math.round(seconds / STEP_SECONDS); i++) game.step(IDLE_INPUT);
    };
    run(0.5);
    return { game, run };
  };

  it("nennt nach einem einzigen Funkspruch die Schleuse, ohne dass man noch einmal fragt", () => {
    const { game, run } = atRadio();
    game.step({ ...IDLE_INPUT, interact: true });
    run(5);
    const heard = game.state.progress.receivedMessages.flatMap((id) => content.texts.messages.find((message) => message.id === id)?.lines ?? []);
    expect(heard.join(" ")).toMatch(/links.*Schleuse/i);
  });

  it("bittet niemanden um eine Reparatur, die schon geschehen ist", () => {
    const { state } = createSoloSession(content, { seed: 1 });
    const saved: GameState = {
      ...state,
      progress: { ...state.progress, repairedSluices: content.map.objects.filter(({ kind }) => kind === "sluice").map(({ id }) => id) },
      players: state.players.map((player) => ({ ...player, position: { x: radio.x + 0.5, y: radio.y + 1 } })),
    };
    const game = createSoloSession(content, { seed: 1, saved });
    for (let i = 0; i < 30; i++) game.step(IDLE_INPUT);
    game.step({ ...IDLE_INPUT, interact: true });
    for (let i = 0; i < 300; i++) game.step(IDLE_INPUT);
    expect(game.state.progress.receivedMessages).toContain("veit-erster-ruf");
    expect(game.state.progress.receivedMessages).not.toContain("veit-schleuse");
  });

  it("lässt das Funkgerät nach dem ersten Abendspruch rufen, bis jemand hingeht", () => {
    const { game, run } = atRadio();
    expect(callingRadio(game)).toBeNull();
    const { dayLengthSeconds, startMinuteOfDay, firstEvening = { until: startMinuteOfDay, seconds: 0 } } = content.tuning.time;
    run(firstEvening.seconds + ((19 * 60 - firstEvening.until) / 1440) * dayLengthSeconds + 2);
    expect(callingRadio(game)?.id).toBe(radio.id);
    game.step({ ...IDLE_INPUT, interact: true });
    run(3);
    expect(callingRadio(game)).toBeNull();
  });
});
