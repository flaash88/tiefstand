import { describe, expect, it } from "vitest";
import type { LayerDef, WaterState } from "../../contracts";
import { type LayerPlace, placeLayer, sizeOnScreen, surfaceRuns } from "./backdrop";
import { createWorld } from "../../core/world";
import { testMap, testTiles } from "../../core/testContent";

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

  it("bleiben in ihrem Abschnitt und beginnen an dessen linkem Rand", () => {
    const place = (x: number, width: number) => placeLayer(layer({ section: "riff" }), 200, view, 100, 100, 0, { x, width });
    expect(place(0, 1664)).toMatchObject({ x: 100, width: 640, tileX: 100 });
    expect(place(-500, 700)).toMatchObject({ x: 100, width: 100, tileX: 600 });
    expect(place(400, 1664)).toMatchObject({ x: 400, width: 340, tileX: 0 });
    expect(place(740, 1664)).toBe(null);
    expect(place(-800, 900)).toBe(null);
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

  it("wandert mit, wenn ein Becken am Handrad leerläuft", () => {
    const map = testMap(["....", "#..#", "#..#", "####"], { x: 0, y: 0 }, 9, [{ id: "rad", kind: "wheel", x: 0, y: 0, basin: { x: 1, y: 1, width: 2, height: 2 }, seconds: 2 }]);
    const cells = [1, 2].flatMap((y) => [1, 2].map((x) => ({ x, y })));
    const water: WaterState = { surfaceY: 9, lowering: null, pools: [{ surfaceY: 1, cells }], basins: [{ wheel: "rad", to: "empty", stands: null, surfaceY: 1.4 }] };
    expect(surfaceRuns({ left: 0, top: 0, right: 3, bottom: 3 }, createWorld(map, testTiles)({ water, tileChanges: [] }), water)).toEqual([{ left: 1, right: 3, y: 1.4 }]);
  });
});

describe("Ebene auf Bildpunkten", () => {
  const place = (y: number, height: number, width = 455 + 1 / 3): LayerPlace => ({ x: 0, y, width, height, tileX: 0, tileY: 0 });
  const thirds = (value: number) => Math.round(value * 3) / 3;

  it("zeigt nichts, wenn nach dem Runden keine Zeile übrig bleibt", () => {
    for (const isWhole of [false, true]) expect(sizeOnScreen(place(10, 0.1), thirds, isWhole)).toBeNull();
  });

  it("behält mit Grafikkarte die feinen Schritte", () => {
    expect(sizeOnScreen(place(10, 20.4), thirds, false)).toEqual({ y: 10, width: 455 + 1 / 3, height: expect.closeTo(20 + 1 / 3) });
  });

  it("braucht ohne Grafikkarte ganze Bildpunkte, denn eine Leinwand mit einer Höhe von 0,33 ist leer", () => {
    expect(sizeOnScreen(place(10, 1 / 3), thirds, true)).toEqual({ y: 10, width: 456, height: 1 });
    // Rundungsfehler ergeben keine zusätzliche Zeile.
    expect(sizeOnScreen(place(1000 + 1 / 3, 20), thirds, true)?.height).toBe(20);
  });

  it("ergibt beim Auftauchen und Sinken nie eine leere Leinwand", () => {
    const deep: LayerDef = { id: "e", inFront: false, visible: "belowSea", offsetY: -40, followX: 0.3, followY: 1 };
    let shown = 0;
    for (const zoom of [1, 2, 3, 4]) {
      const snap = (value: number) => Math.round(value * zoom) / zoom;
      for (let step = 0; step < 4000; step++) {
        const shot = { x: 0, y: step * 0.093, width: 844 / zoom, height: 390 / zoom };
        const at = placeLayer(deep, 90, shot, snap(176), 176, 0);
        const size = at && sizeOnScreen(at, snap, true);
        if (!size) continue;
        shown++;
        expect(Math.trunc(size.height)).toBe(size.height);
        expect(size.height).toBeGreaterThanOrEqual(1);
        expect(size.width).toBeGreaterThanOrEqual(1);
      }
    }
    expect(shown).toBeGreaterThan(1000);
  });
});
