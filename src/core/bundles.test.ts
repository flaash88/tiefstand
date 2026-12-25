import { describe, expect, it } from "vitest";
import { IDLE_INPUT, TICKS_PER_SECOND, type DialogDef, type MapObject, type PlayerState } from "../contracts";
import { testContent, testMap } from "./testContent";
import { testGame } from "./testGame";

/** Links eine trockene Bank mit dem Start, rechts tiefes Wasser ab Reihe 3, am Grund Kreide. */
const ROWS = ["..........", "..........", "..........", "###.......", "###.......", "###.......", "###.......", "###.....k.", "##########"];
const SEA = 3;
const chest = (id: string, item: string, count: number): MapObject => ({ id, kind: "pickup", x: 5, y: 7, contents: { item, count } });
const gate: MapObject = { id: "tor", kind: "sluice", x: 0, y: 2, repairCost: [], lowersToY: 7 };

const game = (objects: readonly MapObject[] = [], ids?: readonly string[]) =>
  testGame(testContent(testMap(ROWS, { x: 1, y: 2 }, SEA, [gate, ...objects])), ids);
type Game = ReturnType<typeof game>;

const AT_CHEST: Partial<PlayerState> = { position: { x: 5.5, y: 8 }, velocity: { x: 0, y: 0 } };
const bundles = (g: Game) => g.state().bundles ?? [];
/** Taucht zur Kiste, nimmt sie und lässt danach die Luft ausgehen. */
function loseChest(g: Game, id = "a"): void {
  g.patchPlayer(id, AT_CHEST);
  g.press(id, { interact: true });
  passOut(g, id);
}
function passOut(g: Game, id = "a"): void {
  const before = g.heard("playerWokeUp").length;
  g.patchPlayer(id, { airSeconds: 0.05 });
  g.runUntil(() => g.heard("playerWokeUp").length > before);
}
/** Alles, was es von einem Gegenstand gibt, bei allen Spielern und in allen Bündeln. */
const total = (g: Game, item: string) =>
  g.state().players.reduce((sum, { inventory }) => sum + (inventory.counts[item] ?? 0), 0) +
  bundles(g).flatMap(({ items }) => items).reduce((sum, stack) => sum + (stack.item === item ? stack.count : 0), 0);

describe("Ohnmacht", () => {
  it("dauert eine Sekunde, dann wacht man im Hafen mit voller Luft auf", () => {
    const g = game();
    g.patchPlayer("a", { ...AT_CHEST, airSeconds: 0.05 });
    g.runUntil(() => g.heard("playerBlackedOut").length > 0);
    expect(g.player()).toMatchObject({ airSeconds: 0, blackout: { cause: "air", elapsedSeconds: 0, durationSeconds: 1 } });
    expect(g.player().position.x).toBe(5.5);
    g.run(0.9);
    expect([g.heard("playerWokeUp"), g.heard("airDepleted")]).toEqual([[], []]);
    g.run(0.12);
    expect(g.heard("playerWokeUp")).toEqual([{ player: "a", cause: "air" }]);
    expect(g.player()).toMatchObject({ position: { x: 1.5, y: 3 }, airSeconds: 30, blackout: null });
    expect(g.heard("airDepleted")).toEqual([{ player: "a" }]);
    expect(g.heard("playerBlackedOut")).toEqual([{ player: "a", cause: "air" }]);
  });

  it("lässt sich nicht steuern und nicht für Befehle nutzen", () => {
    const g = game([chest("kiste", "chalk", 2)]);
    g.patchPlayer("a", { ...AT_CHEST, airSeconds: 0.05 });
    g.runUntil(() => g.heard("playerBlackedOut").length > 0);
    g.run(0.5, { a: { moveX: -1, interact: true, mine: true } });
    expect(g.player().position.x).toBe(5.5);
    expect(g.heard("objectUsed")).toEqual([]);
    expect(g.focus()).toMatchObject({ targetTile: null, nearbyObject: null });
    g.command("a", { type: "craft", recipe: "ladder" });
    expect(g.rejections()).toEqual(["away"]);
  });

  it("löst mit gehaltenen Tasten beim Aufwachen nichts aus", () => {
    const g = game([{ id: "funk", kind: "radio", x: 2, y: 2 }]);
    g.patchPlayer("a", { ...AT_CHEST, airSeconds: 0.05 });
    g.run(2, { a: { interact: true, jump: true } });
    expect(g.heard("playerWokeUp")).toHaveLength(1);
    expect(g.heard("objectUsed")).toEqual([]);
    expect(g.player().position.y).toBe(3);
  });
});

