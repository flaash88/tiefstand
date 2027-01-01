import { describe, expect, it } from "vitest";
import type { GameContent, StrandedState } from "../contracts";
import { readSave, writeSave } from "./saves";
import { SOLO_PLAYER } from "./soloSession";
import { fight, fightContent, stranded } from "./testCombat";

const HALL = [".".repeat(30), ".".repeat(30), ".".repeat(30), ".".repeat(30), "#".repeat(30)];
const contentOf = (rows = HALL, surfaceY?: number): GameContent => {
  const content = fightContent(rows, { x: 10, y: 3 }, [], surfaceY);
  return { ...content, items: [...content.items, { id: "clamp", kind: "gadget", use: { kind: "clamp", holdSeconds: 5, ropeLength: 8, descendSpeed: 4 } }] };
};
function cliff(actors: readonly StrandedState[] = [], content = contentOf(), ids: readonly string[] = ["a"]) {
  const g = fight(actors, content, ids);
  for (const id of ids) {
    g.patchPlayer(id, { inventory: { counts: { hook: 1, clamp: 1 } } });
    g.command(id, { type: "equip", item: "clamp" });
  }
  return {
    ...g,
    /** Holt mit dem schweren Haken heran und drückt gleich danach rechts. */
    hookAndClamp(id = "a") {
      g.step({ [id]: { mine: true } });
      g.runUntil(() => g.heard("strandedHit").length > 0, { [id]: { mine: true } });
      g.press(id, { build: true });
    },
    walkAway: (way: number) => g.patch({ actors: (g.state().actors ?? []).map((actor) => ({ ...actor, velocity: { x: way, y: 0 } })) }),
  };
}
const crab = (x: number, change: Partial<StrandedState> = {}) => stranded("crab", x, 4, { health: 400, ...change });

describe("Hangklemme mit Tier", () => {
  it("wer es am Haken hat, macht die Leine fest, noch während der Haken nachschwingt", () => {
    const g = cliff([crab(12.4)]);
    g.hookAndClamp();
    expect(g.heard("clampSet")).toMatchObject([{ player: "a", gadget: "clamp", actor: "crab-1", at: { x: 10.5, y: 4 } }]);
    expect(g.actor()?.leash).toMatchObject({ player: "a", at: { x: 10.5, y: 4 } });
    expect(g.counts().clamp).toBe(1);
  });

  it("es rutscht nicht zurück, kommt aber näher, und jeder Schritt zur Klemme hin zählt", () => {
    const g = cliff([crab(12.4)]);
    g.hookAndClamp();
    g.run(0.6);
    const near = g.actor()!.position.x;
    expect(near).toBeCloseTo(11.7, 1);
    g.walkAway(12);
    g.run(0.5);
    expect(g.actor()!.position.x).toBeCloseTo(near, 2);
    g.walkAway(-6);
    g.run(0.3);
    const nearer = g.actor()!.position.x;
    expect(nearer).toBeLessThan(near - 0.3);
    g.walkAway(12);
    g.run(0.5);
    expect(g.actor()!.position.x).toBeCloseTo(nearer, 2);
  });

  it("an der Klemme vorbei darf es weiter, zurück dann nur bis zu ihr", () => {
    const g = cliff([crab(12.4)]);
    g.hookAndClamp();
    g.run(0.6);
    g.patchPlayer("a", { position: { x: 2, y: 4 } });
    for (let i = 0; i < 30; i++) {
      g.walkAway(-9);
      g.step();
    }
    expect(g.actor()!.position.x).toBeLessThan(9);
    for (let i = 0; i < 60; i++) {
      g.walkAway(9);
      g.step();
    }
    expect(g.actor()!.position.x).toBeLessThan(10.6);
  });

  it("mit dem Tier an der Leine gespeichert, hängt es danach noch daran", () => {
    const content = contentOf();
    const g = cliff([crab(12.4)], content, [SOLO_PLAYER]);
    g.hookAndClamp(SOLO_PLAYER);
    const loaded = readSave(writeSave(g.state(), "2027-01-01T00:00:00.000Z"), content);
    const [actor] = ("state" in loaded && loaded.state.actors) || [];
    expect(g.actor()?.leash).toBeTruthy();
    expect(actor?.kind === "stranded" && actor.leash).toEqual(g.actor()?.leash);
  });

  it("wer die Klemme weglegt, lässt das Tier los", () => {
    const g = cliff([crab(12.4)]);
    g.hookAndClamp();
    g.throwAway("clamp");
    g.step();
    expect(g.actor()?.leash).toBeNull();
    expect(g.heard("clampLoosened")).toHaveLength(1);
  });

  it("nach fünf Sekunden ist es wieder frei", () => {
    const g = cliff([crab(12.4)]);
    g.hookAndClamp();
    g.run(4.8);
    expect(g.actor()?.leash).toBeTruthy();
    g.run(0.3);
    expect(g.actor()?.leash).toBeNull();
    expect(g.heard("clampLoosened")).toMatchObject([{ player: "a", gadget: "clamp" }]);
    g.walkAway(12);
    g.run(0.5);
    expect(g.actor()!.position.x).toBeGreaterThan(13);
  });

  it("ohne Haken gibt es nichts festzumachen, und später als eine Sekunde danach auch nicht", () => {
    const g = cliff([crab(12.4)]);
    g.press("a", { build: true });
    g.tap();
    g.press("a", { build: true });
    expect(g.heard("clampSet")).toEqual([]);
    const late = cliff([crab(12.4)]);
    late.hold();
    late.run(1.2);
    late.press("a", { build: true });
    expect(late.heard("clampSet")).toEqual([]);
  });

  it("die Vorschau sagt, dass es jetzt geht", () => {
    const g = cliff([crab(12.4)]);
    expect(g.focus().gadgetPreview).toBeNull();
    g.step({ a: { mine: true } });
    g.runUntil(() => g.heard("strandedHit").length > 0, { a: { mine: true } });
    expect(g.focus().gadgetPreview).toEqual({ kind: "leash", gadget: "clamp", at: { x: 10.5, y: 4 }, actor: "crab-1" });
  });

  it("zu zweit übernimmt der andere mit seinem Haken die Leine, obwohl das Tier sich noch dagegenstemmt", () => {
    const g = cliff([crab(12.4)], contentOf(), ["a", "b"]);
    g.patchPlayer("b", { position: { x: 9, y: 4 } });
    g.hookAndClamp();
    g.runUntil(() => g.actor()?.action.phase === "idle");
    expect(g.actor()?.steadySeconds).toBeGreaterThan(3);
    g.patchPlayer("b", { position: { x: 9.8, y: 4 } });
    const before = g.actor()!.position.x;
    g.step({ b: { mine: true } });
    g.runUntil(() => g.heard("strandedHit").length > 1, { b: { mine: true } });
    expect(g.heard("strandedHit")[1]).toMatchObject({ player: "b", tug: "pulled" });
    expect(g.heard("clampLoosened")).toMatchObject([{ player: "a" }]);
    expect(g.actor()?.leash).toBeNull();
    // Umgeworfen wird es dabei nicht noch einmal.
    expect(g.heard("strandedDowned")).toHaveLength(1);
    g.press("b", { build: true });
    g.run(0.4);
    expect(g.actor()!.position.x).toBeLessThan(before - 0.3);
    expect(g.actor()?.leash).toMatchObject({ player: "b" });
  });

  it("wer allein ist, holt es an der eigenen Klemme nicht früher heran", () => {
    const g = cliff([crab(12.4)]);
    g.hookAndClamp();
    g.runUntil(() => g.actor()?.action.phase === "idle");
    g.hold();
    expect(g.heard("strandedHit")[1]).toMatchObject({ tug: "braced" });
    expect(g.actor()?.leash).toBeTruthy();
  });

  it("an der Leine kommt kein Seestern zurück an die Decke", () => {
    const roofed = ["#".repeat(30), ...HALL.slice(1)];
    const g = cliff([stranded("star", 11.5, 4, { health: 90, hooked: { player: "a", secondsLeft: 1 } })], contentOf(roofed));
    g.press("a", { build: true });
    g.patch({ actors: [{ ...g.actor()!, velocity: { x: 0, y: -18 } }] });
    g.run(0.3);
    expect(g.actor()!.position.y).toBeCloseTo(4, 1);
  });
});

