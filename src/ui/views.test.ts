import { describe, expect, it } from "vitest";
import { houseBenches } from "./testBenches";
import { IDLE_INPUT, type GameContent, type GameState, type InputFrame, type PlayerFocus, type PlayerState, type ProgressState, type RecipeDef, type SluiceObject, type Vec2 } from "../contracts";
import { createSoloSession } from "../core/soloSession";
import { loadContent, loadWorld } from "../engine/content";
import { testContent, testMap, testTuning } from "../core/testContent";
import texts from "../../content/texte/oberflaeche.json";
import { airView, callingRadio, clockText, dialogView, isBeside, levelAt, levelView, loweringChanges, miningRefusal, miningView, ownPlayer, questViews, radioLog, recipeView, sluiceView, timesCraftable } from "./views";

/** Oben Erz, für das es Werkzeug braucht, darunter Fels. */
const map = testMap(["....", "....", "oooo", "####"], { x: 1, y: 1 }, 1);
const content: GameContent = testContent(map, {
  items: [
    { id: "holz", kind: "material" },
    { id: "hacke", kind: "tool", miningPower: 1 },
    { id: "gute-hacke", kind: "tool", miningPower: 2 },
    { id: "tasche", kind: "tool", airBonusSeconds: 15 },
    { id: "leiter", kind: "placeable", places: "ladder" },
  ],
  recipes: [
    { id: "leiter", station: "anywhere", cost: [{ item: "holz", count: 2 }], result: { item: "leiter", count: 1 } },
    { id: "hacke", station: "harbor", cost: [{ item: "holz", count: 1 }], result: { item: "hacke", count: 1 } },
    { id: "gute-hacke", station: "anywhere", cost: [{ item: "hacke", count: 1 }], result: { item: "gute-hacke", count: 1 } },
  ],
});
const session = createSoloSession(content, { seed: 1 });
const player = (change: Partial<PlayerState> = {}): PlayerState => ({ ...ownPlayer(session), ...change });
const carrying = (counts: Record<string, number>, worn?: PlayerState["worn"]) => player({ inventory: { counts }, ...(worn && { worn }) });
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
  it("stört an Land nicht und erscheint beim Tauchen", () => {
    expect(airView(player(), content).visible).toBe(false);
    expect(airView(player({ airSeconds: 29 }), content).visible).toBe(true);
  });

  it("leert die Blasen von hinten, ohne Sprünge", () => {
    const { bubbles } = airView(player({ airSeconds: 13.5 }), content);
    expect(bubbles).toEqual([1, 1, 1, 1, 0.5, 0, 0, 0, 0, 0]);
  });

  it("zeigt immer zehn Blasen, auch bei größerem Vorrat", () => {
    for (const seconds of [30, 45, 70, 95, 120]) {
      const { bubbles } = airView(player({ airSeconds: seconds / 2, maxAirSeconds: seconds }), content);
      expect(bubbles).toEqual([1, 1, 1, 1, 1, 0, 0, 0, 0, 0]);
    }
  });

  it("wechselt die Hülle mit der Ausrüstung, nicht mit Bauteilen oder Material", () => {
    expect(airView(carrying({ holz: 5, hacke: 1 }), content).shell).toBe("skin");
    expect(airView(carrying({ tasche: 1 }, { air: "tasche" }), content).shell).toBe("kelp");
  });

  it("warnt erst ab der Schwelle, am Ende voll", () => {
    expect(airView(player({ airSeconds: 8 }), content).danger).toBe(0);
    expect(airView(player({ airSeconds: 2 }), content).danger).toBeCloseTo(0.75);
    expect(airView(player({ airSeconds: 0 }), content).danger).toBe(1);
  });
});

