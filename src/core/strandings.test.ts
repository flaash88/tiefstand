import { describe, expect, it } from "vitest";
import type { MapObject, PlacedState } from "../contracts";
import { fight, fightContent, testCombat } from "./testCombat";
import { testGame } from "./testGame";

const rows = (width = 90) => [".".repeat(width), ".".repeat(width), ".".repeat(width), ".".repeat(width), "#".repeat(width)];
const spot = (x: number, change: Partial<MapObject> = {}) => ({ id: `platz-${x}`, kind: "stranded", species: "crab", x, y: 3, ...change }) as MapObject;
const game = (objects: readonly MapObject[], surfaceY?: number) => testGame(fightContent(rows(), { x: 10, y: 3 }, objects, surfaceY));
const kinds = (g: ReturnType<typeof game>) => (g.state().actors ?? []).map(({ id }) => id);
const onDay = (g: ReturnType<typeof game>, day: number) => {
  g.patch({ clock: { ...g.state().clock, day } });
  g.run(1.1);
};

describe("Stranden", () => {
  it("steht von Anfang an, wo die Karte es sagt, mit eigenem Platz und eigener Kruste", () => {
    const g = game([spot(15), spot(60, { species: "star", y: 0 } as Partial<MapObject>)]);
    expect(g.state().actors).toMatchObject([
      { id: "platz-15", spawn: "platz-15", species: "crab", position: { x: 15.5, y: 4 }, home: { x: 15.5, y: 4 }, health: 40, crust: { hits: 0 } },
      { species: "star", crust: null },
    ]);
  });

  it("erst, wenn das Feld trocken ist und niemand zusieht", () => {
    const g = game([spot(15), spot(70)], 0);
    expect(kinds(g)).toEqual([]);
    g.patch({ water: { ...g.state().water, surfaceY: 20 } });
    g.run(1.1);
    expect(kinds(g)).toEqual(["platz-70"]);
  });

  it("unbekannte Arten bleiben weg", () => {
    expect(kinds(game([spot(15, { species: "wal" } as Partial<MapObject>)]))).toEqual([]);
  });
});

describe("Wiederkommen", () => {
  const settled = (outcome: "defeated" | "rescued", objects = [spot(70)]) => {
    const g = game(objects);
    g.patch({ actors: [], progress: { ...g.state().progress, encounters: [{ spawn: "platz-70", outcome, day: 1 }] } });
    return g;
  };
  it("nach drei Tagen, nicht früher", () => {
    const g = settled("defeated");
    onDay(g, 3);
    expect(kinds(g)).toEqual([]);
    onDay(g, 1 + testCombat.returnDays);
    expect(kinds(g)).toEqual(["platz-70"]);
    expect(g.state().actors?.[0]).toMatchObject({ health: 40 });
  });

  it("wer gerettet ist, kommt nicht wieder", () => {
    const g = settled("rescued");
    onDay(g, 20);
    expect(kinds(g)).toEqual([]);
  });

  it("nie im Hafen und nie nahe an einem Rastplatz, um einen ausgebauten noch weniger", () => {
    const camp = (x: number, isUpgraded: boolean): PlacedState => ({ id: "lager", kind: "restPlace", item: "camp", x, y: 3, isUpgraded });
    for (const [placed, isThere] of [[camp(74, false), false], [camp(76, false), true], [camp(84, true), false], [camp(86, true), true]] as const) {
      const g = settled("defeated");
      g.patch({ placed: [placed] });
      onDay(g, 9);
      expect(kinds(g)).toEqual(isThere ? ["platz-70"] : []);
    }
    const inHarbor = settled("defeated", [spot(70), { id: "hafen", kind: "harbor", x: 66, y: 0, width: 8, height: 4 }]);
    onDay(inHarbor, 9);
    expect(kinds(inHarbor)).toEqual([]);
  });
});

describe("Weit weg", () => {
  it("ist jeder wieder zu Hause und wie neu", () => {
    const g = fight([], fightContent(rows(), { x: 10, y: 3 }, [spot(70)]));
    g.step();
    g.patch({ actors: [{ id: "platz-70", kind: "stranded", species: "crab", spawn: "platz-70", position: { x: 62, y: 4 }, velocity: { x: 0, y: 0 }, facing: "left", home: { x: 70.5, y: 4 }, health: 3, wetSeconds: 9, crust: { hits: 0, brokenSeconds: 0 }, action: { phase: "open", elapsedSeconds: 0, target: "a" } }] });
    g.step();
    expect(g.actor()).toMatchObject({ position: { x: 70.5, y: 4 }, health: 40, wetSeconds: 0, action: { phase: "idle", target: null } });
  });
});
