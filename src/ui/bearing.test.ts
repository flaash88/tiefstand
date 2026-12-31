import { describe, expect, it } from "vitest";
import type { GameContent, GameState, MapObject, PlayerState, QuestDef, QuestState, QuestStep } from "../contracts";
import { createSoloSession } from "../core/soloSession";
import { testContent, testMap } from "../core/testContent";
import { loadContent } from "../engine/content";
import texts from "../../content/texte/oberflaeche.json";
import { chosenQuest, createBearings, createFooting, createRegions, deflection, waysToBundles } from "./bearing";
import { bearingText } from "./compass";
import { ownPlayer } from "./views";

const active = (quest: string, step = "schritt"): QuestState => ({ quest, status: "active", step });
const questWith = (step: Omit<QuestStep, "id" | "done">): QuestDef => ({ id: "suche", steps: [{ id: "schritt", done: { on: { on: "gameStart" } }, ...step }] });

/** Stellt die Figur auf ein Feld und fragt, was der Kompass zeigt. */
function compassIn(content: GameContent, progress: Partial<GameState["progress"]> = { quests: [active("suche")] }) {
  const session = createSoloSession(content, { seed: 1 });
  const state: GameState = { ...session.state, progress: { ...session.state.progress, ...progress } };
  const game = { content, state, world: session.world };
  const bearings = createBearings(game);
  const standing = (x: number, y: number): PlayerState => ({ ...ownPlayer(session), position: { x: x + 0.5, y: y + 1 } });
  const regions = createRegions(game);
  return { at: (x: number, y: number, quest = "suche") => bearings(quest, standing(x, y)), regionAt: (x: number, y: number) => regions("suche", standing(x, y)), standing, state };
}

const DING: MapObject = { id: "ding", kind: "prop", x: 35, y: 2, look: "chessboard", usable: true };
const hall = (rows: readonly string[], step: Omit<QuestStep, "id" | "done">, object = DING) =>
  testContent(testMap(rows, { x: 1, y: 2 }, 100, [object]), { quests: [questWith(step)] });

