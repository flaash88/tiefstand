import { describe, expect, it } from "vitest";
import type { MapObject } from "../contracts";
import { testContent, testMap } from "./testContent";
import { testGame } from "./testGame";

const ROOM = ["..............", "..............", "..............", "##############"];
const game = (objects: MapObject[], ids?: string[]) => {
  const g = testGame(testContent(testMap(ROOM, { x: 2, y: 2 }, 100, objects)), ids);
  g.step();
  return g;
};
const chest: MapObject = { id: "kiste", kind: "pickup", x: 3, y: 2, contents: { item: "chalk", count: 3 } };

describe("Benutzen", () => {
  it("nimmt das nächste Objekt in Reichweite und meldet es je Druck einmal", () => {
    const g = game([
      { id: "bank", kind: "prop", x: 5, y: 2, look: "bench", usable: true },
      { id: "funk", kind: "radio", x: 3, y: 2 },
    ]);
    expect(g.focus().nearbyObject).toBe("funk");
    g.run(0.5, { a: { interact: true } });
    expect(g.heard("objectUsed")).toEqual([{ player: "a", object: "funk" }]);
  });

  it("übersieht Fernes, bloße Dekoration und Unsichtbares", () => {
    const g = game([
      { id: "fern", kind: "radio", x: 9, y: 2 },
      { id: "stein", kind: "prop", x: 3, y: 2, look: "stone", usable: false },
      { id: "spaeter", kind: "radio", x: 3, y: 2, when: [{ is: "sluiceOpened", sluice: "tor" }] },
      { id: "hafen", kind: "harbor", x: 0, y: 0, width: 5, height: 3 },
    ]);
    expect(g.focus()).toMatchObject({ nearbyObject: null, inHarbor: true });
    g.press("a", { interact: true });
    expect(g.heard("objectUsed")).toEqual([]);
  });

  it("lässt einen Fund liegen, der nicht hineinpasst, und sagt es bei jedem Druck", () => {
    const content = testContent(testMap(ROOM, { x: 2, y: 2 }, 100, [chest]));
    const g = testGame({ ...content, tuning: { ...content.tuning, bag: { slots: 1, storageSlots: 1, stacks: { material: 5 } } } });
    g.patchPlayer("a", { inventory: { counts: { ore: 5 }, slots: [{ item: "ore", count: 5 }] } });
    g.press("a", { interact: true });
    g.press("a", { interact: true });
    expect(g.heard("bagFull")).toEqual([{ player: "a", item: "chalk" }, { player: "a", item: "chalk" }]);
    expect([g.state().progress.collectedPickups, g.heard("objectUsed"), g.heard("itemCollected")]).toEqual([[], [], []]);
    g.patchPlayer("a", { inventory: { counts: {}, slots: [null] } });
    g.press("a", { interact: true });
    expect(g.counts()).toEqual({ chalk: 3 });
  });

  it("findet eine Stimme genau einmal", () => {
    const g = game([{ id: "fund", kind: "voice", x: 3, y: 2, voice: "veit" }]);
    g.press("a", { interact: true });
    g.press("a", { interact: true });
    expect(g.heard("voiceFound")).toEqual([{ player: "a", voice: "veit" }]);
    expect(g.state().progress.foundVoices).toEqual(["veit"]);
    expect(g.heard("objectUsed")).toHaveLength(2);
  });
});

