import { describe, expect, it } from "vitest";
import type { ItemDef } from "../contracts";
import { loadContent } from "../engine/content";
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

  it("gibt es für jeden Gegenstand im Spiel, keiner zeigt nur eine Ersatzkiste und keine zwei sehen gleich aus", () => {
    const { items } = loadContent();
    const shapeOf = (item: ItemDef) => drawItem(item).data.filter((_, index) => index % 4 === 3).join("");
    const spare = [shapeOf({ id: "?", kind: "material" }), shapeOf({ id: "?", kind: "placeable", places: "x" })];
    // Kalk darf so aussehen, er ist das Vorbild für den Ersatz. Eckig wie die Kiste ist auch der Riffblock.
    const without = items.filter((item) => spare.includes(shapeOf(item)) && !["limestone", "reef-block", "hearth-wall", "display-case"].includes(item.id));
    // Die rechteckigen Wandmöbel haben dieselbe Außenform wie die Kiste, aber ein eigenes Motiv.
    const box = drawItem({ id: "?", kind: "placeable", places: "x" });
    for (const id of ["hearth-wall", "display-case"]) expect(drawItem(material(id)).data).not.toEqual(box.data);
    expect(without.map(({ id }) => id)).toEqual([]);
    expect(new Set(items.map((item) => drawItem(item).data.join())).size).toBe(items.length);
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
