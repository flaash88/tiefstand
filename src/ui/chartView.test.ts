import { describe, expect, it } from "vitest";
import type { GameState, MapSign, WorldView } from "../contracts";
import { createSoloSession } from "../core/soloSession";
import { loadContent } from "../engine/content";
import { dryRows, drawnArea, goalText, inWorld, keepNear, levelLines, marksOf, nextZoom, onSheet, placeWords, seaAt, signAt, startAt, startZoom, tileAt, zoomAt, type Frame } from "./chartView";
import { overlaps } from "./place";

const content = loadContent();
const session = createSoloSession(content, { seed: 1 });
const frame: Frame = { center: { x: 50, y: 20 }, zoom: 6, width: 600, height: 400 };
const sign = (x: number, y: number, text = ""): MapSign => ({ x, y, kind: "star", text, by: "solo" });

describe("Ausschnitt der Karte", () => {
  it("rechnet hin und zurück", () => {
    expect(onSheet(frame, frame.center)).toEqual({ x: 300, y: 200 });
    expect(inWorld(frame, onSheet(frame, { x: 12, y: 7 }))).toEqual({ x: 12, y: 7 });
    expect(tileAt(frame, { x: 305, y: 199 })).toEqual({ x: 50, y: 19 });
  });

  it("hält beim Vergrößern die Stelle unter der Maus fest", () => {
    const at = { x: 480, y: 90 };
    const closer = zoomAt(frame, 8, at);
    const [before, after] = [inWorld(frame, at), inWorld(closer, at)];
    expect(after.x).toBeCloseTo(before.x, 0);
    expect(after.y).toBeCloseTo(before.y, 0);
  });

  it("hört an beiden Enden des Maßstabs auf", () => {
    expect(nextZoom(12, 1)).toBe(12);
    expect(nextZoom(3, -1)).toBe(3);
    expect(nextZoom(6, 1)).toBe(8);
  });

  it("legt alles Gezeichnete in die Mitte, wenn es passt, sonst die Figur", () => {
    const area = { left: 40, top: 0, right: 80, bottom: 30 };
    expect(startAt(area, { x: 45, y: 8 }, frame)).toEqual({ x: 60, y: 15 });
    expect(startAt({ ...area, right: 900 }, { x: 45, y: 8 }, frame)).toEqual({ x: 45, y: 15 });
    expect(startAt(null, { x: 45, y: 8 }, frame)).toEqual({ x: 45, y: 8 });
  });

  it("beginnt näher, solange erst wenig gezeichnet ist", () => {
    const area = { left: 40, top: 0, right: 76, bottom: 22 };
    expect(startZoom(area, frame)).toBe(8);
    expect(startZoom({ ...area, right: 110 }, frame)).toBe(6);
    expect(startZoom({ ...area, bottom: 50 }, frame)).toBe(6);
    expect(startZoom(null, frame)).toBe(6);
  });

  it("lässt niemanden ins leere Papier hinausschieben", () => {
    const area = { left: 40, top: 0, right: 80, bottom: 30 };
    expect(keepNear({ x: 500, y: -90 }, area, { x: 50, y: 8 })).toEqual({ x: 80, y: 0 });
    expect(keepNear({ x: 60, y: 9 }, area, { x: 50, y: 8 })).toEqual({ x: 60, y: 9 });
  });

  it("findet genau, was schon gezeichnet ist, auch links vom Nullpunkt", () => {
    const seen = new Set(["-3,2", "5,20"]);
    expect(drawnArea({ seen: { "-1,0": "x", "0,0": "x", "0,1": "x" } }, (x, y) => seen.has(`${x},${y}`))).toEqual({ left: -3, top: 2, right: 6, bottom: 21 });
    expect(drawnArea({ seen: {} }, () => true)).toBeNull();
  });
});

describe("Was auf der Karte steht", () => {
  it("nennt unter dem Kreis, wohin der Schritt führt, für jeden Schritt mit einem Ziel", () => {
    const { progress } = session.state;
    for (const { id: quest, steps } of content.quests) {
      const title = content.texts.quests[quest]?.title;
      const at = (step: string | null) => goalText({ content, state: { ...session.state, progress: { ...progress, quests: [{ quest, status: "active", step }] } } }, quest);
      expect(at(null)).toBe(title);
      const withGoal = steps.filter(({ target }) => target);
      expect(withGoal.filter(({ id }) => at(id) === title)).toEqual([]);
    }
  });

  const withThings: GameState = {
    ...session.state,
    chart: { seen: {}, signs: [sign(50, 7, "Bett")] },
    bundles: [
      { id: "b1", owner: "solo", position: { x: 80.5, y: 20 }, items: [] },
      { id: "b2", owner: "zweiter", position: { x: 30.5, y: 20 }, items: [] },
    ],
    placed: [
      { id: "r1", item: "rest-place", kind: "restPlace", x: 40, y: 12, isUpgraded: false },
      { id: "p1", item: "pump", kind: "pump", x: 41, y: 12, isRunning: true },
    ],
  };
  const marks = marksOf({ ...session, state: withThings, content, localPlayer: "solo" });

  it("nennt Zeichen, Rastplatz, Bündel und zuletzt die eigene Figur", () => {
    expect(marks.map(({ kind, text }) => [kind, text])).toEqual([["star", "Bett"], ["restPlace", "Rastplatz"], ["bundle", "Dein Bündel"], ["bundle", "Ein Bündel"], ["figure", "Du"]]);
  });

  it("nennt nichts, was in der Karte selbst liegt", () => {
    const plain = marksOf({ state: session.state, content, localPlayer: "solo" });
    expect(plain.map(({ kind }) => kind)).toEqual(["figure"]);
  });

  it("zeigt den heutigen Wasserstand zuerst und dann die früheren mit ihrem Tag", () => {
    const water = { ...session.state.water, surfaceY: 31, former: [{ surfaceY: 11, day: 1 }, { surfaceY: 20, day: 3 }] };
    expect(levelLines({ state: { ...session.state, water }, world: session.world }).map(({ name, level }) => [name, level])).toEqual([["Heute", "8,0 m"], ["Tag 3", "19,0 m"], ["Tag 1", "28,0 m"]]);
  });

  it("trifft das nähere von zwei Zeichen und daneben keines", () => {
    const signs = [sign(50, 20), sign(52, 20)];
    expect(signAt(signs, frame, onSheet(frame, { x: 52.2, y: 20.5 }), 10)).toBe(signs[1]);
    expect(signAt(signs, frame, { x: 10, y: 10 }, 10)).toBeNull();
  });
});