describe("Pegel", () => {
  it("zählt Meter über dem Grund, sinkt also mit dem Meer", () => {
    expect(levelView(session, player())).toEqual({ meters: 3, surface: 0.25, highestSurface: 0.25, player: 0.5, bundles: [], sinking: false, clock: "17:00" });
    const lowering = { sluice: "s", fromY: 1, toY: 3, elapsedSeconds: 1, durationSeconds: 2 };
    const sunk = { ...session, world: session.world, state: { ...session.state, water: { surfaceY: 2, lowering, pools: [] } } };
    expect(levelView(sunk, player())).toMatchObject({ meters: 2, surface: 0.5, highestSurface: 0.25, sinking: true });
  });
  it("beginnt bei 28 Metern und bleibt dabei, wenn die Karte nach unten wächst", () => {
    const world = loadWorld();
    const { map: joined } = world;
    const deeper = { ...world, map: { ...joined, rows: [...joined.rows, ...joined.rows.slice(-20)] } };
    expect([world, deeper].map((now) => levelAt(now, joined.startSurfaceY))).toEqual([28, 28]);
  });

  it("zeigt, wie tief die eigenen Bündel liegen, fremde nicht", () => {
    const bundle = (owner: string, y: number) => ({ id: `${owner}-${y}`, owner, position: { x: 1, y }, items: [] });
    const state = { ...session.state, bundles: [bundle(player().id, 3), bundle("jemand", 1), bundle(player().id, 2)] };
    expect(levelView({ ...session, world: session.world, state }, player()).bundles).toEqual([0.75, 0.5]);
  });
});

describe("Abbauen", () => {
  it("unterscheidet nichts, zu hart und bereit", () => {
    expect(miningView(content, session.world, at(null), player())).toBe("nothing");
    expect(miningView(content, session.world, at({ x: 0, y: 0 }), player())).toBe("nothing");
    expect(miningView(content, session.world, at({ x: 0, y: 3 }), player())).toBe("nothing");
    expect(miningView(content, session.world, at({ x: 0, y: 2 }), player())).toBe("tooHard");
    expect(miningView(content, session.world, at({ x: 0, y: 2 }), carrying({ hacke: 1 }))).toBe("ready");
  });
});

describe("Rezepte", () => {
  it("nennen, was da ist und was fehlt", () => {
    expect(recipeView(content, recipe("leiter"), carrying({ holz: 1 }), houseBenches(false))).toEqual({
      cost: [{ item: "holz", need: 2, have: 1 }],
      status: "missingItems",
    });
    expect(recipeView(content, recipe("leiter"), carrying({ holz: 2 }), houseBenches(false)).status).toBe("ready");
  });

  it("schicken erst in den Hafen, wenn das Material reicht", () => {
    expect(recipeView(content, recipe("hacke"), carrying({}), houseBenches(false)).status).toBe("missingItems");
    expect(recipeView(content, recipe("hacke"), carrying({ holz: 1 }), houseBenches(false)).status).toBe("harborOnly");
    expect(recipeView(content, recipe("hacke"), carrying({ holz: 1 }), houseBenches(true)).status).toBe("ready");
  });

  it("verhindern ein zweites gleiches Werkzeug, wie die Spiellogik", () => {
    expect(recipeView(content, recipe("gute-hacke"), carrying({ hacke: 1, "gute-hacke": 1 }), houseBenches(true)).status).toBe("owned");
    expect(recipeView(content, recipe("hacke"), carrying({ holz: 1, hacke: 1 }), houseBenches(true)).status).toBe("owned");
    expect(recipeView(content, recipe("leiter"), carrying({ holz: 2, leiter: 1 }), houseBenches(true)).status).toBe("ready");
    const jacket: GameContent = { ...content, items: [...content.items, { id: "jacke", kind: "clothing", slot: "chest", protectionPercent: 4, effect: {} }] };
    expect(recipeView(jacket, { ...recipe("hacke"), id: "jacke", result: { item: "jacke", count: 1 } }, carrying({ holz: 1, jacke: 1 }), houseBenches(true)).status).toBe("owned");
  });

  it("verhindern auch eine zweite Waffe", () => {
    const strike = { kind: "strike", windupSeconds: 0.1, activeSeconds: 0.1, recoverSeconds: 0.1, damage: 1, reach: 1, knockback: 0 } as const;
    const armed: GameContent = { ...content, items: [...content.items, { id: "haken", kind: "weapon", slot: "melee", light: strike, heavy: strike }] };
    const hook: RecipeDef = { id: "haken", station: "anywhere", cost: [{ item: "holz", count: 2 }], result: { item: "haken", count: 1 } };
    expect(recipeView(armed, hook, carrying({ holz: 2 }), houseBenches(true)).status).toBe("ready");
    expect(recipeView(armed, hook, carrying({ holz: 2, haken: 1 }), houseBenches(true)).status).toBe("owned");
  });

  it("warten auf den Werkplatz, den sie brauchen", () => {
    const soup: RecipeDef = { ...recipe("leiter"), needs: "kitchen" };
    expect(recipeView(content, soup, carrying({ holz: 2 }), houseBenches(true)).status).toBe("stationMissing");
    expect(recipeView(content, soup, carrying({ holz: 2 }), houseBenches(true, ["kitchen"])).status).toBe("ready");
  });
});

