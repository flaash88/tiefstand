import type { GameContent, MapFile, TileDef, TuningFile } from "../contracts";

/** Eigene kleine Inhalte für Tests, damit Änderungen am Balancing hier nichts umwerfen. */
export const testTiles: readonly TileDef[] = [
  { id: "rock", name: "Fels", solid: true, climbable: false },
  { id: "ladder", name: "Leiter", solid: false, climbable: true },
];

export const testTuning: TuningFile = {
  player: {
    width: 0.8,
    height: 1.8,
    runSpeed: 6,
    climbSpeed: 3,
    swimSpeed: 4,
    jumpHeight: 2.25,
    gravity: 40,
    maxFallSpeed: 20,
    waterGravityFactor: 0.2,
    reach: 2,
  },
  air: { baseSeconds: 30, warningSeconds: 8, refillSeconds: 2 },
  water: { loweringSeconds: 20 },
};

export function testMap(rows: readonly string[], spawn: { x: number; y: number }, startSurfaceY = 100): MapFile {
  return {
    id: "test",
    name: "Test",
    stage: 1,
    startSurfaceY,
    legend: { "#": "rock", H: "ladder" },
    rows,
    objects: [{ id: "start", kind: "spawn", ...spawn }],
  };
}

export function testContent(map: MapFile): GameContent {
  return {
    tiles: testTiles,
    items: [],
    recipes: [],
    tuning: testTuning,
    map,
    radio: { voices: [], messages: [] },
  };
}
