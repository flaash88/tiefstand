import { describe, expect, it } from "vitest";
import texts from "../../../content/texte/oberflaeche.json";
import { CUES, subtitleAt } from "./subtitles";

const { lines } = texts.intro;

describe("Zeilen der Eröffnung", () => {
  it("jeder Satzteil hat seine Zeit", () => {
    expect(CUES.map(({ from }) => from.length)).toEqual(lines.map((parts) => parts.length));
  });

  it("am Funk steht wörtlich, was in der Geschichte steht", () => {
    const radio = lines.filter((_, index) => CUES[index]?.isRadio);
    expect(radio.flat().join(" ")).toBe("Pegeldienst. Stufe fünf. Unverändert. Nebel bis in die Früh. Gute Nacht da oben.");
  });

  it("kommen der Reihe nach, nie zwei zugleich, und jede bleibt lang genug zum Lesen", () => {
    let last = 0;
    for (const [index, { from, until }] of CUES.entries()) {
      const start = from[0] ?? 0;
      expect(start).toBeGreaterThanOrEqual(last);
      expect(from).toEqual(from.toSorted((a, b) => a - b));
      expect(lines[index]!.join(" ").length / (until - start)).toBeLessThan(18);
      last = until;
    }
  });

  it("wachsen am Funk Satz für Satz und verschwinden dazwischen", () => {
    expect(subtitleAt(lines, 14.5)).toEqual({ text: "Pegeldienst.", isRadio: true, alpha: 1 });
    expect(subtitleAt(lines, 17.2)?.text).toBe("Pegeldienst. Stufe fünf. Unverändert.");
    expect(subtitleAt(lines, 12.5)).toBeNull();
    expect(subtitleAt(lines, 47)).toBeNull();
  });
});
