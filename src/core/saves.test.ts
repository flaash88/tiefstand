import { describe, expect, it } from "vitest";
import {
  CAVE_VERSION,
  IDLE_INPUT,
  SAVE_VERSION,
  type FighterAction,
  type FighterState,
  type GameContent,
  type GameState,
  type InventoryState,
  type ItemDef,
  type MapFile,
  type PlayerState,
  type ResidentState,
  type StrandedState,
} from "../contracts";
import { wornAt } from "./clothes";
import { readSave, writeSave } from "./saves";
import { joinSections } from "./sections";
import { fightingItems } from "./testCombat";
import { testContent, testItems, testMap } from "./testContent";
import { testForge } from "./testForge";
import type { Step } from "./step";
import { testGame } from "./testGame";
import { changeTiles, fillWithRain } from "./water";

const map = testMap(["........", "........", "........", "...##...", "########"], { x: 1, y: 3 });
const plain = testContent(map);
const content = testContent(map, {
  items: [...testItems, ...fightingItems.map((item): ItemDef => (item.id === "hook" ? { ...item, fine: { gives: { damageFactor: 1.1 }, refineCost: [] } } : item)), { id: "sack", kind: "bag", slots: 32 }],
  recipes: [...plain.recipes, { id: "fitting", station: "harbor", needs: "forge", handiwork: "forge", cost: [], result: { item: "ore", count: 1 } }],
  upgrades: [{ id: "hook-1", item: "hook", step: 1, needs: "forge", handiwork: "forge", cost: [], gives: { reach: 1 } }],
  tuning: { ...plain.tuning, handiwork: { forge: testForge } },
  quests: [{ id: "suche", steps: [{ id: "erst", done: { on: { on: "gameStart" } } }, { id: "dann", done: { on: { on: "gameStart" } } }] }],
  texts: {
    items: {},
    quests: {},
    voices: [],
    dialogs: [{ id: "gruss", nodes: [{ id: "hallo", speaker: null, lines: ["Hallo."] }] }],
    messages: [{ id: "funk", voice: "veit", delaySeconds: 1, noise: 0, lines: ["Hier."] }],
  },
});

const diver = {
  id: "solo",
  presence: "here",
  position: { x: 6.5, y: 4 },
  velocity: { x: 0, y: 0 },
  facing: "left",
  pose: "idle",
  airSeconds: 12.5,
  maxAirSeconds: 40,
  inventory: { counts: { chalk: 3, bottle: 1 } },
  selectedPlaceable: "ladder",
  control: {
    lastInput: { ...IDLE_INPUT, mine: true, aim: { x: 5.5, y: 3.5 }, aimMoved: true },
    lookSeconds: 2.5,
    airborneSeconds: 0,
    jumpBufferSeconds: 0,
    mining: { tile: { x: 5, y: 3 }, seconds: 0.25 },
  },
} satisfies PlayerState;

/**
 * Ein Spielstand, wie ihn Version 1 schreibt, mit allem darin. Meldet TypeScript hier einen Fehler, hat sich `GameState`
 * geändert: Dann SAVE_VERSION erhöhen, alte Stände in `readSave` umwandeln und diesen hier als alten Stand weiter prüfen.
 */
const full = {
  mapId: "test",
  seed: 7,
  tick: 1234,
  clock: { day: 2, minuteOfDay: 1139.5 },
  players: [diver],
  water: {
    surfaceY: 3.25,
    lowering: { sluice: "schleuse", fromY: 2, toY: 4, elapsedSeconds: 5, durationSeconds: 20 },
    pools: [{ surfaceY: 2, cells: [{ x: 2, y: 2 }] }],
  },
  tileChanges: [
    { x: 4, y: 3, tile: null },
    { x: 5, y: 3, tile: "chalk" },
  ],
  dialogs: [{ dialog: "gruss", node: "hallo", startedBy: "solo", votes: { solo: "ja" } }],
  progress: {
    repairedSluices: ["schleuse"],
    sluiceConsents: [{ sluice: "schleuse", players: ["solo"] }],
    openedSluices: ["schleuse"],
    collectedPickups: ["kiste"],
    foundVoices: ["veit"],
    receivedMessages: ["funk"],
    pendingMessages: [{ message: "funk", atTick: 1300 }],
    quests: [{ quest: "suche", status: "active", step: "dann" }],
    endedDialogs: ["gruss"],
    decisions: { weg: "links" },
  },
} satisfies GameState;

