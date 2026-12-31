import { describe, expect, it } from "vitest";
import type { GameContent, InputFrame, PlacedState, SleepTuning } from "../contracts";
import { readSave, writeSave } from "./saves";
import { SOLO_PLAYER } from "./soloSession";
import { fight, fightContent, stranded, testSpecies } from "./testCombat";

const HALL = [".".repeat(40), ".".repeat(40), ".".repeat(40), ".".repeat(40), "#".repeat(40)];
const BED = { id: "bett", kind: "bed", x: 10, y: 3 } as const;
const CAMP: PlacedState = { id: "camp-1", item: "camp", kind: "restPlace", x: 30, y: 3, isUpgraded: false };
const sleep: SleepTuning = { morning: 360, evening: 1110, dutyEnds: 1200, fallAsleepSeconds: 2 };

const content = (extra: Partial<GameContent> = {}): GameContent => {
  const base = fightContent(HALL, { x: 10, y: 3 }, [BED]);
  return {
    ...base,
    items: [...base.items, { id: "camp", kind: "fixture", sets: "restPlace" }],
    species: testSpecies.map((def) => ({ ...def, sight: 8 })),
    tuning: { ...base.tuning, time: { ...base.tuning.time, sleep } },
    ...extra,
  };
};

const E: Partial<InputFrame> = { interact: true };
const night = (minuteOfDay: number, ids: readonly string[] = ["a"], extra: Partial<GameContent> = {}) => {
  const g = fight([], content(extra), ids);
  g.patch({ clock: { day: 3, minuteOfDay }, placed: [CAMP] });
  for (const id of ids) hurt(g, id, 20);
  return g;
};
type Game = ReturnType<typeof fight>;
const hurt = (g: Game, id: string, health: number) => g.patchPlayer(id, { fighter: { ...g.fighter(id), health } });
const toCamp = (g: Game, id = "a") => g.patchPlayer(id, { position: { x: 30.5, y: 4 } });

describe("Schlafen im Bett", () => {
  it("bringt die Nacht hinter sich und heilt ganz", () => {
    const g = night(1300);
    expect(g.focus().sleepsUntil).toBe("morning");
    g.press("a", E);
    expect(g.player().sleep).toMatchObject({ in: "bett", isBed: true });
    g.run(1);
    expect(g.state().clock.day).toBe(3);
    g.run(1.1);
    expect(g.heard("timeSlept")).toEqual([{ from: { day: 3, minuteOfDay: expect.closeTo(1304.8, 0) }, to: { day: 4, minuteOfDay: 360 } }]);
    expect(g.state().clock).toMatchObject({ day: 4, minuteOfDay: expect.closeTo(360, 0) });
    expect(g.player().sleep).toBeNull();
    expect(g.fighter().health).toBe(100);
  });

  it("bietet im Liegen nichts an, E heißt dann aufstehen", () => {
    const g = night(1300);
    expect(g.focus().nearbyObject).toBe("bett");
    g.press("a", E);
    expect(g.focus()).toMatchObject({ nearbyObject: null, aimedObject: null });
    expect(g.focus().sleepsUntil ?? null).toBeNull();
  });

  it("weckt am Tag kurz vor dem Pegeldienst", () => {
    const g = night(600);
    expect(g.focus().sleepsUntil).toBe("evening");
    g.press("a", E);
    g.run(2.1);
    expect(g.state().clock).toMatchObject({ day: 3, minuteOfDay: expect.closeTo(1110, 0) });
  });

  it("verschläft den Pegeldienst nie: Da liegt man nur und ruht", () => {
    const g = night(1120);
    expect(g.focus().sleepsUntil).toBeNull();
    g.press("a", E);
    g.run(4);
    expect(g.heard("timeSlept")).toEqual([]);
    expect(g.player().sleep).toBeTruthy();
    expect(g.fighter().health).toBeGreaterThan(80);
    g.patch({ clock: { day: 3, minuteOfDay: 1199.9 } });
    g.run(2.2);
    expect(g.state().clock.day).toBe(4);
  });

  it("lässt im Liegen noch wählen, bis wann", () => {
    const g = night(600);
    g.press("a", E);
    g.command("a", { type: "sleep", until: "morning" });
    g.run(2);
    expect(g.state().clock).toMatchObject({ day: 4, minuteOfDay: expect.closeTo(360, 0) });
    expect(g.rejections()).toEqual([]);
  });

  it("geht auch gleich mit Wahl, bis zum nächsten Abend", () => {
    const g = night(1300);
    g.command("a", { type: "sleep", until: "evening" });
    g.run(2.1);
    expect(g.state().clock).toMatchObject({ day: 4, minuteOfDay: expect.closeTo(1110, 0) });
  });

  it.each([["ein Schritt", { moveX: 1 }], ["ein Sprung", { jump: true }], ["noch einmal E", E]] as const)("%s, und man ist wieder auf", (_, input) => {
    const g = night(1300);
    g.press("a", E);
    g.run(0.5);
    g.press("a", input);
    expect(g.player().sleep).toBeNull();
    g.run(3);
    expect(g.heard("timeSlept")).toEqual([]);
  });

  it("geht nicht, solange einen jemand verfolgt", () => {
    const g = night(1300);
    g.patch({ actors: [stranded("crab", 14.5, 4)] });
    g.run(0.5);
    expect(g.focus().isThreatened).toBe(true);
    g.press("a", E);
    expect(g.player().sleep ?? null).toBeNull();
    g.command("a", { type: "sleep", until: "morning" });
    expect(g.rejections()).toEqual(["notReady"]);
  });

  it("geht nicht, während das Meer sinkt", () => {
    const g = night(1300);
    g.patch({ water: { ...g.state().water, surfaceY: 20, lowering: { sluice: "s", fromY: 20, toY: 30, elapsedSeconds: 0, durationSeconds: 20 } } });
    g.command("a", { type: "sleep", until: "morning" });
    expect(g.rejections()).toEqual(["notReady"]);
  });

  it("geht nicht, solange man an der Hangklemme hängt", () => {
    const g = night(1300);
    g.patchPlayer("a", { rope: { gadget: "clamp", at: { x: 10, y: 4 }, to: { x: 10.5, y: 8 } } });
    g.command("a", { type: "sleep", until: "morning" });
    expect(g.rejections()).toEqual(["notReady"]);
  });

  it("braucht ein Bett in der Nähe", () => {
    const g = night(1300);
    g.patchPlayer("a", { position: { x: 20.5, y: 4 } });
    g.command("a", { type: "sleep", until: "morning" });
    expect(g.rejections()).toEqual(["wrongPlace"]);
  });

  it("ohne Schlafzeiten in den Inhalten kann niemand schlafen", () => {
    const { tuning } = fightContent(HALL, { x: 10, y: 3 });
    const g = night(1300, ["a"], { tuning });
    g.press("a", E);
    g.run(3);
    expect(g.player().sleep ?? null).toBeNull();
    expect(g.focus().sleepsUntil).toBeNull();
  });
});

