import { describe, expect, it } from "vitest";
import type { GameContent, GameState, MapObject, WheelObject } from "../contracts";
import { isPresent } from "./objects";
import { readSave, writeSave } from "./saves";
import { SOLO_PLAYER } from "./soloSession";
import { testContent, testMap } from "./testContent";
import { testGame } from "./testGame";
import type { Step } from "./step";
import { changeTiles, fillWithRain } from "./water";

/** Links und rechts vom Damm steht das Meer ab Reihe 3. Das Becken liegt dazwischen, dicht, mit einer Leiter. */
const ROWS = [
  "..............",
  "..............",
  "..............",
  ".####....H###.",
  ".####....H###.",
  ".####....H###.",
  ".####....H###.",
  ".############.",
  "##############",
];
const wheel: WheelObject = { id: "rad", kind: "wheel", x: 4, y: 2, basin: { x: 5, y: 3, width: 5, height: 4 }, seconds: 4 };
const tor: MapObject = { id: "tor", kind: "sluice", x: 12, y: 2, repairCost: [], lowersToY: 8 };

const contentOf = (rows = ROWS, change: Partial<WheelObject> = {}): GameContent => testContent(testMap(rows, { x: 3, y: 2 }, 3, [{ ...wheel, ...change }, tor]));

function game(content = contentOf(), ids: readonly string[] = ["a"]) {
  const g = testGame(content, ids);
  const change = (work: (step: Step) => void) => {
    const step: Step = { content, worldOf: g.simulation.worldOf, events: [], state: g.state() };
    work(step);
    g.patch(step.state);
  };
  return {
    ...g,
    turn: (id = "a") => g.press(id, { interact: true }),
    rain: () => change(fillWithRain),
    dig: (x: number, y: number) => change((step) => changeTiles(step, [{ x, y, tile: null }])),
    lower() {
      g.patch({ progress: { ...g.state().progress, openedSluices: ["tor"] } });
      g.run(21);
    },
    /** Das Becken von oben nach unten, `~` ist nass. */
    basin: () => [3, 4, 5, 6].map((y) => [5, 6, 7, 8, 9].map((x) => (g.world().isWet(x, y) ? "~" : ".")).join("")),
    putAt: (x: number, y: number, id = "a") => g.patchPlayer(id, { position: { x, y }, velocity: { x: 0, y: 0 } }),
  };
}
const FULL = ["~~~~~", "~~~~~", "~~~~~", "~~~~~"];
const EMPTY = [".....", ".....", ".....", "....."];

