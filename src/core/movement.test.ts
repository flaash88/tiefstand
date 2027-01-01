import { describe, expect, it } from "vitest";
import { testContent, testMap, testTuning } from "./testContent";
import { testGame } from "./testGame";

const game = (rows: string[], spawn: { x: number; y: number }, surfaceY?: number) =>
  testGame(testContent(testMap(rows, spawn, surfaceY)));

describe("Sprung verzeiht", () => {
  /** Links Boden, ab x = 3 Abgrund. */
  const LEDGE = ["........", "........", "........", "###.....", "###.....", "###.....", "###.....", "########"];
  const walkOff = () => {
    const g = game(LEDGE, { x: 1, y: 2 });
    g.runUntil(() => g.player().pose === "fall", { a: { moveX: 1 } });
    return g;
  };

  it("kurz nach der Kante", () => {
    const g = walkOff();
    g.run(0.05, { a: { moveX: 1 } });
    g.step({ a: { moveX: 1, jump: true } });
    expect(g.heard("playerJumped")).toHaveLength(1);
    expect(g.player().velocity.y).toBeLessThan(0);
  });

  it("aber nicht mehr viel später und nicht doppelt", () => {
    const late = walkOff();
    late.run(0.15);
    late.press("a", { jump: true });
    expect(late.heard("playerJumped")).toHaveLength(0);

    const twice = game(LEDGE, { x: 1, y: 2 });
    twice.press("a", { jump: true });
    twice.press("a", { jump: true });
    twice.run(0.3);
    expect(twice.heard("playerJumped")).toHaveLength(1);
  });

  it("nicht doppelt, wenn der Kopf sofort an die Decke stößt", () => {
    const g = game(["####", "....", "....", "####"], { x: 1, y: 2 });
    for (let i = 0; i < 2; i++) g.press("a", { jump: true });
    expect(g.heard("playerJumped")).toHaveLength(1);
  });

  const HIGH = ["....", "....", "....", "....", "####"];
  const stepsToLand = () => {
    const g = game(HIGH, { x: 1, y: 1 });
    return g.runUntil(() => g.heard("playerLanded").length > 0);
  };

  it("kurz vor der Landung", () => {
    const g = game(HIGH, { x: 1, y: 1 });
    for (let i = 0; i < stepsToLand() - 4; i++) g.step();
    g.press("a", { jump: true });
    g.run(0.1);
    expect(g.heard("playerJumped")).toHaveLength(1);
  });

  it("aber nicht, wenn der Druck zu früh kam", () => {
    const g = game(HIGH, { x: 1, y: 1 });
    for (let i = 0; i < stepsToLand() - 12; i++) g.step();
    g.press("a", { jump: true });
    g.run(0.5);
    expect(g.heard("playerJumped")).toHaveLength(0);
  });
});

describe("Klettern", () => {
  /** Leiter in Spalte 3 von Zeile 2 bis 5, daneben rechts ein Sims auf Höhe der Leiteroberkante. */
  const SHAFT = [".......", ".......", "...H###", "...H###", "...H###", "...H###", "#######"];
  const atLadder = () => game(SHAFT, { x: 3, y: 5 });

  it("geht mit Klettertempo nach oben und hält ohne Eingabe fest", () => {
    const g = atLadder();
    g.run(0.5, { a: { moveY: -1 } });
    expect(g.player().position.y).toBeCloseTo(4.5);
    expect(g.player().pose).toBe("climb");
    g.run(0.5);
    expect(g.player().position.y).toBeCloseTo(4.5);
    expect(g.player().pose).toBe("climb");
  });

  it("endet oben sicher stehend auf der Leiter, und seitlich geht es auf den Sims", () => {
    const g = atLadder();
    g.run(3, { a: { moveY: -1 } });
    expect(g.player()).toMatchObject({ position: { y: 2 }, pose: "idle" });
    g.run(1);
    expect(g.player().position.y).toBe(2);
    g.run(0.3, { a: { moveX: 1 } });
    expect(g.player().position).toEqual({ x: expect.closeTo(5.3), y: 2 });
  });

  it("geht von oben auch wieder hinunter bis zum Boden", () => {
    const g = atLadder();
    g.run(3, { a: { moveY: -1 } });
    g.run(0.5, { a: { moveY: 1 } });
    expect(g.player().pose).toBe("climb");
    expect(g.player().position.y).toBeCloseTo(3.5);
    g.run(2, { a: { moveY: 1 } });
    expect(g.player()).toMatchObject({ position: { y: 6 }, pose: "idle" });
  });

  it("rutscht mit schrägem Daumen nicht von der Leiter, sondern zieht sich in ihre Mitte", () => {
    const g = atLadder();
    g.patchPlayer("a", { position: { x: 3.42, y: 6 } });
    g.run(0.6, { a: { moveX: -0.6, moveY: -0.8 } });
    expect(g.player().pose).toBe("climb");
    expect(g.player().position.x).toBeCloseTo(3.5);
  });

  it("lässt sich mit einem Sprung verlassen, auch bei gehaltenem Stick", () => {
    const g = atLadder();
    g.run(0.3, { a: { moveY: -1 } });
    g.step({ a: { moveY: -1, jump: true } });
    g.run(0.05, { a: { moveY: -1, jump: true } });
    expect(g.player().pose).toBe("jump");
    expect(g.heard("playerJumped")).toHaveLength(1);
  });

  it("beginnt nicht von selbst: Wer vorbeifällt, fällt", () => {
    const g = game(["...", ".H.", ".H.", ".H.", "###"], { x: 1, y: 2 });
    g.run(1);
    expect(g.player()).toMatchObject({ position: { y: 4 }, pose: "idle" });
  });

  it("fängt einen Sprung von oben auf der Leiteroberkante ab", () => {
    const g = game(["...", "...", "...", "...", ".H.", ".H.", "###"], { x: 1, y: 1 });
    g.run(1);
    expect(g.player()).toMatchObject({ position: { y: 4 }, pose: "idle" });
  });
});

