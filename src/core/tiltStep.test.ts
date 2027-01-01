import { describe, expect, it } from "vitest";
import type { TiltStepState } from "../contracts";
import { readSave, writeSave } from "./saves";
import { fightContent, stranded, testSpecies } from "./testCombat";
import { overlapsSolid } from "./movement";
import { asSolo, spoilsGame, withSpoils } from "./testSpoils";

/** Links ein Absatz, dessen Oberkante bei y = 4 liegt, rechts unten der Boden bei y = 6, tiefer bei x ab 14. */
const ROWS = [
  "....................",
  "....................",
  "....................",
  "....................",
  "######..............",
  "######..............",
  "##############......",
  "##############......",
  "####################",
];
const start = (x = 4, options = {}) => spoilsGame(ROWS, { x, y: 3 }, options);
const flat: TiltStepState = { id: "t", kind: "tiltStep", item: "step", x: 6, y: 4, side: 1, fields: 3, drop: 0 };

describe("Kipptritt", () => {
  it("reicht von der Wand bis zum gewählten Feld und höchstens drei Felder weit", () => {
    for (const fields of [1, 2, 3] as const) {
      const g = start();
      g.set("step", 5 + fields, 4);
      expect(g.tilt()).toMatchObject({ x: 6, y: 4, side: 1, fields, drop: 0 });
      expect(g.counts().step).toBeUndefined();
    }
    const g = start();
    g.command("a", { type: "selectPlaceable", item: "step" });
    g.step({ a: { aim: { x: 9.5, y: 4.5 } } });
    expect(g.focus().buildPreview).toMatchObject({ problem: "noSupport" });
  });

  it("liegt auch ohne Maus in voller Länge, selbst einen Schritt vor der Kante", () => {
    const ahead = (x: number, placed: readonly TiltStepState[] = []) => {
      const g = start(x);
      g.patch({ placed });
      g.command("a", { type: "selectPlaceable", item: "step" });
      g.step();
      return g.focus().buildPreview;
    };
    expect(ahead(4)).toMatchObject({ step: { x: 6, fields: 3 }, problem: null });
    expect(ahead(5)).toMatchObject({ step: { x: 6, fields: 3 }, problem: null });
    expect(ahead(5, [flat])).toMatchObject({ problem: "occupied" });
  });

  it("nimmt ohne Maus die Wand auf der eigenen Seite, auch über einer schmalen Lücke", () => {
    for (const gap of [3, 4, 5, 6]) {
      const rows = ROWS.map((row, y) => (y > 3 && y < 6 ? `######${".".repeat(gap)}${"#".repeat(14 - gap)}` : row));
      const g = spoilsGame(rows, { x: 5, y: 3 });
      g.command("a", { type: "selectPlaceable", item: "step" });
      g.step();
      expect([gap, g.focus().buildPreview]).toMatchObject([gap, { problem: null, step: { x: 6, side: 1 } }]);
    }
  });

  it("legt sich nicht über etwas, das schon an der Wand steht", () => {
    const g = start(3);
    g.patch({ placed: [{ id: "m", kind: "memento", item: "keepsake", x: 6, y: 4 }] });
    g.command("a", { type: "selectPlaceable", item: "step" });
    g.step({ a: { aim: { x: 8.5, y: 4.5 } } });
    expect(g.focus().buildPreview).toMatchObject({ step: { fields: 3 }, problem: "occupied" });
  });

  it("zeigt vorher, wie er läge, und geht an beiden Seiten", () => {
    const g = start();
    g.command("a", { type: "selectPlaceable", item: "step" });
    g.step({ a: { aim: { x: 7.5, y: 4.5 } } });
    expect(g.focus().buildPreview).toMatchObject({ problem: null, step: { x: 6, y: 4, side: 1, fields: 2 } });
    const mirrored = spoilsGame(ROWS.map((row) => [...row].toReversed().join("")), { x: 15, y: 3 });
    mirrored.set("step", 12, 4);
    expect(mirrored.tilt()).toMatchObject({ x: 13, y: 4, side: -1, fields: 2 });
  });

  it("trägt auf der inneren Hälfte und kippt unter der äußeren", () => {
    const g = start();
    g.patch({ placed: [flat] });
    g.runUntil(() => g.player().position.x > 7, { a: { moveX: 1 } });
    g.run(0.5);
    expect(g.player().position.y).toBeCloseTo(4, 3);
    expect(g.tilt()?.drop).toBe(0);
    g.runUntil(() => (g.tilt()?.drop ?? 0) > 0, { a: { moveX: 1 } });
    // Der Boden liegt zwei Felder unter der Oberkante.
    expect(g.tilt()?.drop).toBe(2);
    expect(g.heard("tiltStepTipped")).toHaveLength(1);
  });

  it("führt ohne Sprung hinunter und wieder hinauf", () => {
    const g = start();
    g.patch({ placed: [{ ...flat, drop: 2 }] });
    let isAlwaysDown = true;
    const walk = (moveX: number, until: () => boolean) =>
      g.runUntil(() => {
        isAlwaysDown &&= g.player().pose === "run" || g.player().pose === "idle";
        return until();
      }, { a: { moveX } });
    walk(1, () => g.player().position.x > 10);
    expect(g.player().position.y).toBeCloseTo(6, 3);
    walk(-1, () => g.player().position.x < 5);
    expect(g.player().position.y).toBeCloseTo(4, 3);
    expect(isAlwaysDown).toBe(true);
  });

  it("führt auch hinunter, wenn darunter eine Stufe an der Wand liegt", () => {
    // Direkt an der Wand liegt der Boden ein Feld höher als draußen.
    const ledge = ROWS.map((row, y) => (y === 5 ? `#######${row.slice(7)}` : y > 5 ? "#".repeat(row.length) : row));
    const stuck: number[] = [];
    for (const mirrored of [false, true]) {
      const rows = mirrored ? ledge.map((row) => [...row].toReversed().join("")) : ledge;
      const side = mirrored ? -1 : 1;
      const at = (x: number) => (mirrored ? rows[0]!.length - x : x);
      for (let from = 4; from < 8; from += 0.2) {
        const g = spoilsGame(rows, { x: Math.floor(at(4)), y: 3 });
        g.patch({ placed: [{ ...flat, x: mirrored ? at(6) - 1 : 6, side, drop: 2 }] });
        g.patchPlayer("a", { position: { x: at(from), y: from < 6 ? 4 : 4 + (2 * (from - 6)) / Math.sqrt(5) - 0.2 }, velocity: { x: 0, y: 0 }, pose: "fall" });
        g.run(0.4);
        g.run(2, { a: { moveX: side } });
        const isDown = (g.player().position.x - at(10)) * side > 0 && Math.abs(g.player().position.y - 6) < 0.01;
        g.run(2.5, { a: { moveX: -side } });
        const isUp = (g.player().position.x - at(5)) * side < 0 && Math.abs(g.player().position.y - 4) < 0.01;
        if (!isDown || !isUp) stuck.push(from * side);
      }
    }
    expect(stuck).toEqual([]);
  });

  it("behält beim Kippen seine Länge: Sein Ende rückt zur Wand, und dahinter steht man am Boden", () => {
    const g = start();
    g.patch({ placed: [{ ...flat, drop: 2 }] });
    const end = 6 + Math.sqrt(9 - 4);
    for (const [x, y] of [[end - 0.1, 6 - 0.2 / Math.sqrt(5)], [end + 0.1, 6]] as const) {
      g.patchPlayer("a", { position: { x, y: 4.9 }, velocity: { x: 0, y: 0 }, pose: "fall" });
      g.run(0.6);
      expect(g.player().position.y).toBeCloseTo(y, 2);
    }
  });

  it("hält die Felder frei, durch die er beim Zurückstellen schwingt", () => {
    const g = start(4);
    g.patch({ placed: [{ ...flat, drop: 2 }] });
    g.command("a", { type: "selectPlaceable", item: "stone" });
    g.step({ a: { aim: { x: 8.5, y: 4.5 } } });
    expect(g.focus().buildPreview).toMatchObject({ problem: "occupied" });
  });

  it("wird nicht steiler als erlaubt und endet über tiefem Boden in der Luft", () => {
    const g = start();
    g.patch({ placed: [{ ...flat, fields: 1 }] });
    g.runUntil(() => (g.tilt()?.drop ?? 0) > 0, { a: { moveX: 1 } });
    expect(g.tilt()?.drop).toBeCloseTo(0.8, 6);
  });

  it("lässt einen mit S und Springen hindurch und hält von unten nicht auf", () => {
    const g = start();
    g.patch({ placed: [flat] });
    g.patchPlayer("a", { position: { x: 7, y: 4 }, pose: "idle" });
    g.step();
    g.step({ a: { moveY: 1, jump: true } });
    g.run(0.6, { a: { moveY: 1 } });
    expect(g.player().position.y).toBeCloseTo(6, 3);
    g.patchPlayer("a", { position: { x: 7, y: 4.8 }, velocity: { x: 0, y: -8 }, pose: "jump" });
    g.run(1);
    expect(g.player().position.y).toBeCloseTo(4, 3);
  });

  it("bleibt flach, solange unten jemand steht", () => {
    const g = start(4, { actors: [stranded("crab", 8.2, 6)] });
    g.patch({ placed: [flat] });
    g.runUntil(() => g.player().position.x > 8.3, { a: { moveX: 1 } });
    g.run(0.5);
    expect(g.tilt()?.drop).toBe(0);
    expect(g.player().position.y).toBeCloseTo(4, 3);
    expect(g.heard("tiltStepStuck")).toHaveLength(1);
  });

  it("lässt sich unten zurückstellen, aber nicht, solange jemand darauf steht", () => {
    const g = start(4, { ids: ["a", "b"] });
    g.patch({ placed: [{ ...flat, drop: 2 }] });
    g.patchPlayer("a", { position: { x: 9.2, y: 6 } });
    g.patchPlayer("b", { position: { x: 7.5, y: 4 + 3 / Math.sqrt(5) } });
    g.step();
    g.press("a", { interact: true });
    expect(g.tilt()?.drop).toBe(2);
    g.patchPlayer("b", { position: { x: 2, y: 4 } });
    g.step();
    expect(g.focus().nearbyStep).toBe("t");
    g.press("a", { interact: true });
    expect(g.tilt()?.drop).toBe(0);
    expect(g.heard("tiltStepRaised")).toHaveLength(1);
  });

  it("fängt jeden, der auf ihm landet, aus jeder Höhe und auch gekippt", () => {
    const missed: string[] = [];
    for (const drop of [0, 1, 2]) {
      for (let height = 0.05; height < 2; height += 0.07) {
        const g = start(4);
        const top = 4 + drop / Math.sqrt(9 - drop ** 2);
        g.patch({ placed: [{ ...flat, drop }] });
        g.patchPlayer("a", { position: { x: 7, y: top - height }, velocity: { x: 0, y: 0 }, pose: "fall" });
        g.run(1);
        if (Math.abs(g.player("a").position.y - top) > 0.01) missed.push(`${drop}: ${height.toFixed(2)}`);
      }
    }
    expect(missed).toEqual([]);
  });

  it("trägt beim Springen auf der Stelle wieder", () => {
    const g = start(4);
    g.patch({ placed: [flat] });
    g.patchPlayer("a", { position: { x: 6.8, y: 4 }, velocity: { x: 0, y: 0 } });
    g.step();
    g.press("a", { jump: true });
    g.run(1.5);
    expect(g.player("a").position.y).toBeCloseTo(4, 3);
  });

  it("schiebt niemanden in eine niedrige Decke, davor ist Schluss", () => {
    const g = spoilsGame(ROWS.map((row, y) => (y === 2 ? "......###..........." : row)), { x: 4, y: 3 });
    g.patch({ placed: [{ ...flat, drop: 2 }] });
    g.patchPlayer("a", { position: { x: 9.5, y: 6 }, velocity: { x: 0, y: 0 } });
    g.run(2, { a: { moveX: -1 } });
    const { x, y } = g.player("a").position;
    expect(overlapsSolid({ x, y: y - 0.001 }, g.world(), { width: 0.8, height: 1.8 })).toBe(false);
    g.run(1, { a: { moveX: 1 } });
    expect(g.player("a").position.x).toBeGreaterThan(x + 1);
  });

  it("trägt auch breite Tiere bis ganz hinauf", () => {
    const g = start(1, { actors: [stranded("crab", 12, 6)], species: testSpecies.map((def) => ({ ...def, width: 1.5, sight: 1 })) });
    g.patch({ placed: [{ ...flat, drop: 2 }] });
    for (let i = 0; i < 400; i++) {
      const now = g.actor();
      if (now) g.patch({ actors: [{ ...now, lured: { x: 4, secondsLeft: 5 } }] });
      g.step();
    }
    expect(g.actor()?.position.y).toBeCloseTo(4, 2);
  });

  it("trägt auch Tiere: über die Rampe kommen sie zwei Felder hoch", () => {
    const climb = (placed: readonly TiltStepState[]) => {
      const g = start(1, { actors: [stranded("crab", 12, 6)], species: testSpecies.map((def) => ({ ...def, sight: 1 })) });
      g.patch({ placed });
      // Es hört etwas dort oben und geht ihm nach.
      for (let i = 0; i < 300; i++) {
        const now = g.actor();
        if (now) g.patch({ actors: [{ ...now, lured: { x: 4, secondsLeft: 5 } }] });
        g.step();
      }
      return g.actor()?.position;
    };
    expect(climb([{ ...flat, drop: 2 }])?.y).toBeCloseTo(4, 2);
    expect(climb([])?.y).toBeCloseTo(6, 2);
  });

  it("belegt seine Felder, hält seine Wand und kommt beim Abbauen ganz zurück", () => {
    const g = start(4);
    g.patch({ placed: [flat] });
    for (const x of [6, 7, 8]) {
      g.command("a", { type: "selectPlaceable", item: "stone" });
      g.step({ a: { aim: { x: x + 0.5, y: 4.5 } } });
      expect(g.focus().buildPreview).toMatchObject({ problem: "occupied" });
    }
    g.command("a", { type: "takeInHand", hand: "tool" });
    g.run(0.7, { a: { mine: true, aim: { x: 6.5, y: 4.5 } } });
    expect(g.tilt()).toBeUndefined();
    expect(g.counts().step).toBe(2);
  });

  it("liegt nach dem Laden noch genauso da", () => {
    const g = start();
    g.patch({ placed: [{ ...flat, drop: 2 }] });
    const loaded = readSave(writeSave(asSolo(g.state()), "2027-01-01T00:00:00.000Z"), withSpoils(fightContent(ROWS, { x: 4, y: 3 })));
    expect("state" in loaded && loaded.state.placed).toEqual([{ ...flat, drop: 2 }]);
  });

  it("liegt nach dem Laden nie steiler als erlaubt, auch wenn der Stand etwas anderes sagt", () => {
    const content = withSpoils(fightContent(ROWS, { x: 4, y: 3 }));
    for (const [fields, most] of [[1, 0.8], [3, 2.4]] as const) {
      const g = start();
      g.patch({ placed: [{ ...flat, fields, drop: 1e9 }] });
      const loaded = readSave(writeSave(asSolo(g.state()), "2027-01-01T00:00:00.000Z"), content);
      const [step] = ("state" in loaded && loaded.state.placed) || [];
      expect(step?.kind === "tiltStep" && step.drop).toBeCloseTo(most, 6);
    }
  });

  it("liegt nach einer Änderung an der Karte in der Tasche, wenn seine Wand fehlt", () => {
    const g = start();
    g.give("a", { chalk: 1 });
    g.patch({ placed: [flat] });
    const open = ROWS.map((row, y) => (y === 4 ? `#####.${row.slice(6)}` : row));
    const loaded = readSave(writeSave(asSolo(g.state()), "2027-01-01T00:00:00.000Z"), withSpoils(fightContent(open, { x: 3, y: 3 })));
    expect("state" in loaded && [loaded.state.placed, loaded.state.players[0]?.inventory.counts]).toEqual([[], { chalk: 1, step: 1 }]);
  });
});