describe("Becken mit Handrad", () => {
  it("steht am Anfang voll, obwohl es kein offenes Meer hat", () => {
    const g = game();
    expect(g.basin()).toEqual(FULL);
    g.run(2);
    expect(g.basin()).toEqual(FULL);
    expect(g.state().water.pools).toHaveLength(1);
  });

  it("läuft am Rad Reihe für Reihe leer und wieder voll, so oft man will", () => {
    const g = game();
    for (let round = 0; round < 3; round++) {
      g.turn();
      g.run(2);
      expect(g.basin()).toEqual([".....", ".....", "~~~~~", "~~~~~"]);
      g.run(2);
      expect(g.basin()).toEqual(EMPTY);
      g.turn();
      g.run(2);
      expect(g.basin()).toEqual([".....", expect.any(String), "~~~~~", "~~~~~"]);
      g.run(2.1);
      expect(g.basin()).toEqual(FULL);
    }
    expect(g.state().water.surfaceY).toBe(3);
    expect(g.state().water.drained ?? []).toEqual([]);
  });

  it("sagt, wer gedreht hat, wohin es geht und wann es so weit ist", () => {
    const g = game();
    g.turn();
    expect(g.heard("wheelTurned")).toEqual([{ player: "a", wheel: "rad", to: "empty" }]);
    expect(g.heard("basinSettled")).toEqual([]);
    g.run(4);
    expect(g.heard("basinSettled")).toEqual([{ wheel: "rad", to: "empty" }]);
  });

  it("lässt das Wasser gleichmäßig sinken, nicht in ganzen Feldern", () => {
    const g = game();
    const dips = (y: number) => g.world().isUnderWater(7.5, y);
    g.turn();
    g.run(0.5);
    expect([dips(3.4), dips(3.6), dips(5.5)]).toEqual([false, true, true]);
    expect(g.world().poolTop(7, 3)).toBeCloseTo(3.53, 1);
    expect(g.world().poolTop(7, 4)).toBe(4);
  });

  it("dreht mittendrin um, wenn jemand noch einmal dreht", () => {
    const g = game();
    g.turn();
    g.run(1.5);
    g.turn();
    g.run(1.6);
    expect(g.basin()).toEqual(FULL);
    expect(g.heard("wheelTurned").map(({ to }) => to)).toEqual(["empty", "full"]);
  });

  it("gehört zu zweit beiden", () => {
    const g = game(contentOf(), ["a", "b"]);
    g.turn("a");
    g.run(4);
    expect(g.basin()).toEqual(EMPTY);
    g.turn("b");
    g.run(4.1);
    expect(g.basin()).toEqual(FULL);
    expect(g.heard("wheelTurned").map(({ player }) => player)).toEqual(["a", "b"]);
  });

  it("trägt Schwimmende mit nach unten und wieder nach oben", () => {
    const g = game();
    g.putAt(7.5, 6);
    g.turn("a");
    // Vom Becken aus reicht niemand ans Rad.
    expect(g.heard("wheelTurned")).toEqual([]);
    g.putAt(3.5, 3);
    g.turn();
    g.putAt(7.5, 6);
    g.run(5);
    expect(g.player().position.y).toBeCloseTo(7, 3);
    expect(g.player().pose).toBe("idle");
    g.putAt(3.5, 3);
    g.turn();
    g.putAt(7.5, 7);
    g.run(5, { a: { jump: true } });
    expect(g.player().position.y).toBeLessThan(5);
    expect(g.player().blackout ?? null).toBeNull();
  });

  it.each(["voll", "leer"])("entlässt jeden, der drin ist, wenn es %s ist", (how) => {
    const g = game();
    if (how === "leer") {
      g.turn();
      g.run(4);
    }
    g.putAt(5.5, 7);
    g.runUntil(() => g.player().position.x > 9.2, { a: { moveX: 1 } });
    g.runUntil(() => g.player().position.y <= 3, { a: { moveY: -1, jump: how === "voll" } });
    g.runUntil(() => g.player().position.x > 10.5, { a: { moveX: 1, moveY: -0.5 } });
    expect(g.player().position.y).toBeCloseTo(3, 1);
  });

  it("hält nur, was dicht ist: Durch ein Loch in der Wand läuft es aus und wird nicht mehr voll", () => {
    // Links neben dem Becken liegt eine trockene Kammer mit einem Abfluss, der größer ist als alles, was hineinläuft.
    const rows = ["....................", "....................", "....................", ...ROWS.slice(3, 7).map(() => ".#.......#....H###.."), ".################...", "####################"];
    const wide = testContent(testMap(rows, { x: 9, y: 2 }, 3, [{ ...wheel, x: 9, basin: { x: 10, y: 3, width: 5, height: 4 } }]));
    const g = game(wide);
    const row = (y: number) => [10, 11, 12, 13, 14].map((x) => (g.world().isWet(x, y) ? "~" : ".")).join("");
    expect([row(3), row(6)]).toEqual(["~~~~~", "~~~~~"]);
    g.dig(9, 4);
    expect([row(3), row(4), row(5)]).toEqual([".....", ".....", "~~~~~"]);
    g.turn();
    g.run(4.1);
    g.turn();
    g.run(4.1);
    expect([row(3), row(4), row(5)]).toEqual([".....", ".....", "~~~~~"]);
  });
});

describe("Was auf dem Grund liegt", () => {
  it("ist erst da, wenn das Becken leer ist, und unter Wasser wieder fort", () => {
    const content = contentOf();
    const shell: MapObject = { id: "fund", kind: "prop", x: 6, y: 6, look: "shell", usable: true, when: [{ is: "basin", wheel: "rad", stands: "empty" }] };
    const g = game({ ...content, map: { ...content.map, objects: [...content.map.objects, shell] } });
    const isThere = () => isPresent(g.state(), shell);
    expect(isThere()).toBe(false);
    g.turn();
    g.run(3);
    expect(isThere()).toBe(false);
    g.run(1);
    expect(isThere()).toBe(true);
    g.turn();
    g.run(0.1);
    expect(isThere()).toBe(false);
  });
});

