import { describe, expect, it } from "vitest";
import type { GameContent, MapObject, StrandedState, WaterState } from "../contracts";
import { readSave, writeSave } from "./saves";
import { SOLO_PLAYER } from "./soloSession";
import { fight, fightContent, stranded } from "./testCombat";
import { testGame } from "./testGame";

const MARKS = ["kerbe", "fleck", "narbe", "riss"];
const withMarks = (content: GameContent): GameContent => ({ ...content, species: (content.species ?? []).map((def) => ({ ...def, marks: MARKS })) });
const spot = (x: number, y = 3): MapObject => ({ id: `platz-${x}`, kind: "stranded", species: "crab", x, y });
const load = (state: Parameters<typeof writeSave>[0], content: GameContent) => {
  const result = readSave(writeSave(state, "2027-01-01T00:00:00.000Z"), content);
  if (!("state" in result)) throw new Error("Stand nicht lesbar");
  return result.state;
};

describe("Merkmal", () => {
  const land = (objects = [spot(20), spot(40), spot(60)]) => withMarks(fightContent([".".repeat(90), ".".repeat(90), ".".repeat(90), ".".repeat(90), "#".repeat(90)], { x: 2, y: 3 }, objects));
  const marksOf = (g: ReturnType<typeof testGame>) => (g.state().actors ?? []).map((actor) => (actor.kind === "stranded" ? actor.mark : null));

  it("trägt jedes von Anfang an, und keine zwei derselben Art das gleiche", () => {
    const marks = marksOf(testGame(land()));
    expect(new Set(marks).size).toBe(3);
    for (const mark of marks) expect(MARKS).toContain(mark);
  });

  it("folgt allein aus dem Startwert der Welt", () => {
    const content = land();
    const g = testGame(content);
    expect(marksOf(testGame(content))).toEqual(marksOf(g));
    const all = Array.from({ length: 12 }, (_, seed) => {
      const other = testGame(content);
      other.patch({ seed, actors: [] });
      other.patch({ players: other.state().players.map((player) => ({ ...player, position: { x: 88, y: 4 } })) });
      other.run(1.1);
      return marksOf(other)[0];
    });
    expect(new Set(all).size).toBeGreaterThan(1);
  });

  it("bekommt nachgetragen, wer in einem alten Stand noch keines hat, immer dasselbe", () => {
    const content = land();
    const g = testGame(content, [SOLO_PLAYER]);
    const actors = (g.state().actors ?? []).map(({ ...actor }) => {
      if ("mark" in actor) delete (actor as { mark?: string }).mark;
      return actor;
    });
    const loaded = load({ ...g.state(), actors }, content);
    expect(loaded.actors).toEqual(g.state().actors);
  });

  it("bleibt am Stück und im Gedächtnis, und wer danach kommt, ist ein anderer", () => {
    const content = land([spot(4)]);
    const { actors = [] } = testGame(content).state();
    const g = fight(actors.map((actor) => ({ ...actor, health: 1, crust: null }) as StrandedState), content);
    const before = marksOf(g)[0];
    g.tap({ x: 4.5, y: 3.5 });
    expect(g.heard("itemCollected")).toMatchObject([{ source: "loot", mark: before }]);
    expect(g.state().progress.encounters).toMatchObject([{ spawn: "platz-4", outcome: "defeated", mark: before }]);
    g.patch({ clock: { ...g.state().clock, day: 9 }, players: g.state().players.map((player) => ({ ...player, position: { x: 80, y: 4 } })) });
    g.run(1.1);
    expect(marksOf(g)).toHaveLength(1);
    expect(marksOf(g)[0]).not.toBe(before);
  });
});

