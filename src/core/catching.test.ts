import { describe, expect, it } from "vitest";
import type { GameContent, SpeciesAttack, StrandedState } from "../contracts";
import { spitAt } from "./spit";
import { fight, fightContent, stranded, testSpecies } from "./testCombat";

const HALL = [".".repeat(30), ".".repeat(30), ".".repeat(30), ".".repeat(30), "#".repeat(30)];

/** Alle sehen gut und greifen an. */
const awake = (change: Partial<SpeciesAttack> = {}) => {
  const content = fightContent(HALL, { x: 10, y: 3 });
  return { ...content, species: testSpecies.map((def) => ({ ...def, sight: 10, attack: { ...def.attack, ...change } })) };
};
const attacking = (species: string, x: number, change: Partial<StrandedState> = {}) =>
  stranded(species, x, 4, { action: { phase: "attack", elapsedSeconds: 0, target: "a", struck: [] }, facing: x > 10.5 ? "left" : "right", ...change });

/** Die Figur steht bei 10,5, schaut nach rechts und hat das Ruderblatt quer. Danach kommt, was `actors` tun. */
function guarding(actors: readonly StrandedState[], content: GameContent = awake(), ids?: readonly string[]) {
  const g = fight([], content, ids);
  g.give("a", { oar: 1 });
  g.command("a", { type: "equip", item: "oar" });
  g.runUntil(() => g.heard("attackSwung").length === 1, { a: { mine: true } });
  g.patch({ actors });
  return g;
}

describe("Abfangen mit dem Ruderblatt", () => {
  it("fängt einen Angriff ab und schlägt zurück", () => {
    const g = guarding([attacking("crab", 11.8)]);
    g.run(0.1);
    expect(g.heard("attackCaught")).toMatchObject([{ player: "a", weapon: "oar", by: "crab" }]);
    expect(g.heard("playerHurt")).toEqual([]);
    expect(g.player().position.x).toBeCloseTo(10.5);
    // Trockene Kruste schluckt einen Teil: 18 mal 0,3.
    expect(g.heard("strandedHit")).toMatchObject([{ player: "a", weapon: "oar", heavy: true, damage: 5, isCounter: true }]);
    expect(g.actor()?.action.phase).toBe("open");
    g.run(0.4);
    expect(g.heard("playerHurt")).toEqual([]);
    expect(g.heard("attackMissed")).toEqual([]);
    expect(g.actor()?.position.x).toBeGreaterThan(12);
  });

  it("schlägt nicht von selbst zu und geht ins Leere, wenn niemand angreift", () => {
    const g = guarding([stranded("crab", 11.8, 4)], fightContent(HALL, { x: 10, y: 3 }));
    g.run(1);
    expect(g.heard("strandedHit")).toEqual([]);
    expect(g.heard("groundStruck")).toEqual([]);
    expect(g.heard("attackMissed")).toHaveLength(1);
  });

  it("fängt nur in der kurzen Zeit ab, nicht davor und nicht danach", () => {
    const early = fight([attacking("crab", 11.8)], awake());
    early.give("a", { oar: 1 });
    early.command("a", { type: "equip", item: "oar" });
    early.step({ a: { mine: true } });
    expect(early.heard("playerHurt")).toHaveLength(1);

    const late = guarding([]);
    late.run(0.42);
    late.patch({ actors: [attacking("crab", 11.8)] });
    late.run(0.1);
    expect(late.heard("playerHurt")).toHaveLength(1);
  });

  it("fängt nur einen ab, der zweite trifft", () => {
    const g = guarding([attacking("crab", 11.8), { ...attacking("crab", 11.7), id: "crab-2" }]);
    g.run(0.1);
    expect(g.heard("attackCaught")).toHaveLength(1);
    expect(g.heard("playerHurt")).toHaveLength(1);
  });

  it("schützt nur von vorn", () => {
    const g = guarding([attacking("crab", 9.2)]);
    g.run(0.1);
    expect(g.heard("attackCaught")).toEqual([]);
    expect(g.heard("playerHurt")).toHaveLength(1);
  });

  it("wirft Nasse doppelt so weit", () => {
    const content = awake();
    const still = { ...content, species: content.species.map((def) => ({ ...def, speed: 0 })) };
    const way = (wetSeconds: number) => {
      const g = guarding([attacking("crab", 11.8, { wetSeconds })], still);
      g.run(0.6);
      return (g.actor()?.position.x ?? 0) - 11.8;
    };
    expect(way(10) / way(0)).toBeCloseTo(2, 0);
  });

  it("hält einen Rollenden auf", () => {
    const g = guarding([attacking("urchin", 12.2)]);
    g.run(0.3);
    expect(g.heard("attackCaught")).toHaveLength(1);
    expect(g.heard("playerHurt")).toEqual([]);
    expect(g.actor()?.action.phase).toBe("open");
    expect(g.heard("strandedHit")).toMatchObject([{ weakSpot: false }]);
  });

  it("fängt Spucke ab. Wer weit weg ist, bekommt keinen Gegenschlag", () => {
    const from = { x: 13, y: 2.9 };
    const g = guarding([stranded("star", 16, 1)], fightContent(HALL, { x: 10, y: 3 }));
    g.patch({ projectiles: [{ id: "spucke", kind: "spit", actor: "star-1", species: "star", position: from, velocity: spitAt(from, { x: 10.5, y: 3.1 }, 9), flown: 0 }] });
    g.runUntil(() => g.state().projectiles?.length === 0);
    expect(g.heard("attackCaught")).toMatchObject([{ by: "star" }]);
    expect(g.heard("playerHurt")).toEqual([]);
    expect(g.heard("strandedHit")).toEqual([]);
  });

  it("hilft nicht gegen Schläge, die durch jede Deckung gehen", () => {
    const g = guarding([attacking("crab", 11.8)], awake({ breaksGuard: true }));
    g.run(0.1);
    expect(g.heard("attackCaught")).toEqual([]);
    expect(g.heard("playerHurt")).toHaveLength(1);
  });

  it("schützt nur, wer es hält", () => {
    const g = guarding([attacking("crab", 11.8)], awake(), ["a", "b"]);
    g.patchPlayer("b", { position: { x: 10.6, y: 4 } });
    g.patch({ actors: [attacking("crab", 11.8)] });
    g.run(0.1);
    expect(g.heard("attackCaught")).toHaveLength(1);
    expect(g.heard("playerHurt").every(({ player }) => player === "b")).toBe(true);
  });

  it("besiegt der Gegenschlag jemanden, ist der Angriff vorbei", () => {
    const g = guarding([attacking("crab", 11.8, { health: 1 })]);
    g.run(0.3);
    expect(g.heard("strandedSettled")).toHaveLength(1);
    expect(g.heard("playerHurt")).toEqual([]);
  });
});

describe("Breiter Schlag", () => {
  it("trifft auch, wer schräg darüber ist", () => {
    const above = () => stranded("star", 11.4, 1.4);
    const hits = (item: string) => {
      const g = fight([above()]);
      g.give("a", { oar: 1 });
      g.command("a", { type: "equip", item });
      g.tap({ x: 20, y: 3.03 });
      return g.heard("strandedHit").length;
    };
    expect([hits("oar"), hits("hook")]).toEqual([1, 0]);
  });
});
