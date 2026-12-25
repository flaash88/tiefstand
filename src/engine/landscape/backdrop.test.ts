import { describe, expect, it } from "vitest";
import type { LayerDef } from "../../contracts";
import { placeLayer, surfaceRuns } from "./backdrop";
import { createWorld } from "../../core/world";
import { testTiles } from "../../core/testContent";

const layer = (change: Partial<LayerDef> = {}): LayerDef => ({
  id: "l",
  inFront: false,
  visible: "everywhere",
  offsetY: 0,
  followX: 1,
  followY: 1,
  ...change,
});
const view = { x: 100, y: 50, width: 640, height: 360 };

describe("Hintergrundebenen", () => {
  it("kleben bei 1 an der Welt und stehen bei 0 im Bild still", () => {
    const at = (followX: number, x: number) => placeLayer(layer({ followX }), 200, { ...view, x }, 100, 100, 0)?.tileX;
    expect(at(1, 100)).toBe(100);
    expect(at(1, 140)).toBe(140);
    expect(at(0, 100)).toBe(at(0, 140));
    expect(at(0.5, 140)).toBe(70);
  });

  it("hängen am Meer: Liegt es in der Bildmitte, zählt nur der eigene Abstand", () => {
    const top = (followY: number, y: number, sea: number) => placeLayer(layer({ followY, offsetY: -30 }), 100, { ...view, y }, sea, sea, 0)?.y;
    expect(top(0.2, 50, 230)).toBe(200);
    expect(top(1, 50, 230)).toBe(200);
    // Das Meer liegt 100 Bildpunkte unter der Bildmitte, die Ebene geht nur ein Fünftel mit.
    expect(top(0.2, 50, 330)).toBe(220);
    expect(top(1, 50, 330)).toBe(300);
  });

  it("enden an der Oberfläche und am Bildrand", () => {
    const place = (visible: LayerDef["visible"], sea = 230) => placeLayer(layer({ visible, offsetY: -100 }), 200, view, sea, sea, 0);
    expect(place("everywhere")).toMatchObject({ x: 100, width: 640, y: 130, height: 200, tileY: 0 });
    expect(place("aboveSea")).toMatchObject({ y: 130, height: 100, tileY: 0 });
    expect(place("belowSea")).toMatchObject({ y: 230, height: 100, tileY: 100 });
    expect(place("aboveSea", 120)).toMatchObject({ y: 50, height: 70, tileY: 30 });
    expect(place("belowSea", 900)).toBe(null);
    expect(place("aboveSea", 10)).toBe(null);
  });

  it("bleiben auf Wunsch stehen, wenn das Meer sinkt, und tauchen dabei auf", () => {
    const place = (anchor: LayerDef["anchor"], sea: number) =>
      placeLayer(layer({ ...(anchor && { anchor }), visible: "aboveSea", offsetY: -50, followY: 0.2 }), 150, view, sea, 230, 0);
    expect(place("start", 230)).toMatchObject({ y: 180, height: 50, tileY: 0 });
    expect(place("start", 300)).toMatchObject({ y: 180, height: 120, tileY: 0 });
    expect(place("sea", 300)).toMatchObject({ y: 194 });
    expect(place(undefined, 300)).toEqual(place("sea", 300));
  });

  it("ziehen von selbst nach rechts", () => {
    const tileX = (seconds: number) => placeLayer(layer({ driftX: 5 }), 200, view, 230, 230, seconds)?.tileX;
    expect(tileX(2)).toBe(90);
  });
});

describe("Wasserkante", () => {
  const runs = (rows: readonly string[], surfaceY: number, pools: readonly { surfaceY: number; cells: { x: number; y: number }[] }[] = []) => {
    const water = { surfaceY, lowering: null, pools };
    const map = { id: "t", name: "t", stage: 1 as const, startSurfaceY: 0, legend: { "#": "rock" }, rows, objects: [] };
    const world = createWorld(map, testTiles)({ tileChanges: [], water });
    return surfaceRuns({ left: 0, top: 0, right: world.width - 1, bottom: world.height - 1 }, world, water);
  };

  it("liegt nur, wo offenes Meer an Luft grenzt, nicht unter Fels oder in trockenen Höhlen", () => {
    expect(runs(["   ##  ", "  #  # ", "     # "], 1)).toEqual([
      { left: 0, right: 2, y: 1 },
      { left: 6, right: 7, y: 1 },
    ]);
  });

  it("wandert beim Absenken mitten im Feld mit", () => {
    expect(runs(["##", "  ", "  "], 1.25)).toEqual([{ left: 0, right: 2, y: 1.25 }]);
    expect(runs(["##", "  ", "  "], 1)).toEqual([]);
  });

  it("gibt auch Restseen eine", () => {
    const pools = [{ surfaceY: 1, cells: [{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 1, y: 2 }] }];
    expect(runs(["    ", "#  #", "# ##", "####"], 9, pools)).toEqual([{ left: 1, right: 3, y: 1 }]);
  });
});