const fainted = { ...diver, gathered: { counts: { chalk: 2 } }, blackout: { cause: "air", elapsedSeconds: 0.5, durationSeconds: 1 } } satisfies PlayerState;
/** Derselbe Stand, wie ihn Version 2 schreibt: mit Ohnmacht und Bündeln. */
const fullTwo = {
  ...full,
  players: [fainted],
  bundles: [{ id: "solo-900", owner: "solo", position: { x: 6.5, y: 3 }, items: [{ item: "chalk", count: 2 }, { item: "ore", count: 1 }] }],
} satisfies GameState;

const actor = { position: { x: 5.5, y: 2 }, velocity: { x: 0, y: 0 }, facing: "left" } as const;
const crab = {
  ...actor,
  id: "krabbe-1",
  kind: "stranded",
  species: "salzkrabbe",
  home: { x: 5.5, y: 2 },
  health: 12,
  wetSeconds: 0,
  crust: { hits: 1, brokenSeconds: 4 },
  action: { phase: "announce", elapsedSeconds: 0.2, target: "solo" },
} satisfies StrandedState;
const resident = { ...actor, id: "veit", kind: "resident", voice: "veit" } satisfies ResidentState;
/** Derselbe Stand, wie ihn Version 4 schreibt: mit Wesen, Aufgestelltem und dem Gedächtnis der Welt. */
const fullFour = {
  ...fullTwo,
  caveVersion: 1,
  water: {
    ...full.water,
    spills: [{ cells: [{ x: 1, y: 3 }], secondsLeft: 1.5 }],
    drained: [{ surfaceY: 1, cells: [{ x: 2, y: 1 }, { x: 2, y: 2 }], day: 1 }],
  },
  tileChanges: [
    { x: 4, y: 3, tile: null, day: 1 },
    { x: 5, y: 3, tile: "chalk" },
  ],
  actors: [crab, resident],
  placed: [
    { id: "pumpe-1", kind: "pump", item: "bottle", x: 0, y: 3, isRunning: true },
    { id: "lager-1", kind: "storage", item: "bottle", x: 1, y: 3, inventory: { counts: { ore: 5 } }, name: "Erz", color: "rust" },
    { id: "rast-1", kind: "restPlace", item: "bottle", x: 2, y: 3, isUpgraded: false },
  ],
  progress: { ...full.progress, memories: [{ decision: "weg", option: "links", day: 1, surfaceY: 2, position: { x: 1.5, y: 4 }, players: ["solo"] }] },
} satisfies GameState;