describe("Gespräche", () => {
  const talking = testContent(map, {
    texts: {
      ...content.texts,
      voices: [{ id: "rufer", unknownName: "Jemand", name: "Veit" }],
      dialogs: [
        {
          id: "brett",
          nodes: [
            {
              id: "frage",
              speaker: "rufer",
              lines: ["Ziehst du?"],
              choices: [
                { id: "ja", text: "Ja", next: "antwort" },
                { id: "geheim", text: "Geheim", when: [{ is: "decided", decision: "nie" }] },
              ],
            },
            { id: "antwort", speaker: null, lines: ["Gut."] },
          ],
        },
        { id: "abstimmung", nodes: [{ id: "alle", speaker: null, lines: ["Alle?"], needsAll: true, choices: [{ id: "ja", text: "Ja" }] }] },
      ],
    },
  });
  const { state } = createSoloSession(talking, { seed: 1 });
  const during = (dialogs: readonly { dialog: string; node: string; startedBy: string }[], foundVoices: readonly string[] = []) =>
    dialogView({
      content: talking,
      localPlayer: "ich",
      state: { ...state, dialogs: dialogs.map((dialog) => ({ ...dialog, votes: {} })), progress: { ...state.progress, foundVoices } },
    });

  it("zeigen Text und nur die Antworten, die gerade gelten", () => {
    const view = during([{ dialog: "brett", node: "frage", startedBy: "ich" }]);
    expect(view).toMatchObject({ speaker: "Jemand", lines: ["Ziehst du?"] });
    expect(view?.choices.map(({ id }) => id)).toEqual(["ja"]);
    expect(during([{ dialog: "brett", node: "antwort", startedBy: "ich" }])).toMatchObject({ speaker: null, choices: [] });
  });

  it("nennen den Namen erst, wenn man die Stimme gefunden hat", () => {
    expect(during([{ dialog: "brett", node: "frage", startedBy: "ich" }], ["rufer"])?.speaker).toBe("Veit");
  });

  it("halten niemanden auf, der nicht redet, außer die Entscheidung braucht alle", () => {
    expect(during([])).toBeNull();
    expect(during([{ dialog: "brett", node: "frage", startedBy: "schwester" }])).toBeNull();
    const vote = { dialog: "abstimmung", node: "alle", startedBy: "schwester" };
    expect(during([vote])?.running.dialog).toBe("abstimmung");
    expect(during([vote, { dialog: "brett", node: "frage", startedBy: "ich" }])?.running.dialog).toBe("brett");
  });
});

