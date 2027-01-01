import { describe, expect, it } from "vitest";
import { createSoloSession } from "../core/soloSession";
import { loadContent } from "../engine/content";
import { createHold } from "./hold";

function setup(isHeld = () => false) {
  const game = createSoloSession(loadContent(), { seed: 1 });
  return { game, hold: createHold(game, isHeld) };
}

describe("Pausenmenü", () => {
  it("bleibt nach einem Wechsel des Fensters offen, bis man weiterspielt", () => {
    const { game, hold } = setup();
    expect(hold.check()).toBe(false);
    game.setSuspended(true);
    expect(hold.check()).toBe(true);
    game.setSuspended(false);
    expect(game.paused).toBe(true);
    expect(hold.check()).toBe(true);
    hold.release();
    expect(game.paused).toBe(false);
    expect(hold.check()).toBe(false);
  });

  it("lässt Karte und Eröffnung in Ruhe, auch beim Wechsel des Fensters", () => {
    let isChartOpen = true;
    const { game, hold } = setup(() => isChartOpen);
    game.setPaused(true);
    game.setSuspended(true);
    expect(hold.check()).toBe(false);
    game.setSuspended(false);
    isChartOpen = false;
    game.setPaused(false);
    expect(hold.check()).toBe(false);
    expect(game.paused).toBe(false);
  });
});
