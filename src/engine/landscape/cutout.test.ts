import { describe, expect, it } from "vitest";
import type { PixelImage } from "../../contracts";
import { cutBlock, cutOut, cutRows } from "./cutout";

function image(rows: readonly string[]): PixelImage {
  const width = rows[0]?.length ?? 0;
  const data = new Uint8ClampedArray(rows.length * width * 4);
  [...rows.join("")].forEach((sign, i) => data.set(sign === "." ? [0, 0, 0, 0] : [Number(sign), 0, 0, sign === "5" ? 128 : 255], i * 4));
  return { width, height: rows.length, data };
}
const reds = ({ data }: PixelImage) => Array.from({ length: data.length / 4 }, (_, i) => data[i * 4]);

describe("Zuschnitt auf das Sichtbare", () => {
  it("schneidet durchsichtige Ränder ab und merkt sich die Stelle", () => {
    const cut = cutOut(image(["....", ".12.", "..3.", "...."]));
    expect(cut).toMatchObject({ x: 1, y: 1, image: { width: 2, height: 2 }, isOpaque: false });
    expect(cut && reds(cut.image)).toEqual([1, 2, 0, 3]);
    expect(cutOut(image(["...", "..."]))).toBe(null);
  });

  it("erkennt, was nichts durchscheinen lässt", () => {
    expect(cutOut(image(["12", "34"]))?.isOpaque).toBe(true);
    expect(cutOut(image(["12", "54"]))?.isOpaque).toBe(false);
  });

  it("schneidet bei Ebenen nur Zeilen ab, weil sie sich seitlich wiederholen", () => {
    expect(cutRows(image(["....", ".1..", "...."]))).toMatchObject({ y: 1, image: { width: 4, height: 1 }, isOpaque: false });
    expect(cutRows(image(["....", "1234"]))).toMatchObject({ y: 1, image: { width: 4, height: 1 }, isOpaque: true });
    expect(cutRows(image(["...."]))).toBe(null);
  });

  it("lässt die Rückwand weg, wenn davor massiver Fels steht", () => {
    const wall = image(["11", "11"]);
    expect(cutBlock({ back: wall, front: image(["22", "22"]) })).toMatchObject({ back: null, front: { x: 0 } });
    expect(cutBlock({ back: wall, front: image(["22", "2."]) }).back).not.toBe(null);
    // Bedeckt nur das eigene kleine Bild, nicht den ganzen Block.
    expect(cutBlock({ back: wall, front: image(["22", ".."]) }).back).not.toBe(null);
    expect(cutBlock({ back: null, front: null })).toEqual({ back: null, front: null, shade: null });
  });

  it("schneidet auch das Dunkel der Höhlen zu, und wo keines ist, bleibt keines", () => {
    const wall = image(["11", "11"]);
    expect(cutBlock({ back: null, front: wall, shade: image(["..", ".5"]) }).shade).toMatchObject({ x: 1, y: 1, image: { width: 1, height: 1 } });
    expect(cutBlock({ back: null, front: wall, shade: image(["..", ".."]) }).shade).toBeNull();
  });
});