describe("Fels dazwischen", () => {
  const sluice: MapObject = { id: "tor", kind: "sluice", x: 4, y: 2, repairCost: [{ item: "chalk", count: 1 }], lowersToY: 5 };
  /** Figur bei x = 2, Objekt bei x = 4, dazwischen die Spalte `wall` von oben nach unten. */
  const behind = (wall: string, object: MapObject) => {
    const rows = [...wall].map((tile) => `...${tile}..`);
    const g = testGame(testContent(testMap([...rows, "######"], { x: 2, y: 2 }, 100, [object])));
    g.step();
    return g;
  };

  it("versperrt den Griff zu einer Kiste hinter der Wand", () => {
    const g = behind("###", { ...chest, x: 4 });
    expect(g.focus().nearbyObject).toBeNull();
    g.press("a", { interact: true });
    expect(g.counts()).toEqual({});
    expect(g.heard("objectUsed")).toEqual([]);
  });

  it("versperrt Reparatur und Zustimmung an der Schleuse", () => {
    const g = behind("###", sluice);
    g.give("a", { chalk: 1 });
    g.command("a", { type: "repairSluice", sluice: "tor" });
    expect(g.state().progress.repairedSluices).toEqual([]);
    expect(g.counts()).toEqual({ chalk: 1 });
    g.patch({ progress: { ...g.state().progress, repairedSluices: ["tor"] } });
    g.command("a", { type: "setSluiceConsent", sluice: "tor", consent: true });
    expect(g.state().progress.openedSluices).toEqual([]);
    expect(g.rejections()).toEqual(["wrongPlace", "wrongPlace"]);
  });

  it("gilt auch für Boden und für Ecken, die sich nur schräg berühren", () => {
    const below = testMap(["......", "......", "......", "######", "......", "######"], { x: 2, y: 2 }, 100, [{ ...chest, x: 2, y: 4 }]);
    const corner = testMap(["......", "...#..", "...#..", "###...", "######"], { x: 2, y: 2 }, 100, [{ ...chest, x: 3, y: 3 }]);
    for (const map of [below, corner]) {
      const g = testGame(testContent(map));
      g.step();
      expect(g.focus().nearbyObject).toBeNull();
    }
  });

  it("lässt über eine halbhohe Mauer, auf einen Absatz und durch Leitern greifen", () => {
    expect(behind("..#", { ...chest, x: 4 }).focus().nearbyObject).toBe("kiste");
    expect(behind(".##", { ...chest, x: 3, y: 0 }).focus().nearbyObject).toBe("kiste");
    expect(behind("HHH", { ...chest, x: 4 }).focus().nearbyObject).toBe("kiste");
  });

  it("gibt den Griff frei, sobald die Wand abgebaut ist", () => {
    const g = behind("kkk", { ...chest, x: 4 });
    expect(g.focus().nearbyObject).toBeNull();
    g.run(1.2, { a: { mine: true } });
    expect(g.focus().nearbyObject).toBe("kiste");
  });
});

describe("Aufheben", () => {
  it("gibt den Inhalt einmal, danach ist das Objekt weg", () => {
    const g = game([chest]);
    g.press("a", { interact: true });
    g.press("a", { interact: true });
    expect(g.counts()).toEqual({ chalk: 3 });
    expect(g.heard("itemCollected")).toEqual([{ player: "a", item: "chalk", count: 3, source: "pickup" }]);
    expect(g.state().progress.collectedPickups).toEqual(["kiste"]);
    expect(g.focus().nearbyObject).toBeNull();
  });

  it("verdoppelt nichts, wenn zwei im selben Moment zugreifen", () => {
    const g = game([chest], ["a", "b"]);
    g.press("a", {});
    g.step({ a: { interact: true }, b: { interact: true } });
    expect([g.counts("a"), g.counts("b")]).toEqual([{ chalk: 3 }, {}]);
  });
});

