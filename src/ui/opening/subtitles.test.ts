import { describe, expect, it } from "vitest";
import texts from "../../../content/texte/oberflaeche.json";
import { type Line, subtitleAt } from "./subtitles";

const lines: readonly Line[] = texts.intro.lines;

describe("Zeilen der Eröffnung", () => {
  it("steht wörtlich da, was in der Geschichte steht", () => {
    const radio = lines.filter(({ isRadio }) => isRadio).flatMap(({ parts }) => parts.map(({ text }) => text));
    expect(radio.join(" ")).toBe("Pegeldienst. Stufe fünf. Unverändert. Nebel bis in die Früh. Gute Nacht da oben.");
  });

  it("kommen der Reihe nach, nie zwei zugleich, und jede bleibt lang genug zum Lesen", () => {
    let last = 0;
    for (const { parts, until } of lines) {
      const from = parts[0]?.at ?? 0;
      expect(from).toBeGreaterThanOrEqual(last);
      expect(parts.map(({ at }) => at)).toEqual(parts.map(({ at }) => at).toSorted((a, b) => a - b));
      const letters = parts.reduce((sum, { text }) => sum + text.length, 0);
      expect(letters / (until - from)).toBeLessThan(18);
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