describe("Schleuse", () => {
  const sluice: SluiceObject = {
    id: "tor",
    kind: "sluice",
    x: 2,
    y: 1,
    repairCost: [{ item: "holz", count: 2 }, { item: "hacke", count: 1 }],
    lowersToY: 3,
  };
  const withSluice: GameContent = { ...content, map: { ...map, objects: [...map.objects, sluice] } };
  const { state, world } = createSoloSession(withSluice, { seed: 1 });
  const seen = (progress: Partial<ProgressState> = {}, counts: Record<string, number> = {}, others: readonly PlayerState[] = []) =>
    sluiceView(
      {
        content: withSluice,
        world,
        localPlayer: "solo",
        state: { ...state, players: [carrying(counts), ...others], progress: { ...state.progress, ...progress } },
      },
      sluice,
    );

  it("zeigt, was fehlt und was sich herstellen lässt", () => {
    expect(seen({}, { holz: 1 })).toEqual({
      status: "broken",
      cost: [
        { item: "holz", need: 2, have: 1, madeAt: null },
        { item: "hacke", need: 1, have: 0, madeAt: "harbor" },
      ],
      canRepair: false,
      meters: { from: 3, to: 1 },
      agreed: 0,
      needed: 1,
    });
    expect(seen({}, { holz: 2, hacke: 1 }).canRepair).toBe(true);
  });

  it("geht von kaputt über repariert zu offen", () => {
    expect(seen({ repairedSluices: ["tor"] }).status).toBe("repaired");
    expect(seen({ repairedSluices: ["tor"], openedSluices: ["tor"] }).status).toBe("opened");
  });

  it("wartet im Koop auf alle, die noch dabei sind", () => {
    const sister = player({ id: "schwester" });
    const left = player({ id: "weg", presence: "gone" });
    const agreedBy = (players: readonly string[]) =>
      seen({ repairedSluices: ["tor"], sluiceConsents: [{ sluice: "tor", players }] }, {}, [sister, left]);
    expect(agreedBy(["solo"])).toMatchObject({ status: "waiting", agreed: 1, needed: 2 });
    expect(agreedBy(["schwester"])).toMatchObject({ status: "repaired", agreed: 1, needed: 2 });
  });

  it("gehört nur zu dem, der davorsteht", () => {
    const standing = (x: number, y: number) => isBeside(player({ position: { x, y } }), sluice, testTuning.player);
    expect(standing(2.5, 2)).toBe(true);
    expect(standing(5, 2)).toBe(true);
    expect(standing(5.5, 2)).toBe(false);
    expect(standing(2.5, 6)).toBe(false);
  });
});

describe("Mehrere auf einmal herstellen", () => {
  it("geht so oft, wie das Material reicht", () => {
    expect(timesCraftable(recipe("leiter"), carrying({ holz: 7 }))).toBe(3);
    expect(timesCraftable(recipe("leiter"), carrying({}))).toBe(0);
  });
});

describe("Uhr", () => {
  it("springt alle zehn Minuten", () => {
    expect(clockText(0)).toBe("0:00");
    expect(clockText(1139.9)).toBe("18:50");
    expect(clockText(1140)).toBe("19:00");
  });
});

describe("Funk und Quests", () => {
  const story = testContent(map, {
    texts: {
      ...content.texts,
      quests: { fisch: { title: "Der Fisch", steps: { holen: "Hol ihn." } } },
      voices: [{ id: "veit", unknownName: "Männerstimme", name: "Veit" }],
      messages: [
        { id: "erst", voice: "veit", delaySeconds: 0, noise: 0, lines: ["Hallo?"] },
        { id: "dann", voice: "veit", delaySeconds: 0, noise: 0, lines: ["Noch da?"] },
      ],
    },
  });
  const { state } = createSoloSession(story, { seed: 1 });
  const during = (progress: Partial<ProgressState>) => ({ content: story, state: { ...state, progress: { ...state.progress, ...progress } } });

  it("hebt alle Sprüche auf, das Neueste zuerst, und nennt den Namen erst nach dem Fund", () => {
    const receivedMessages = ["erst", "dann", "gibt-es-nicht-mehr"];
    expect(radioLog(during({ receivedMessages }))).toEqual([
      { id: "dann", speaker: "Männerstimme", lines: ["Noch da?"] },
      { id: "erst", speaker: "Männerstimme", lines: ["Hallo?"] },
    ]);
    expect(radioLog(during({ receivedMessages, foundVoices: ["veit"] }))[0]?.speaker).toBe("Veit");
  });

  it("zeigt den Hinweis zum laufenden Schritt und danach, wie es ausging", () => {
    expect(questViews(during({ quests: [{ quest: "fisch", status: "active", step: "holen" }] }))).toEqual([
      { id: "fisch", status: "active", title: "Der Fisch", hint: "Hol ihn." },
    ]);
    expect(questViews(during({ quests: [{ quest: "fisch", status: "done", step: null }] }))[0]?.hint).toBe("Erledigt.");
    expect(questViews(during({ quests: [{ quest: "ohne-text", status: "active", step: "x" }] }))).toEqual([]);
  });
});