const fighter = {
  health: 62.5,
  maxHealth: 100,
  equipment: { melee: "hook", ranged: "harpoon", gadget: null },
  hand: "melee",
  charges: { bucket: 1 },
  action: { kind: "attack", weapon: "hook", phase: "strike", heavy: true, isReleased: false, aim: { x: 1, y: 0 }, struck: ["krabbe-1"], elapsedSeconds: 0.1 },
  graceSeconds: 0.3,
  dodgeCooldownSeconds: 0.5,
  eatCooldownSeconds: 9,
  healing: { amount: 8, secondsLeft: 4 },
  boost: { food: "soup", secondsLeft: 120 },
  queued: { kind: "dodge", secondsLeft: 0.1 },
  shove: { speed: -4, secondsLeft: 0.1 },
  difficulty: "gentle",
} satisfies FighterState;
const flying = { position: { x: 5.5, y: 1.5 }, velocity: { x: -9, y: 2 }, flown: 1.5 } as const;
const beaten = { ...fainted, blackout: { cause: "health", elapsedSeconds: 0.5, durationSeconds: 1 }, fighter, restPlace: "rast-1", control: { ...fainted.control, lastInput: { ...fainted.control.lastInput, dodge: true } } } satisfies PlayerState;
/** So sieht ein Stand ohne Fächer nach dem Laden aus: Das Tauchzeug, das früher von selbst am Platz war, trägt sie weiter. */
const inventory = { counts: { chalk: 3, bottle: 1 }, slots: [{ item: "chalk", count: 3 }], aside: [{ item: "bottle", count: 1 }] } satisfies InventoryState;
const shelf = { counts: { ore: 5 }, slots: [{ item: "ore", count: 5 }], aside: [] } satisfies InventoryState;
const withSlots = (state: GameState): GameState => ({
  ...state,
  players: state.players.map((player) => ({ ...player, inventory, worn: { air: "bottle" } })),
  ...(state.placed && { placed: state.placed.map((thing) => (thing.kind === "storage" ? { ...thing, inventory: shelf } : thing)) }),
});
/** Derselbe Stand, wie ihn das Spiel heute schreibt, mit allem, was zu Kampf und Tasche gehört. */
const fullToday = {
  ...fullFour,
  players: [{ ...beaten, inventory, worn: { air: "bottle" }, hotbar: { places: ["ladder", null, null, null, null, null], isArranged: true } }],
  placed: fullFour.placed.map((thing) => (thing.kind === "storage" ? { ...thing, inventory: shelf } : thing)),
  actors: [{ ...crab, spawn: "bucht", steadySeconds: 2, isOutwitted: true, action: { ...crab.action, isExposed: true }, coverSeconds: 2, coverSide: -1, isRescued: false }, resident],
  projectiles: [
    { ...flying, id: "harpune-1", kind: "harpoon", player: "solo", weapon: "harpoon", heavy: false, isReturning: true, caught: "krabbe-1", outSeconds: 0.7, hasHit: true },
    { ...flying, id: "spucke-1", kind: "spit", actor: "stern-1", species: "spuckseestern" },
  ],
  progress: { ...fullFour.progress, stations: ["kitchen"], crafted: [{ recipe: "steg", players: ["a"] }], encounters: [{ spawn: "bucht", outcome: "defeated", day: 1 }, { spawn: "hang", outcome: "rescued", day: 2, gifts: { count: 1, day: 5 } }] },
} satisfies GameState;

/** Was mit F27 bis F29 dazukommt: Fächer, Liegengebliebenes, Werkplätze zum Hinstellen, Gelerntes und Handwerk. */
const smith = {
  ...beaten,
  bag: "sack",
  isBagFull: true,
  worn: { air: "bottle" },
  inventory: { counts: { chalk: 3, bottle: 1 }, slots: [{ item: "chalk", count: 3, isStarred: true }, null], aside: [{ item: "bottle", count: 1, piece: { upgrades: 1, isFine: true } }] },
  handiwork: { kind: "forge", work: { kind: "upgrade", upgrade: "hook-1", at: { at: "bag", slot: 0 } }, placed: "esse-1", standX: 6.3, phase: "working", heat: 0.4, momentInSeconds: -0.05, blows: ["good", "late"], blowsNeeded: 5 },
  skill: { made: ["fitting"], fine: ["hook"], byButton: false },
} satisfies PlayerState;
const fullPlanned = {
  ...fullToday,
  players: [smith],
  drops: [{ id: "liegt-1", position: { x: 6.5, y: 4 }, stack: { item: "ore", count: 2 }, leftBy: "solo" }],
  placed: [...fullToday.placed, { id: "esse-1", kind: "station", item: "bottle", x: 1, y: 3, station: "forge", level: 2 }],
  progress: { ...fullToday.progress, learned: ["ladder"] },
} satisfies GameState;

const SAVED_AT = "2026-12-25T13:00:00.000Z";
const load = (state: unknown, into: GameContent = content, change: object = {}) =>
  readSave(JSON.stringify({ game: "tiefstand", version: 1, savedAt: SAVED_AT, state, ...change }), into);
const loaded = (state: unknown, into?: GameContent) => {
  const result = load(state, into);
  if ("problem" in result) throw new Error(`Nicht geladen: ${result.problem}`);
  return result.state;
};

