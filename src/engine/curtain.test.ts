import { describe, expect, it } from "vitest";
import { createCurtain } from "./curtain";

/** Bilder mit gleichem Abstand. Liefert die Uhrzeit, ab der etwas zu sehen ist, und die, ab der er ganz offen ist. */
function open(frameMs: number, readyAt: number, firstFrameMs = frameMs) {
  const curtain = createCurtain();
  let now = 5000;
  let isFirst = true;
  let shownAt = -1;
  for (let i = 0; i < 10_000; i++) {
    const wasClosed = curtain.isClosed;
    curtain.update(now, now - 5000 >= readyAt);
    if (wasClosed && !curtain.isClosed) shownAt = now - 5000;
    if (curtain.alpha === 0) return { shownAt, openAt: now - 5000 };
    now += !curtain.isClosed && isFirst ? firstFrameMs : frameMs;
    if (!curtain.isClosed) isFirst = false;
  }
  throw new Error("Der Vorhang geht nie auf");
}

describe("Vorhang vor der Welt", () => {
  it("bleibt zu, bis alles im Bild fertig ist, und geht dann sanft auf", () => {
    const { shownAt, openAt } = open(1000 / 60, 500);
    expect(shownAt).toBeGreaterThanOrEqual(500);
    expect(shownAt).toBeLessThan(520);
    expect(openAt - shownAt).toBeGreaterThan(250);
    expect(openAt - shownAt).toBeLessThan(450);
  });

  it("braucht mit wenigen Bildern pro Sekunde nicht länger", () => {
    const { shownAt, openAt } = open(200, 500);
    expect(openAt - shownAt).toBeLessThanOrEqual(600);
  });

  it("springt nicht auf, wenn das erste Bild lange dauert", () => {
    const { shownAt, openAt } = open(1000 / 60, 500, 800);
    expect(openAt - shownAt).toBeGreaterThan(800 + 200);
  });

  it("wartet nach der Uhr höchstens vier Sekunden, auch mit langsamen Bildern", () => {
    for (const frameMs of [1000 / 60, 200, 450]) {
      const { shownAt } = open(frameMs, Infinity);
      expect(shownAt).toBeGreaterThanOrEqual(4000);
      expect(shownAt).toBeLessThan(4000 + frameMs + 1);
    }
  });
});
