import { describe, expect, it } from "vitest";
import { noisyText, typingMs } from "./noise";

const TEXT = "Pegeldienst. Stufe fünf.";

describe("Verrauschter Text", () => {
  it("steht am Ende immer sauber da, auch bei starkem Rauschen", () => {
    for (const noise of [0, 0.3, 1]) expect(noisyText(TEXT, noise, typingMs(TEXT, noise))).toBe(TEXT);
  });

  it("kommt ohne Rauschen Zeichen für Zeichen", () => {
    expect(noisyText(TEXT, 0, 0)).toBe("");
    const half = noisyText(TEXT, 0, typingMs(TEXT, 0) / 2);
    expect(half.length).toBeGreaterThan(5);
    expect(TEXT.startsWith(half)).toBe(true);
  });

  it("zeigt unterwegs Störungen, lässt Wortgrenzen aber stehen", () => {
    const early = noisyText(TEXT, 0.4, typingMs(TEXT, 0.4) * 0.5);
    expect(TEXT.startsWith(early)).toBe(false);
    [...early].forEach((sign, index) => expect(sign === " ").toBe(TEXT[index] === " "));
  });

  it("sieht im selben Moment immer gleich aus", () => {
    expect(noisyText(TEXT, 0.4, 300)).toBe(noisyText(TEXT, 0.4, 300));
  });

  it("steht ohne Flackern gleich da, sobald die Zeile dran ist", () => {
    expect([0, 1, 400].map((ms) => noisyText(TEXT, 1, ms, true))).toEqual(["", TEXT, TEXT]);
  });
});
