import { describe, expect, it } from "vitest";
import { AHEAD_MS, createAhead } from "./ahead";

/** Maler, die je Bild `ms` brauchen, und eine Uhr, die nur beim Malen läuft. */
function studio(...costs: readonly number[]) {
  let now = 0;
  const painted: number[] = [];
  const left = costs.map(() => 3);
  const ahead = createAhead(() => now);
  const painters = costs.map((ms, i) => () => {
    if (left[i] === 0) return false;
    left[i] = (left[i] ?? 0) - 1;
    now += ms;
    painted.push(i);
    return true;
  });
  const frame = (spent = 0) => {
    painted.length = 0;
    const since = now;
    now += spent;
    ahead.run(painters, since);
    return [...painted];
  };
  return { frame };
}

describe("Vorausmalen", () => {
  it("lässt jeden einmal malen, solange Zeit ist", () => {
    const { frame } = studio(1, 1, 1);
    expect(frame()).toEqual([0, 1, 2]);
    expect(frame()).toEqual([0, 1, 2]);
  });

  it("malt auf langsamen Rechnern nur eines je Bild, reihum", () => {
    const { frame } = studio(AHEAD_MS, AHEAD_MS, AHEAD_MS);
    expect([frame(), frame(), frame(), frame()]).toEqual([[0], [1], [2], [0]]);
  });

  it("zählt mit, was das Spielbild schon gekostet hat, malt aber immer eines", () => {
    const { frame } = studio(1, 1, 1);
    expect([frame(AHEAD_MS), frame(AHEAD_MS)]).toEqual([[0], [1]]);
  });

  it("überspringt, wer fertig ist, und hört auf, wenn alle fertig sind", () => {
    const { frame } = studio(AHEAD_MS, AHEAD_MS);
    for (let i = 0; i < 5; i++) expect(frame()).toHaveLength(1);
    expect([frame(), frame()]).toEqual([[1], []]);
  });

  it("kommt ohne Maler aus", () => {
    expect(studio().frame()).toEqual([]);
  });
});
