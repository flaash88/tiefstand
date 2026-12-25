import { describe, expect, it } from "vitest";
import type { GameContent, PlayerFocus, PlayerState } from "../contracts";
import { createSoloSession } from "../core/soloSession";
import { testContent, testMap, testTuning } from "../core/testContent";
import { airView, levelView, miningView, ownPlayer, recipeView } from "./views";

const map = testMap(["....", "....", "####", "####"], { x: 1, y: 1 }, 1);
const content: GameContent = {
  ...testContent(map),
  tiles: [{ id: "rock", solid: true, climbable: false, mining: { seconds: 1, power: 1, drops: [] } }, { id: "ladder", solid: false, climbable: true }],
  items: [
    { id: "holz", kind: "material" },
    { id: "hacke", kind: "tool", miningPower: 1 },
    { id: "gute-hacke", kind: "tool", miningPower: 2 },
    { id: "leiter", kind: "placeable", places: "ladder" },
  ],
  recipes: [
    { id: "leiter", station: "anywhere", cost: [{ item: "holz", count: 2 }], result: { item: "leiter", count: 1 } },
    { id: "hacke", station: "harbor", cost: [{ item: "holz", count: 1 }], result: { item: "hacke", count: 1 } },
    { id: "gute-hacke", station: "anywhere", cost: [{ item: "hacke", count: 1 }], result: { item: "gute-hacke", count: 1 } },
  ],
};
const session = createSoloSession(content, { seed: 1 });
const player = (change: Partial<PlayerState> = {}): PlayerState => ({ ...ownPlayer(session), ...change });
const carrying = (counts: Record<string, number>) => player({ inventory: { counts } });
const recipe = (id: string) => {
  const found = content.recipes.find((entry) => entry.id === id);
  if (!found) throw new Error(id);
  return found;
};

const at = (targetTile: PlayerFocus["targetTile"]): PlayerFocus => ({ targetTile, miningProgress: 0, nearbyObject: null, inHarbor: false });

describe("Eigener Spieler", () => {
  it("wird über seine ID gefunden, nicht über den Platz", () => {
    const [first] = session.state.players;
    if (!first) throw new Error("kein Spieler");
    const state = { ...session.state, players: [{ ...first, id: "schwester" }, { ...first, id: "ich" }] };
    expect(ownPlayer({ state, localPlayer: "ich" }).id).toBe("ich");
    expect(() => ownPlayer({ state, localPlayer: "fremd" })).toThrow(/fremd/);
  });
});

describe("Luft", () => {
  const air = testTuning.air;

  it("stört an Land nicht und erscheint beim Tauchen", () => {
    expect(airView(player(), air).visible).toBe(false);
    expect(airView(player({ pose: "swim" }), air).visible).toBe(true);
    expect(airView(player({ airSeconds: 29 }), air).visible).toBe(true);
  });

  it("leert die Blasen von hinten, ohne Sprünge", () => {
    const { bubbles } = airView(player({ airSeconds: 13.5 }), air);
    expect(bubbles).toEqual([1, 1, 1, 1, 0.5, 0, 0, 0, 0, 0]);
  });

  it("zeigt größeren Vorrat als mehr Blasen", () => {
    expect(airView(player({ airSeconds: 45, maxAirSeconds: 45 }), air).bubbles).toHaveLength(15);
  });

  it("warnt erst ab der Schwelle, am Ende voll", () => {
    expect(airView(player({ airSeconds: 8 }), air).danger).toBe(0);
    expect(airView(player({ airSeconds: 2 }), air).danger).toBeCloseTo(0.75);
    expect(airView(player({ airSeconds: 0 }), air).danger).toBe(1);
  });
});

describe("Pegel", () => {
  it("zählt Meter über dem Grund, sinkt also mit dem Meer", () => {
    expect(levelView(session, player())).toEqual({ meters: 3, surface: 0.25, highestSurface: 0.25, player: 0.5, sinking: false });
    const lowering = { sluice: "s", fromY: 1, toY: 3, elapsedSeconds: 1, durationSeconds: 2 };
    const sunk = { ...session, world: session.world, state: { ...session.state, water: { surfaceY: 2, lowering, pools: [] } } };
    expect(levelView(sunk, player())).toMatchObject({ meters: 2, surface: 0.5, highestSurface: 0.25, sinking: true });
  });
});

describe("Abbauen", () => {
  it("unterscheidet nichts, zu hart und bereit", () => {
    expect(miningView(content, session.world, at(null), player())).toBe("nothing");
    expect(miningView(content, session.world, at({ x: 0, y: 0 }), player())).toBe("nothing");
    expect(miningView(content, session.world, at({ x: 0, y: 2 }), player())).toBe("tooHard");
    expect(miningView(content, session.world, at({ x: 0, y: 2 }), carrying({ hacke: 1 }))).toBe("ready");
  });
});

describe("Rezepte", () => {
  it("nennen, was da ist und was fehlt", () => {
    expect(recipeView(content, recipe("leiter"), carrying({ holz: 1 }), false)).toEqual({
      cost: [{ item: "holz", need: 2, have: 1 }],
      status: "missingItems",
    });
    expect(recipeView(content, recipe("leiter"), carrying({ holz: 2 }), false).status).toBe("ready");
  });

  it("schicken erst in den Hafen, wenn das Material reicht", () => {
    expect(recipeView(content, recipe("hacke"), carrying({}), false).status).toBe("missingItems");
    expect(recipeView(content, recipe("hacke"), carrying({ holz: 1 }), false).status).toBe("harborOnly");
    expect(recipeView(content, recipe("hacke"), carrying({ holz: 1 }), true).status).toBe("ready");
  });

  it("verhindern ein nutzloses zweites Werkzeug, aber kein Zwischenprodukt", () => {
    expect(recipeView(content, recipe("gute-hacke"), carrying({ hacke: 1, "gute-hacke": 1 }), true).status).toBe("owned");
    expect(recipeView(content, recipe("hacke"), carrying({ holz: 1, hacke: 1 }), true).status).toBe("ready");
  });
});