describe("Ohnmacht im Gespräch", () => {
  const talk = (id: string, needsAll = false): DialogDef => ({
    id,
    start: { on: { on: "objectUsed", object: id } },
    nodes: [
      { id: "hallo", speaker: null, lines: ["Er starrt dich an."], next: "frage" },
      { id: "frage", speaker: null, lines: ["Und?"], needsAll, choices: [{ id: "ja", text: "Ja" }, { id: "nein", text: "Nein" }] },
    ],
  });
  const partner = (id: string, x: number): MapObject => ({ id, kind: "prop", x, y: 7, look: "octopus", usable: true });
  const near = (x: number): Partial<PlayerState> => ({ position: { x: x + 0.5, y: 8 }, velocity: { x: 0, y: 0 } });

  /** Alle stehen am Grund, jeder vor seinem Gegenüber, und haben den ersten Satz schon gehört. */
  function talking(ids: readonly string[], needsAll = false) {
    const names = ids.map((id) => `krake-${id}`);
    const map = testMap(ROWS, { x: 1, y: 2 }, SEA, names.map((name, i) => partner(name, 4 + 3 * i)));
    const dialogs = names.map((name) => talk(name, needsAll));
    const g = testGame(testContent(map, { texts: { items: {}, quests: {}, voices: [], dialogs, messages: [] } }), ids);
    ids.forEach((id, i) => {
      g.patchPlayer(id, near(4 + 3 * i));
      g.press(id, { interact: true });
      g.command(id, { type: "advanceDialog", dialog: `krake-${id}`, node: "hallo" });
    });
    expect(g.state().dialogs.map(({ dialog, node }) => [dialog, node])).toEqual(names.map((name) => [name, "frage"]));
    return g;
  }
  const faint = (g: Game, id: string) => {
    g.patchPlayer(id, { airSeconds: 0.05 });
    g.runUntil(() => g.heard("playerBlackedOut").length > 0);
  };

  it("bricht es sofort ab, und beim Aufwachen ist es zu", () => {
    const g = talking(["a"]);
    faint(g, "a");
    expect(g.state().dialogs).toEqual([]);
    g.runUntil(() => g.heard("playerWokeUp").length > 0);
    expect(g.state().dialogs).toEqual([]);
  });

  it("zählt nicht als geführt, man kann es von vorn beginnen", () => {
    const g = talking(["a"]);
    passOut(g);
    expect(g.state().progress.endedDialogs).toEqual([]);
    expect(g.heard("dialogEnded")).toEqual([]);
    g.patchPlayer("a", near(4));
    g.press("a", { interact: true });
    expect(g.state().dialogs).toEqual([{ dialog: "krake-a", node: "hallo", startedBy: "a", votes: {} }]);
  });

  it("lässt das Gespräch des anderen weiterlaufen", () => {
    const g = talking(["a", "b"]);
    const [, other] = g.state().dialogs;
    faint(g, "a");
    expect(g.state().dialogs).toEqual([other]);
    g.command("b", { type: "chooseInDialog", dialog: "krake-b", node: "frage", choice: "ja" });
    expect(g.heard("dialogEnded")).toEqual([{ player: "b", dialog: "krake-b" }]);
  });

  it("beendet eine gemeinsame Entscheidung nur, wenn der ohnmächtig wird, der sie angefangen hat", () => {
    const g = talking(["a", "b"], true);
    faint(g, "a");
    g.command("b", { type: "chooseInDialog", dialog: "krake-b", node: "frage", choice: "ja" });
    expect(g.state().dialogs).toMatchObject([{ dialog: "krake-b", votes: { b: "ja" } }]);
    g.runUntil(() => g.heard("playerWokeUp").length > 0);
    g.command("a", { type: "chooseInDialog", dialog: "krake-b", node: "frage", choice: "ja" });
    expect(g.heard("dialogEnded")).toEqual([{ player: "b", dialog: "krake-b" }]);
    expect(g.rejections()).toEqual([]);
  });
});