describe("Wörter auf der Karte", () => {
  const sheet = { width: 400, height: 300 };
  const word = (x: number, y: number) => ({ box: { left: x - 10, right: x + 10, top: y - 10, bottom: y + 10 }, width: 60, height: 14 });
  const boxAt = (at: { x: number; y: number } | null) => ({ left: at?.x ?? NaN, top: at?.y ?? NaN, right: (at?.x ?? NaN) + 60, bottom: (at?.y ?? NaN) + 14 });

  it("stehen rechts neben ihrem Bild", () => {
    expect(placeWords([word(100, 100)], sheet)).toEqual([{ x: 114, y: 93 }]);
  });

  it("weichen am Blattrand nach innen aus", () => {
    const [at] = placeWords([word(385, 100)], sheet);
    expect(at?.x).toBeLessThan(330);
  });

  it("stehen auf Wunsch darunter, außer dort ist schon etwas", () => {
    const region = { ...word(200, 100), isBelow: true };
    expect(placeWords([region], sheet)).toEqual([{ x: 170, y: 114 }]);
    expect(placeWords([region, word(200, 122)], sheet)[0]).toEqual({ x: 170, y: 72 });
  });

  it("bleiben lieber weg, als ein anderes zu verdecken", () => {
    const crowd = Array.from({ length: 30 }, (_, i) => word(200 + (i % 3), 100 + (i % 4)));
    const boxes = placeWords(crowd, sheet).filter((at) => at !== null).map(boxAt);
    expect(boxes.length).toBeGreaterThan(1);
    expect(boxes.length).toBeLessThan(crowd.length);
  });

  it("liegen nicht aufeinander und nicht auf fremden Bildern", () => {
    const words = [word(100, 100), word(150, 100), word(100, 130)];
    const boxes = placeWords(words, sheet).map(boxAt);
    for (const [i, box] of boxes.entries()) {
      for (const other of boxes.slice(i + 1)) expect(overlaps(box, other)).toBe(false);
      for (const { box: picture } of words) expect(overlaps(box, picture)).toBe(false);
    }
  });
});

describe("Was danach trocken liegt", () => {
  it("fasst Felder nebeneinander zusammen und sucht nur in gesehenen Blöcken", () => {
    const dry = new Set(["1,2", "2,2", "3,2", "5,2", "15,3", "16,3", "-1,2"]);
    const dries = (x: number, y: number) => dry.has(`${x},${y}`);
    const rows = (...seen: string[]) => [...dryRows(Object.fromEntries(seen.map((key) => [key, "x"])), dries)];
    expect(rows("0,0", "5,5")).toEqual([["0,0", [{ left: 1, right: 4, y: 2 }, { left: 5, right: 6, y: 2 }, { left: 15, right: 16, y: 3 }]]]);
    expect(rows("-1,0")).toEqual([["-1,0", [{ left: -1, right: 0, y: 2 }]]]);
    expect(rows()).toEqual([]);
  });
});

describe("Wo die Linie des Meeres läuft", () => {
  /** `~` ist Meer, `o` ein Becken, `.` Luft. */
  const line = (row: string, surfaceY = 5) => {
    const at = (x: number, y: number) => (y === 5 ? row[x] : undefined);
    const cells = [...row].flatMap((tile, x) => (tile === "o" ? [{ x, y: 5 }] : []));
    const isSea = seaAt({
      state: { water: { surfaceY, pools: [{ surfaceY: 3, cells }] } } as unknown as GameState,
      world: { isWet: (x: number, y: number) => at(x, y) === "~" || at(x, y) === "o", isSolid: (x: number, y: number) => at(x, y) === "#" } as unknown as WorldView,
    });
    return [...row].map((_, x) => (isSea(x + 0.25) ? "~" : "-") + (isSea(x + 0.75) ? "~" : "-")).join(" ");
  };

  it("nur über dem Meer, nicht durch Becken und trockene Höhlen daneben", () => {
    expect(line("~~##oo##..")).toBe("~~ ~~ ~- -- -- -- -- -- -- --");
  });

  it("auch während das Meer sinkt", () => {
    expect(line("~#o", 4.3)).toBe("~~ ~- --");
  });

  it("nicht über einen trockenen Spalt hinaus", () => {
    expect(line("~.#~")).toBe("~~ -- -~ ~~");
  });
});