describe("Tauchen", () => {
  const row = "..........";
  /** Tiefes Becken, Wasser ab Zeile 3. */
  const SEA = [row, row, row, ...Array.from({ length: 12 }, () => row), "##########"];
  const diver = (y = 8) => {
    const g = game(SEA, { x: 4, y }, 3);
    g.step();
    return g;
  };

  it("sinkt ohne Eingabe langsam", () => {
    const g = diver();
    const from = g.player().position.y;
    g.run(1);
    const sunk = g.player().position.y - from;
    expect(g.player().pose).toBe("swim");
    expect(g.player().velocity.y).toBeCloseTo(testTuning.player.swimSpeed * testTuning.player.waterGravityFactor);
    expect(sunk).toBeGreaterThan(0.5);
    expect(sunk).toBeLessThan(1.5);
  });

  it("schwimmt in alle Richtungen mit Schwimmtempo", () => {
    const g = diver();
    g.run(0.5, { a: { moveX: 1 } });
    expect(g.player().velocity.x).toBeCloseTo(4);
    g.run(0.5, { a: { moveX: -1, moveY: 1 } });
    expect(g.player().velocity).toEqual({ x: expect.closeTo(-4), y: expect.closeTo(4) });
    g.run(0.5, { a: { moveY: -1 } });
    expect(g.player().velocity).toEqual({ x: expect.closeTo(0), y: expect.closeTo(-4) });
    g.run(0.5);
    g.run(0.5, { a: { jump: true } });
    expect(g.player().velocity.y).toBeCloseTo(-4);
  });

  it("bremst beim Eintauchen, statt hart anzuhalten", () => {
    const g = game(SEA, { x: 4, y: 1 }, 6);
    g.runUntil(() => g.heard("playerEnteredWater").length > 0);
    const speed = g.player().velocity.y;
    g.step();
    expect(g.player().velocity.y).toBeLessThan(speed);
    expect(g.player().velocity.y).toBeGreaterThan(speed / 2);
  });

  it("treibt nach einem Sprung aus dem Wasser von selbst wieder oben", () => {
    const g = diver(5);
    g.run(2, { a: { moveY: -1 } });
    g.run(0.3, { a: { jump: true } });
    expect(g.heard("playerJumped")).toHaveLength(1);
    g.run(4);
    expect(g.player().pose).toBe("swim");
    expect(g.player().airSeconds).toBe(30);
  });

  it("sinkt weiter, wer wirklich hinuntergetaucht ist", () => {
    const g = diver(5);
    g.run(2, { a: { moveY: -1 } });
    g.run(1, { a: { moveY: 1 } });
    const { y } = g.player().position;
    g.run(1);
    expect(g.player().position.y).toBeGreaterThan(y);
  });

  it("treibt an der Oberfläche mit dem Kopf über Wasser, ohne zu hüpfen", () => {
    const g = diver(5);
    g.run(2, { a: { moveY: -1 } });
    const { y } = g.player().position;
    g.run(1);
    expect(g.player().position.y).toBeCloseTo(y);
    expect(g.player().airSeconds).toBe(30);
    expect(g.heard("playerLeftWater")).toEqual([]);
  });

  it("springt von der Oberfläche aus ans Ufer", () => {
    const shore = ["......", "......", "......", "...###", "...###", "...###", "...###", "######"];
    const g = game(shore, { x: 1, y: 5 }, 4);
    g.run(2, { a: { moveY: -1 } });
    g.run(0.5, { a: { moveX: 1, jump: true } });
    g.run(0.5, { a: { moveX: 1 } });
    expect(g.heard("playerJumped")).toHaveLength(1);
    expect(g.player().position.y).toBe(3);
  });

  it("meldet Ein- und Auftauchen", () => {
    const g = game(["......", "......", "......", "...###", "...###", "######"], { x: 4, y: 2 }, 3);
    g.run(0.8, { a: { moveX: -1 } });
    expect(g.heard("playerEnteredWater")).toEqual([{ player: "a" }]);
    g.run(1, { a: { moveY: -1 } });
    g.run(0.8, { a: { moveX: 1, jump: true } });
    expect(g.heard("playerLeftWater")).toEqual([{ player: "a" }]);
  });
});