/** Links die Figur, dann zwei Tümpel, ein ganz schmaler und rechts das Meer, eine Reihe tiefer. */
const ROWS = [
  "................................................................................",
  "................................................................................",
  "##################....#####.###......################################...........",
  "##################....#####.###......################################...........",
  "################################################################################",
];
const poolOf = (from: number, to: number): WaterState["pools"][number] => ({ surfaceY: 2, cells: [2, 3].flatMap((y) => Array.from({ length: to - from + 1 }, (_, i) => ({ x: from + i, y }))) });
const POOLS = [poolOf(18, 21), poolOf(27, 27), poolOf(31, 36)];

function pond(rescued: readonly { readonly id: string; readonly x: number; readonly y?: number }[], figure = 78, ids: readonly string[] = ["a", "b"]) {
  const content = fightContent(ROWS, { x: 2, y: 1 }, [], 9);
  const g = testGame(content, ids);
  g.patch({
    water: { ...g.state().water, pools: POOLS },
    players: g.state().players.map((player) => ({ ...player, position: { x: figure, y: 2 } })),
    actors: rescued.map(({ id, x, y = 3.5 }) => ({ ...stranded("crab", x, y), id, spawn: id, isRescued: true })),
    progress: { ...g.state().progress, encounters: rescued.map(({ id }) => ({ spawn: id, outcome: "rescued", day: 1 })) },
  });
  const poolIn = (x: number) => POOLS.findIndex(({ cells }) => cells.some((cell) => cell.x === Math.floor(x)));
  const homes = () => Object.fromEntries((g.state().actors ?? []).map(({ id, position }) => [id, poolIn(position.x)]));
  return { ...g, content, homes };
}

describe("Neues Zuhause", () => {
  it("wer schon in passendem Wasser ist, bleibt", () => {
    const g = pond([{ id: "eins", x: 20 }]);
    g.run(5);
    expect(g.homes()).toEqual({ eins: 0 });
  });

  it("wer in einer Pfütze sitzt, in der sich niemand umdrehen kann, zieht ins nächste passende Wasser", () => {
    const g = pond([{ id: "eins", x: 27.5 }]);
    g.run(1.1);
    expect(g.homes()).toEqual({ eins: 2 });
  });

  it("wessen Wasser verschwunden ist, der zieht um, aber nur, solange niemand hinsieht", () => {
    const g = pond([{ id: "eins", x: 45, y: 2 }], 50);
    g.run(3);
    expect(g.homes()).toEqual({ eins: -1 });
    g.patch({ players: g.state().players.map((player) => ({ ...player, position: { x: 79, y: 2 } })) });
    g.run(1.1);
    expect(g.homes()).toEqual({ eins: 2 });
  });

  it("höchstens fünf wohnen zusammen, der Sechste zieht weiter, und keiner verschwindet", () => {
    const ids = ["f", "e", "d", "c", "b", "a", "g"];
    const g = pond(ids.map((id) => ({ id, x: 20 })));
    // Gezählt wird, wer zuerst da war, nicht wer in der Liste vorn steht.
    g.patch({ actors: (g.state().actors ?? []).toReversed() });
    g.run(1.1);
    expect(g.homes()).toEqual({ f: 0, e: 0, d: 0, c: 0, b: 0, a: 2, g: 2 });
  });

  it("wer schon da ist, wird nicht von einem Neuen verdrängt", () => {
    const g = pond([{ id: "neu", x: 45, y: 2 }, ...["a", "b", "c", "d", "e"].map((id) => ({ id, x: 33 }))]);
    g.run(1.1);
    expect(g.homes()).toEqual({ neu: 0, a: 2, b: 2, c: 2, d: 2, e: 2 });
  });

  it("sind alle Tümpel voll, nimmt das Meer jeden", () => {
    const five = (x: number) => ["a", "b", "c", "d", "e"].map((id) => ({ id: `${id}${x}`, x }));
    const g = pond([...five(20), ...five(33), { id: "neu", x: 45, y: 2 }], 2);
    g.patch({ water: { ...g.state().water, surfaceY: 3 } });
    g.run(1.1);
    expect(g.state().actors?.find(({ id }) => id === "neu")?.position.x).toBeGreaterThan(69);
  });

  it("bleibt dort auch nach dem Laden, und wer kein Wasser mehr hat, ist beim Laden schon umgezogen", () => {
    const g = pond([{ id: "eins", x: 20 }, { id: "zwei", x: 45, y: 2 }], 50, [SOLO_PLAYER]);
    const homes = (load(g.state(), g.content).actors ?? []).map(({ position }) => POOLS.findIndex(({ cells }) => cells.some(({ x }) => x === Math.floor(position.x))));
    expect(homes).toEqual([0, 2]);
  });

  it("wartet, solange das Meer gerade sinkt", () => {
    const g = pond([{ id: "eins", x: 45, y: 2 }]);
    g.patch({ water: { ...g.state().water, lowering: { sluice: "tor", fromY: 9, toY: 10, elapsedSeconds: 0, durationSeconds: 4 } } });
    g.run(2);
    expect(g.homes()).toEqual({ eins: -1 });
  });
});

