import { describe, expect, it } from "vitest";
import type { GameContent, PlacedState, StrandedState } from "../contracts";
import { fight, fightContent, stranded, testSpecies } from "./testCombat";

const HALL = [".".repeat(40), ".".repeat(40), ".".repeat(40), ".".repeat(40), "#".repeat(40)];
const harbor = { id: "hafen", kind: "harbor", x: 0, y: 0, width: 4, height: 4 } as const;
const content = (): GameContent => {
  const base = fightContent(HALL, { x: 10, y: 3 }, [harbor]);
  return { ...base, items: [...base.items, { id: "camp", kind: "fixture", sets: "restPlace" }], species: testSpecies.map((def) => ({ ...def, sight: 8 })) };
};
const camp = (x: number, change = {}): PlacedState => ({ id: "lager", kind: "restPlace", item: "camp", x, y: 3, isUpgraded: false, ...change });
const start = (actors: readonly StrandedState[] = [], ids?: readonly string[]) => fight(actors, content(), ids);

describe("Rastplatz aufstellen", () => {
  it("steht auf festem Boden, gehört allen und macht das Feld voll", () => {
    const g = start();
    g.give("a", { camp: 2 });
    g.command("a", { type: "selectPlaceable", item: "camp" });
    g.command("a", { type: "takeInHand", hand: "tool" });
    g.press("a", { build: true, aim: { x: 12.5, y: 2.5 } });
    expect(g.state().placed).toEqual([]);
    g.press("a", { build: true, aim: { x: 12.5, y: 3.5 } });
    expect(g.state().placed).toMatchObject([{ kind: "restPlace", item: "camp", x: 12, y: 3, isUpgraded: false }]);
    expect(g.counts()).toEqual({ camp: 1 });
    expect(g.heard("fixtureBuilt")).toMatchObject([{ player: "a", x: 12, y: 3 }]);
    // Wer ihn aufstellt, wacht künftig hier auf.
    expect(g.player().restPlace).toBe(g.state().placed?.[0]?.id);
    g.press("a", { build: true, aim: { x: 12.5, y: 3.5 } });
    expect(g.state().placed).toHaveLength(1);
  });
});

describe("Ausruhen", () => {
  it("heilt, bis man sich bewegt, und merkt sich den Ort", () => {
    const g = start();
    g.patch({ placed: [camp(11)] });
    g.patchFighter({ health: 20 });
    expect(g.focus().nearbyRestPlace).toBe("lager");
    g.press("a", { interact: true });
    expect(g.heard("restPlaceUsed")).toEqual([{ player: "a", restPlace: "lager" }]);
    g.run(2);
    expect(g.fighter().health).toBeGreaterThan(58);
    expect(g.fighter().health).toBeLessThan(62);
    expect(g.player()).toMatchObject({ restPlace: "lager", resting: "lager" });
    g.step({ a: { moveX: 1 } });
    const { health } = g.fighter();
    g.run(1);
    expect(g.player().resting).toBeNull();
    expect(g.fighter().health).toBe(health);
  });

  it("sichert, was man gefunden hat", () => {
    const g = start();
    g.patch({ placed: [camp(11)] });
    g.patchPlayer("a", { airSeconds: 1, gathered: { counts: { chalk: 2 } } });
    g.press("a", { interact: true });
    expect(g.player().gathered).toEqual({ counts: {} });
  });

  it("geht nicht, solange es jemand auf einen abgesehen hat", () => {
    const g = start([stranded("crab", 16, 4)]);
    g.patch({ placed: [camp(11)] });
    g.step();
    expect(g.focus()).toMatchObject({ isThreatened: true, nearbyRestPlace: null });
    g.press("a", { interact: true });
    expect(g.player().resting ?? null).toBeNull();
  });

  it("zu weit weg ist er nicht zu benutzen", () => {
    const g = start();
    g.patch({ placed: [camp(20)] });
    g.step();
    expect(g.focus()).toMatchObject({ isThreatened: false, nearbyRestPlace: null });
  });
});

describe("Aufwachen", () => {
  const faint = (g: ReturnType<typeof start>) => {
    g.patchPlayer("a", { blackout: { cause: "health", elapsedSeconds: 0, durationSeconds: 0.1 } });
    g.run(0.2);
  };
  it("am letzten Rastplatz, und im Hafen, wenn er nicht mehr steht", () => {
    const g = start();
    g.patch({ placed: [camp(25)] });
    g.patchPlayer("a", { restPlace: "lager" });
    faint(g);
    expect(g.player().position).toEqual({ x: 25.5, y: 4 });
    g.patch({ placed: [] });
    faint(g);
    expect(g.player().position).toEqual({ x: 10.5, y: 4 });
  });

  it("jeder an seinem eigenen", () => {
    const g = start([], ["a", "b"]);
    g.patch({ placed: [camp(25)] });
    g.patchPlayer("b", { restPlace: "lager" });
    faint(g);
    expect(g.player("a").position.x).toBe(10.5);
  });
});

describe("Sicherer Moment", () => {
  it("volle Luft genügt nicht, solange ein Gegner da ist", () => {
    const g = start([stranded("crab", 16, 4)]);
    g.step();
    g.patchPlayer("a", { gathered: { counts: { chalk: 2 } } });
    g.run(0.1);
    expect(g.player().gathered).toEqual({ counts: { chalk: 2 } });
    g.patch({ actors: [] });
    g.run(0.1);
    expect(g.player().gathered).toEqual({ counts: {} });
  });
});

describe("Bauen im Kampf", () => {
  it("näher als drei Felder an einem Angreifenden geht nichts, und in ihn hinein nie", () => {
    const g = start([stranded("crab", 12.5, 4)]);
    g.give("a", { block: 5 });
    g.command("a", { type: "selectPlaceable", item: "block" });
    g.command("a", { type: "takeInHand", hand: "tool" });
    g.runUntil(() => g.actor()?.action.phase === "announce");
    g.step({ a: { build: true, aim: { x: 11.5, y: 3.5 } } });
    expect(g.heard("tileBuilt")).toEqual([]);
    const other = start();
    other.give("a", { block: 5 });
    other.command("a", { type: "selectPlaceable", item: "block" });
    other.command("a", { type: "takeInHand", hand: "tool" });
    other.patch({ actors: [{ ...stranded("crab", 12.5, 4), action: { phase: "down", elapsedSeconds: 0, target: null } }] });
    other.step({ a: { build: true, aim: { x: 12.5, y: 3.5 } } });
    expect(other.heard("tileBuilt")).toEqual([]);
  });
});
