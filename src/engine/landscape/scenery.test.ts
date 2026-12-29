import { describe, expect, it } from "vitest";
import type { GameState, MapFile, SceneryDef, VoiceObject } from "../../contracts";
import { testTiles } from "../../core/testContent";
import { createWorld } from "../../core/world";
import { looksThatWay, isSceneryShown, placeScenery, sceneryOf } from "./scenery";

const def = (change: Partial<SceneryDef> = {}): SceneryDef => ({ id: "k", x: 3.5, y: 8, place: "behindFigures", ...change });

describe("Kulissen", () => {
  it("stehen fest, schwimmen auf dem Meer oder pendeln um ihre Stelle", () => {
    expect(placeScenery(def(), 11, 5)).toEqual({ x: 3.5, y: 8 });
    expect(placeScenery(def({ y: 0.5, floats: true }), 14.25, 5)).toEqual({ x: 3.5, y: 14.75 });
    const sway = { x: 1, y: 0.5, seconds: 4 };
    const spots = [0, 1, 2, 3, 4].map((seconds) => placeScenery(def({ sway }), 11, seconds));
    expect(Math.max(...spots.map(({ x }) => x))).toBeCloseTo(4.5);
    expect(Math.min(...spots.map(({ x }) => x))).toBeCloseTo(2.5);
    expect(spots.every(({ y }) => y >= 7.5 && y <= 8.5)).toBe(true);
    expect(spots[4]?.x).toBeCloseTo(spots[0]?.x ?? NaN);
  });

  it("zeigen sich auf Wunsch nur im Nassen oder nur im Trockenen", () => {
    // Die Unterkante liegt auf der Feldgrenze, gemeint ist das Feld darüber.
    const world = { isWetBehind: (x: number, y: number) => Math.floor(x) === 3 && y === 7 };
    expect(isSceneryShown(def(), 11, world)).toBe(true);
    expect(isSceneryShown(def({ only: "wet" }), 11, world)).toBe(true);
    expect(isSceneryShown(def({ only: "dry" }), 11, world)).toBe(false);
    expect(isSceneryShown(def({ only: "dry", x: 5 }), 11, world)).toBe(true);
  });

  it("zeigen eine Person in der Richtung, in die sie gerade schaut", () => {
    const veit: VoiceObject = { id: "veit", kind: "voice", x: 3, y: 7, voice: "veit" };
    const talking = (standX: number) => ({ players: [{ id: "a", talk: { with: "veit", standX } }], dialogs: [{ startedBy: "a" }] }) as unknown as GameState;
    const alone = { players: [], dialogs: [] } as unknown as GameState;
    const left = def({ gaze: { object: "veit", facing: "left" } });
    const right = def({ gaze: { object: "veit", facing: "right" } });
    const shown = (state: GameState) => [left, right].map((one) => looksThatWay(one, state, [veit]));
    expect(shown(alone)).toEqual([false, true]);
    expect(shown(talking(1))).toEqual([true, false]);
    expect(shown(talking(6))).toEqual([false, true]);
    expect(looksThatWay(def(), alone, [veit])).toBe(true);
  });

  it("zählen ab ihrem Abschnitt, schwimmende in der Höhe ab dem Meer", () => {
    const section = (id: string, place: Pick<MapFile, "x" | "y"> = {}): MapFile => ({ id, name: id, stage: 1, startSurfaceY: 0, legend: {}, rows: [], objects: [], ...place });
    const [reef, west] = [section("riff"), section("west", { x: -100, y: -10 })];
    const art = { scenery: ({ id }: MapFile) => [def({ id: `haus-${id}` }), def({ id: `boot-${id}`, y: 0.5, floats: true })] };
    const places = (map: MapFile) => sceneryOf(map, art).map(({ id, x, y }) => [id, x, y]);
    expect(places({ ...section("riff"), x: -100, y: -30, sections: [reef, west] })).toEqual([
      ["haus-riff", 3.5, 8],
      ["boot-riff", 3.5, 0.5],
      ["haus-west", -96.5, -2],
      ["boot-west", -96.5, 0.5],
    ]);
    expect(places(reef)).toEqual([["haus-riff", 3.5, 8], ["boot-riff", 3.5, 0.5]]);
  });

  it("bleiben nass, wenn jemand ihren Platz unter Wasser zubaut", () => {
    const map = { id: "t", name: "t", stage: 1 as const, startSurfaceY: 5, legend: {}, rows: Array.from({ length: 9 }, () => "       "), objects: [] };
    const shown = (surfaceY: number) => {
      const world = createWorld(map, testTiles)({ tileChanges: [{ x: 3, y: 7, tile: "chalk" }], water: { surfaceY, lowering: null, pools: [] } });
      return (["wet", "dry"] as const).filter((only) => isSceneryShown(def({ only }), surfaceY, world));
    };
    expect([shown(5), shown(8)]).toEqual([["wet"], ["dry"]]);
  });

  it("zählen beim Schwimmen dort, wo sie gerade sind", () => {
    const map = { id: "t", name: "t", stage: 1 as const, startSurfaceY: 1, legend: {}, rows: Array.from({ length: 9 }, () => "     "), objects: [] };
    const isShown = (only: "wet" | "dry", y: number, surfaceY: number) =>
      isSceneryShown(def({ only, y, floats: true }), surfaceY, createWorld(map, testTiles)({ tileChanges: [], water: { surfaceY, lowering: null, pools: [] } }));
    // Auch mitten im Absenken, wenn die Oberfläche durch ein Feld geht.
    for (const surfaceY of [2, 2.3, 2.75, 3, 5.5]) {
      expect([isShown("wet", 1, surfaceY), isShown("dry", 1, surfaceY)]).toEqual([true, false]);
      expect([isShown("wet", 0.5, surfaceY), isShown("dry", 0.5, surfaceY)]).toEqual([true, false]);
      expect([isShown("wet", 0, surfaceY), isShown("dry", 0, surfaceY)]).toEqual([false, true]);
    }
  });
});