describe("Im Wasser", () => {
  it("bleibt im offenen Meer in der Gegend", () => {
    const wide = [".".repeat(120), ".".repeat(120), ".".repeat(120), "#".repeat(120)];
    const g = testGame(fightContent(wide, { x: 2, y: 0 }, [], 1));
    g.patch({ actors: [{ ...stranded("crab", 60, 2), spawn: "eins", home: { x: 60, y: 2 }, isRescued: true }] });
    const seen: number[] = [];
    for (let i = 0; i < 60; i++) {
      g.run(1);
      seen.push(g.state().actors?.[0]?.position.x ?? 0);
    }
    expect(Math.max(...seen) - Math.min(...seen)).toBeGreaterThan(3);
    expect(Math.min(...seen)).toBeGreaterThan(54);
    expect(Math.max(...seen)).toBeLessThan(66);
  });

  it("liegt seine alte Stelle hinter Fels, wird das Wasser hier zu seiner Gegend, und es zappelt nicht an der Wand", () => {
    const g = pond([{ id: "eins", x: 34 }]);
    g.patch({ actors: (g.state().actors ?? []).map((actor) => ({ ...actor, home: { x: 60, y: 1 } }) as StrandedState) });
    let turns = 0;
    let facing = g.state().actors?.[0]?.facing;
    const seen: number[] = [];
    for (let i = 0; i < 1800; i++) {
      g.step();
      const actor = g.state().actors?.[0];
      if (actor?.facing !== facing) turns++;
      facing = actor?.facing;
      seen.push(actor?.position.x ?? 0);
    }
    expect(turns).toBeLessThan(10);
    expect(Math.max(...seen) - Math.min(...seen)).toBeGreaterThan(3);
  });

  it("erkennt einen wieder: Es kommt herüber und schaut einen an", () => {
    for (const [figure, facing] of [[31, "left"], [37, "right"]] as const) {
      const g = pond([{ id: "eins", x: 34 }], figure);
      g.run(5);
      const actor = g.state().actors?.[0];
      expect(actor?.facing).toBe(facing);
      expect(Math.abs((actor?.position.x ?? 0) - figure)).toBeLessThan(2);
      const { x = 0 } = actor?.position ?? {};
      g.run(2);
      // Es bleibt ruhig da, statt hin und her zu zappeln.
      expect(g.state().actors?.[0]).toMatchObject({ facing, position: { x: expect.closeTo(x, 1) } });
    }
  });

  it("schaut über den Rand, auch wenn man ein paar Schritte daneben steht", () => {
    for (const [figure, facing] of [[29, "left"], [39.5, "right"]] as const) {
      const g = pond([{ id: "eins", x: 34 }], figure);
      g.run(5);
      const seen = Array.from({ length: 6 }, () => {
        g.run(0.5);
        return g.state().actors?.[0]?.facing;
      });
      expect(new Set(seen)).toEqual(new Set([facing]));
    }
  });
});
