import { describe, expect, it } from "vitest";
import type { DialogDef, VoiceObject } from "../contracts";
import { gazeOf } from "./talks";
import { fight, fightContent } from "./testCombat";
import { testContent, testMap } from "./testContent";
import { testGame } from "./testGame";

const PERSON: VoiceObject = { id: "veit", kind: "voice", x: 14, y: 3, voice: "veit" };
const DIALOG: DialogDef = {
  id: "gruss",
  start: { on: { on: "objectUsed", object: "veit" } },
  repeats: true,
  nodes: [{ id: "n", speaker: "veit", lines: ["…"] }],
};
const HALL = [".".repeat(30), ".".repeat(30), ".".repeat(30), ".".repeat(30), "#".repeat(30)];
/** Mitte der Person. */
const MIDDLE = 14.5;

function meet(x: number, rows: readonly string[] = HALL, ids: readonly string[] = ["a"], person = PERSON) {
  const map = testMap(rows, { x: 2, y: 3 }, 100, [person]);
  const g = testGame(testContent(map, { texts: { items: {}, quests: {}, voices: [], dialogs: [DIALOG, { ...DIALOG, id: "gruss-2" }], messages: [] } }), ids);
  const put = (id: string, at: number) => g.patchPlayer(id, { position: { x: at, y: 4 } });
  put("a", x);
  g.step();
  return {
    ...g,
    put,
    talk: (id = "a") => g.press(id, { interact: true }),
    hangUp: () => g.patch({ dialogs: [] }),
    veit: () => gazeOf(g.state(), person),
  };
}

