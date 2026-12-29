import { describe, expect, it } from "vitest";
import type { LayerDef, SceneryDef } from "../../contracts";
import { distanceTo, isLayerInView } from "./decor";

const layer = (visible: LayerDef["visible"]): LayerDef => ({ id: "e", inFront: false, visible, offsetY: 0, followX: 1, followY: 1 });
const scenery = (x: number, y: number, more: Partial<SceneryDef> = {}): SceneryDef => ({ id: "k", x, y, place: "behindFigures", ...more });

describe("Was gleich zu sehen ist", () => {
  const view = { x: 0, y: 100, width: 400, height: 200 };

  it("lässt Ebenen aus, die gerade durchsichtig sind", () => {
    expect(isLayerInView(layer("everywhere"), 0, view, 200)).toBe(false);
    expect(isLayerInView(layer("everywhere"), 0.1, view, 200)).toBe(true);
  });

  it("lässt Ebenen aus, deren Abschnitt woanders liegt", () => {
    const isSeen = (x: number) => isLayerInView(layer("everywhere"), 1, view, 200, { x, width: 300 });
    expect([isSeen(-300), isSeen(-299), isSeen(399), isSeen(400)]).toEqual([false, true, true, false]);
  });

  it("lässt über Wasser die Tiefe aus und tief unten den Himmel", () => {
    const seen = (seaY: number) => (["aboveSea", "belowSea", "everywhere"] as const).filter((visible) => isLayerInView(layer(visible), 1, view, seaY));
    expect(seen(200)).toEqual(["aboveSea", "belowSea", "everywhere"]);
    expect(seen(300)).toEqual(["aboveSea", "everywhere"]);
    expect(seen(100)).toEqual(["belowSea", "everywhere"]);
  });

  it("misst, wie weit eine Kulisse vom Bild entfernt ist, und rechnet ihre Größe großzügig ein", () => {
    const area = { left: 20, right: 40, top: 10, bottom: 20 };
    expect(distanceTo(scenery(30, 15), area, 11)).toBe(0);
    // Ein breites Haus ragt noch herein, auch wenn seine Mitte draußen steht.
    expect(distanceTo(scenery(12, 15), area, 11)).toBe(0);
    expect(distanceTo(scenery(30, 27), area, 11)).toBe(0);
    expect(distanceTo(scenery(5, 15), area, 11)).toBeGreaterThan(0);
    expect(distanceTo(scenery(30, 8), area, 11)).toBeGreaterThan(0);
    expect(distanceTo(scenery(0, 15), area, 11)).toBeGreaterThan(distanceTo(scenery(5, 15), area, 11));
  });

  it("sucht Schwimmendes dort, wo gerade das Wasser steht", () => {
    const area = { left: 20, right: 40, top: 28, bottom: 40 };
    expect(distanceTo(scenery(30, 0, { floats: true }), area, 31)).toBe(0);
    expect(distanceTo(scenery(30, 0, { floats: true }), area, 11)).toBeGreaterThan(0);
  });
});
