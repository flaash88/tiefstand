import { describe, expect, it } from "vitest";
import type { GameContent, StrandedState } from "../contracts";
import { readSave, writeSave } from "./saves";
import { SOLO_PLAYER } from "./soloSession";
import { fight, fightContent, stranded } from "./testCombat";

const HALL = [".".repeat(30), ".".repeat(30), ".".repeat(30), ".".repeat(30), "#".repeat(30)];
const contentOf = (rows = HALL, objects: Parameters<typeof fightContent>[2] = [], sight = 9): GameContent => {
  const content = fightContent(rows, { x: 10, y: 3 }, objects);
  return {
    ...content,
    items: [...content.items, { id: "wedge", kind: "gadget", use: { kind: "wedge", reach: 3, raiseSeconds: 0.5 } }],
    // Wer nichts sieht, entscheidet nichts und rollt auch nicht weiter.
    species: (content.species ?? []).map((def) => ({ ...def, sight, attack: { ...def.attack, attackSeconds: 2 } })),
  };
};
function hall(actors: readonly StrandedState[] = [], content = contentOf(), ids: readonly string[] = ["a"]) {
  const g = fight(actors, content, ids);
  for (const id of ids) {
    g.patchPlayer(id, { inventory: { counts: { hook: 1, wedge: 1 } } });
    g.command(id, { type: "equip", item: "wedge" });
  }
  return {
    ...g,
    wedges: () => (g.state().placed ?? []).filter((thing) => thing.kind === "wedge"),
    set: (aim?: { x: number; y: number }, id = "a") => g.press(id, { build: true, ...(aim && { aim }) }),
    goTo: (x: number, id = "a") => g.patchPlayer(id, { position: { x, y: 4 } }),
  };
}
const rolling = (x: number, facing: "left" | "right", species = "urchin") =>
  stranded(species, x, 4, { facing, action: { phase: "attack", elapsedSeconds: 0, target: "a", struck: ["a"] } });

describe("Prallkeil aufstellen", () => {
  it("steht vor den Füßen, oder wohin man zeigt, auch mitten in der Luft gezielt, und bleibt in der Tasche", () => {
    const g = hall();
    g.set();
    expect(g.wedges()).toMatchObject([{ x: 11, y: 3, owner: "a", isFlat: false }]);
    expect(g.heard("wedgeSet")).toMatchObject([{ player: "a", gadget: "wedge", x: 11, y: 3 }]);
    expect(g.counts().wedge).toBe(1);
    g.set({ x: 8.5, y: 1.5 });
    expect(g.wedges()).toMatchObject([{ x: 8, y: 3 }]);
  });

  it("zeigt vorher, wo er stünde und ob es geht", () => {
    const g = hall();
    g.step({ a: { aim: { x: 12.5, y: 3.5 } } });
    expect(g.focus().gadgetPreview).toEqual({ kind: "wedge", gadget: "wedge", at: { x: 12, y: 3 }, problem: null });
    g.step({ a: { aim: { x: 20.5, y: 3.5 } } });
    expect(g.focus().gadgetPreview).toMatchObject({ problem: "tooFar" });
    g.set({ x: 20.5, y: 3.5 });
    expect(g.wedges()).toEqual([]);
    g.command("a", { type: "takeInHand", hand: "tool" });
    g.step({ a: { aim: { x: 12.5, y: 3.5 } } });
    expect(g.focus().gadgetPreview).toBeNull();
  });

  it("nicht in Dinge, nicht hinter eine Wand und nicht über einem Abgrund", () => {
    const wall = `${".".repeat(12)}#${".".repeat(17)}`;
    const walled = hall([], contentOf([HALL[0] ?? "", HALL[1] ?? "", wall, wall, "#".repeat(30)]));
    walled.step({ a: { aim: { x: 13.5, y: 3.5 } } });
    expect(walled.focus().gadgetPreview).toMatchObject({ problem: "blocked" });
    const taken = hall([], contentOf(HALL, [{ id: "funk", kind: "radio", x: 11, y: 3 }]));
    taken.step({ a: { aim: { x: 11.5, y: 3.5 } } });
    expect(taken.focus().gadgetPreview).toMatchObject({ problem: "occupied" });
    const pit = hall([], contentOf([...HALL.slice(0, 4), `${"#".repeat(12)}..${"#".repeat(16)}`, ...Array.from({ length: 5 }, () => `${"#".repeat(12)}..${"#".repeat(16)}`), "#".repeat(30)]));
    pit.step({ a: { aim: { x: 12.5, y: 3.5 } } });
    expect(pit.focus().gadgetPreview).toMatchObject({ problem: "noSupport" });
  });

  it("jeder hat seinen eigenen", () => {
    const g = hall([], contentOf(), ["a", "b"]);
    g.set({ x: 12.5, y: 3.5 }, "a");
    g.set({ x: 8.5, y: 3.5 }, "b");
    expect(g.wedges().map(({ owner, x }) => [owner, x])).toEqual([["a", 12], ["b", 8]]);
    g.step({ b: { aim: { x: 12.5, y: 3.5 } } });
    expect(g.focus("b").gadgetPreview).toMatchObject({ problem: "occupied" });
  });
});