describe("Bündel", () => {
  it("enthält das Material seit dem letzten sicheren Moment und liegt am Unglücksort", () => {
    const g = game([chest("kiste", "chalk", 4)]);
    g.give("a", { chalk: 3, pickaxe: 1, ladder: 2 });
    loseChest(g);
    expect(g.counts()).toEqual({ chalk: 3, pickaxe: 1, ladder: 2 });
    const [bundle] = bundles(g);
    expect(bundle).toMatchObject({ owner: "a", position: { x: 5.5, y: 8 }, items: [{ item: "chalk", count: 4 }] });
    expect(g.heard("bundleDropped")).toEqual([
      { player: "a", bundle: bundle?.id, position: bundle?.position, items: [{ item: "chalk", count: 4 }] },
    ]);
  });

  it("nimmt auch Abgebautes auf", () => {
    const g = game();
    g.patchPlayer("a", { position: { x: 7.5, y: 8 }, facing: "right" });
    g.run(0.6, { a: { mine: true } });
    expect(g.counts()).toEqual({ chalk: 1 });
    passOut(g);
    expect(bundles(g).map(({ items }) => items)).toEqual([[{ item: "chalk", count: 1 }]]);
  });

  it("entsteht nicht, wenn nichts Neues dabei ist, und nie aus Werkzeug oder Bauteilen", () => {
    const g = game([chest("kiste", "bottle", 1)]);
    g.give("a", { chalk: 3 });
    loseChest(g);
    expect(g.counts()).toEqual({ chalk: 3, bottle: 1 });
    expect(bundles(g)).toEqual([]);
    expect(g.heard("bundleDropped")).toEqual([]);
  });

  it("verschont, was an der Oberfläche mit voller Luft schon sicher war", () => {
    const g = game([chest("kiste", "chalk", 4)]);
    g.patchPlayer("a", AT_CHEST);
    g.press("a", { interact: true });
    g.patchPlayer("a", { position: { x: 5.5, y: 4 }, airSeconds: 10 });
    g.run(0.5);
    expect(g.player().gathered).toEqual({ counts: { chalk: 4 } });
    g.run(2);
    expect(g.player().gathered).toEqual({ counts: {} });
    g.patchPlayer("a", AT_CHEST);
    passOut(g);
    expect(g.counts()).toEqual({ chalk: 4 });
  });

  it("verschont im Hafen alles, auch ohne volle Luft", () => {
    const g = game([chest("kiste", "chalk", 4), { id: "hafen", kind: "harbor", x: 4, y: 5, width: 3, height: 3 }]);
    loseChest(g);
    expect(g.counts()).toEqual({ chalk: 4 });
  });

  it("verbraucht beim Craften zuerst das neu Gefundene", () => {
    const g = game([chest("kiste", "chalk", 3)]);
    g.give("a", { chalk: 5 });
    g.patchPlayer("a", AT_CHEST);
    g.press("a", { interact: true });
    g.command("a", { type: "craft", recipe: "ladder" });
    passOut(g);
    expect(g.counts()).toEqual({ chalk: 5, ladder: 3 });
    expect(bundles(g).map(({ items }) => items)).toEqual([[{ item: "chalk", count: 1 }]]);
  });

  it("kommt zurück, wenn man es berührt, und ist danach wieder neu gefunden", () => {
    const g = game([chest("kiste", "chalk", 4)]);
    loseChest(g);
    const [bundle] = bundles(g);
    g.patchPlayer("a", { position: { x: 7.5, y: 8 } });
    g.run(0.2);
    expect(bundles(g)).toHaveLength(1);
    g.run(0.5, { a: { moveX: -1 } });
    expect(bundles(g)).toEqual([]);
    expect(g.heard("bundleCollected")).toEqual([{ player: "a", bundle: bundle?.id, owner: "a", items: [{ item: "chalk", count: 4 }] }]);
    expect(g.heard("itemCollected")).toHaveLength(1);
    passOut(g);
    expect(g.counts()).toEqual({});
    expect(total(g, "chalk")).toBe(4);
  });

  it("darf mehrfach liegen", () => {
    const g = game([chest("eins", "chalk", 1), { ...chest("zwei", "ore", 2), x: 8, y: 6 }]);
    loseChest(g);
    g.patchPlayer("a", { position: { x: 8.5, y: 7 } });
    g.press("a", { interact: true });
    passOut(g);
    expect(new Set(bundles(g).map(({ id }) => id)).size).toBe(2);
    expect(bundles(g).map(({ items }) => items)).toEqual([[{ item: "chalk", count: 1 }], [{ item: "ore", count: 2 }]]);
  });

  it("schwebt im Wasser, treibt beim Absenken auf der Oberfläche und bleibt am Boden liegen", () => {
    const g = game([{ ...chest("kiste", "chalk", 1), x: 5, y: 4 }]);
    g.patchPlayer("a", { position: { x: 5.5, y: 5 }, airSeconds: 5 });
    g.press("a", { interact: true });
    passOut(g);
    const start = bundles(g)[0]?.position.y ?? 0;
    expect(start).toBeLessThan(6.5);
    g.run(3);
    expect(bundles(g)[0]?.position).toEqual({ x: 5.5, y: start });

    g.patch({ progress: { ...g.state().progress, openedSluices: ["tor"] } });
    let last = start;
    for (let i = 0; i < 21 * TICKS_PER_SECOND; i++) {
      g.step();
      const y = bundles(g)[0]?.position.y ?? 0;
      expect(y).toBeGreaterThanOrEqual(last);
      // Nie ein Sprung: Es sinkt mit dem Meer und nicht schneller.
      expect(y - last).toBeLessThan(0.11);
      last = y;
    }
    expect(g.state().water).toMatchObject({ surfaceY: 7, lowering: null });
    expect(bundles(g)[0]?.position.y).toBeCloseTo(7.3, 5);
  });

  it("fällt an der Luft bis zum Boden, auch wenn ihn jemand darunter wegnimmt", () => {
    const g = game();
    const bundle = { id: "b", owner: "a", position: { x: 8.5, y: 5 }, items: [{ item: "chalk", count: 1 }] };
    g.patch({ bundles: [bundle], water: { surfaceY: 99, lowering: null, pools: [] } });
    g.run(1);
    expect(bundles(g)[0]?.position).toEqual({ x: 8.5, y: 7 });
    g.patch({ tileChanges: [{ x: 8, y: 7, tile: null }] });
    g.run(1);
    expect(bundles(g)[0]?.position).toEqual({ x: 8.5, y: 8 });
  });

  it("lässt sich nicht einmauern", () => {
    const g = game();
    g.patch({ bundles: [{ id: "b", owner: "a", position: { x: 5.5, y: 8 }, items: [{ item: "chalk", count: 1 }] }] });
    g.give("a", { block: 2 });
    g.command("a", { type: "selectPlaceable", item: "block" });
    g.patchPlayer("a", { position: { x: 7.4, y: 8 } });
    g.press("a", { build: true, aim: { x: 5.5, y: 7.5 } });
    expect(g.counts()).toEqual({ block: 2 });
    g.press("a", { build: true, aim: { x: 5.5, y: 6.5 } });
    g.press("a", { build: true, aim: { x: 6.5, y: 7.5 } });
    expect(g.world().tileAt(6, 7)).toBe("chalk");
  });
});