describe("Spielstand", () => {
  it("weiß bei einem alten Stand, wo das Meer am ersten Tag stand", () => {
    const before = { ...full, water: { ...full.water, surfaceY: content.map.startSurfaceY + 2, lowering: null } };
    const old = readSave(writeSave(before, ""), content);
    expect("state" in old && old.state.water.former).toEqual([{ surfaceY: content.map.startSurfaceY, day: 1 }]);
  });

  it("kommt genauso zurück, wie er geschrieben wurde", () => {
    const text = writeSave(fullToday, SAVED_AT);
    expect(JSON.parse(text)).toMatchObject({ game: "tiefstand", version: SAVE_VERSION, savedAt: SAVED_AT });
    expect(readSave(text, content)).toEqual({ state: fullToday, savedAt: SAVED_AT });
  });

  it("lädt einen alten Stand ohne Bündel, und danach kann eines entstehen", () => {
    expect(loaded(full)).toEqual(withSlots(full));
    const wet = testContent(testMap(["......", "#.....", "#.....", "#.....", "######"], { x: 0, y: 0 }, 1));
    const old = { ...full, players: [{ ...diver, position: { x: 3.5, y: 4 }, airSeconds: 2 }], tileChanges: [], dialogs: [] };
    const g = testGame(wet, ["solo"]);
    g.patch(loaded({ ...old, water: { surfaceY: 1, lowering: null, pools: [] } }, wet));
    g.patch({ tileChanges: [{ x: 4, y: 3, tile: "chalk" }] });
    g.run(1.5, { solo: { mine: true, aim: { x: 4.5, y: 3.5 } } });
    g.run(3);
    expect(g.counts("solo")).toEqual({ chalk: 3, bottle: 1 });
    expect(g.state().bundles).toMatchObject([{ items: [{ item: "chalk", count: 1 }] }]);
  });

  it("lädt einen Stand aus Version 2 unverändert und rechnet damit weiter", () => {
    expect(load(fullTwo, content, { version: 2 })).toEqual({ state: withSlots(fullTwo), savedAt: SAVED_AT });
    const g = testGame(content, ["solo"]);
    g.patch(loaded(fullTwo));
    g.run(1);
    expect(g.state().clock.day).toBe(2);
  });

  it("lädt einen Stand aus Version 4 unverändert", () => {
    expect(load(fullFour, content, { version: 4 })).toEqual({ state: withSlots(fullFour), savedAt: SAVED_AT });
  });

  const aim = { x: 0, y: -1 };
  it.each<FighterAction>([
    { kind: "attack", weapon: "hook", phase: "windup", heavy: false, isReleased: true, aim, struck: [], elapsedSeconds: 0 },
    { kind: "pour", gadget: "bucket", phase: "recover", aim, elapsedSeconds: 0.1 },
    { kind: "fill", gadget: "bucket", elapsedSeconds: 0.2 },
    { kind: "eat", food: "soup", elapsedSeconds: 0.3 },
    { kind: "dodge", direction: "left", elapsedSeconds: 0.1 },
  ])("lädt mitten in einer Handlung, aber keine verdorbene: $kind", (action) => {
    const during = (change: object) => ({ ...fullToday, players: [{ ...beaten, inventory, worn: { air: "bottle" }, fighter: { ...fighter, action: { ...action, ...change } } }] });
    expect(loaded(during({}))).toEqual(during({}));
    for (const field of Object.keys(action)) expect(load(during({ [field]: [true] }))).toEqual({ problem: "damaged" });
  });

  it("lädt auch aus einem frisch begonnenen Spiel", () => {
    const { state } = testGame(content, ["solo"]);
    expect(loaded(state())).toEqual(state());
  });

  it.each([
    ["kein JSON", "abc"],
    ["leer", ""],
    ["etwas anderes", "[1, 2]"],
    ["null", "null"],
    ["ein anderes Spiel", JSON.stringify({ game: "ebbe", version: 1, savedAt: SAVED_AT, state: full })],
  ])("lehnt ab, was kein Spielstand ist: %s", (_, text) => {
    expect(readSave(text, content)).toEqual({ problem: "damaged" });
  });

  it("erkennt einen Stand aus einer neueren Fassung des Spiels", () => {
    expect(load({ ganz: "anders" }, content, { version: SAVE_VERSION + 1 })).toEqual({ problem: "newer" });
  });

  it("kennt Zufallshöhlen aus einer neueren Fassung nicht und lässt sie lieber, als andere zu graben", () => {
    expect(load({ ...full, caveVersion: CAVE_VERSION + 1 })).toEqual({ problem: "newer" });
    expect(load({ ...full, caveVersion: 0 })).toEqual({ problem: "damaged" });
  });

  it("schreibt neuen Welten die Fassung ihrer Höhlen ein und ändert alten nichts daran", () => {
    expect(testGame(content).state().caveVersion).toBe(CAVE_VERSION);
    expect(loaded(full).caveVersion).toBeUndefined();
  });

  it("lehnt eine unsinnige Version ab", () => {
    for (const version of [0, 1.5, "1", undefined]) expect(load(full, content, { version })).toEqual({ problem: "damaged" });
  });

  it("lehnt einen Stand von einer anderen Karte ab", () => {
    expect(load({ ...full, mapId: "woanders" })).toEqual({ problem: "damaged" });
  });

  it("lehnt ab, was allein nicht vorkommt: keine oder mehrere Figuren", () => {
    const [player] = full.players;
    expect(load({ ...full, players: [] })).toEqual({ problem: "damaged" });
    expect(load({ ...full, players: [player, { ...player, id: "b" }] })).toEqual({ problem: "damaged" });
  });

  // Jedes Feld einzeln verderben, damit keine Prüfung vergessen wird.
  const places = (value: unknown, path: readonly (string | number)[] = []): (readonly (string | number)[])[] =>
    value !== null && typeof value === "object"
      ? [path, ...Object.entries(value).flatMap(([key, entry]) => places(entry, [...path, Array.isArray(value) ? Number(key) : key]))]
      : [path];
  const spoil = (value: unknown, [key, ...rest]: readonly (string | number)[], wrong: unknown): unknown => {
    if (key === undefined) return wrong;
    if (Array.isArray(value)) return value.map((entry: unknown, i) => (i === key ? spoil(entry, rest, wrong) : entry));
    const fields = value as Record<string, unknown>;
    return { ...fields, [key]: spoil(fields[key], rest, wrong) };
  };
  it.each(places(fullToday).map((path) => [path.join(".") || "alles", path] as const))("lehnt ab, wenn %s verdorben ist", (_, path) => {
    // Kein Feld im Zustand ist eine Liste mit einem Wahrheitswert.
    expect(load(spoil(fullToday, path, [true]))).toEqual({ problem: "damaged" });
  });

  it("nimmt an, was mit F27 bis F29 dazukommt", () => {
    const { players, drops, placed, progress } = loaded(fullPlanned);
    expect(players).toEqual([{ ...smith, inventory: { ...smith.inventory, slots: smith.inventory.slots.slice(0, 1) } }]);
    expect({ drops, placed, progress }).toMatchObject({ drops: fullPlanned.drops, placed: fullPlanned.placed, progress: fullPlanned.progress });
  });

  const added = places(fullPlanned).filter((path) => /inventory|bag|handiwork|skill|drops|placed\.3|learned/.test(path.join(".")));
  it.each(added.map((path) => [path.join("."), path] as const))("lehnt auch davon ab, was verdorben ist: %s", (_, path) => {
    expect(load(spoil(fullPlanned, path, [true]))).toEqual({ problem: "damaged" });
  });

  it.each([
    { kind: "recipe", recipe: "fitting" },
    { kind: "refine", item: "hook", at: { at: "storage", storage: "lager-1", slot: 3 } },
    { kind: "refine", item: "hook", at: { at: "worn", slot: "light" } },
  ])("lädt mitten in jeder Handarbeit, aber keiner verdorbenen: $kind", (work) => {
    const during = (change: object) => ({ ...fullPlanned, players: [{ ...smith, handiwork: { ...smith.handiwork, work: { ...work, ...change } } }] });
    expect(loaded(during({})).players[0]?.handiwork?.work).toEqual(work);
    for (const field of Object.keys(work)) expect(load(during({ [field]: [true] }))).toEqual({ problem: "damaged" });
  });

  it("lehnt Zahlen ab, mit denen sich nicht rechnen lässt", () => {
    const spoiled = (path: readonly (string | number)[], wrong: unknown) => load(spoil(full, path, wrong));
    expect(spoiled(["tick"], 1.5)).toEqual({ problem: "damaged" });
    expect(spoiled(["tick"], -1)).toEqual({ problem: "damaged" });
    expect(spoiled(["clock", "minuteOfDay"], 1440)).toEqual({ problem: "damaged" });
    expect(spoiled(["players", 0, "inventory", "counts", "chalk"], -2)).toEqual({ problem: "damaged" });
    expect(readSave(writeSave(full, SAVED_AT).replace('"surfaceY":3.25', '"surfaceY":1e999'), content)).toEqual({ problem: "damaged" });
  });
});