describe("An Land kommen", () => {
  /** Wasser ab Zeile 4, rechts Ufer mit der Oberkante in Zeile `top`. */
  const shore = (top: number, roof = -1) => [
    ...Array.from({ length: 9 }, (_, y) => (y === roof ? "...#####" : y < top ? "........" : "....####")),
    "########",
  ];
  const floating = (rows: string[]) => {
    const g = game(rows, { x: 1, y: 6 }, 4);
    g.run(2, { a: { moveY: -1 } });
    g.run(0.3);
    expect(g.player().airSeconds).toBe(30);
    return g;
  };

  it.each([
    ["nur zur Seite", { moveX: 1 }],
    ["zur Seite und nach oben", { moveX: 1, moveY: -1 }],
    ["mit schrägem Daumen", { moveX: 0.8, moveY: -0.5 }],
    ["mit gehaltener Sprungtaste", { moveX: 1, jump: true }],
  ])("steigt ans Ufer, wer dagegenschwimmt: %s", (_, input) => {
    for (const top of [3, 4]) {
      const g = floating(shore(top));
      g.run(2, { a: { jump: "jump" in input } });
      g.run(1.5, { a: input });
      expect(g.player().position.y, `Ufer in Zeile ${top}`).toBe(top);
      expect(g.player().position.x).toBeGreaterThan(4);
    }
  });

  it("springt dabei nur so hoch wie nötig und nur einmal", () => {
    const g = floating(shore(3));
    let highest = 99;
    for (let i = 0; i < 90; i++) {
      g.step({ a: { moveX: 1 } });
      highest = Math.min(highest, g.player().position.y);
    }
    expect(highest).toBeLessThan(3);
    expect(highest).toBeGreaterThan(2.6);
    expect(g.heard("playerJumped")).toHaveLength(1);
  });

  it("bleibt ruhig im Wasser, wenn das Ufer zu hoch ist oder oben kein Platz ist", () => {
    for (const rows of [shore(2), shore(3, 1)]) {
      const g = floating(rows);
      const { y } = g.player().position;
      g.run(2, { a: { moveX: 1 } });
      expect(g.player().position.y).toBeCloseTo(y);
      expect(g.heard("playerJumped")).toEqual([]);
    }
  });

  it("holt niemanden heraus, der hinuntertaucht oder nur danebentreibt", () => {
    const down = floating(shore(3));
    down.run(1.5, { a: { moveX: 1, moveY: 1 } });
    expect(down.player().position.y).toBeGreaterThan(6);
    const idle = floating(shore(3));
    idle.run(0.4, { a: { moveX: 1, moveY: 1 } });
    idle.run(3);
    expect(idle.heard("playerJumped")).toEqual([]);
  });

  /** Leiter in Spalte 2, daneben ein Sims, zu dem oben `missing` Sprossen fehlen. */
  const shortLadder = (missing: number) => {
    const g = game(Array.from({ length: 9 }, (_, y) => (y === 8 ? "######" : `..${y < 3 + missing ? "." : "H"}${y < 3 ? "..." : "###"}`)), { x: 2, y: 7 });
    g.run(3, { a: { moveY: -1 } });
    return g;
  };

  it("schafft von der Leiter auch die eine Stufe, die ihr fehlt", () => {
    for (const input of [{ moveX: 1 }, { moveX: 1, moveY: -1 }, { moveX: 0.8, moveY: -0.5 }]) {
      const g = shortLadder(1);
      expect(g.player().position.y).toBe(4);
      g.run(0.6, { a: input });
      expect(g.player().position.y).toBe(3);
      expect(g.player().position.x).toBeGreaterThan(3);
    }
  });

  it("hebt niemanden über mehr als eine Stufe, dafür gibt es den Sprung", () => {
    const g = shortLadder(2);
    g.run(1, { a: { moveX: 1 } });
    expect(g.player().position.y).toBe(5);
    expect(g.heard("playerJumped")).toEqual([]);
  });

  it("springt an Land nicht von selbst vor einer Stufe", () => {
    const g = game(["......", "......", "......", "...###", "######"], { x: 1, y: 3 });
    g.run(1, { a: { moveX: 1 } });
    expect(g.player().position.y).toBe(4);
  });
});

