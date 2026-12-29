import { describe, expect, it } from "vitest";
import { STEP_SECONDS } from "../contracts";
import { createLoweringCamera } from "./loweringCamera";
import { createStepClock } from "./stepClock";

/** Bildlängen in Sekunden, wie sie auf einem echten Rechner vorkommen. */
const FRAMES = [0.0167, 0.0121, 0.0333, 0.0069, 0.021, 0.0167, 0.05, 0.0083, 0.0142, 0.0278, 0.0167, 0.0111];

function play() {
  const clock = createStepClock();
  let tick = 0;
  return {
    clock,
    tick: () => tick,
    seconds: () => tick * STEP_SECONDS + clock.pendingSeconds,
    frame: (length: number, isPaused = false) => clock.advance(length, isPaused, () => tick++),
  };
}

describe("Uhr für die Rechenschritte", () => {
  it("rechnet in festen Schritten und verliert dabei keine Zeit", () => {
    const game = play();
    for (const length of FRAMES) game.frame(length);
    const total = FRAMES.reduce((sum, length) => sum + length, 0);
    expect(game.seconds()).toBeCloseTo(total);
    expect(game.tick()).toBe(Math.floor(total / STEP_SECONDS));
    expect(game.clock.pendingSeconds).toBeLessThan(STEP_SECONDS);
  });

  it("holt nach einem langen Ruckler nicht alles nach", () => {
    const game = play();
    game.frame(3);
    expect(game.seconds()).toBeCloseTo(0.1);
  });

  it("hält nach einem Treffer kurz an und läuft dann ohne Sprung weiter", () => {
    const game = play();
    game.frame(0.02);
    const before = game.seconds();
    game.clock.hold(0.05);
    // Ein zweiter, kürzerer Halt verlängert nichts.
    game.clock.hold(0.02);
    game.frame(0.03);
    expect(game.seconds()).toBeCloseTo(before);
    game.frame(0.03);
    expect(game.seconds()).toBeCloseTo(before + 0.01);
  });

  it("rechnet im Bild des Treffers nicht weiter, auch wenn noch Schritte offen sind", () => {
    const clock = createStepClock();
    let tick = 0;
    const step = () => {
      tick++;
      if (tick === 1) clock.hold(0.05);
    };
    clock.advance(0.06, false, step);
    expect(tick).toBe(1);
    // Was in diesem Bild noch übrig war, zählt schon zum Stillstand.
    clock.advance(0.05, false, step);
    expect(tick * STEP_SECONDS + clock.pendingSeconds).toBeCloseTo(0.06);
  });

  it("sagt, wie viel von einem Bild wirklich vergangen ist", () => {
    const clock = createStepClock();
    const nothing = () => {};
    clock.advance(0.02, false, nothing);
    expect(clock.ranSeconds).toBeCloseTo(0.02);
    clock.hold(0.03);
    clock.advance(0.02, false, nothing);
    expect(clock.ranSeconds).toBe(0);
    clock.advance(0.02, false, nothing);
    expect(clock.ranSeconds).toBeCloseTo(0.01);
    clock.advance(0.02, true, nothing);
    expect(clock.ranSeconds).toBe(0);
  });

  it("steht in der Pause still, egal wie lang die Bilder sind, und läuft danach dort weiter", () => {
    const game = play();
    game.frame(0.0245);
    const before = game.seconds();
    for (const length of FRAMES) {
      game.frame(length, true);
      expect(game.seconds()).toBe(before);
    }
    game.frame(0.01);
    expect(game.seconds()).toBeCloseTo(before + 0.01);
  });

  it("hält beim Absenken in der Pause auch das Zittern der Kamera an", () => {
    const game = play();
    const camera = createLoweringCamera(() => false);
    const look = () => {
      const lowering = { sluice: "schleuse", fromY: 11, toY: 31, elapsedSeconds: game.tick() * STEP_SECONDS, durationSeconds: 20 };
      return camera.look(14, 22, 16, { surfaceY: 11.1, pools: [], lowering }, game.seconds());
    };
    const running = [0.0167, 0.0333, 0.021, 0.0245].map((length) => (game.frame(length), look()));
    expect(new Set(running.map(({ shake }) => shake.y)).size).toBe(running.length);

    const held = look();
    for (const length of FRAMES) {
      game.frame(length, true);
      expect(look()).toEqual(held);
    }
  });
});
