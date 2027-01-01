import { describe, expect, it } from "vitest";

const files = import.meta.glob(["../../content/texte/*.json", "../../content/karten/*.json"], { import: "default", eager: true }) as Record<string, unknown>;
const code = import.meta.glob(["./**/*.ts", "../engine/**/*.ts", "!../**/*.test.ts"], { query: "?raw", import: "default", eager: true }) as Record<string, string>;

/** Alle Texte mit dem Weg dorthin. Was als Liste untereinandersteht, gehört zusammen: Der Pegeldienst meldet sich am Anfang. */
function* textsIn(value: unknown, path: string): Generator<readonly [path: string, text: string]> {
  if (typeof value === "string") yield [path, value];
  else if (Array.isArray(value) && value.every((part) => typeof part === "string")) yield [path, value.join(" ")];
  else if (value !== null && typeof value === "object") for (const [key, part] of Object.entries(value)) yield* textsIn(part, `${path}.${key}`);
}

/** „pegeldienst-stufe-vier“ ist eine Kennung und steht nirgends im Spiel. */
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)+$/;

/** Wer „Stufe“ sagt, ohne der Pegeldienst zu sein. */
const strays = (value: unknown, path: string) =>
  [...textsIn(value, path)].filter(([, text]) => /stufe/i.test(text) && !ID.test(text) && !text.startsWith("Pegeldienst.")).map(([where, text]) => `${where}: ${text}`);

describe("Sprachregel: „Stufe“ sagt nur der Pegeldienst", () => {
  it("gilt für alle Texte im Spiel", () => {
    expect(Object.keys(files).length).toBeGreaterThan(4);
    expect(Object.entries(files).flatMap(([path, value]) => strays(value, path.replace(/^.*\//, "")))).toEqual([]);
  });

  it("findet das Wort, wenn es jemand anders sagt", () => {
    expect(strays({ where: { stage: "Stufe {stage}" }, radio: ["Pegeldienst.", "Stufe fünf."], note: ["Oben.", "Die nächste Stufe."] }, "x")).toEqual([
      "x.where.stage: Stufe {stage}", "x.note: Oben. Die nächste Stufe.",
    ]);
  });

  it("steht auch nicht fest im Code", () => {
    const quoted = /"[^"\n]*stufe[^"\n]*"|`[^`]*stufe[^`]*`/i;
    const bare = (source: string) => source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, "");
    expect(Object.entries(code).filter(([, source]) => quoted.test(bare(source))).map(([path]) => path)).toEqual([]);
  });
});
