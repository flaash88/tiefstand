import type { CombatTuning, GameContent, ItemDef, MapObject, SpeciesDef, StrandedState } from "../contracts";
import { testContent, testItems, testMap, testTuning } from "./testContent";
import { testGame } from "./testGame";

/** Eigene Zahlen für Tests, rund und leicht nachzurechnen. Die echten stehen in content/. */
export const testCombat: CombatTuning = {
  health: 100,
  harborHealPerSecond: 10,
  restHealPerSecond: 20,
  graceSeconds: 0.6,
  dodge: { distance: 3, seconds: 0.3, cooldownSeconds: 0.8 },
  crust: { damageFactor: 0.3, brokenSeconds: 8, wetSeconds: 15 },
  weakSpotFactor: 1.5,
  upgradeFactor: 1.25,
  steadySeconds: 4,
  downSeconds: 1,
  attackers: 3,
  returnDays: 3,
  quietRadius: { restPlace: 5, upgradedRestPlace: 15 },
  eating: { cooldownSeconds: 12, healSeconds: 6, speedFactor: 0.4 },
  difficulties: {
    gentle: { damageFactor: 0.5, airFactor: 1.5, loses: "nothing" },
    normal: { damageFactor: 1, airFactor: 1, loses: "gathered" },
    harsh: { damageFactor: 1.5, airFactor: 1, loses: "materials" },
  },
};

export const fightingItems: readonly ItemDef[] = [
  {
    id: "hook",
    kind: "weapon",
    slot: "melee",
    light: { kind: "strike", windupSeconds: 0.1, activeSeconds: 0.1, recoverSeconds: 0.2, damage: 10, reach: 3, knockback: 6 },
    heavy: { kind: "strike", windupSeconds: 0.4, activeSeconds: 0.1, recoverSeconds: 0.4, damage: 12, reach: 3, knockback: 0, pulls: true },
  },
  {
    id: "hammer",
    kind: "weapon",
    slot: "melee",
    light: { kind: "strike", windupSeconds: 0.3, activeSeconds: 0.1, recoverSeconds: 0.4, damage: 20, reach: 2, knockback: 8 },
    heavy: { kind: "strike", windupSeconds: 0.6, activeSeconds: 0.1, recoverSeconds: 0.5, damage: 30, reach: 2, knockback: 8, around: true, breaksCrust: true, knocksDown: true },
  },
  {
    id: "harpoon",
    kind: "weapon",
    slot: "ranged",
    light: { kind: "shot", windupSeconds: 0.2, damage: 18, reach: 10, knockback: 4, speed: 20, cycleSeconds: 1.4, close: { within: 2, factor: 0.5 } },
    heavy: { kind: "shot", windupSeconds: 0.5, damage: 18, reach: 10, knockback: 0, speed: 20, cycleSeconds: 1.8, close: { within: 2, factor: 0.5 }, leashSeconds: 2 },
  },
  {
    id: "oar",
    kind: "weapon",
    slot: "melee",
    light: { kind: "strike", windupSeconds: 0.1, activeSeconds: 0.1, recoverSeconds: 0.3, damage: 10, reach: 2.5, knockback: 6, wide: true },
    heavy: { kind: "strike", windupSeconds: 0.2, activeSeconds: 0.4, recoverSeconds: 0.2, damage: 18, reach: 2.5, knockback: 6, counters: { wetThrowFactor: 2 } },
  },
  { id: "bucket", kind: "gadget", use: { kind: "pour", charges: 2, windupSeconds: 0.2, recoverSeconds: 0.2, fillSeconds: 0.5, reach: 3, width: 3 } },
  { id: "soup", kind: "food", heals: 30, eatSeconds: 1.2, boost: { seconds: 300, airBonusSeconds: 10, damageFactor: 2 } },
  { id: "claw", kind: "material" },
];