describe("Kompass", () => {
  const open = [".".repeat(40), ".".repeat(40), ".".repeat(40), "#".repeat(40)];
  const toThing = { target: { to: "object", object: "ding" } } as const;

  it("zeigt Richtung und Entfernung in Schritten", () => {
    const compass = compassIn(hall(open, toThing));
    expect(compass.at(5, 2)).toEqual({ kind: "way", dx: 30, steps: 30, slope: "level" });
    expect(compass.at(38, 2)).toMatchObject({ kind: "near" });
  });

  it("lässt auf zwölf Felder los", () => {
    const compass = compassIn(hall(open, toThing));
    expect(compass.at(22, 2)?.kind).toBe("way");
    expect(compass.at(23, 2)?.kind).toBe("near");
  });

  it("zeigt hinter einer Wand weiter die Richtung", () => {
    const wall = open.map((row) => `${row.slice(0, 30)}#${row.slice(31)}`);
    expect(compassIn(hall(wall, toThing)).at(28, 2)).toMatchObject({ kind: "way", dx: 7 });
  });

  it("sagt, ob es hinauf oder hinunter geht", () => {
    const shaft = Array.from({ length: 40 }, () => "....").concat("####");
    const deep = { ...DING, x: 2, y: 38 };
    const compass = compassIn(hall(shaft, toThing, deep));
    expect(compass.at(2, 5)).toMatchObject({ kind: "way", slope: "down" });
    expect(compass.at(2, 30)).toEqual({ kind: "near", slope: "down" });
    expect(compass.at(2, 38)).toEqual({ kind: "near", slope: "level" });
  });

  it("führt bei Höhlen zuerst zum Zugang und erst drinnen zum Ziel", () => {
    // Der Zugang liegt links, zwei Felder hoch. Über der Höhle geht man auf dem Fels.
    const cave = [".".repeat(40), ".".repeat(40), `...${"#".repeat(37)}`, `${".".repeat(39)}#`, `${".".repeat(39)}#`, "#".repeat(40)];
    const compass = compassIn(hall(cave, toThing, { ...DING, y: 4, entrance: { x: 3, y: 4 } }));
    expect(compass.at(34, 1)).toMatchObject({ kind: "way", dx: -31, slope: "down" });
    expect(compass.at(1, 4)).toMatchObject({ kind: "way", dx: 2 });
    expect(compass.at(6, 4)).toMatchObject({ kind: "way", dx: 29 });
    expect(compass.at(30, 4)).toMatchObject({ kind: "near" });
  });

  it("bleibt beim Zugang, wenn die Höhle verschüttet ist", () => {
    const shut = [".".repeat(40), ".".repeat(40), "#".repeat(40), `...#${".".repeat(36)}`, "#".repeat(40)];
    expect(compassIn(hall(shut, toThing, { ...DING, y: 3, entrance: { x: 2, y: 3 } })).at(30, 1)).toMatchObject({ kind: "way", dx: -28 });
  });

  it("nennt mitten in einer Gegend keine Höhe, sonst verriete er die Stelle", () => {
    const shaft = Array.from({ length: 30 }, () => "....").concat("####");
    const compass = compassIn(hall(shaft, { target: { to: "area", x: 0, y: 12, width: 4, height: 14 } }));
    for (const y of [13, 18, 25]) expect(compass.at(1, y)).toEqual({ kind: "near", slope: "level" });
    expect(compass.at(1, 9)).toEqual({ kind: "near", slope: "down" });
  });

  it("nennt statt einer Richtung, worauf man wartet", () => {
    const bearing = compassIn(hall(open, { ...toThing, waitsFor: { on: "hour", hour: 19 } })).at(5, 2);
    expect(bearing).toEqual({ kind: "waits", hour: 19 });
    expect(bearing && bearingText(bearing)).toContain("19 Uhr");
  });

  it("schweigt zu Beendetem, Unbekanntem und Schritten ohne Ort", () => {
    expect(compassIn(hall(open, toThing), { quests: [{ quest: "suche", status: "done", step: null }] }).at(5, 2)).toBeNull();
    expect(compassIn(hall(open, toThing)).at(5, 2, "fremd")).toBeNull();
    expect(compassIn(hall(open, {})).at(5, 2)).toBeNull();
    expect(compassIn(hall(open, { target: { to: "object", object: "fort" } })).at(5, 2)).toBeNull();
  });

  it("zeigt nur die eigenen Bündel, das nächste zuerst", () => {
    const { standing, state } = compassIn(hall(open, toThing));
    const me = standing(10, 2);
    const bundle = (id: string, owner: string, x: number) => ({ id, owner, position: { x, y: 3 }, items: [] });
    const bundles = [bundle("weit", me.id, 30), bundle("fremd", "schwester", 11), bundle("nah", me.id, 4)] as unknown as GameState["bundles"];
    const ways = waysToBundles({ content: hall(open, toThing), state: { ...state, bundles } as GameState }, me);
    expect(ways.map(({ dx }) => dx)).toEqual([-6.5, 19.5]);
  });
});

describe("Im Sprung", () => {
  const open = Array.from({ length: 12 }, () => ".".repeat(40)).concat("#".repeat(40));
  const content = hall(open, { target: { to: "object", object: "ding" } }, { ...DING, y: 11 });

  /** Ein Sprung aus dem Stand: So hoch kommt man, und so sieht der Kompass es. */
  const hop = (x: number, heights: readonly number[]) => {
    const { standing, state } = compassIn(content);
    const session = createSoloSession(content, { seed: 1 });
    const bearings = createBearings({ content, state, world: session.world });
    const footing = createFooting();
    return heights.map((height) => {
      const { position, ...rest } = standing(x, 11);
      const player: PlayerState = { ...rest, position: { ...position, y: position.y - height }, pose: height > 0 ? "jump" : "idle" };
      return bearings("suche", player, footing(player));
    });
  };

  it("bleibt die Anzeige stehen, neben dem Ziel, weiter weg und an der Grenze dazwischen", () => {
    for (const x of [33, 23, 22, 21, 5]) {
      const seen = hop(x, [0, 1.2, 2.4, 1.2, 0]);
      for (const bearing of seen) expect(bearing).toEqual(seen[0]);
    }
  });

  it("zählt ein tiefer Sturz trotzdem", () => {
    const footing = createFooting();
    const { standing } = compassIn(content);
    footing({ ...standing(5, 2), pose: "idle" });
    expect(footing({ ...standing(5, 4), pose: "fall" }).position.y).toBe(3);
    expect(footing({ ...standing(5, 8), pose: "fall" }).position.y).toBe(9);
  });
});