describe("Bündel zu zweit", () => {
  it("kann der andere holen", () => {
    const g = game([chest("kiste", "chalk", 4)], ["a", "b"]);
    loseChest(g);
    g.patchPlayer("b", { position: { x: 6, y: 8 } });
    g.step();
    expect(g.counts("b")).toEqual({ chalk: 4 });
    expect(g.heard("bundleCollected")).toMatchObject([{ player: "b", owner: "a" }]);
  });

  it("bekommt nur einer, auch wenn beide im selben Moment danach greifen", () => {
    const g = game([chest("kiste", "chalk", 4)], ["a", "b"]);
    loseChest(g);
    g.patchPlayer("a", { position: { x: 5.3, y: 8 } });
    g.patchPlayer("b", { position: { x: 5.7, y: 8 } });
    g.step();
    expect(g.heard("bundleCollected")).toHaveLength(1);
    expect(total(g, "chalk")).toBe(4);
  });

  it("holt niemand, der weg, ausgestiegen oder ohnmächtig ist", () => {
    for (const change of [
      { presence: "away" as const },
      { presence: "gone" as const },
      { blackout: { cause: "air" as const, elapsedSeconds: 0, durationSeconds: 1 } },
    ]) {
      const g = game([chest("kiste", "chalk", 4)], ["a", "b"]);
      loseChest(g);
      g.patchPlayer("b", { position: { x: 5.5, y: 8 }, ...change });
      g.run(0.5);
      expect(bundles(g)).toHaveLength(1);
    }
  });

  it("bleibt bei zwei Ohnmachten am selben Ort im selben Moment getrennt", () => {
    const g = game([chest("eins", "chalk", 1), chest("zwei", "ore", 2)], ["a", "b"]);
    for (const id of ["a", "b"]) {
      g.patchPlayer(id, AT_CHEST);
      g.press(id, { interact: true });
    }
    for (const id of ["a", "b"]) g.patchPlayer(id, { airSeconds: 0.05 });
    g.run(1.5);
    expect(bundles(g).map(({ owner }) => owner)).toEqual(["a", "b"]);
    expect(new Set(bundles(g).map(({ id }) => id)).size).toBe(2);
  });

  it("verliert und verdoppelt nichts, egal was zwei Spieler durcheinander tun", () => {
    const stock = [chest("k1", "chalk", 3), chest("k2", "ore", 2), { ...chest("k3", "fiber", 5), x: 7 }];
    const g = game(stock, ["a", "b"]);
    g.give("a", { chalk: 2 });
    // Fester Zufall, damit ein Fehler wiederkommt.
    let seed = 42;
    const random = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const expected = (item: string) => {
      const opened = g.state().progress.collectedPickups;
      const found = stock.flatMap((object) => (object.kind === "pickup" && opened.includes(object.id) ? [object.contents] : []));
      const mined = item === "chalk" ? g.heard("tileMined").length : 0;
      return (item === "chalk" ? 2 : 0) + mined + found.reduce((sum, stack) => sum + (stack.item === item ? stack.count : 0), 0);
    };
    for (let round = 0; round < 1000; round++) {
      const inputs = Object.fromEntries(
        ["a", "b"].map((id) => [
          id,
          { ...IDLE_INPUT, moveX: random() * 2 - 0.8, moveY: random() * 2 - 0.7, interact: random() < 0.5, mine: random() < 0.5 },
        ]),
      );
      for (const id of ["a", "b"]) {
        if (random() < 0.1) g.patchPlayer(id, { airSeconds: 0.01 });
        if (random() < 0.1) g.command(id, { type: "setAway", away: random() < 0.3 });
      }
      if (round === 800) g.patch({ progress: { ...g.state().progress, openedSluices: ["tor"] } });
      g.run(0.25, inputs);
      for (const item of ["chalk", "ore", "fiber"]) expect(total(g, item)).toBe(expected(item));
    }
    expect(g.heard("bundleDropped").length).toBeGreaterThan(3);
    expect(g.heard("bundleCollected").length).toBeGreaterThan(1);
  });
});