const attack = { damage: 12, reach: 1.5, announceSeconds: 0.5, attackSeconds: 0.2, openSeconds: 0.7, pauseSeconds: 1.2, knockback: 5 };
/** Sie sehen niemanden und tun nichts, bis ein Test sie weckt. */
export const testSpecies: readonly SpeciesDef[] = [
  { id: "crab", behavior: "scuttle", width: 1, height: 0.8, health: 40, speed: 4, wetSpeedFactor: 0.4, sight: 0, crustHits: 1, hide: "shell", weakness: "back", attack, wetFlight: { seconds: 1, snapAfterSeconds: 0.4 }, wetAttack: { announceSeconds: 0.8 }, drops: [{ item: "claw", count: 1 }] },
  { id: "star", behavior: "cling", width: 1, height: 0.6, health: 18, speed: 1, sight: 0, hide: "soft", weakness: "down", attack, drops: [{ item: "claw", count: 1 }] },
  { id: "urchin", behavior: "roll", width: 1, height: 1, health: 100, speed: 9, wetSpeedFactor: 0.2, sight: 0, crustHits: 2, hide: "shell", weakness: "down", attack, wetAttack: { reach: 1.2, announceSeconds: 0.9, attackSeconds: 0.25, openSeconds: 1 }, drops: [{ item: "claw", count: 1 }] },
];

/** Ein Wesen, das niemandem etwas tut und in Laufrichtung der Figur schaut, also mit der Schwachstelle woanders. */
export const stranded = (species: string, x: number, y: number, change: Partial<StrandedState> = {}): StrandedState => {
  const def = testSpecies.find(({ id }) => id === species);
  if (!def) throw new Error(`Art ${species} fehlt`);
  return {
    id: `${species}-1`,
    kind: "stranded",
    species,
    position: { x, y },
    velocity: { x: 0, y: 0 },
    facing: "left",
    home: { x, y },
    health: def.health,
    wetSeconds: 0,
    crust: def.crustHits === undefined ? null : { hits: 0, brokenSeconds: 0 },
    action: { phase: "idle", elapsedSeconds: 0, target: null },
    ...change,
  };
};

export const fightContent = (rows: readonly string[], spawn: { x: number; y: number }, objects: readonly MapObject[] = [], surfaceY?: number): GameContent =>
  testContent(testMap(rows, spawn, surfaceY, objects), {
    items: [...testItems, ...fightingItems],
    species: testSpecies,
    tuning: { ...testTuning, combat: testCombat },
  });

const HALL = [".".repeat(30), ".".repeat(30), ".".repeat(30), ".".repeat(30), "#".repeat(30)];

/** Eine Halle mit ebenem Boden. Die Figur steht bei x = 10,5 und hat alles dabei, in der Hand den Haken. */
export function fight(actors: readonly StrandedState[] = [], content = fightContent(HALL, { x: 10, y: 3 }), ids: readonly string[] = ["a"]) {
  const g = testGame(content, ids);
  for (const id of ids) g.give(id, { hook: 1, hammer: 1, harpoon: 1, bucket: 1, soup: 2 });
  g.step();
  for (const id of ids) {
    for (const item of ["hook", "harpoon", "bucket"]) g.command(id, { type: "equip", item });
    g.command(id, { type: "takeInHand", hand: "melee" });
  }
  g.patch({ actors });
  const fighter = (id = "a") => {
    const { fighter: found } = g.player(id);
    if (!found) throw new Error("Die Figur kann nicht kämpfen");
    return found;
  };
  return {
    ...g,
    fighter,
    actor(id?: string) {
      const found = g.state().actors?.find((other) => id === undefined || other.id === id);
      return found?.kind === "stranded" ? found : undefined;
    },
    /** Legt ein Stück davon vor die Füße. */
    throwAway(item: string, id = "a") {
      const slot = g.player(id).inventory.slots?.findIndex((stack) => stack?.item === item) ?? -1;
      g.command(id, { type: "dropItem", from: { at: "bag", slot }, item, count: 1 });
    },
    patchFighter: (change: Partial<ReturnType<typeof fighter>>, id = "a") => g.patchPlayer(id, { fighter: { ...fighter(id), ...change } }),
    /** Kurz drücken und warten, bis alles vorbei ist. */
    tap(aim?: { x: number; y: number }) {
      g.step({ a: { mine: true, ...(aim && { aim }) } });
      g.runUntil(() => fighter().action === null, { a: { ...(aim && { aim }) } });
    },
    /** Halten, bis es schwer wird, und warten, bis alles vorbei ist. */
    hold(aim?: { x: number; y: number }) {
      g.step({ a: { mine: true, ...(aim && { aim }) } });
      g.runUntil(() => fighter().action === null, { a: { mine: true, ...(aim && { aim }) } });
      g.step();
    },
  };
}
