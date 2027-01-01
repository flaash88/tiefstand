import { describe, expect, it } from "vitest";
import type { LureStoneState, MementoState, SpeciesDef } from "../contracts";
import { overlapsSolid } from "./movement";
import { readSave, writeSave } from "./saves";
import { fightContent, stranded, testSpecies } from "./testCombat";
import { asSolo, spoilsGame, withSpoils } from "./testSpoils";

/** Ebener Boden bei y = 5, rechts ab x = 16 eine Stufe zwei Felder tiefer, ganz rechts eine Wand. */
const ROWS = [
  "..............................#",
  "..............................#",
  "..............................#",
  "..............................#",
  "..............................#",
  "################..............#",
  "################..............#",
  "###############################",
];
/** Sie sehen gerade weit genug, um von sich aus etwas zu tun. */
const shortSighted = testSpecies.map((def): SpeciesDef => ({ ...def, sight: 1 }));
const start = (x = 5, options = {}) => spoilsGame(ROWS, { x, y: 4 }, options);
const stoneAt = (x: number, y: number): LureStoneState => ({ id: "s", kind: "lureStone", item: "stone", x: Math.floor(x), y: Math.floor(y - 0.5), position: { x, y }, velocity: { x: 0, y: 0 } });

describe("Hohler Stein", () => {
  it("hält alle Felder frei, in die er ragt: kein Block und keine Tür geht in ihn hinein", () => {
    const g = start(5);
    g.give("a", { ladder: 3, block: 3 });
    g.patch({ placed: [stoneAt(7.7, 5)] });
    for (const item of ["block", "ladder"]) {
      g.command("a", { type: "selectPlaceable", item });
      const problems = [6, 7, 8, 9].map((x) => {
        g.step({ a: { aim: { x: x + 0.5, y: 4.5 } } });
        return g.focus().buildPreview?.problem ?? null;
      });
      expect(problems).toEqual([null, "occupied", "occupied", null]);
    }
  });

  it("lässt sich hinstellen und wieder mitnehmen", () => {
    const g = start();
    g.set("stone", 7, 4);
    expect(g.stone()).toMatchObject({ x: 7, y: 4, position: { x: 7.5, y: 5 }, velocity: { x: 0, y: 0 } });
    g.command("a", { type: "takeInHand", hand: "tool" });
    g.run(0.7, { a: { mine: true, aim: { x: 7.5, y: 4.5 } } });
    expect(g.stone()).toBeUndefined();
    expect(g.counts().stone).toBe(1);
  });

  it("liegt gleich griffbereit: Wer ihn vor sich hinstellt und losgeht, schiebt ihn", () => {
    const passed: string[] = [];
    for (const side of [1, -1] as const) {
      for (let part = 0.05; part < 1; part += 0.1) {
        for (const away of [0, 1, 2]) {
          const g = start(7);
          const x = 7 + part;
          g.patchPlayer("a", { position: { x, y: 5 }, facing: side > 0 ? "right" : "left" });
          g.set("stone", 7 + side * away, 4);
          const before = g.player().position.x;
          g.step({ a: { moveX: side } });
          // Der Anfang darf sie nicht zurücksetzen.
          const isJolted = (g.player().position.x - before) * side < -0.01;
          g.run(0.8, { a: { moveX: side } });
          const isAhead = ((g.stone()?.position.x ?? 0) - g.player().position.x) * side > 0.8;
          // Ist er im Rücken gelandet, geht man von ihm weg.
          const isBehind = away === 0 && (7.5 - x) * side < 0;
          if (isJolted || (!isAhead && !isBehind)) passed.push(`${side * away} von ${x.toFixed(2)}`);
        }
      }
    }
    expect(passed).toEqual([]);
  });

  it("bleibt beim Hinstellen auf festem Boden und aus der Wand", () => {
    const g = start(14);
    g.patchPlayer("a", { position: { x: 14.95, y: 5 } });
    g.set("stone", 15, 4);
    expect(g.stone()?.position.y).toBe(5);
    expect(overlapsSolid({ x: g.stone()?.position.x ?? 0, y: 5.01 }, g.world(), { width: 0.1, height: 1 })).toBe(true);
    const wall = start(28);
    wall.patchPlayer("a", { position: { x: 28.95, y: 7 } });
    wall.set("stone", 29, 6);
    expect(wall.stone()?.position).toEqual({ x: 29.5, y: 7 });
  });

  it("rollt vor der Figur her, sie geht dabei langsamer, und danach rollt er aus", () => {
    const g = start();
    g.patch({ placed: [stoneAt(8, 5)] });
    g.runUntil(() => g.focus().pushes === "s", { a: { moveX: 1 } });
    const from = g.player().position.x;
    g.run(1, { a: { moveX: 1 } });
    expect(g.player().position.x - from).toBeCloseTo(3, 1);
    expect((g.stone()?.position.x ?? 0) - g.player().position.x).toBeGreaterThan(0.85);
    const pushed = g.stone()?.position.x ?? 0;
    g.run(3);
    const rolled = (g.stone()?.position.x ?? 0) - pushed;
    expect(rolled).toBeGreaterThan(0.5);
    expect(rolled).toBeLessThan(3);
    expect(g.stone()?.velocity).toEqual({ x: 0, y: 0 });
  });

  it("versperrt niemandem den Weg, wenn er an einer Wand liegt", () => {
    const g = start(26);
    g.patch({ placed: [stoneAt(29.5, 7)] });
    g.patchPlayer("a", { position: { x: 27, y: 7 } });
    g.run(1, { a: { moveX: 1 } });
    expect(g.player().position.x).toBeGreaterThan(29);
  });

  it("fällt die Stufe hinunter, schlägt laut auf und lockt, wer noch nichts bemerkt hat", () => {
    const g = start(13, { actors: [stranded("crab", 24, 7), { ...stranded("crab", 22, 7), id: "busy", action: { phase: "idle", elapsedSeconds: 0, target: "a" } }] });
    g.patch({ placed: [stoneAt(15.5, 5)] });
    g.runUntil(() => g.heard("lureStoneStruck").length > 0, { a: { moveX: 1 } });
    const [struck] = g.heard("lureStoneStruck");
    expect(struck?.at.y).toBeCloseTo(7, 3);
    expect(g.actor("crab-1")?.lured?.x).toBeCloseTo(struck?.at.x ?? 0, 6);
    expect(g.actor("busy")?.lured ?? null).toBeNull();
  });

  it("zieht ein Tier zu sich, das danach wieder vergisst", () => {
    const g = start(3, { actors: [stranded("crab", 14, 5)], species: shortSighted });
    const crab = g.actor();
    if (crab) g.patch({ actors: [{ ...crab, lured: { x: 9, secondsLeft: 4 } }] });
    g.runUntil(() => (g.actor()?.position.x ?? 0) < 10.2);
    g.run(4.1);
    expect(g.actor()?.lured ?? null).toBeNull();
  });

  it("schwimmt im Wasser und ist dort still", () => {
    const g = spoilsGame(ROWS.map((row) => `${row.slice(0, -1)}.`), { x: 5, y: 4 }, { surfaceY: 5.5 });
    g.patch({ placed: [stoneAt(20, 7)] });
    g.run(4);
    const afloat = g.stone()?.position.y ?? 0;
    expect(afloat).toBeGreaterThan(5.4);
    expect(afloat).toBeLessThan(6.3);
    expect(g.stone()?.velocity.y).toBe(0);
    g.patch({ placed: [stoneAt(20, 2)] });
    g.run(3);
    expect(g.heard("lureStoneStruck")).toHaveLength(0);
  });

  it("kommt am schweren Haken im Bogen zurück", () => {
    const g = start(13);
    g.patch({ placed: [stoneAt(17, 7)] });
    g.patchPlayer("a", { position: { x: 15.8, y: 5 } });
    g.hold({ x: 17, y: 6.5 });
    g.run(1);
    expect(g.stone()?.position.y).toBeCloseTo(5, 2);
    expect(g.stone()?.position.x).toBeLessThan(16.5);
  });

  it("liegt nach dem Laden noch dort", () => {
    const g = start();
    g.patch({ placed: [stoneAt(8.3, 5)] });
    const loaded = readSave(writeSave(asSolo(g.state()), "2027-01-01T00:00:00.000Z"), withSpoils(fightContent(ROWS, { x: 5, y: 4 })));
    expect("state" in loaded && loaded.state.placed).toEqual([stoneAt(8.3, 5)]);
  });
});