describe("Spielstand in einer gewachsenen Welt", () => {
  const west = testMap(["....", "....", "....", "....", "####"], { x: 1, y: 3 });
  const grown = { ...content, map: joinSections([map, { ...west, id: "west", objects: [], x: -4 }], 30) };

  it("bleibt Feld für Feld derselbe, wenn links und oben etwas dazukommt", () => {
    expect(loaded(fullToday, grown)).toEqual(loaded(fullToday));
    expect(testGame(grown).world().tileAt(3, 3)).toBe("rock");
  });

  it("behält auch, was jemand links von 0 und über 0 gebaut hat", () => {
    const tileChanges = [{ x: -4, y: 4, tile: null, day: 1 }, { x: 2, y: -7, tile: "ladder", day: 1 }];
    const position = { x: -2.5, y: 4 };
    const state = loaded({ ...full, tileChanges, players: [{ ...diver, position }] }, grown);
    expect(state.tileChanges).toEqual(tileChanges);
    expect(state.players[0]?.position).toEqual(position);
  });
});

describe("Leeres Becken im Spielstand", () => {
  const basin = testContent(testMap([".......", ".......", ".#...#.", ".#...#.", ".#...#.", ".#####.", "......."], { x: 0, y: 0 }));
  const cells = [2, 3, 4].flatMap((y) => [2, 3, 4].map((x) => ({ x, y })));
  const wall = { x: 5, y: 4 };
  const block = { x: 3, y: 4 };

  it("füllt der Regen wieder ganz, auch wenn beim Laden gerade etwas darin gebaut war", () => {
    const g = testGame(basin);
    const change = (state: GameState, apply: (step: Step) => void) => {
      const step: Step = { content: basin, worldOf: g.simulation.worldOf, events: [], state };
      apply(step);
      return step.state;
    };
    const set = (state: GameState, at: { x: number; y: number }, tile: string | null) => change(state, (step) => changeTiles(step, [{ ...at, tile }]));
    const players = g.state().players.map((player) => ({ ...player, id: "solo" }));
    const filled = { ...g.state(), players, water: { surfaceY: 6, lowering: null, pools: [{ surfaceY: 2, cells }] } };
    const built = set(set(filled, wall, null), block, "chalk");
    expect(built.water.pools).toEqual([]);

    const again = loaded(JSON.parse(JSON.stringify(built)), basin);
    const after = change(set(set(again, block, null), wall, "chalk"), fillWithRain);
    expect(after.water.pools).toEqual([{ surfaceY: 2, cells }]);
  });
});