describe("Herstellen", () => {
  const harbor: MapObject = { id: "hafen", kind: "harbor", x: 0, y: 0, width: 5, height: 3 };

  it("tauscht Material gegen Ergebnis", () => {
    const g = game([]);
    g.give("a", { chalk: 5 });
    g.command("a", { type: "craft", recipe: "ladder" });
    expect(g.counts()).toEqual({ chalk: 3, ladder: 3 });
    expect(g.heard("itemCrafted")).toEqual([{ player: "a", recipe: "ladder", result: { item: "ladder", count: 3 } }]);
  });

  it("nimmt nichts, wenn etwas fehlt oder das Rezept unbekannt ist", () => {
    const g = game([]);
    g.give("a", { chalk: 1 });
    g.command("a", { type: "craft", recipe: "ladder" });
    g.command("a", { type: "craft", recipe: "nirgends" });
    expect(g.rejections()).toEqual(["missingItems", "unknownId"]);
    expect(g.counts()).toEqual({ chalk: 1 });
  });

  it("geht bei Hafenrezepten nur im Hafen", () => {
    const outside = game([]);
    outside.give("a", { chalk: 1 });
    outside.command("a", { type: "craft", recipe: "pickaxe" });
    expect(outside.rejections()).toEqual(["wrongPlace"]);
    const inside = game([harbor]);
    inside.give("a", { chalk: 1 });
    inside.command("a", { type: "craft", recipe: "pickaxe" });
    expect(inside.counts()).toEqual({ pickaxe: 1 });
  });

  it("verschwendet kein Material für ein Werkzeug, das man schon hat", () => {
    const g = game([harbor]);
    g.give("a", { chalk: 2, pickaxe: 1 });
    g.command("a", { type: "craft", recipe: "pickaxe" });
    expect(g.rejections()).toEqual(["alreadyDone"]);
    expect(g.counts()).toEqual({ chalk: 2, pickaxe: 1 });
  });
});

describe("Schleuse reparieren", () => {
  const sluice: MapObject = {
    id: "tor",
    kind: "sluice",
    x: 3,
    y: 2,
    lowersToY: 9,
    // Dasselbe Material doppelt genannt: Es zählt die Summe.
    repairCost: [{ item: "chalk", count: 2 }, { item: "ore", count: 1 }, { item: "chalk", count: 1 }],
  };
  const repair = { type: "repairSluice", sluice: "tor" } as const;

  it("verbraucht das Material und geht genau einmal", () => {
    const g = game([sluice]);
    g.give("a", { chalk: 4, ore: 1 });
    g.command("a", repair);
    g.command("a", repair);
    expect(g.counts()).toEqual({ chalk: 1 });
    expect(g.state().progress.repairedSluices).toEqual(["tor"]);
    expect(g.heard("sluiceRepaired")).toEqual([{ player: "a", sluice: "tor" }]);
    expect(g.rejections()).toEqual(["alreadyDone"]);
  });

  it("geht nicht ohne genug Material, nicht aus der Ferne und nicht bei anderen Objekten", () => {
    const poor = game([sluice]);
    poor.give("a", { chalk: 2, ore: 1 });
    poor.command("a", repair);
    const far = game([{ ...sluice, x: 10 }]);
    far.give("a", { chalk: 4, ore: 1 });
    far.command("a", repair);
    far.command("a", { type: "setSluiceConsent", sluice: "tor", consent: true });
    far.command("a", { type: "repairSluice", sluice: "start" });
    expect(poor.rejections()).toEqual(["missingItems"]);
    expect(poor.counts()).toEqual({ chalk: 2, ore: 1 });
    expect(far.rejections()).toEqual(["wrongPlace", "notReady", "unknownId"]);
  });

  it("und danach öffnen: reparieren, zustimmen, offen", () => {
    const g = game([sluice]);
    g.give("a", { chalk: 3, ore: 1 });
    g.command("a", repair);
    g.command("a", { type: "setSluiceConsent", sluice: "tor", consent: true });
    expect(g.state().progress.openedSluices).toEqual(["tor"]);
  });

  it("zustimmen kann nur, wer an der Schleuse steht, zurücknehmen von überall", () => {
    const g = game([sluice], ["a", "b"]);
    g.patch({ progress: { ...g.state().progress, repairedSluices: ["tor"] } });
    const consent = (value: boolean) => ({ type: "setSluiceConsent", sluice: "tor", consent: value }) as const;
    g.command("a", consent(true));
    g.patchPlayer("a", { position: { x: 12, y: 3 } });
    g.command("a", consent(false));
    g.command("a", consent(true));
    expect(g.rejections()).toEqual(["wrongPlace"]);
    expect(g.state().progress.sluiceConsents).toEqual([]);
  });
});