describe("Gespräch nebeneinander", () => {
  it("von links, von rechts und aus der Mitte stehen beide nebeneinander und sehen sich an", () => {
    for (const [from, side] of [[13.4, -1], [12, -1], [15.6, 1], [17, 1], [MIDDLE, 1]] as const) {
      const g = meet(from);
      g.talk();
      g.run(1.5);
      expect(g.state().dialogs).toHaveLength(1);
      expect(g.player().position.x).toBeCloseTo(MIDDLE + side * 2, 1);
      expect(g.player().facing).toBe(side < 0 ? "right" : "left");
      expect(g.veit()).toBe(side < 0 ? "left" : "right");
    }
  });

  it("geht zu Fuß, springt nicht, und das Gespräch ist sofort offen", () => {
    const g = meet(MIDDLE);
    g.talk();
    expect(g.state().dialogs).toHaveLength(1);
    let last = g.player().position.x;
    for (let i = 0; i < 60; i++) {
      g.step();
      expect(Math.abs(g.player().position.x - last)).toBeLessThan(0.11);
      last = g.player().position.x;
    }
    expect(last).toBeCloseTo(16.5, 1);
  });

  it("wer im Sprung anspricht, landet neben der Person und nicht in ihr", () => {
    for (const from of [13.9, MIDDLE, 15.2]) {
      for (let steps = 1; steps <= 40; steps += 3) {
        const g = meet(from);
        for (let i = 0; i < steps; i++) g.step({ a: { jump: true } });
        g.step({ a: { jump: true, interact: true } });
        g.run(1.5);
        expect(g.player().talk, `${from}, nach ${steps} Schritten`).toMatchObject({ with: "veit" });
        expect(Math.abs(g.player().position.x - MIDDLE), `${from}, nach ${steps} Schritten`).toBeCloseTo(2, 1);
      }
    }
  });

  it("zeigt beim Reden keinen Zielrahmen", () => {
    const g = meet(16.5, [...HALL.slice(0, 4), "k".repeat(30)]);
    const aim = { x: 17.5, y: 4.5 };
    g.step({ a: { aim } });
    expect(g.focus().targetTile).toEqual({ x: 17, y: 4 });
    g.press("a", { interact: true, aim: { x: MIDDLE, y: 3.5 } });
    g.step({ a: { aim } });
    expect(g.focus().targetTile).toBeNull();
    g.hangUp();
    g.run(0.1, { a: { aim } });
    expect(g.focus().targetTile).toEqual({ x: 17, y: 4 });
  });

  it("nimmt die andere Seite, wenn auf der eigenen kein Platz oder kein Boden ist, und bleibt sonst stehen", () => {
    const wallLeft = HALL.map((row, y) => (y < 4 ? `${row.slice(0, 12)}#${row.slice(13)}` : row));
    const pitLeft = [...HALL.slice(0, 4), `${"#".repeat(12)}..${"#".repeat(16)}`, ".".repeat(30), ".".repeat(30), "#".repeat(30)];
    for (const rows of [wallLeft, pitLeft]) {
      const g = meet(14.4, rows);
      g.talk();
      g.run(1.5);
      expect(g.player().position.x).toBeCloseTo(16.5, 1);
      expect(g.player().facing).toBe("left");
    }
    const narrow = wallLeft.map((row, y) => (y < 4 ? `${row.slice(0, 16)}#${row.slice(17)}` : row));
    const g = meet(14.4, narrow);
    g.talk();
    g.run(1);
    expect(g.player().position.x).toBeCloseTo(14.4, 2);
    // Er steht links von der Mitte und schaut trotzdem hin.
    expect(g.player().facing).toBe("right");
  });

  it("bleibt so, auch wenn die Maus woanders hinzeigt oder jemand Tasten drückt, und ist danach wieder frei", () => {
    const g = meet(13.4);
    g.talk();
    g.run(1);
    g.run(0.5, { a: { moveX: -1, jump: true, mine: true, aim: { x: 3, y: 2 } } });
    expect(g.player()).toMatchObject({ facing: "right", pose: "idle" });
    expect(g.player().position.x).toBeCloseTo(12.5, 1);
    g.hangUp();
    g.run(0.5, { a: { moveX: -1 } });
    expect(g.player().position.x).toBeLessThan(10);
    expect(g.player().talk ?? null).toBeNull();
    // Ist niemand mehr da, schaut er wieder wie immer.
    expect(g.veit()).toBe("right");
  });

  it("schaut in Ruhe dorthin, wo es die Karte sagt", () => {
    expect(meet(5, HALL, ["a"], { ...PERSON, facing: "left" }).veit()).toBe("left");
  });

  it("wer nichts zu bereden hat, bleibt, wo er ist", () => {
    const g = meet(13.4);
    g.patch({ dialogs: [{ dialog: "gruss", node: "n", startedBy: "x", votes: {} }, { dialog: "gruss-2", node: "n", startedBy: "y", votes: {} }] });
    g.talk();
    expect(g.veit()).toBe("right");
    g.run(1);
    expect(g.player().position.x).toBeCloseTo(13.4, 2);
  });

  it("zwei bei derselben Person stehen nicht ineinander", () => {
    for (const [first, second] of [[13.4, 13.2], [15.6, 15.9], [13.4, 15.6]] as const) {
      const g = meet(first, HALL, ["a", "b"]);
      g.put("b", second);
      g.step();
      g.step({ a: { interact: true }, b: { interact: true } });
      g.run(1.5);
      expect(Math.abs(g.player("a").position.x - g.player("b").position.x)).toBeGreaterThan(0.75);
      for (const id of ["a", "b"]) expect(g.player(id).facing).toBe(g.player(id).position.x < MIDDLE ? "right" : "left");
    }
  });

  it("wer schwimmt oder klettert, redet, wo er ist", () => {
    const map = testMap(HALL, { x: 13, y: 3 }, 1, [PERSON]);
    const g = testGame(testContent(map, { texts: { items: {}, quests: {}, voices: [], dialogs: [DIALOG], messages: [] } }));
    g.run(0.5);
    g.press("a", { interact: true });
    g.step();
    expect(g.state().dialogs).toHaveLength(1);
    expect(g.player().talk ?? null).toBeNull();
  });

  it("mit der Waffe in der Hand schlägt niemand zu, weicht nicht aus und schaut nicht der Maus nach", () => {
    const content = fightContent(HALL, { x: 13, y: 3 }, [PERSON]);
    const g = fight([], { ...content, texts: { ...content.texts, dialogs: [DIALOG] } });
    g.patchPlayer("a", { position: { x: 13.4, y: 4 } });
    g.press("a", { interact: true });
    g.run(1.2);
    const busy = { mine: true, build: true, dodge: true, moveX: -1, aim: { x: 3, y: 2 } };
    g.run(0.5, { a: busy });
    expect(g.heard("attackSwung")).toEqual([]);
    expect(g.heard("playerDodged")).toEqual([]);
    expect(g.player()).toMatchObject({ facing: "right", pose: "idle", talk: { with: "veit" } });
    // Hält er die Tasten beim Auflegen noch, hat er sie nicht neu gedrückt.
    g.patch({ dialogs: [] });
    g.run(0.3, { a: { ...busy, moveX: 0 } });
    expect(g.heard("attackSwung")).toEqual([]);
    expect(g.heard("playerDodged")).toEqual([]);
  });

  it("ein Stoß schiebt auch beim Reden, danach geht die Figur zurück an ihren Platz", () => {
    const content = fightContent(HALL, { x: 13, y: 3 }, [PERSON]);
    const g = fight([], { ...content, texts: { ...content.texts, dialogs: [DIALOG] } });
    g.patchPlayer("a", { position: { x: 13.4, y: 4 } });
    g.press("a", { interact: true });
    g.run(1.2);
    const at = g.player().position.x;
    g.patchPlayer("a", { fighter: { ...g.fighter(), shove: { speed: -8, secondsLeft: 0.15 } } });
    g.run(0.1);
    expect(g.player().position.x).toBeLessThan(at - 0.3);
    g.run(1);
    expect(g.player().position.x).toBeCloseTo(at, 2);
    expect(g.player().facing).toBe("right");
  });
});
