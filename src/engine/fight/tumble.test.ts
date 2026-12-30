import { describe, expect, it } from "vitest";
import { BRACE_SECONDS, braceAt, TUMBLE_SECONDS, tumbleAt, turnedAround } from "./tumble";

const ages = (end: number) => Array.from({ length: Math.ceil(end * 60) + 1 }, (_, i) => i / 60);

describe("Überschlag am Haken", () => {
  it("beginnt auf den Beinen und endet auf dem Rücken, genau am Boden", () => {
    expect(Math.abs(tumbleAt(0, 1).turn)).toBeCloseTo(Math.PI);
    expect(tumbleAt(0, 1).lift).toBeCloseTo(0);
    expect(tumbleAt(TUMBLE_SECONDS, 1)).toEqual({ lift: 0, turn: 0 });
    expect(tumbleAt(Infinity, 1)).toEqual({ lift: 0, turn: 0 });
  });

  it("hebt ihn dabei deutlich an", () => {
    expect(Math.max(...ages(TUMBLE_SECONDS).map((age) => tumbleAt(age, 1).lift))).toBeGreaterThan(10);
  });

  it("kippt zu der Seite, zu der er gezogen wird", () => {
    const turns = (side: number) => ages(TUMBLE_SECONDS).map((age) => tumbleAt(age, side).turn);
    // Nach rechts gezogen dreht er sich im Uhrzeigersinn.
    expect(turns(1).every((turn, i, all) => i === 0 || turn >= (all[i - 1] ?? 0))).toBe(true);
    expect(turns(-1)).toEqual(turns(1).map((turn) => (turn === 0 ? 0 : -turn)));
  });

  it("dreht sich ohne Sprung", () => {
    const turns = ages(TUMBLE_SECONDS + 0.1).map((age) => tumbleAt(age, 1).turn);
    expect(Math.max(...turns.slice(1).map((turn, i) => Math.abs(turn - (turns[i] ?? 0))))).toBeLessThan(0.45);
  });

  it("dreht sich um seine Mitte, nicht um die Füße", () => {
    expect(turnedAround(0, 6)).toEqual({ x: 0, y: 0 });
    const upsideDown = turnedAround(Math.PI, 6);
    expect(upsideDown.x).toBeCloseTo(0);
    expect(upsideDown.y).toBeCloseTo(-12);
  });
});

describe("Dagegenstemmen", () => {
  it("ruckt ein Stück zur Figur und steht danach wieder, wo er war", () => {
    const way = ages(BRACE_SECONDS).map((age) => braceAt(age, -1).x);
    expect(Math.min(...way)).toBeLessThan(-7);
    expect(Math.max(...way)).toBeLessThanOrEqual(0);
    expect(braceAt(0, -1).x).toBeCloseTo(0);
    for (const age of [BRACE_SECONDS, Infinity]) expect(braceAt(age, -1)).toEqual({ x: 0, lean: 0 });
  });

  it("lehnt sich dabei von der Figur weg und zittert, aber kippt nicht", () => {
    const leans = ages(BRACE_SECONDS).map((age) => braceAt(age, -1).lean);
    // Die Figur steht links, also neigt er sich nach rechts.
    expect(Math.max(...leans)).toBeGreaterThan(0.2);
    expect(Math.max(...leans)).toBeLessThan(0.5);
    expect(Math.min(...leans)).toBeGreaterThanOrEqual(0);
    const turns = leans.slice(2).filter((lean, i) => (lean - (leans[i + 1] ?? 0)) * ((leans[i + 1] ?? 0) - (leans[i] ?? 0)) < 0);
    expect(turns.length).toBeGreaterThan(2);
  });
});