describe("Funkgerät, das ruft", () => {
  const radios = testContent(testMap(["....", "####"], { x: 0, y: 0 }, 100, [{ id: "funk", kind: "radio", x: 2, y: 0 }]), {
    texts: {
      ...content.texts,
      messages: [
        { id: "abends", voice: "stimme", start: { on: { on: "hour", hour: 19 } }, delaySeconds: 0, noise: 0, lines: ["Guten Abend."] },
        { id: "antwort", voice: "stimme", start: { on: { on: "objectUsed", object: "funk" } }, delaySeconds: 0, noise: 0, lines: ["Hallo?"] },
      ],
    },
  });
  const calling = (receivedMessages: readonly string[]) => {
    const { state } = createSoloSession(radios, { seed: 1 });
    return callingRadio({ content: radios, state: { ...state, progress: { ...state.progress, receivedMessages } } })?.id ?? null;
  };

  it("ist still, bis jemand gefunkt hat, und wieder still, sobald man dort war", () => {
    expect(calling([])).toBeNull();
    expect(calling(["abends"])).toBe("funk");
    expect(calling(["abends", "antwort"])).toBeNull();
  });
});

/** Mit der echten Karte und einem echten Rechenschritt: Das Spiel zielt nur auf Felder, die es abbauen kann. */
describe("Warum sich nichts abbauen lässt", () => {
  const reef = loadContent();
  const press = (position: Vec2, aim: Vec2 | null, change: Partial<PlayerState> = {}, input: Partial<InputFrame> = {}) => {
    const { state } = createSoloSession(reef, { seed: 1 });
    const saved: GameState = { ...state, players: state.players.map((own) => ({ ...own, position, ...change })) };
    const game = createSoloSession(reef, { seed: 1, saved });
    game.step({ ...IDLE_INPUT, mine: true, ...(aim ? { aim } : {}), ...input });
    return miningRefusal(game, game.focusOf(game.localPlayer), ownPlayer(game));
  };
  const tileOf = (id: string, x: number, y: number) => {
    expect(createSoloSession(reef, { seed: 1 }).world.tileAt(x, y)).toBe(id);
    return { x: x + 0.5, y: y + 0.5 };
  };

  it("liegt bei lebender Koralle am Wasser, mit Maus und mit Taste", () => {
    expect(press({ x: 37.5, y: 18 }, tileOf("coral", 38, 18))).toBe("alive");
    // Ohne Maus zählt, was vor der Figur steht. Rundherum ist hier nichts anderes zu holen.
    tileOf("coral", 25, 24);
    expect(press({ x: 24.5, y: 24 }, null, { facing: "right" })).toBe("alive");
  });

  it("liegt am Fels oder am Weg, und nie am Weg, wenn man danebensteht", () => {
    const start = ownPlayer(createSoloSession(reef, { seed: 1 })).position;
    expect(press(start, { x: start.x, y: start.y + 0.5 })).toBe("bedrock");
    expect(press(start, tileOf("coral", 38, 18))).toBe("tooFar");
  });

  it("schweigt, wenn ohne Maus der Boden drankommt", () => {
    tileOf("limestone", 68, 12);
    expect(press({ x: 68.4, y: 12 }, null, { facing: "right" })).toBeNull();
  });

  it("sagt bei Leitern aus der Karte, dass sie bleiben, und lässt eigene in Ruhe", () => {
    const fixed = tileOf("ladder", 67, 11);
    expect(press({ x: 66.5, y: 12 }, fixed)).toBe("fixed");
    // Mit der Taste genauso, wenn man davorsteht und hinsieht.
    expect(press({ x: 66.4, y: 10 }, null, { facing: "right" })).toBe("fixed");
    expect(press({ x: 65.4, y: 10 }, null, { facing: "left" })).toBe("nothingThere");
    const built = { x: 66, y: 11 };
    const { state } = createSoloSession(reef, { seed: 1 });
    const saved: GameState = { ...state, tileChanges: [{ ...built, tile: "ladder" }], players: state.players.map((own) => ({ ...own, position: { x: 65.5, y: 12 } })) };
    const game = createSoloSession(reef, { seed: 1, saved });
    game.step({ ...IDLE_INPUT, mine: true, aim: { x: built.x + 0.5, y: built.y + 0.5 } });
    expect(miningRefusal(game, game.focusOf(game.localPlayer), ownPlayer(game))).toBeNull();
    expect(ownPlayer(game).control.mining?.tile).toEqual(built);
  });

  it("behauptet kein Hindernis, wo nur nichts zu holen ist", () => {
    const field = testMap(["....", "..d.", "####"], { x: 1, y: 1 }, 9);
    const base = testContent({ ...field, legend: { ...field.legend, d: "dry" } });
    const dry = { ...base, tiles: [...base.tiles, { id: "dry", solid: false, climbable: false }] };
    const game = createSoloSession(dry, { seed: 1 });
    game.step({ ...IDLE_INPUT, mine: true, aim: { x: 2.5, y: 1.5 } });
    expect(miningRefusal(game, game.focusOf(game.localPlayer), ownPlayer(game))).toBe("nothingThere");
  });

  it("hält sich in der Ohnmacht zurück", () => {
    const coral = tileOf("coral", 38, 18);
    const { state } = createSoloSession(reef, { seed: 1 });
    const fainted = { ...ownPlayer(createSoloSession(reef, { seed: 1, saved: state })), blackout: { cause: "air", elapsedSeconds: 0, durationSeconds: 1 } } as const;
    const asked = { ...fainted, position: { x: 37.5, y: 18 }, control: { ...fainted.control, lastInput: { ...IDLE_INPUT, mine: true, aim: coral } } };
    expect(miningRefusal(createSoloSession(reef, { seed: 1 }), at(null), asked)).toBeNull();
    expect(miningRefusal(createSoloSession(reef, { seed: 1 }), at(null), { ...asked, blackout: null })).toBe("alive");
  });

  it("bleibt still bei Klicks ins Leere und wenn der Abbau beginnt", () => {
    const start = ownPlayer(createSoloSession(reef, { seed: 1 })).position;
    expect(press(start, { x: start.x + 1, y: start.y - 1 })).toBeNull();
    // Mit einer Leiter in der Hand zielt das Spiel bis zum Druck auf das Baufeld.
    expect(press({ x: 68.4, y: 12 }, null, { inventory: { counts: { ladder: 2 } }, selectedPlaceable: "ladder" })).toBeNull();
  });
});