describe("Hohler Stein nach einer Änderung an der Karte", () => {
  it("steckt nicht im Fels, sondern liegt am Anfang", () => {
    const g = start();
    g.patch({ placed: [stoneAt(8.3, 5)] });
    const filled = ROWS.map((row, y) => (y === 4 ? `${row.slice(0, 7)}###${row.slice(10)}` : row));
    const loaded = readSave(writeSave(asSolo(g.state()), "2027-01-01T00:00:00.000Z"), withSpoils(fightContent(filled, { x: 5, y: 4 })));
    expect("state" in loaded && loaded.state.placed).toEqual([stoneAt(5.5, 5)]);
  });
});

describe("Andenken", () => {
  it("klingt einmal je Berührung und weiß, von welcher Seite man kam", () => {
    const g = start();
    const thing: MementoState = { id: "m", kind: "memento", item: "keepsake", x: 8, y: 4 };
    g.patch({ placed: [thing] });
    g.runUntil(() => g.player().position.x > 11, { a: { moveX: 1 } });
    expect(g.heard("mementoRung")).toEqual([{ player: "a", x: 8, y: 4, placed: "m", from: -1 }]);
    g.runUntil(() => g.player().position.x < 6, { a: { moveX: -1 } });
    expect(g.heard("mementoRung").map(({ from }) => from)).toEqual([-1, 1]);
  });
});