describe("Welche Aufgabe der Kompass zeigt", () => {
  const state = (...quests: QuestState[]) => ({ progress: { quests } as unknown as GameState["progress"] });

  it("bleibt bei der ersten, auch wenn neue dazukommen", () => {
    expect(chosenQuest(state(active("haupt")), null)).toBe("haupt");
    expect(chosenQuest(state(active("haupt"), active("neu")), null)).toBe("haupt");
  });

  it("folgt der eigenen Wahl, bis sie zu Ende ist", () => {
    expect(chosenQuest(state(active("haupt"), active("neu")), "neu")).toBe("neu");
    expect(chosenQuest(state(active("haupt"), { quest: "neu", status: "done", step: null }), "neu")).toBe("haupt");
    expect(chosenQuest(state(), "neu")).toBeNull();
  });
});

describe("Anzeige", () => {
  it("schlägt nach der richtigen Seite aus und nie bis zum Rand", () => {
    const parts = [-900, -40, -5, 0, 5, 40, 900].map(deflection);
    expect(parts).toEqual(parts.toSorted((a, b) => a - b));
    expect(parts[3]).toBe(0);
    for (const part of parts) expect(Math.abs(part)).toBeLessThan(1);
  });

  it("zählt einen Schritt nicht in der Mehrzahl", () => {
    expect(bearingText({ kind: "way", dx: 1, steps: 1, slope: "level" })).toBe(texts.compass.step);
    expect(bearingText({ kind: "way", dx: 1, steps: 31, slope: "down" })).toBe("31 Schritte, hinunter");
  });

  it("zeigt das nahe Pegelhaus als erstes Ziel am Funkgerät", () => {
    const session = createSoloSession(loadContent(), { seed: 1 });
    for (let i = 0; i < 3; i++) session.step({ moveX: 0, moveY: 0, jump: false, mine: false, build: false, interact: false });
    const quest = chosenQuest(session.state, null);
    expect(quest).toBe("riffschleuse-reparieren");
    expect(createBearings(session)(quest ?? "", ownPlayer(session))).toMatchObject({ kind: "near", slope: "level" });
  });
});

describe("Gegend auf der Karte", () => {
  const open = [".".repeat(40), ".".repeat(40), ".".repeat(40), "#".repeat(40)];
  const isInside = ({ x, y, reachX, reachY }: { x: number; y: number; reachX: number; reachY: number }, at: { x: number; y: number }) => ((at.x - x) / reachX) ** 2 + ((at.y - y) / reachY) ** 2 < 1;

  it("umkreist ein Ding, ohne es in die Mitte zu setzen", () => {
    const region = compassIn(hall(open, { target: { to: "object", object: "ding" } })).regionAt(5, 2);
    if (!region) throw new Error("Gegend fehlt");
    expect(isInside(region, { x: 35.5, y: 2.5 })).toBe(true);
    expect(Math.hypot(region.x - 35.5, region.y - 2.5)).toBeGreaterThan(1.5);
  });

  it("umschließt eine genannte Gegend ganz", () => {
    const region = compassIn(hall(open, { target: { to: "area", x: 20, y: 0, width: 10, height: 3 } })).regionAt(5, 2);
    expect(region).toMatchObject({ x: 25, y: 1.5 });
    expect(region?.reachX).toBeGreaterThan(5);
  });

  it("umkreist vor einer Höhle nur den Zugang, wie der Kompass", () => {
    const cave = [".".repeat(40), ".".repeat(40), `...${"#".repeat(37)}`, `${".".repeat(39)}#`, `${".".repeat(39)}#`, "#".repeat(40)];
    const compass = compassIn(hall(cave, { target: { to: "object", object: "ding" } }, { ...DING, y: 4, entrance: { x: 3, y: 4 } }));
    const [outside, inside] = [compass.regionAt(34, 1), compass.regionAt(6, 4)];
    if (!outside || !inside) throw new Error("Gegend fehlt");
    expect(isInside(outside, { x: 3.5, y: 4.5 })).toBe(true);
    expect(isInside(outside, { x: 35.5, y: 4.5 })).toBe(false);
    expect(isInside(inside, { x: 35.5, y: 4.5 })).toBe(true);
  });

  it("zeigt nichts, solange die Aufgabe auf eine Uhrzeit wartet", () => {
    expect(compassIn(hall(open, { waitsFor: { on: "hour", hour: 19 } })).regionAt(5, 2)).toBeNull();
  });
});