describe("Was in der Nacht geschieht", () => {
  it("lässt nachwachsen, was so weit ist", () => {
    const base = content();
    const tiles = base.tiles.map((tile) => (tile.id === "rock" ? { ...tile, regrowDays: 1 } : tile));
    const g = night(1300, ["a"], { tiles });
    g.patch({ tileChanges: [{ x: 25, y: 4, tile: null, day: 3 }] });
    g.press("a", E);
    g.run(2.1);
    expect(g.world().tileAt(25, 4)).toBe("rock");
  });

  it("schlägt verschlafene Stunden nicht nach, nur die, zu der man aufwacht", () => {
    const g = night(1300);
    g.press("a", E);
    g.run(2.1);
    expect(g.heard("hourStruck")).toEqual([{ day: 4, hour: 6 }]);
  });
});

describe("Dösen am Rastplatz", () => {
  it("setzt sich beim ersten E hin und döst beim zweiten bis zum Morgen, das heilt zur Hälfte", () => {
    const g = night(1300);
    toCamp(g);
    g.press("a", E);
    expect(g.player().sleep ?? null).toBeNull();
    expect(g.focus().sleepsUntil).toBe("morning");
    g.press("a", E);
    expect(g.player()).toMatchObject({ resting: "camp-1", sleep: { in: "camp-1", isBed: false } });
    hurt(g, "a", 0.5);
    g.runUntil(() => g.heard("timeSlept").length > 0);
    expect(g.state().clock.day).toBe(4);
  });

  it("heilt mit dem Sprung um die Hälfte", () => {
    const calm = content();
    const combat = calm.tuning.combat && { ...calm.tuning.combat, restHealPerSecond: 0 };
    const g = night(1300, ["a"], { tuning: { ...calm.tuning, ...(combat && { combat }) } });
    toCamp(g);
    g.command("a", { type: "sleep", until: "morning" });
    g.run(2.1);
    expect(g.fighter().health).toBe(70);
  });

  it("döst am Tag nicht aus Versehen über 19 Uhr hinweg", () => {
    const g = night(700);
    toCamp(g);
    g.press("a", E);
    expect(g.focus().sleepsUntil).toBeNull();
    g.press("a", E);
    g.run(3);
    expect(g.heard("timeSlept")).toEqual([]);
    expect(g.player().resting).toBe("camp-1");
  });

  it("bis zum Abend geht nur im Bett", () => {
    const g = night(700);
    toCamp(g);
    g.command("a", { type: "sleep", until: "evening" });
    expect(g.rejections()).toEqual(["wrongPlace"]);
  });
});

describe("Zu zweit", () => {
  it("springt die Zeit erst, wenn beide liegen", () => {
    const g = night(1300, ["a", "b"]);
    g.press("a", E);
    g.run(3);
    expect(g.heard("timeSlept")).toEqual([]);
    expect(g.fighter("a").health).toBeGreaterThan(70);
    expect(g.fighter("b").health).toBe(20);
    toCamp(g, "b");
    g.command("b", { type: "sleep", until: "morning" });
    g.run(2.1);
    expect(g.heard("timeSlept")).toHaveLength(1);
    expect([g.player("a").sleep, g.player("b").sleep]).toEqual([null, null]);
  });

  it("wartet nicht auf jemanden, der ausgestiegen ist", () => {
    const g = night(1300, ["a", "b"]);
    g.patchPlayer("b", { presence: "gone" });
    g.press("a", E);
    g.run(2.1);
    expect(g.heard("timeSlept")).toHaveLength(1);
  });

  it("nimmt die frühere Zeit, wenn sich die beiden nicht einig sind", () => {
    const g = night(600, ["a", "b"]);
    g.command("a", { type: "sleep", until: "morning" });
    g.command("b", { type: "sleep", until: "evening" });
    g.run(2.1);
    expect(g.state().clock).toMatchObject({ day: 3, minuteOfDay: expect.closeTo(1110, 0) });
  });
});

it("übersteht Speichern und Laden mitten im Einschlafen", () => {
  const g = night(1300, [SOLO_PLAYER]);
  g.press(SOLO_PLAYER, E);
  const loaded = readSave(writeSave(g.state(), ""), content());
  expect("state" in loaded && loaded.state.players[0]?.sleep).toEqual(g.player(SOLO_PLAYER).sleep);
});