describe("Luft", () => {
  const POOL = ["....", "....", "....", "....", "....", "####"];
  const diver = () => {
    const g = game(POOL, { x: 1, y: 4 }, 1);
    g.step();
    return g;
  };

  it("nimmt unter Wasser pro Sekunde um eine Sekunde ab", () => {
    const g = diver();
    const before = g.player().airSeconds;
    g.run(3);
    expect(g.player().airSeconds).toBeCloseTo(before - 3);
  });

  it("füllt sich an der Luft in der vorgegebenen Zeit und nicht darüber hinaus", () => {
    const g = game(["....", "....", "####"], { x: 1, y: 1 });
    g.patchPlayer("a", { airSeconds: 0.001 });
    g.run(1);
    expect(g.player().airSeconds).toBeCloseTo(15, 1);
    g.run(2);
    expect(g.player().airSeconds).toBe(30);
  });

  it("warnt einmal pro Tauchgang", () => {
    const g = diver();
    g.patchPlayer("a", { airSeconds: 8.5 });
    g.run(2);
    expect(g.heard("airLow")).toEqual([{ player: "a", airSeconds: expect.closeTo(8, 1) }]);
  });

  it("aufgebraucht heißt: im Hafen aufwachen, mit voller Luft und allem Besitz", () => {
    const g = game(POOL, { x: 1, y: 1 }, 3);
    g.give("a", { chalk: 3 });
    g.patchPlayer("a", { position: { x: 2.5, y: 5 }, airSeconds: 0.5 });
    g.run(1.52);
    expect(g.heard("airDepleted")).toEqual([{ player: "a" }]);
    expect(g.player().position.x).toBe(1.5);
    expect(g.player().position.y).toBeLessThan(2.2);
    expect(g.player().airSeconds).toBe(30);
    expect(g.counts()).toEqual({ chalk: 3 });
  });

  it("weckt einen nie in etwas Gebautem auf", () => {
    const g = game(["......", "......", "###...", "###...", "######"], { x: 1, y: 1 }, 2);
    g.give("a", { block: 2 });
    g.command("a", { type: "selectPlaceable", item: "block" });
    // Von links auf das Startfeld bauen, dann im Becken die Luft ausgehen lassen.
    g.patchPlayer("a", { position: { x: 0.5, y: 2 }, facing: "right" });
    for (let i = 0; i < 2; i++) g.press("a", { build: true });
    g.patchPlayer("a", { position: { x: 4.5, y: 4 }, airSeconds: 0.5 });
    g.runUntil(() => g.heard("airDepleted").length > 0);
    expect(g.player().position.x).toBe(1.5);
    expect([g.world().tileAt(1, 0), g.world().tileAt(1, 1)]).toEqual([null, null]);
  });

  it("wird durch das getragene Gerät mehr, nicht durch die Summe", () => {
    const g = game(["....", "....", "####"], { x: 1, y: 1 });
    g.dress("a", { bottle: 1, tank: 1 });
    g.run(3);
    expect(g.player()).toMatchObject({ maxAirSeconds: 55, airSeconds: 55 });
  });

  it("verbraucht nicht, wer abwesend ist", () => {
    const g = diver();
    g.command("a", { type: "setAway", away: true });
    const before = g.player().airSeconds;
    g.run(5);
    expect(g.player().airSeconds).toBe(before);
  });
});