describe("Spielstand nach einem Update der Inhalte", () => {
  const withRows = (rows: readonly string[]): GameContent => ({ ...content, map: { ...map, rows } satisfies MapFile });

  it("stellt eine Figur, die jetzt im Fels stecken würde, zurück in den Hafen", () => {
    const state = loaded(full, withRows(["........", "........", "......#.", "...##.#.", "########"]));
    expect(state.players[0]).toMatchObject({ position: { x: 1.5, y: 4 }, velocity: { x: 0, y: 0 }, inventory: { counts: full.players[0]?.inventory.counts } });
  });

  it("wer dabei mitten im Gespräch war, läuft vom Hafen nicht allein los", () => {
    const talking = { ...full, players: [{ ...full.players[0], talk: { with: "veit", standX: 5.5 } }] };
    expect(loaded(talking).players[0]?.talk).toEqual({ with: "veit", standX: 5.5 });
    expect(loaded(talking, withRows(["........", "........", "......#.", "...##.#.", "########"])).players[0]?.talk).toBeNull();
  });

  it("wer dabei versetzt wird, hat auch das Gespräch hinter sich, ein Funkgespräch läuft weiter", () => {
    const narrow = withRows(["........", "........", "......#.", "...##.#.", "########"]);
    const talking = { ...full, players: [{ ...full.players[0], talk: { with: "veit", standX: 5.5 } }] };
    expect(full.dialogs).toHaveLength(1);
    expect(loaded(talking).dialogs).toEqual(full.dialogs);
    expect(loaded(talking, narrow).dialogs).toEqual([]);
    expect(loaded(full, narrow).dialogs).toEqual(full.dialogs);
  });

  it("lässt eine Figur stehen, die nur an einer Wand lehnt", () => {
    const leaning = { ...full, players: [{ ...full.players[0], position: { x: 7.6, y: 4 } }] };
    expect(loaded(leaning).players[0]?.position).toEqual({ x: 7.6, y: 4 });
  });

  it("vergisst Gegenstände, die es nicht mehr gibt", () => {
    const state = loaded(full, { ...content, items: content.items.filter(({ id }) => id !== "chalk" && id !== "ladder") });
    expect(state.players[0]).toMatchObject({ inventory: { counts: { bottle: 1 } }, selectedPlaceable: null });
  });

  it("räumt die Schnellleiste auf: Unbekanntes, Doppeltes und Material fallen weg, es bleiben genau sechs Plätze", () => {
    const withBar = (places: readonly (string | null)[]) => loaded({ ...full, players: [{ ...full.players[0], hotbar: { places, isArranged: true } }] }).players[0]?.hotbar;
    expect(withBar(["weg", "ladder", "ladder", "chalk"])).toEqual({ places: [null, "ladder", null, null, null, null], isArranged: true });
    expect(withBar([null, null, null, null, null, null, "ladder"])?.places).toEqual([null, null, null, null, null, null]);
  });

  it("nimmt einen Stand ohne Kleidung an, die Lufttasche steckt dort gleich am Platz für Luft", () => {
    const old = loaded({ ...full, players: [{ ...full.players[0], inventory: { counts: { bottle: 1 } } }] }).players[0]!;
    expect(old.worn).toEqual({ air: "bottle" });
    expect(wornAt(content, old, "air")?.id).toBe("bottle");
  });

  it("behält, was man trägt und abgelegt hat, und vergisst Unbekanntes und Falsches", () => {
    const withWorn = (worn: unknown) => loaded({ ...full, players: [{ ...full.players[0], inventory: { counts: { bottle: 1, tank: 1 } }, worn }] }).players[0]?.worn;
    expect(withWorn({ air: "bottle", feet: null, head: "weg", chest: "tank", tail: null })).toEqual({ air: "bottle" });
    expect([withWorn({}), withWorn({ air: null })]).toEqual([{ air: "tank" }, {}]);
    expect(load({ ...full, players: [{ ...full.players[0], worn: { air: 3 } }] })).toHaveProperty("problem");
  });

  it("vergisst Kacheln, die es nicht mehr gibt oder die außerhalb der Karte liegen", () => {
    const outside = { ...full, tileChanges: [...full.tileChanges, { x: 8, y: 0, tile: "rock" }, { x: 0, y: -1, tile: null }] };
    expect(loaded(outside).tileChanges).toEqual(full.tileChanges);
    const withoutChalk = { ...content, tiles: content.tiles.filter(({ id }) => id !== "chalk"), map: { ...map, legend: { "#": "rock" } } };
    expect(loaded(full, withoutChalk).tileChanges).toEqual([{ x: 4, y: 3, tile: null }]);
  });

  it("verliert kein Bündel, auch wenn sein Platz jetzt Fels ist oder außerhalb liegt", () => {
    const at = (x: number, y: number) => ({ ...fullToday.bundles[0], position: { x, y } });
    const positions = loaded({ ...fullToday, bundles: [at(6.5, 3), at(3.5, 4), at(99.5, 4), at(2.5, -7)] }).bundles?.map(({ position }) => position);
    const harbor = { x: 1.5, y: 4 };
    expect(positions).toEqual([{ x: 6.5, y: 3 }, harbor, harbor, harbor]);
  });

  it("vergisst in Bündeln und Funden, was es nicht mehr gibt", () => {
    const without = (...gone: string[]) => loaded(fullToday, { ...content, items: content.items.filter(({ id }) => !gone.includes(id)) });
    expect(without("ore").bundles).toMatchObject([{ items: [{ item: "chalk", count: 2 }] }]);
    expect(without("ore", "chalk").bundles).toEqual([]);
    expect(without("chalk").players[0]?.gathered).toEqual({ counts: {} });
  });

  it("behält Wesen, Aufgestelltes und den Inhalt von Lagern, auch wenn ihr Platz jetzt Fels ist", () => {
    const rock = withRows(["........", "........", ".....#..", "..###...", "########"]);
    const state = loaded({ ...fullToday, actors: fullToday.actors.map((other) => ({ ...other, position: { x: 5.5, y: 3 } })) }, rock);
    // Wer eine Heimat hat, wartet dort. Alle anderen stehen am Hafen, ebenso das Aufgestellte.
    expect(state.actors?.map(({ position }) => position)).toEqual([{ x: 5.5, y: 2 }, { x: 1.5, y: 4 }]);
    expect(state.placed).toMatchObject([{ x: 0, y: 3 }, { x: 1, y: 3, inventory: { counts: { ore: 5 } } }, { x: 1, y: 3, kind: "restPlace" }]);
    const withoutOre = loaded(fullToday, { ...content, items: content.items.filter(({ id }) => id !== "ore") });
    expect(withoutOre.placed?.[1]).toMatchObject({ inventory: { counts: {} } });
  });

  it("lässt kein Restwasser im Fels zurück", () => {
    const pools = [{ surfaceY: 2, cells: [{ x: 2, y: 2 }, { x: 3, y: 3 }, { x: 99, y: 2 }] }, { surfaceY: 3, cells: [{ x: 3, y: 3 }] }];
    expect(loaded({ ...full, water: { ...full.water, pools } }).water.pools).toEqual([{ surfaceY: 2, cells: [{ x: 2, y: 2 }] }]);
    const { water } = loaded({ ...full, water: { ...full.water, spills: [{ cells: [{ x: 3, y: 3 }], secondsLeft: 1 }], drained: [{ surfaceY: 2, day: 1, cells: [{ x: 2, y: 2 }, { x: 99, y: 2 }] }] } });
    expect(water.spills).toEqual([]);
    expect(water.drained).toEqual([{ surfaceY: 2, day: 1, cells: [{ x: 2, y: 2 }] }]);
  });

  it("beendet Gespräche und Funksprüche, deren Text fehlt, damit niemand darin hängen bleibt", () => {
    const state = loaded(full, { ...content, texts: { ...content.texts, dialogs: [], messages: [] } });
    expect(state.dialogs).toEqual([]);
    expect(state.progress.pendingMessages).toEqual([]);
    const renamed = { ...full, dialogs: [{ ...full.dialogs[0], node: "weg" }] };
    expect(loaded(renamed).dialogs).toEqual([]);
  });

  it("beginnt eine Quest von vorn, wenn es ihren Schritt nicht mehr gibt, und vergisst gestrichene", () => {
    const quests = [{ quest: "suche", status: "active", step: "gestrichen" }, { quest: "weg", status: "active", step: "x" }];
    expect(loaded({ ...full, progress: { ...full.progress, quests } }).progress.quests).toEqual([
      { quest: "suche", status: "active", step: "erst" },
    ]);
    const done = [{ quest: "suche", status: "done", step: null }];
    expect(loaded({ ...full, progress: { ...full.progress, quests: done } }).progress.quests).toEqual(done);
  });
});
