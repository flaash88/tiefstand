import { describe, expect, it } from "vitest";
import type { EncounterState, GameContent, StrandedObject } from "../contracts";
import { giftsOf } from "./gifts";
import { fightContent, testCombat, testSpecies } from "./testCombat";
import { testGame } from "./testGame";

const HALL = [".".repeat(60), ".".repeat(60), ".".repeat(60), ".".repeat(60), "#".repeat(60)];
const spot = (change: Partial<StrandedObject> = {}): StrandedObject => ({ id: "bucht", kind: "stranded", species: "crab", x: 40, y: 3, ...change });
const contentOf = (object = spot(), rows = HALL): GameContent => {
  const content = fightContent(rows, { x: 10, y: 3 }, [object]);
  return {
    ...content,
    items: [...content.items, { id: "shard", kind: "material" }],
    species: testSpecies.map((def) => ({ ...def, bonus: [{ item: "shard", count: 1 }] })),
  };
};
const rescued: EncounterState = { spawn: "bucht", outcome: "rescued", day: 1 };

function game(encounter: EncounterState = rescued, content = contentOf(), ids: readonly string[] = ["a"]) {
  const g = testGame(content, ids);
  g.patch({ actors: [], progress: { ...g.state().progress, encounters: [encounter] } });
  return {
    ...g,
    onDay: (day: number) => g.patch({ clock: { day, minuteOfDay: 600 } }),
    gifts: () => giftsOf(content, g.state(), g.world()),
    goTo: (x: number, id = "a") => g.patchPlayer(id, { position: { x, y: 4 } }),
    encounter: () => g.state().progress.encounters?.[0],
  };
}

describe("Geschenk an geretteten Stellen", () => {
  it("liegt nach drei Tagen dort, nicht früher", () => {
    const g = game();
    g.onDay(testCombat.returnDays);
    expect(g.gifts()).toEqual([]);
    g.onDay(1 + testCombat.returnDays);
    expect(g.gifts()).toEqual([{ spawn: "bucht", item: "claw", count: 1, position: { x: 40.5, y: 4 } }]);
  });

  it("wer hingeht, hat es, und das nächste kommt erst drei Tage nach dem Abholen", () => {
    const g = game();
    g.onDay(9);
    g.step();
    expect(g.counts().claw).toBeUndefined();
    g.goTo(40.2);
    g.step();
    expect(g.counts().claw).toBe(1);
    expect(g.heard("itemCollected")).toEqual([{ player: "a", item: "claw", count: 1, source: "gift", at: { x: 40.5, y: 4 } }]);
    g.run(1);
    g.onDay(11);
    g.run(1);
    expect(g.counts().claw).toBe(1);
    g.onDay(12);
    g.step();
    // Es wechselt ab, so fehlt auch dem nichts, der nur rettet.
    expect(g.counts()).toEqual({ claw: 1, shard: 1 });
    expect(g.encounter()).toMatchObject({ outcome: "rescued", day: 1, gifts: { count: 2, day: 12 } });
  });

  it("sammelt sich nicht an, wenn lange niemand kommt", () => {
    const g = game();
    g.onDay(40);
    g.goTo(40.5);
    g.run(1);
    expect(g.counts()).toEqual({ claw: 1 });
  });

  it("holt es einer, haben es alle, die mitspielen", () => {
    const g = game(rescued, contentOf(), ["a", "b"]);
    g.onDay(4);
    g.goTo(40.5, "b");
    g.step();
    expect([g.counts("a").claw, g.counts("b").claw]).toEqual([1, 1]);
  });

  it("wer besiegt wurde, bringt nichts, und wer ohnmächtig ist, hebt nichts auf", () => {
    const beaten = game({ ...rescued, outcome: "defeated" });
    beaten.onDay(9);
    expect(beaten.gifts()).toEqual([]);
    const fainted = game();
    fainted.onDay(9);
    fainted.patchPlayer("a", { position: { x: 40.5, y: 4 }, blackout: { cause: "health", elapsedSeconds: 0, durationSeconds: 5 } });
    fainted.step();
    expect(fainted.counts()).toEqual({});
  });

  it("was von der Decke kam, legt es auf den Boden darunter, und Gebautes hebt es an", () => {
    const g = game(rescued, contentOf(spot({ species: "star", y: 0 })));
    g.onDay(9);
    expect(g.gifts()).toMatchObject([{ position: { x: 40.5, y: 4 } }]);
    g.patch({ tileChanges: [{ x: 40, y: 3, tile: "rock" }] });
    expect(g.gifts()).toMatchObject([{ position: { x: 40.5, y: 3 } }]);
    const low = game(rescued, contentOf(spot()));
    low.onDay(9);
    low.patch({ tileChanges: [{ x: 40, y: 3, tile: "rock" }] });
    expect(low.gifts()).toMatchObject([{ position: { x: 40.5, y: 3 } }]);
  });
});
