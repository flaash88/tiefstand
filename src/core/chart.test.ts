import { describe, expect, it } from "vitest";
import { MAX_MAP_SIGN_TEXT, MAX_MAP_SIGNS, type MapSignKind } from "../contracts";
import { readSave, writeSave } from "./saves";
import { createSoloSession, SOLO_PLAYER } from "./soloSession";
import { testContent, testMap } from "./testContent";
import { testGame } from "./testGame";

const WIDE = 60;
const pad = (row: string, fill: string) => row.padEnd(WIDE, fill);
/** Links ein Gang, dahinter eine Wand und eine Kammer, die niemand sieht. Rechts geht es weit hinaus. */
const cave = () =>
  testContent(testMap([
    pad("#".repeat(WIDE), "#"),
    pad("#....#..#", "."),
    pad("#....#..#", "."),
    pad("#....####", "."),
    pad("#", "."),
    pad("#", "."),
    "#".repeat(WIDE),
    "#".repeat(WIDE),
  ], { x: 2, y: 5 }));

describe("Gesehene Felder", () => {
  it("kennt, was die Figur sieht, und lässt den Rest weiß", () => {
    const g = testGame(cave());
    g.step();
    const { isSeen } = g.world();
    expect([isSeen?.(2, 5), isSeen?.(3, 1), isSeen?.(10, 5), isSeen?.(4, 6)]).toEqual([true, true, true, true]);
    expect(isSeen?.(WIDE - 2, 5)).toBe(false);
  });

  it("verrät keine Kammer hinter dem Fels", () => {
    const g = testGame(cave());
    g.run(1);
    const { isSeen } = g.world();
    expect(isSeen?.(5, 2)).toBe(true);
    expect([isSeen?.(6, 1), isSeen?.(7, 2), isSeen?.(3, 7)]).toEqual([false, false, false]);
  });

  it("zeichnet sich beim Gehen weiter und vergisst nichts", () => {
    const g = testGame(cave());
    g.run(6, { a: { moveX: 1 } });
    const { isSeen } = g.world();
    expect([isSeen?.(3, 1), isSeen?.(45, 5)]).toEqual([true, true]);
  });

  it("sieht durch ein Loch, sobald jemand es gegraben hat", () => {
    const g = testGame(cave());
    g.run(1);
    g.patch({ tileChanges: [{ x: 5, y: 2, tile: null, day: 1 }] });
    g.patchPlayer("a", { position: { x: 3.5, y: 3.9 } });
    g.step();
    expect(g.world().isSeen?.(6, 2)).toBe(true);
  });

  it("gilt zu zweit für beide", () => {
    const g = testGame(cave(), ["a", "b"]);
    g.patchPlayer("b", { position: { x: 50.5, y: 6 } });
    g.run(0.6);
    expect(g.world().isSeen?.(WIDE - 2, 5)).toBe(true);
  });

  it("fasst sich kurz: Was ganz gesehen ist, braucht ein Zeichen je Block", () => {
    const open = testContent(testMap([...Array.from({ length: 16 }, () => ".".repeat(48)), "#".repeat(48)], { x: 24, y: 15 }));
    const g = testGame(open);
    g.patchPlayer("a", { position: { x: 24.5, y: 9 } });
    g.step();
    expect(g.state().chart?.seen["1,0"]).toBe("#");
    const before = g.state().chart;
    g.step();
    expect(g.state().chart).toBe(before);
  });

  it("zählt auch links und oberhalb von Feld 0", () => {
    const base = cave();
    const g = testGame({ ...base, map: { ...base.map, x: -20, y: -3 } });
    g.patchPlayer("a", { position: { x: -17.5, y: 3 } });
    g.step();
    expect([g.world().isSeen?.(-18, 2), g.world().isSeen?.(-19, -2), g.world().isSeen?.(30, 2)]).toEqual([true, true, false]);
  });

  it("steht im Spielstand, und ein alter Stand beginnt mit einer leeren Karte", () => {
    const g = testGame(cave(), [SOLO_PLAYER]);
    g.step();
    const loaded = readSave(writeSave(g.state(), "2027-01-01T00:00:00.000Z"), cave());
    expect("state" in loaded && loaded.state.chart).toEqual(g.state().chart);
    const { chart: _chart, ...old } = g.state();
    expect(readSave(writeSave(old, ""), cave())).toHaveProperty("state");
    const broken = { ...g.state(), chart: { seen: { "0,0": "zz" }, signs: [] } };
    expect(readSave(writeSave(broken, ""), cave())).toEqual({ problem: "damaged" });
  });
});

describe("Eigene Zeichen", () => {
  const at = { x: 3, y: 4 };
  const set = (kind: MapSignKind, text = "", where = at) => ({ type: "setMapSign", at: where, kind, text }) as const;

  it("setzt, ersetzt und löscht sie, für alle gemeinsam", () => {
    const g = testGame(cave(), ["a", "b"]);
    g.command("a", set("cross", "  viel Blech "));
    expect(g.state().chart?.signs).toEqual([{ ...at, kind: "cross", text: "viel Blech", by: "a" }]);
    g.command("b", set("star"));
    expect(g.state().chart?.signs).toEqual([{ ...at, kind: "star", text: "", by: "b" }]);
    g.command("a", { type: "removeMapSign", at });
    expect(g.state().chart?.signs).toEqual([]);
    expect(g.rejections()).toEqual([]);
  });

  it("nimmt nichts an, was nicht auf die Karte gehört", () => {
    const g = testGame(cave());
    g.command("a", set("cross", "", { x: 3.5, y: 4 }));
    g.command("a", set("cross", "", { x: WIDE + 4, y: 4 }));
    g.command("a", set("skull" as MapSignKind));
    g.command("a", set("cross", "x".repeat(MAX_MAP_SIGN_TEXT + 1)));
    g.command("a", { type: "removeMapSign", at });
    expect(g.rejections()).toEqual(["unknownId", "unknownId", "unknownId", "unknownId", "unknownId"]);
    expect(g.state().chart?.signs).toEqual([]);
  });

  it("hört bei einer Höchstzahl auf, ersetzen geht weiter", () => {
    const g = testGame(cave());
    for (let i = 0; i < MAX_MAP_SIGNS; i++) g.command("a", set("cross", "", { x: i % 50, y: Math.floor(i / 50) }));
    g.command("a", set("star", "", { x: 55, y: 1 }));
    expect(g.rejections()).toEqual(["notReady"]);
    g.command("a", set("star", "", { x: 0, y: 0 }));
    expect(g.rejections()).toHaveLength(1);
    expect(g.state().chart?.signs).toHaveLength(MAX_MAP_SIGNS);
  });

  it("geht auch, während das Spiel für die Karte stillsteht", () => {
    const session = createSoloSession(cave(), { seed: 1 });
    session.setPaused(true);
    session.dispatch(set("anchor", "Hafen"));
    expect(session.state.chart?.signs).toHaveLength(1);
    session.dispatch({ type: "removeMapSign", at });
    expect(session.state.chart?.signs).toEqual([]);
    expect(session.state.tick).toBe(0);
  });
});