describe("Abseilen", () => {
  /** Eine Kante bei x = 14, darunter geht es `deep` Felder hinunter. */
  const drop = (deep: number, more = 3) => [
    ...HALL.slice(0, 4),
    ...Array.from({ length: deep }, () => `${"#".repeat(14)}${".".repeat(16)}`),
    ...Array.from({ length: more }, () => "#".repeat(30)),
  ];
  const atEdge = (deep: number, surfaceY?: number) => {
    const g = cliff([], contentOf(drop(deep), surfaceY));
    g.patchPlayer("a", { position: { x: 13.3, y: 4 }, facing: "right" });
    g.step();
    return g;
  };

  it("zeigt an der Kante, wie weit die Leine reicht, sonst nichts", () => {
    const g = atEdge(6);
    expect(g.focus().gadgetPreview).toEqual({ kind: "rope", gadget: "clamp", at: { x: 14, y: 4 }, to: { x: 14.5, y: 10 } });
    const deep = atEdge(12);
    expect(deep.focus().gadgetPreview).toMatchObject({ to: { x: 14.5, y: 12 } });
    const low = atEdge(1);
    expect(low.focus().gadgetPreview).toBeNull();
    g.patchPlayer("a", { position: { x: 9, y: 4 } });
    g.step();
    expect(g.focus().gadgetPreview).toBeNull();
    g.press("a", { build: true });
    expect(g.player().rope ?? null).toBeNull();
  });

  it("hängt noch ein Tier an der Klemme, kommt es frei, sobald man sich damit abseilt", () => {
    const g = cliff([crab(12.4)], contentOf(drop(6)));
    g.hookAndClamp();
    g.runUntil(() => g.player().position.x > 13.2, { a: { moveX: 1 } });
    expect(g.actor()?.leash).toBeTruthy();
    expect(g.focus().gadgetPreview).toMatchObject({ kind: "rope", at: { x: 14, y: 4 } });
    g.press("a", { build: true });
    expect(g.player().rope).toBeTruthy();
    expect(g.actor()?.leash).toBeNull();
    expect(g.heard("clampLoosened")).toMatchObject([{ player: "a", at: { x: 10.5, y: 4 } }]);
    expect(g.heard("clampSet")).toHaveLength(2);
  });

  it("wer die Klemme weglegt, hängt nicht mehr daran", () => {
    const g = atEdge(6);
    g.press("a", { build: true });
    g.run(0.3);
    expect(g.player().rope).toBeTruthy();
    g.throwAway("clamp");
    g.step();
    expect(g.player().rope).toBeNull();
    expect(g.heard("clampLoosened")).toHaveLength(1);
  });

  it("die Klemme des anderen bleibt dabei, wo sie ist", () => {
    const g = cliff([crab(12.4)], contentOf(drop(6)), ["a", "b"]);
    g.hookAndClamp();
    g.patchPlayer("b", { position: { x: 13.3, y: 4 }, facing: "right" });
    g.step();
    g.press("b", { build: true });
    expect(g.player("b").rope).toBeTruthy();
    expect(g.actor()?.leash).toMatchObject({ player: "a" });
  });

  it("geht langsam hinunter und unten kommt die Klemme nach", () => {
    const g = atEdge(6);
    g.press("a", { build: true });
    expect(g.heard("clampSet")).toMatchObject([{ player: "a", at: { x: 14, y: 4 } }]);
    const speeds: number[] = [];
    let last = g.player().position.y;
    g.runUntil(() => {
      speeds.push((g.player().position.y - last) * 60);
      last = g.player().position.y;
      return !g.player().rope;
    });
    expect(Math.max(...speeds)).toBeLessThan(4.1);
    expect(g.player().position.x).toBeCloseTo(14.5, 2);
    expect(g.player().position.y).toBeCloseTo(10, 2);
    expect(g.heard("clampLoosened")).toHaveLength(1);
    g.step();
    expect(g.player().pose).toBe("idle");
  });

  it("mit W hält man an, hinauf geht es nie, und mit Springen lässt man los", () => {
    const g = atEdge(8);
    g.press("a", { build: true });
    g.run(1);
    expect(g.player().pose).toBe("climb");
    const { y } = g.player().position;
    expect(y).toBeGreaterThan(5);
    g.run(0.5, { a: { moveY: -1 } });
    expect(g.player().position.y).toBeCloseTo(y, 5);
    g.press("a", { jump: true });
    expect(g.player().rope).toBeNull();
    expect(g.player().velocity.y).toBeGreaterThanOrEqual(0);
    expect(g.heard("clampLoosened")).toHaveLength(1);
  });

  it("ist die Leine zu Ende, fällt man den Rest", () => {
    const g = atEdge(12);
    g.press("a", { build: true });
    g.runUntil(() => !g.player().rope);
    expect(g.player().position.y).toBeCloseTo(12, 1);
    g.runUntil(() => g.player().pose === "idle");
    expect(g.player().position.y).toBeCloseTo(16, 2);
  });

  it("ein Treffer und eine Ohnmacht reißen einen los", () => {
    for (const hurt of ["shove", "blackout"] as const) {
      const g = atEdge(8);
      g.press("a", { build: true });
      g.run(0.8);
      expect(g.player().rope).toBeTruthy();
      if (hurt === "shove") g.patchFighter({ shove: { speed: 4, secondsLeft: 0.15 } });
      else g.patchPlayer("a", { blackout: { cause: "health", elapsedSeconds: 0, durationSeconds: 1 } });
      g.step();
      expect(g.player().rope).toBeNull();
    }
  });

  it("im Wasser geht es bis an die Salzschicht und nicht hindurch", () => {
    const content = contentOf(drop(14), 6);
    const g = cliff([], { ...content, map: { ...content.map, saltY: 11 } as GameContent["map"] });
    g.patchPlayer("a", { position: { x: 13.3, y: 4 }, facing: "right" });
    g.step();
    const preview = g.focus().gadgetPreview;
    expect(preview?.kind === "rope" && preview.to.y).toBeLessThanOrEqual(g.world().saltY);
    g.press("a", { build: true });
    g.runUntil(() => !g.player().rope);
    expect(g.player().position.y).toBeLessThanOrEqual(g.world().saltY + 0.1);
  });

  it("mitten an der Leine gespeichert, geht es dort weiter", () => {
    const content = contentOf(drop(8));
    const g = fight([], content, [SOLO_PLAYER]);
    g.patchPlayer(SOLO_PLAYER, { inventory: { counts: { hook: 1, clamp: 1 } }, position: { x: 13.3, y: 4 }, facing: "right" });
    g.command(SOLO_PLAYER, { type: "equip", item: "clamp" });
    g.press(SOLO_PLAYER, { build: true });
    g.run(0.8);
    const loaded = readSave(writeSave(g.state(), "2027-01-01T00:00:00.000Z"), content);
    expect("state" in loaded && loaded.state.players[0]?.rope).toEqual(g.player(SOLO_PLAYER).rope);
  });
});
