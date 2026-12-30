import type { BossDef, BossObject, BossState, GameContent, MapObject, StrandedState } from "../contracts";
import { fight, fightingItems, testCombat } from "./testCombat";
import { testContent, testItems, testMap, testTiles, testTuning } from "./testContent";

/** Eigene, runde Zahlen. Die echten stehen in content/bosse.json. */
export const testBoss: BossDef = {
  id: "shellback",
  behavior: "limeback",
  wakesWithin: 9,
  wakeSeconds: 1,
  openAfterAttacks: 3,
  openSeconds: 3,
  restSeconds: 5,
  sharedHealthFactor: 1.6,
  attacks: {
    sweep: { damage: 18, announceSeconds: 0.8, attackSeconds: 0.3, recoverSeconds: 0.5, knockback: 6, from: 0, to: 8, height: 1.5 },
    hammer: { damage: 35, announceSeconds: 1, attackSeconds: 0.2, recoverSeconds: 0.6, knockback: 8, breaksGuard: true, from: 4, to: 7, height: 5, rocks: 3 },
    roll: { damage: 18, announceSeconds: 1, attackSeconds: 6, recoverSeconds: 0.5, knockback: 10, from: -1.5, to: 1.5, height: 4, speed: 12 },
    pinch: { damage: 18, announceSeconds: 0.7, attackSeconds: 0.2, recoverSeconds: 0.4, knockback: 5, from: 0, to: 2.5, height: 1.5 },
  },
  sections: [
    { health: 120, width: 8, height: 6, speed: 3, crustHits: 3, softHeight: 2.5, shoves: true, pattern: ["sweep", "hammer"], pauseSeconds: 0.6 },
    { health: 140, width: 6, height: 5, speed: 3, crustHits: 3, isClosed: true, bumps: 3, dazedSeconds: 3.5, shoves: true, pattern: ["roll"], pauseSeconds: 0.6 },
    { health: 140, width: 2, height: 1.5, speed: 6, wetSpeedFactor: 0.25, pattern: ["pinch"], pauseSeconds: 1 },
  ],
  rocks: { damage: 18, fallSeconds: 1, width: 1.2, spread: 4 },
  fates: {
    decision: "shellback",
    slay: { option: "slain", effects: [{ do: "giveItems", item: "plate", count: 1 }] },
    release: { option: "released", effects: [{ do: "giveItems", item: "old-claw", count: 1 }], needs: { tile: "plank", count: 6 }, walkSpeed: 2 },
  },
};

export const WIDTH = 70;
/** Füße auf dem Boden der Arena. */
export const FLOOR = 11;
const line = (inside: string) => inside.padEnd(WIDTH, ".");

/**
 * Links ein Vorplatz mit dem Rückkehrpunkt, ab x = 10 die Arena. Darin links über dem Boden ein Becken hinter losen Steinen, dann der ebene Boden von
 * 16 bis 60 mit fünf Säulen.
 */
const ROWS = [
  "#".repeat(WIDTH),
  ...Array.from({ length: 7 }, () => line("")),
  line("..........#...s"),
  line("..........#...s"),
  line("..........#####"),
  "#".repeat(WIDTH),
];

export const bossSpot: BossObject = {
  id: "boss-1",
  kind: "boss",
  boss: "shellback",
  x: 38,
  y: FLOOR - 1,
  arena: { x: 10, y: 1, width: 52, height: 10 },
  floor: { from: 16, to: 60 },
  outside: { x: 7, y: FLOOR - 1 },
  pillars: [22, 27, 32, 48, 54],
  basin: { x: 11, y: 8, width: 3, height: 2 },
  building: { x: 40, y: 5, width: 18, height: 6 },
  homeX: 58,
  grazing: [{ x: 20, y: FLOOR - 1 }, { x: 30, y: FLOOR - 1 }, { x: 45, y: FLOOR - 1 }],
};

export const bossContent = (surfaceY?: number, objects: readonly MapObject[] = [], def: BossDef = testBoss): GameContent => {
  const map = testMap(ROWS, { x: 3, y: FLOOR - 1 }, surfaceY, [bossSpot, ...objects]);
  const { arena } = bossSpot;
  return testContent(
    { ...map, legend: { ...map.legend, s: "loose" }, zones: [{ id: "arena", kind: "work", ...arena, tiles: ["plank", "ladder", "loose"] }] },
    {
      tiles: [...testTiles, { id: "loose", solid: true, climbable: false, mining: { power: 0, seconds: 0.2, drops: [] } }],
      items: [...testItems, ...fightingItems, { id: "plate", kind: "material" }, { id: "old-claw", kind: "material" }],
      bosses: [def],
      decisions: [{ id: "shellback", options: ["slain", "released"] }],
      tuning: { ...testTuning, combat: testCombat },
    },
  );
};

/** Die Figuren stehen vor der Arena, der Boss liegt schon da. */
export function bossFight(options: { readonly ids?: readonly string[]; readonly def?: BossDef; readonly actors?: readonly StrandedState[] } = {}) {
  const content = bossContent(undefined, [], options.def);
  const f = fight(options.actors, content, options.ids);
  const boss = (): BossState => {
    const found = f.state().bosses?.[0];
    if (!found) throw new Error("Kein Boss");
    return found;
  };
  const setBoss = (change: Partial<BossState>) => f.patch({ bosses: [{ ...boss(), ...change }] });
  const stand = (x: number, id = "a", y = FLOOR) => f.patchPlayer(id, { position: { x, y }, velocity: { x: 0, y: 0 } });
  return {
    ...f,
    content,
    boss,
    setBoss,
    stand,
    /** Kämpft in diesem Abschnitt weiter, als hätte er gerade nichts vor. */
    enter(section: number, change: Partial<BossState> = {}) {
      const def = (options.def ?? testBoss).sections[section];
      if (!def) throw new Error("Abschnitt fehlt");
      setBoss({
        mode: "fighting",
        section,
        health: def.health,
        attacks: 0,
        bumps: 0,
        pauseSeconds: 99,
        crust: def.crustHits === undefined ? null : { hits: 0, brokenSeconds: 0 },
        action: { phase: "idle", elapsedSeconds: 0 },
        ...(section === 2 && { wreckX: 50 }),
        ...change,
      });
    },
    /** Niemand kann der Figur etwas tun, damit ein Test in Ruhe warten kann. */
    shield: (id = "a") => f.patchFighter({ graceSeconds: 999 }, id),
  };
}