describe("Was sich beim Absenken ändert", () => {
  const reef = loadContent();
  const gate = reef.map.objects.find((object): object is SluiceObject => object.kind === "sluice");
  const changes = (counts: Record<string, number> = {}, tileChanges: GameState["tileChanges"] = []) => {
    if (!gate) throw new Error("keine Schleuse");
    const { state } = createSoloSession(reef, { seed: 1 });
    const saved: GameState = { ...state, tileChanges, players: state.players.map((own) => ({ ...own, inventory: { counts } })) };
    return loweringChanges(createSoloSession(reef, { seed: 1, saved }), gate);
  };

  it("nennt zuerst, was verloren geht, und wofür es noch fehlt", () => {
    expect(changes()).toEqual([
      { item: "algae-fiber", change: "gone", tool: { item: "air-pouch", need: 2, have: 0 } },
      { item: "coral-fragment", change: "new", tool: null },
    ]);
    expect(changes({ rope: 1 })[0]?.tool).toBeNull();
    expect(changes({ "algae-fiber": 3 })[0]?.tool?.have).toBe(3);
  });

  it("zählt auch, was daheim in einer Truhe liegt", () => {
    if (!gate) throw new Error("keine Schleuse");
    const game = createSoloSession(reef, { seed: 1 });
    const toolWith = (counts: Record<string, number>) => {
      const placed: GameState["placed"] = [{ id: "t", kind: "storage", item: "chest", x: 52, y: 7, inventory: { counts } }];
      return loweringChanges({ content: game.content, localPlayer: game.localPlayer, state: { ...game.state, placed } }, gate)[0]?.tool;
    };
    expect([toolWith({ "algae-fiber": 1 })?.have, toolWith({ "air-pouch": 1 })]).toEqual([1, null]);
  });

  it("fragt nicht nach Material für ein Werkzeug, das man schon hat", () => {
    expect(changes({ "air-pouch": 1 })[0]).toEqual({ item: "algae-fiber", change: "gone", tool: null });
  });

  it("verschweigt, was schon abgeerntet ist", () => {
    const harvested = reef.map.rows.flatMap((row, y) => [...row].flatMap((char, x) => (reef.map.legend[char] === "algae" ? [{ x, y, tile: null }] : [])));
    expect(changes({}, harvested).map(({ item }) => item)).toEqual(["coral-fragment"]);
  });

  it("schweigt von Algen, denen eine Mulde ihr Wasser lässt", () => {
    // Alle anderen Algen sind geholt, die letzte bekommt ringsum Bretter.
    const harvested = reef.map.rows.flatMap((row, y) => [...row].flatMap((char, x) => (reef.map.legend[char] === "algae" && !(x === 35 && y === 18) ? [{ x, y, tile: null }] : [])));
    expect(changes({}, harvested).map(({ item }) => item)).toContain("algae-fiber");
    const planks = [[34, 18], [36, 18], [35, 19]].map(([x = 0, y = 0]) => ({ x, y, tile: "planks" }));
    expect(changes({}, [...harvested, ...planks]).map(({ item }) => item)).not.toContain("algae-fiber");
  });

  it("verspricht kein trockenes Riff, wo Restseen bleiben", () => {
    if (!gate) throw new Error("keine Schleuse");
    const game = createSoloSession(reef, { seed: 1, saved: openedAt(gate) });
    for (let step = 0; step < 60 * 60 && !(game.state.water.surfaceY === gate.lowersToY && game.state.water.lowering === null); step++) game.step(IDLE_INPUT);
    expect(game.state.water.pools.length).toBeGreaterThan(0);
    expect(texts.sluice.confirm).toMatch(/Mulden/);
  });

  it("spricht nur vom Material, nicht vom fertigen Werkzeug, denn das kann noch mehr brauchen", () => {
    const pouch = reef.recipes.find(({ result }) => result.item === "air-pouch");
    expect(pouch?.cost.length).toBeGreaterThan(1);
    for (const sentence of [texts.sluice.neededFor, texts.sluice.enoughFor]) expect(sentence).toMatch(/davon.*\{tool\}/);
  });

  it("hat zu jeder Änderung im Riff einen Satz", () => {
    for (const { item } of changes()) expect(texts.sluice.after).toHaveProperty(item);
  });

  function openedAt(sluice: SluiceObject): GameState {
    const { state } = createSoloSession(reef, { seed: 1 });
    return { ...state, progress: { ...state.progress, repairedSluices: [sluice.id], openedSluices: [sluice.id] } };
  }
});
