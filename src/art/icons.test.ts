import { describe, expect, it } from "vitest";
import type { ItemDef } from "../contracts";
import { ICON_SIZE, drawDisc, drawGlyph, drawItem } from "./icons";

const material = (id: string): ItemDef => ({ id, kind: "material" });
const visible = (data: Uint8ClampedArray) => data.filter((_, index) => index % 4 === 3 && data[index] !== 0).length;

describe("Symbole", () => {
  it("haben alle dieselbe Größe und sind nicht leer", () => {
    const images = [
      ...(["jump", "mine", "build", "interact", "bag", "close"] as const).map(drawGlyph),
      ...["limestone", "driftwood", "ladder", "pickaxe", "noch-unbekannt"].map((id) => drawItem(material(id))),
    ];
    for (const { width, height, data } of images) {
      expect([width, height, data.length]).toEqual([ICON_SIZE, ICON_SIZE, ICON_SIZE * ICON_SIZE * 4]);
      expect(visible(data)).toBeGreaterThan(20);
    }
  });

  it("geben unbekannten Gegenständen ein festes, unterscheidbares Bild", () => {
    expect(drawItem(material("salz")).data).toEqual(drawItem(material("salz")).data);
    expect(drawItem(material("salz")).data).not.toEqual(drawItem(material("muschel")).data);
    expect(drawItem(material("salz")).data).not.toEqual(drawItem({ id: "salz", kind: "placeable", places: "x" }).data);
  });

  it("zeichnen runde Knöpfe mit freien Ecken", () => {
    const { data } = drawDisc(20, 0x0c2230, 0xf3ead4, 0.5);
    expect(data[3]).toBe(0);
    expect(data[(10 * 20 + 10) * 4 + 3]).toBe(128);
  });
});
