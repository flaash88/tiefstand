import { describe, expect, it } from "vitest";
import texts from "../../content/texte/oberflaeche.json";
import { loadContent } from "../engine/content";
import { buildFont } from "./lettering";
import { LETTER_HEIGHT, LETTERS, type Letter } from "./letters";
import { drawPortrait } from "./portraits";

const signs = new Set(LETTERS.map(({ sign }) => sign));
/** Zeichen, die in der Pixelschrift fehlen. Der Browser nähme dafür eine andere Schrift, mitten im Wort. Ein weicher Trennstrich ist nur beim Umbruch zu sehen, dann als Bindestrich. */
const missingIn = (words: readonly string[]) => [...new Set(words.join("").replaceAll("\u00ad", "-").replaceAll(/\{\w+\}/g, ""))].filter((sign) => !signs.has(sign));
const allOf = (value: unknown): readonly string[] => (typeof value === "string" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(allOf) : []);

describe("Pixelschrift", () => {
  it("hat jedes Zeichen nur einmal, alle Zeilen gleich breit", () => {
    expect(signs.size).toBe(LETTERS.length);
    const isEven = ({ rows, width }: Letter) => rows.length === LETTER_HEIGHT && rows.every((row) => row.length === width && /^[#.]+$/.test(row));
    expect(LETTERS.filter((entry) => !isEven(entry)).map(({ sign }) => sign)).toEqual([]);
  });
  it("kann alles, was in Überschriften und Namen steht", () => {
    const { texts: story } = loadContent();
    const names = [...Object.values(story.items).map(({ name }) => name), ...story.voices.flatMap(allOf), ...Object.values(story.quests).map(({ title }) => title)];
    expect(missingIn(names)).toEqual([]);
    expect(missingIn([...allOf(texts.desk.sections), ...allOf(texts.bag), ...allOf(texts.sluice), ...allOf(texts.pause), ...allOf(texts.desk.places)])).toEqual([]);
  });
  it("kann alles, was man einer Truhe als Namen gibt", () => {
    const onKeyboard = Array.from({ length: 95 }, (_, index) => String.fromCodePoint(32 + index)).join("");
    expect(missingIn([onKeyboard, "äöüßÄÖÜ", "áàâãåéèêíìîóòôúùûñç", "’‘‚“”„«»–—−÷×·…°€§½´", "←↑→↓"])).toEqual([]);
  });
  it("ergibt eine Schriftdatei mit richtiger Prüfsumme und allen Tabellen", () => {
    const file = buildFont();
    const view = new DataView(file.buffer);
    let sum = 0;
    for (let at = 0; at < file.length; at += 4) sum = (sum + view.getUint32(at)) >>> 0;
    expect(sum).toBe(0xb1b0afba);
    const tags = Array.from({ length: view.getUint16(4) }, (_, index) => String.fromCharCode(...file.slice(12 + index * 16, 16 + index * 16)));
    expect(tags).toEqual(["OS/2", "cmap", "glyf", "head", "hhea", "hmtx", "loca", "maxp", "name", "post"]);
  });
});

describe("Gesichter", () => {
  it("gibt es von Veit drei verschiedene", () => {
    const faces = [undefined, "laughing", "silent"] as const;
    expect(new Set(faces.map((mood) => drawPortrait("veit", mood)?.data.join())).size).toBe(3);
  });
  it("fehlen bei allen, die noch keines haben", () => expect(drawPortrait("kapitaen")).toBeNull());
});
