import type { GameContent, ItemDef, MapFile, MapObject, RecipeDef, TileDef, TuningFile } from "../contracts";

/** Eigene kleine Inhalte für Tests, damit Änderungen am Balancing hier nichts umwerfen. */
export const testTiles: readonly TileDef[] = [
  { id: "rock", solid: true, climbable: false },
  { id: "chalk", solid: true, climbable: false, mining: { seconds: 0.5, power: 0, drops: [{ item: "chalk", count: 1 }] } },
  {
    id: "ore",
    solid: true,
    climbable: false,
    mining: { seconds: 1, power: 1, drops: [{ item: "ore", count: 2 }, { item: "chalk", count: 1 }] },
  },
  { id: "ladder", solid: false, climbable: true, mining: { seconds: 0.2, power: 0, drops: [{ item: "ladder", count: 1 }] } },
  { id: "algae", solid: false, climbable: false, mining: { seconds: 0.2, power: 0, drops: [] } },
  { id: "bush", solid: false, climbable: false, growth: true, mining: { seconds: 0.2, power: 0, drops: [{ item: "fiber", count: 1 }] } },
  { id: "coral", solid: true, climbable: false, whenDry: "dead-coral" },
  { id: "dead-coral", solid: true, climbable: false },
  { id: "weed", solid: false, climbable: false, growth: true, whenDry: "dry-weed" },
  { id: "dry-weed", solid: false, climbable: false, growth: true },
  { id: "hatch", solid: false, holdsWater: true, climbable: false, mining: { seconds: 0.2, power: 0, drops: [{ item: "hatch", count: 1 }] } },
  { id: "grate", solid: true, holdsWater: false, climbable: false },
  { id: "plank", solid: true, oneWay: true, climbable: false, mining: { seconds: 0.2, power: 0, drops: [{ item: "plank", count: 1 }] } },
  { id: "door", solid: true, climbable: false, stands: true, carries: "door-top", turnsTo: "door-open", mining: { seconds: 0.2, power: 0, drops: [{ item: "door", count: 1 }] } },
  { id: "door-top", solid: true, climbable: false, stands: true, turnsTo: "door-open-top" },
  { id: "door-open", solid: false, holdsWater: true, climbable: false, stands: true, carries: "door-open-top", turnsTo: "door", mining: { seconds: 0.2, power: 0, drops: [{ item: "door", count: 1 }] } },
  { id: "door-open-top", solid: false, holdsWater: true, climbable: false, stands: true, turnsTo: "door-top" },
  { id: "sign-right", solid: false, climbable: false, turnsTo: "sign-left", mining: { seconds: 0.2, power: 0, drops: [{ item: "sign", count: 1 }] } },
  { id: "sign-left", solid: false, climbable: false, turnsTo: "sign-right", mining: { seconds: 0.2, power: 0, drops: [{ item: "sign", count: 1 }] } },
  { id: "lamp", solid: false, climbable: false, light: 6 },
  { id: "rail", solid: false, climbable: false, stands: true, mining: { seconds: 0.2, power: 0, drops: [{ item: "rail", count: 1 }] } },
];

export const testItems: readonly ItemDef[] = [
  { id: "chalk", kind: "material" },
  { id: "ore", kind: "material" },
  { id: "fiber", kind: "material" },
  { id: "ladder", kind: "placeable", places: "ladder" },
  { id: "block", kind: "placeable", places: "chalk" },
  { id: "hatch", kind: "placeable", places: "hatch" },
  { id: "plank", kind: "placeable", places: "plank" },
  { id: "door", kind: "placeable", places: "door" },
  { id: "sign", kind: "placeable", places: "sign-right", mirrored: "sign-left" },
  { id: "rail", kind: "placeable", places: "rail" },
  { id: "pickaxe", kind: "tool", miningPower: 1 },
  { id: "bottle", kind: "tool", airBonusSeconds: 10 },
  { id: "tank", kind: "tool", airBonusSeconds: 25 },
];

export const testRecipes: readonly RecipeDef[] = [
  { id: "ladder", station: "anywhere", cost: [{ item: "chalk", count: 2 }], result: { item: "ladder", count: 3 } },
  { id: "pickaxe", station: "harbor", cost: [{ item: "chalk", count: 1 }], result: { item: "pickaxe", count: 1 } },
  { id: "tank", station: "anywhere", cost: [{ item: "ore", count: 1 }], result: { item: "tank", count: 1 } },
];

export const testTuning: TuningFile = {
  player: {
    width: 0.8,
    height: 1.8,
    runSpeed: 6,
    climbSpeed: 3,
    swimSpeed: 4,
    jumpHeight: 2.25,
    jumpGraceSeconds: 0.1,
    jumpBufferSeconds: 0.1,
    gravity: 40,
    maxFallSpeed: 20,
    waterGravityFactor: 0.2,
    reach: 2,
  },
  air: { baseSeconds: 30, warningSeconds: 8, refillSeconds: 2 },
  water: { loweringSeconds: 20 },
  time: { dayLengthSeconds: 600, startMinuteOfDay: 1020 },
};

export function testMap(
  rows: readonly string[],
  spawn: { x: number; y: number },
  startSurfaceY = 100,
  objects: readonly MapObject[] = [],
): MapFile {
  return {
    id: "test",
    name: "Test",
    stage: 1,
    startSurfaceY,
    legend: { "#": "rock", k: "chalk", o: "ore", H: "ladder", a: "algae", b: "bush", c: "coral", w: "weed", h: "hatch", g: "grate", p: "plank", D: "door", T: "door-top", O: "door-open", P: "door-open-top" },
    rows,
    objects: [{ id: "start", kind: "spawn", ...spawn }, ...objects],
  };
}

export function testContent(map: MapFile, extra: Partial<GameContent> = {}): GameContent {
  return {
    tiles: testTiles,
    items: testItems,
    recipes: testRecipes,
    tuning: testTuning,
    map,
    quests: [],
    decisions: [],
    texts: { items: {}, quests: {}, voices: [], dialogs: [], messages: [] },
    ...extra,
  };
}
