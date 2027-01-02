import { describe, expect, it } from "vitest";
import { isSilent } from "../audio/music/conductor";
import { STEP_SECONDS } from "../contracts";
import { visibleChoices } from "../core/dialogs";
import { testGame } from "../core/testGame";
import { loadContent } from "./content";

/** Ein neues Spiel mit den echten Inhalten, von Hand gespielt. Siehe SPIELBUCH.md, Abschnitt 20. */
function newGame() {
  const content = loadContent();
  const game = testGame(content);
  /** Geht an Land und im Wasser nach links und springt, wo etwas im Weg ist. */
  const goLeft = (to: number) => {
    for (let i = 0; i < 100 && game.player().position.x > to; i++) game.run(0.2, { a: { moveX: -1, jump: i % 3 === 0 } });
    expect(game.player().position.x).toBeLessThanOrEqual(to);
  };
  const use = (object: string) => {
    expect(game.focus().nearbyObject).toBe(object);
    game.press("a", { interact: true });
  };
  return {
    game, goLeft, use,
    /** Schaut sich um, liest, probiert etwas aus. */
    lingerUntil: (minute: number) => game.run(minute * 60 - game.state().tick * STEP_SECONDS),
    playChess() {
      game.run(0.1, { a: { moveX: 1 } });
      use("schachbrett");
      for (let running = game.state().dialogs[0]; running; running = game.state().dialogs[0]) {
        const { dialog, node } = running;
        const [choice] = visibleChoices(content, game.state(), running);
        game.command("a", choice ? { type: "chooseInDialog", dialog, node, choice: choice.id } : { type: "advanceDialog", dialog, node });
      }
    },
    isDry: () => !game.world().isWet(36, 12),
    heardDuty: () => game.state().progress.receivedMessages.includes("pegeldienst-stufe-fuenf"),
  };
}

describe("Der erste Abend", () => {
  // Das Spielbuch lässt einen in Minute 5 bis 8 am Handrad drehen.
  it.each([5, 7.5])("bringt den Pegeldienst erst nach dem geleerten Becken, auch wer erst in Minute %d am Rad steht", (minute) => {
    const { game, goLeft, use, lingerUntil, playChess, isDry, heardDuty } = newGame();
    lingerUntil(1);
    playChess();
    lingerUntil(2);
    goLeft(45.6);
    lingerUntil(3);
    goLeft(34.7);
    lingerUntil(minute);
    expect(isDry()).toBe(false);
    use("eddas-handrad");
    game.run(5);
    expect(isDry()).toBe(true);
    expect(heardDuty()).toBe(false);
    lingerUntil(8.1);
    expect(heardDuty()).toBe(true);
  });

  it("bringt ihn auch dem, der nur herumsteht, nach rund 8 Minuten", () => {
    const { lingerUntil, heardDuty } = newGame();
    lingerUntil(7.9);
    expect(heardDuty()).toBe(false);
    lingerUntil(8.1);
    expect(heardDuty()).toBe(true);
  });

  it("lässt die Musik vor dem Pegeldienst nicht länger schweigen als sonst", () => {
    const { game, lingerUntil } = newGame();
    const { dayLengthSeconds } = loadContent().tuning.time;
    const calm = { dayLengthSeconds, isOnAir: false, isLowering: false, sinceLowering: Infinity, isInDanger: false, isTalking: false };
    lingerUntil(7.5);
    expect(isSilent({ ...calm, minuteOfDay: game.state().clock.minuteOfDay })).toBe(false);
    lingerUntil(7.7);
    expect(isSilent({ ...calm, minuteOfDay: game.state().clock.minuteOfDay })).toBe(true);
  });

  it("ist vorbei, wenn er gesprochen hat: Der nächste kommt nach einem Tag von 12 Minuten", { timeout: 20000 }, () => {
    const { game, lingerUntil } = newGame();
    const evenings = () => game.heard("hourStruck").filter(({ hour }) => hour === 19).length;
    lingerUntil(8.1);
    expect(evenings()).toBe(1);
    lingerUntil(19.9);
    expect(evenings()).toBe(1);
    lingerUntil(20.1);
    expect(evenings()).toBe(2);
  });
});