describe("Prallkeil im Kampf", () => {
  it.each([["right", 13, 17], ["left", 22, 17]] as const)("wer nach %s rollt, prallt einmal ab, liegt offen und gibt später beide Stücke", (facing, from, at) => {
    const g = hall();
    g.goTo(at - 2.5);
    g.set({ x: at + 0.5, y: 3.5 });
    g.goTo(3);
    g.patch({ actors: [rolling(from, facing)] });
    g.runUntil(() => g.heard("strandedCrashed").length > 0);
    const side = facing === "right" ? 1 : -1;
    expect(g.heard("strandedCrashed")).toMatchObject([{ side }]);
    expect(g.heard("wedgeFolded")).toMatchObject([{ actor: "urchin-1", placed: g.wedges()[0]?.id }]);
    expect(g.actor()).toMatchObject({ isOutwitted: true, action: { phase: "open" } });
    expect((at + 0.5 - g.actor()!.position.x) * side).toBeGreaterThan(0.4);
    expect(g.wedges()).toMatchObject([{ isFlat: true }]);
  });

  it("umgeklappt hält er niemanden mehr auf", () => {
    const g = hall();
    g.set({ x: 12.5, y: 3.5 });
    g.patch({ placed: g.wedges().map((wedge) => ({ ...wedge, isFlat: true })), actors: [rolling(9, "right")] });
    g.goTo(3);
    g.runUntil(() => (g.actor()?.position.x ?? 0) > 14);
    expect(g.heard("strandedCrashed")).toEqual([]);
  });

  it("andere Tiere und wer nicht rollt, gehen einfach darüber", () => {
    const g = hall([], contentOf(HALL, [], 0));
    g.set({ x: 12.5, y: 3.5 });
    g.patch({ actors: [stranded("urchin", 11, 4, { velocity: { x: 12, y: 0 } }), stranded("crab", 11, 4, { velocity: { x: 12, y: 0 } })] });
    g.goTo(3);
    g.run(1);
    expect(g.wedges()).toMatchObject([{ isFlat: false }]);
    for (const id of ["urchin-1", "crab-1"]) expect(g.actor(id)?.position.x).toBeGreaterThan(12.9);
  });

  it("wer danebensteht, richtet ihn auf, auch der andere Spieler, aber nicht im Vorbeigehen", () => {
    const g = hall([], contentOf(), ["a", "b"]);
    g.set({ x: 12.5, y: 3.5 });
    g.patch({ placed: g.wedges().map((wedge) => ({ ...wedge, isFlat: true })) });
    g.goTo(3);
    g.goTo(12.4, "b");
    g.run(0.3);
    expect(g.wedges()).toMatchObject([{ isFlat: true }]);
    g.goTo(20, "b");
    g.run(0.3);
    g.goTo(12.4, "b");
    g.run(0.3);
    expect(g.wedges()).toMatchObject([{ isFlat: true }]);
    g.run(0.3);
    expect(g.wedges()).toMatchObject([{ isFlat: false }]);
    expect(g.heard("wedgeRaised")).toMatchObject([{ player: "b" }]);
  });

  it("umgeklappt lässt er sich nicht einfach woanders hinstellen, außer er ist ganz weit weg", () => {
    const g = hall();
    g.set({ x: 12.5, y: 3.5 });
    const lay = (x: number) => g.patch({ placed: g.wedges().map((wedge) => ({ ...wedge, x, isFlat: true })) });
    lay(16);
    g.step({ a: { aim: { x: 8.5, y: 3.5 } } });
    expect(g.focus().gadgetPreview).toMatchObject({ problem: "fallen" });
    g.set({ x: 8.5, y: 3.5 });
    expect(g.wedges()).toMatchObject([{ x: 16 }]);
    lay(90);
    g.set({ x: 8.5, y: 3.5 });
    expect(g.wedges()).toMatchObject([{ x: 8, isFlat: false }]);
  });

  it("ist weg, sobald man ihn weglegt, sonst stünde einer, den es nur einmal gibt, zweimal da", () => {
    const g = hall([], contentOf(), ["a", "b"]);
    g.patchPlayer("b", { inventory: { counts: { hook: 1 } } });
    g.set();
    const slot = g.player("a").inventory.slots?.findIndex((stack) => stack?.item === "wedge") ?? -1;
    g.command("a", { type: "dropItem", from: { at: "bag", slot }, item: "wedge", count: 1 });
    g.step();
    expect(g.wedges()).toEqual([]);
  });

  it("steht nach dem Laden noch da", () => {
    const content = contentOf();
    const g = fight([], content, [SOLO_PLAYER]);
    g.patchPlayer(SOLO_PLAYER, { inventory: { counts: { hook: 1, wedge: 1 } } });
    g.command(SOLO_PLAYER, { type: "equip", item: "wedge" });
    g.press(SOLO_PLAYER, { build: true });
    const loaded = readSave(writeSave(g.state(), "2027-01-01T00:00:00.000Z"), content);
    expect("state" in loaded && loaded.state.placed).toEqual(g.state().placed);
    // Gibt es das Ding nicht mehr, steht auch keines mehr herum.
    const without = readSave(writeSave(g.state(), "2027-01-01T00:00:00.000Z"), { ...content, items: content.items.filter(({ id }) => id !== "wedge") });
    expect("state" in without && without.state.placed).toEqual([]);
  });
});