describe("Becken mit Handrad, wenn das Meer gesunken ist", () => {
  it("bleibt ein Tümpel, wenn es voll war", () => {
    const g = game();
    g.lower();
    expect(g.state().water.surfaceY).toBe(8);
    expect(g.basin()).toEqual(FULL);
  });

  it("bekommt kein Wasser mehr, wenn es leer war, und das Rad sagt es", () => {
    const g = game();
    g.turn();
    g.run(4);
    g.lower();
    g.turn();
    g.run(5);
    expect(g.basin()).toEqual(EMPTY);
    expect(g.heard("wheelStuck")).toEqual([{ player: "a", wheel: "rad" }]);
  });

  it("wird vom Regen gefüllt, wenn es leer war", () => {
    const g = game();
    g.turn();
    g.run(4);
    g.rain();
    // Solange das Rad offen ist und das Meer noch dasteht, bleibt es, wie man es eingestellt hat.
    expect(g.basin()).toEqual(EMPTY);
    g.lower();
    g.rain();
    expect(g.basin()).toEqual(FULL);
    expect(g.state().water.drained).toEqual([]);
  });

  it("füllt sich auch ohne Regen nach zwei Tagen", () => {
    const g = game();
    g.turn();
    g.run(4);
    g.lower();
    const { day } = g.state().clock;
    g.patch({ clock: { day: day + 1, minuteOfDay: 1439.99 } });
    g.run(0.1);
    expect(g.basin()).toEqual(FULL);
  });

  it("lässt sich noch leeren, nur nicht mehr füllen", () => {
    const g = game();
    g.lower();
    g.turn();
    g.run(4.1);
    expect(g.basin()).toEqual(EMPTY);
    g.rain();
    expect(g.basin()).toEqual(FULL);
    g.turn();
    g.run(4.1);
    expect(g.basin()).toEqual(EMPTY);
  });

  it("bleibt mitten im Füllen stehen, wenn das Meer zu sinken beginnt", () => {
    const g = game();
    g.turn();
    g.run(4);
    g.turn();
    g.run(1.5);
    g.lower();
    expect(g.basin()).toEqual([".....", ".....", "~~~~~", "~~~~~"]);
    g.rain();
    expect(g.basin()).toEqual(FULL);
  });
});

describe("Becken mit Handrad im Spielstand", () => {
  const load = (state: GameState, content = contentOf()) => {
    const result = readSave(writeSave(state, ""), content);
    if (!("state" in result)) throw new Error(result.problem);
    return result.state;
  };
  const solo = () => game(contentOf(), [SOLO_PLAYER]);

  it("läuft nach dem Laden dort weiter, wo es war", () => {
    const g = solo();
    g.turn(SOLO_PLAYER);
    g.run(1.5);
    const loaded = load(g.state());
    expect(loaded.water).toEqual(g.state().water);
    g.patch(loaded);
    g.run(3);
    expect(g.basin()).toEqual(EMPTY);
    expect(load(g.state()).water).toEqual(g.state().water);
  });

  it("steht in alten Ständen voll da, auch wenn das Meer schon fort ist", () => {
    const old = game(testContent(testMap(ROWS, { x: 3, y: 2 }, 3, [tor])), [SOLO_PLAYER]);
    expect(old.basin()).toEqual(EMPTY);
    const g = solo();
    g.patch(load(old.state()));
    expect(g.basin()).toEqual(FULL);
    old.lower();
    g.patch(load(old.state()));
    expect(g.basin()).toEqual(FULL);
    g.run(1);
    expect(g.basin()).toEqual(FULL);
  });

  it("vergisst ein Rad, das es nicht mehr gibt, und behält das Wasser", () => {
    const loaded = load(solo().state(), testContent(testMap(ROWS, { x: 3, y: 2 }, 3, [tor])));
    expect(loaded.water.basins).toEqual([]);
    expect(loaded.water.pools).toHaveLength(1);
  });
});
