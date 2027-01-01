import { describe, expect, it } from "vitest";
import type { BossState, Condition, DialogDef, GameContent, MapObject, QuestDef, RadioMessage, SpeciesBehavior } from "../contracts";
import { conditionHolds } from "./conditions";
import { visibleChoices } from "./dialogs";
import type { Step } from "./step";
import { advanceStory } from "./story";
import { testSpecies } from "./testCombat";
import { testContent, testMap } from "./testContent";
import { testGame } from "./testGame";

const ROOM = ["..............", "..............", "..............", "##############"];
const OBJECTS: MapObject[] = [
  { id: "brett", kind: "prop", x: 3, y: 2, look: "board", usable: true },
  { id: "tor", kind: "sluice", x: 9, y: 2, repairCost: [], lowersToY: 9 },
];
const message = (id: string, more: Partial<RadioMessage> = {}): RadioMessage => ({
  id,
  voice: "veit",
  delaySeconds: 0,
  noise: 0,
  lines: ["…"],
  ...more,
});

interface Story {
  readonly quests?: QuestDef[];
  readonly dialogs?: DialogDef[];
  readonly messages?: RadioMessage[];
  readonly objects?: MapObject[];
}
function game({ quests = [], dialogs = [], messages = [], objects = OBJECTS }: Story, ids?: string[]) {
  const content: GameContent = testContent(testMap(ROOM, { x: 2, y: 2 }, 100, objects), {
    quests,
    decisions: [{ id: "zug", options: ["e4", "f3"] }],
    texts: { items: {}, quests: {}, voices: [], dialogs, messages },
  });
  const g = testGame(content, ids);
  return {
    ...g,
    content,
    use: (id = "a") => g.press(id, { interact: true }),
    received: () => g.heard("radioMessageReceived").map((event) => event.message),
    openSluice() {
      const { progress } = g.state();
      g.patch({ progress: { ...progress, repairedSluices: ["tor"], openedSluices: ["tor"] } });
    },
  };
}
const used = { on: "objectUsed", object: "brett" } as const;
const opened: Condition = { is: "sluiceOpened", sluice: "tor" };

describe("Funkgerät", () => {
  const radios: MapObject[] = [
    { id: "funk", kind: "radio", x: 3, y: 2 },
    { id: "zweites", kind: "radio", x: 1, y: 2 },
    { id: "brett", kind: "prop", x: 2, y: 2, look: "board", usable: true },
  ];
  const start = { on: { on: "radioTuned", radio: "funk", frequency: 1200 } } as const;
  const sender = (ids?: string[]) =>
    game(
      {
        objects: radios,
        messages: [message("eins", { start }), message("zwei", { start: { ...start, when: [{ is: "messageReceived", message: "eins" }] } })],
      },
      ids,
    );
  const tune = (g: ReturnType<typeof sender>, frequency: number, radio = "funk", player = "a") => {
    g.command(player, { type: "tuneRadio", radio, frequency });
    g.step();
  };

  it("bringt den Sender bei jedem Einschalten ein Stück weiter", () => {
    const g = sender();
    tune(g, 1199);
    expect(g.received()).toEqual([]);
    tune(g, 1200);
    expect(g.received()).toEqual(["eins"]);
    tune(g, 1200);
    tune(g, 1200);
    expect(g.received()).toEqual(["eins", "zwei"]);
  });

  it("spielt zu zweit für beide denselben Sender weiter", () => {
    const g = sender(["a", "b"]);
    tune(g, 1200);
    tune(g, 1200, "funk", "b");
    expect(g.received()).toEqual(["eins", "zwei"]);
    expect(g.heard("radioTuned").map(({ player }) => player)).toEqual(["a", "b"]);
  });

  it("empfängt nur am vorgesehenen Gerät", () => {
    const g = sender();
    tune(g, 1200, "zweites");
    expect(g.heard("radioTuned")).toEqual([{ player: "a", radio: "zweites", frequency: 1200 }]);
    expect(g.received()).toEqual([]);
  });

  it("geht nur in Reichweite und nur mit ganzen Frequenzen", () => {
    const g = sender();
    tune(g, 1200.5);
    tune(g, 1200, "brett");
    g.patchPlayer("a", { position: { x: 12, y: 3 } });
    tune(g, 1200);
    expect(g.received()).toEqual([]);
    expect(g.heard("commandRejected").map(({ reason }) => reason)).toEqual(["unknownId", "unknownId", "wrongPlace"]);
  });
});

describe("Bedingungen", () => {
  const g = game({}, ["a", "b", "c"]);
  const boss: BossState = {
    id: "ort", boss: "krebs", mode: "waiting", section: 1, health: 1, position: { x: 0, y: 0 }, facing: "left", moving: 0,
    action: { phase: "idle", elapsedSeconds: 0 }, hunts: [], attacks: 0, pauseSeconds: 0, wetSeconds: 0, crust: null, pillars: [], bumps: 0, rocks: [], losses: 3, votes: {},
  };
  g.give("b", { chalk: 2 });
  g.patchPlayer("c", { presence: "gone" });
  g.patch({
    bosses: [boss],
    progress: {
      ...g.state().progress,
      repairedSluices: ["tor"],
      collectedPickups: ["kiste"],
      foundVoices: ["veit"],
      receivedMessages: ["ruf"],
      endedDialogs: ["plausch"],
      decisions: { zug: "e4" },
      quests: [{ quest: "q", status: "active", step: "s" }],
    },
  });
  const cases: [Condition, boolean][] = [
    [{ is: "decided", decision: "zug" }, true],
    [{ is: "decided", decision: "zug", option: "e4" }, true],
    [{ is: "decided", decision: "zug", option: "f3" }, false],
    [{ is: "decided", decision: "offen" }, false],
    [{ is: "quest", quest: "q", status: "active" }, true],
    [{ is: "quest", quest: "q", status: "done" }, false],
    [{ is: "quest", quest: "nie", status: "active" }, false],
    [{ is: "sluiceRepaired", sluice: "tor" }, true],
    [opened, false],
    [{ is: "collected", pickup: "kiste" }, true],
    [{ is: "voiceFound", voice: "veit" }, true],
    [{ is: "messageReceived", message: "ruf" }, true],
    [{ is: "dialogEnded", dialog: "plausch" }, true],
    [{ is: "bossLost", boss: "krebs", times: 3 }, true],
    [{ is: "bossLost", boss: "krebs", times: 4 }, false],
    [{ is: "bossLost", boss: "krebs", times: 3, section: 1 }, true],
    [{ is: "bossLost", boss: "krebs", times: 3, section: 2 }, false],
    [{ is: "bossLost", boss: "anderer", times: 1 }, false],
    [{ is: "hasItems", item: "chalk", count: 2 }, true],
    [{ is: "hasItems", item: "chalk", count: 3 }, false],
    [{ is: "playersAtLeast", count: 2 }, true],
    [{ is: "playersAtLeast", count: 3 }, false],
    [{ is: "not", condition: opened }, true],
    [{ is: "any", conditions: [opened, { is: "voiceFound", voice: "veit" }] }, true],
    [{ is: "any", conditions: [] }, false],
  ];
  it.each(cases)("%j ist %s", (condition, expected) => {
    expect(conditionHolds(g.state(), condition, null)).toBe(expected);
  });

  it("zählen Gegenstände beim auslösenden Spieler, wenn es einen gibt", () => {
    const has: Condition = { is: "hasItems", item: "chalk", count: 2 };
    expect([conditionHolds(g.state(), has, "a"), conditionHolds(g.state(), has, "b")]).toEqual([false, true]);
  });
});

describe("Objekte mit Bedingung", () => {
  it("erscheinen, sobald sie gilt", () => {
    const g = game({ objects: [...OBJECTS, { id: "neu", kind: "radio", x: 2, y: 2, when: [opened] }] });
    g.step();
    expect(g.focus().nearbyObject).toBe("brett");
    g.openSluice();
    expect(g.focus().nearbyObject).toBe("neu");
  });
});

describe("Funksprüche", () => {
  it("kommen nach ihrer Wartezeit und genau einmal", () => {
    const g = game({ messages: [message("ruf", { start: { on: used }, delaySeconds: 1 })] });
    g.use();
    g.run(0.9);
    expect(g.received()).toEqual([]);
    g.use();
    g.run(3);
    expect(g.received()).toEqual(["ruf"]);
    expect(g.state().progress).toMatchObject({ receivedMessages: ["ruf"], pendingMessages: [] });
  });

  it("kommen mit repeats bei jedem Auslösen, stehen aber nur einmal im Spielstand", () => {
    const g = game({ messages: [message("dienst", { start: { on: used }, repeats: true })] });
    g.use();
    g.use();
    expect(g.received()).toEqual(["dienst", "dienst"]);
    expect(g.state().progress.receivedMessages).toEqual(["dienst"]);
  });

  it("kommen in der Reihenfolge der Datei und nur, wenn ihre Bedingungen gelten", () => {
    const g = game({
      messages: [
        message("eins", { start: { on: used } }),
        message("nie", { start: { on: used, when: [opened] } }),
        message("zwei", { start: { on: used } }),
      ],
    });
    g.use();
    g.run(0.1);
    expect(g.received()).toEqual(["eins", "zwei"]);
  });

  it("können zu Spielbeginn, durch eine Bedingung oder durch einen anderen Spruch kommen", () => {
    const g = game({
      messages: [
        message("danach", { start: { on: { on: "messageReceived", message: "anfang" } } }),
        message("anfang", { start: { on: { on: "gameStart" } } }),
        message("offen", { start: { when: [opened] } }),
        message("nur-per-folge"),
      ],
    });
    g.run(0.1);
    expect(g.received()).toEqual(["anfang", "danach"]);
    g.openSluice();
    g.run(1);
    expect(g.received()).toEqual(["anfang", "danach", "offen"]);
  });
});

describe("Funk über Gestrandete", () => {
  const start = (more: { behavior?: SpeciesBehavior; outcome?: "defeated" | "rescued" }) => ({ start: { on: { on: "strandedSettled", ...more } } }) as const;
  const messages = [
    message("krabbe-besiegt", start({ behavior: "scuttle", outcome: "defeated" })),
    message("krabbe", start({ behavior: "scuttle" })),
    message("gerettet", start({ outcome: "rescued" })),
  ];
  const heardAfter = (species: string, outcome: "defeated" | "rescued") => {
    const { content: plain, state, world } = game({ messages });
    const content = { ...plain, species: testSpecies };
    const payload = { actor: "eins", species, at: { x: 1, y: 1 }, outcome };
    const step: Step = { content, state: state(), worldOf: world, events: [{ name: "strandedSettled", payload }] };
    advanceStory(step);
    return step.state.progress.pendingMessages.map((pending) => pending.message);
  };

  it("hört auf Art und Ausgang, und was fehlt, zählt immer", () => {
    expect(heardAfter("crab", "defeated")).toEqual(["krabbe-besiegt", "krabbe"]);
    expect(heardAfter("crab", "rescued")).toEqual(["krabbe", "gerettet"]);
    expect(heardAfter("urchin", "defeated")).toEqual([]);
    // Eine Art, die es nicht mehr gibt: Der Ausgang zählt trotzdem.
    expect(heardAfter("unbekannt", "rescued")).toEqual(["gerettet"]);
  });
});

describe("Quests", () => {
  const quest = (more: Partial<QuestDef> = {}): QuestDef => ({
    id: "q",
    start: { on: used },
    steps: [
      { id: "holen", done: { when: [{ is: "hasItems", item: "chalk", count: 1 }] } },
      { id: "zeigen", done: { on: used } },
    ],
    ...more,
  });

  it("laufen Schritt für Schritt bis zum Ende und geben dann ihre Folgen", () => {
    const g = game({ quests: [quest({ onDone: [{ do: "giveItems", item: "ore", count: 2 }] })] });
    g.run(0.1);
    expect(g.state().progress.quests).toEqual([]);
    g.use();
    expect(g.state().progress.quests).toEqual([{ quest: "q", status: "active", step: "holen" }]);
    g.give("a", { chalk: 1 });
    g.step();
    expect(g.state().progress.quests).toEqual([{ quest: "q", status: "active", step: "zeigen" }]);
    g.use();
    expect(g.state().progress.quests).toEqual([{ quest: "q", status: "done", step: null }]);
    expect(g.counts()).toEqual({ chalk: 1, ore: 2 });
    expect(g.heard("itemCollected")).toEqual([{ player: "a", item: "ore", count: 2, source: "gift" }]);
    expect(g.heard("questStarted")).toEqual([{ quest: "q" }]);
    expect(g.heard("questStepDone").map(({ step }) => step)).toEqual(["holen", "zeigen"]);
    expect(g.heard("questEnded")).toEqual([{ quest: "q", status: "done" }]);
    g.use();
    expect(g.heard("questStarted")).toHaveLength(1);
  });

  it("überspringen sofort, was beim Start schon erfüllt ist", () => {
    const g = game({ quests: [quest()] });
    g.give("a", { chalk: 1 });
    g.use();
    expect(g.state().progress.quests).toEqual([{ quest: "q", status: "active", step: "zeigen" }]);
  });

  it("brauchen für zwei gleiche Auslöser zwei Ereignisse", () => {
    const g = game({ quests: [quest({ steps: [{ id: "1", done: { on: used } }, { id: "2", done: { on: used } }] })] });
    g.use();
    expect(g.state().progress.quests[0]?.step).toBe("1");
    g.use();
    expect(g.state().progress.quests[0]?.step).toBe("2");
  });

  it("enden als verpasst, wenn es zu spät ist, auch mitten im Ablauf", () => {
    const g = game({
      quests: [quest({ missed: { cue: { when: [opened] }, effects: [{ do: "sendMessage", message: "schade" }] } })],
      messages: [message("schade")],
    });
    g.openSluice();
    g.step();
    expect(g.state().progress.quests).toEqual([]);
    g.use();
    g.step();
    expect(g.state().progress.quests).toEqual([{ quest: "q", status: "missed", step: null }]);
    expect(g.heard("questEnded")).toEqual([{ quest: "q", status: "missed" }]);
    expect(g.received()).toEqual(["schade"]);
  });

  it("gelten für alle: Einer beginnt, der andere erledigt", () => {
    const g = game({ quests: [quest({ onDone: [{ do: "giveItems", item: "ore", count: 1 }] })] }, ["a", "b"]);
    g.use("a");
    g.give("b", { chalk: 1 });
    g.step();
    g.use("b");
    expect(g.state().progress.quests[0]?.status).toBe("done");
    expect([g.counts("a"), g.counts("b")]).toEqual([{}, { chalk: 1, ore: 1 }]);
  });

  it("geben ohne auslösenden Spieler jedem die volle Menge und nehmen von dem, der genug hat", () => {
    const g = game(
      {
        quests: [
          quest({
            start: { on: { on: "gameStart" } },
            steps: [
              {
                id: "holen",
                done: { when: [{ is: "hasItems", item: "chalk", count: 2 }] },
                effects: [{ do: "takeItems", item: "chalk", count: 2 }, { do: "giveItems", item: "ore", count: 1 }],
              },
            ],
          }),
        ],
      },
      ["a", "b"],
    );
    g.step();
    g.give("b", { chalk: 3 });
    g.step();
    expect([g.counts("a"), g.counts("b")]).toEqual([{ ore: 1 }, { chalk: 1, ore: 1 }]);
  });

  it("können einander starten", () => {
    const g = game({
      quests: [
        { id: "eins", start: { on: used }, steps: [{ id: "s", done: { on: used } }], onDone: [{ do: "startQuest", quest: "zwei" }] },
        { id: "zwei", steps: [{ id: "s", done: { when: [opened] } }] },
      ],
    });
    g.use();
    g.use();
    expect(g.state().progress.quests).toEqual([
      { quest: "eins", status: "done", step: null },
      { quest: "zwei", status: "active", step: "s" },
    ]);
  });
});

describe("Dialoge", () => {
  const dialog: DialogDef = {
    id: "schach",
    start: { on: used },
    nodes: [
      { id: "brett", speaker: null, lines: ["Weiß ist am Zug."], next: "wahl" },
      {
        id: "wahl",
        speaker: null,
        lines: ["Und?"],
        choices: [
          { id: "bauer", text: "Bauer", effects: [{ do: "decide", decision: "zug", option: "e4" }], next: "gezogen" },
          { id: "geheim", text: "Geheim", when: [opened], next: "gezogen" },
          { id: "nicht", text: "Noch nicht" },
        ],
      },
      { id: "gezogen", speaker: null, lines: ["Die Figur steht."] },
    ],
  };
  const advance = (node: string) => ({ type: "advanceDialog", dialog: "schach", node }) as const;
  const choose = (choice: string, node = "wahl") => ({ type: "chooseInDialog", dialog: "schach", node, choice }) as const;

  it("führen über Auswahl und Folgen bis zum Ende", () => {
    const g = game({ dialogs: [dialog] });
    g.use();
    expect(g.state().dialogs).toEqual([{ dialog: "schach", node: "brett", startedBy: "a", votes: {} }]);
    g.command("a", advance("brett"));
    g.command("a", choose("bauer"));
    expect(g.state().progress.decisions).toEqual({ zug: "e4" });
    expect(g.heard("decisionMade")).toEqual([{ decision: "zug", option: "e4" }]);
    expect(g.state().dialogs[0]?.node).toBe("gezogen");
    g.command("a", advance("gezogen"));
    expect(g.state().dialogs).toEqual([]);
    expect(g.state().progress.endedDialogs).toEqual(["schach"]);
    expect(g.heard("dialogStarted")).toEqual([{ player: "a", dialog: "schach" }]);
    expect(g.heard("dialogEnded")).toEqual([{ player: "a", dialog: "schach" }]);
    expect(g.rejections()).toEqual([]);
  });

  it("überspringen bei doppeltem Tipp nichts", () => {
    const g = game({ dialogs: [dialog] });
    g.use();
    g.step({}, [
      { player: "a", command: advance("brett") },
      { player: "a", command: advance("brett") },
    ]);
    expect(g.state().dialogs[0]?.node).toBe("wahl");
    expect(g.rejections()).toEqual([]);
  });

  it("zeigen und erlauben nur, was gerade zur Wahl steht", () => {
    const g = game({ dialogs: [dialog] });
    g.use();
    g.command("a", advance("brett"));
    const [running] = g.state().dialogs;
    if (!running) throw new Error("Gespräch fehlt");
    expect(visibleChoices(g.content, g.state(), running).map(({ id }) => id)).toEqual(["bauer", "nicht"]);
    g.command("a", choose("geheim"));
    g.command("a", choose("unsinn"));
    g.command("a", advance("wahl"));
    expect(g.rejections()).toEqual(["unknownId", "unknownId", "notReady"]);
    g.openSluice();
    expect(visibleChoices(g.content, g.state(), running).map(({ id }) => id)).toEqual(["bauer", "geheim", "nicht"]);
  });

  it("gibt es einmal, mit repeats immer wieder", () => {
    const talk = (g: ReturnType<typeof game>) => {
      for (let i = 0; i < 2; i++) {
        g.use();
        g.command("a", advance("brett"));
        g.command("a", choose("nicht"));
      }
      return g.heard("dialogStarted").length;
    };
    expect(talk(game({ dialogs: [dialog] }))).toBe(1);
    expect(talk(game({ dialogs: [{ ...dialog, repeats: true }] }))).toBe(2);
  });

  it("lassen eine gefallene Entscheidung stehen", () => {
    const g = game({ dialogs: [{ ...dialog, repeats: true }] });
    g.patch({ progress: { ...g.state().progress, decisions: { zug: "f3" } } });
    g.use();
    g.command("a", advance("brett"));
    g.command("a", choose("bauer"));
    expect(g.state().progress.decisions).toEqual({ zug: "f3" });
    expect(g.heard("decisionMade")).toEqual([]);
  });

  it("halten fest, an welchem Tag, bei welchem Pegel, wo und mit wem entschieden wurde", () => {
    const g = game({ dialogs: [dialog] }, ["a", "b"]);
    expect(g.state().progress.memories).toEqual([]);
    g.use("b");
    g.patch({ clock: { day: 3, minuteOfDay: 600 } });
    g.command("b", advance("brett"));
    g.command("b", choose("bauer"));
    const { surfaceY } = g.state().water;
    expect(g.state().progress.memories).toEqual([{ decision: "zug", option: "e4", day: 3, surfaceY, position: g.player("b").position, players: ["b"] }]);
  });

  it("halten auch fest, was ohne jemanden entschieden wurde", () => {
    const missed = { cue: { when: [opened] }, effects: [{ do: "decide", decision: "zug", option: "f3" }] } as const;
    const g = game({ quests: [{ id: "q", start: { on: { on: "gameStart" } }, steps: [{ id: "s", done: { on: used } }], missed }] });
    g.step();
    g.openSluice();
    g.step();
    expect(g.state().progress.memories).toMatchObject([{ decision: "zug", option: "f3", position: null, players: [] }]);
  });

  it("führt nur, wer angefangen hat, und nur eines zugleich", () => {
    const g = game({ dialogs: [dialog, { ...dialog, id: "anderes" }] }, ["a", "b"]);
    g.use("a");
    expect(g.state().dialogs.map((running) => running.dialog)).toEqual(["schach"]);
    g.command("b", advance("brett"));
    expect(g.state().dialogs[0]?.node).toBe("brett");
    g.use("a");
    expect(g.heard("objectUsed")).toHaveLength(1);
    g.use("b");
    expect(g.state().dialogs.map((running) => [running.dialog, running.startedBy])).toEqual([["schach", "a"], ["anderes", "b"]]);
  });

  it("warten auf einen freien Spieler, wenn sie durch eine Bedingung beginnen", () => {
    const g = game({ dialogs: [dialog, { ...dialog, id: "spaeter", start: { when: [opened] } }] });
    g.use();
    g.openSluice();
    g.step();
    expect(g.state().dialogs.map((running) => running.dialog)).toEqual(["schach"]);
    g.command("a", advance("brett"));
    g.command("a", choose("nicht"));
    expect(g.state().dialogs.map((running) => running.dialog)).toEqual(["spaeter"]);
  });

  describe("mit großer Entscheidung", () => {
    const vote: DialogDef = { ...dialog, nodes: dialog.nodes.slice(1).map((node) => ({ ...node, needsAll: node.id === "wahl" })) };

    it("gehen erst weiter, wenn alle dasselbe wählen", () => {
      const g = game({ dialogs: [vote] }, ["a", "b"]);
      g.use("a");
      g.command("a", choose("bauer"));
      g.command("b", choose("nicht"));
      expect(g.state().dialogs[0]).toMatchObject({ node: "wahl", votes: { a: "bauer", b: "nicht" } });
      g.command("b", choose("bauer"));
      expect(g.state().dialogs[0]).toMatchObject({ node: "gezogen", votes: {} });
      expect(g.state().progress.decisions).toEqual({ zug: "e4" });
    });

    it("merken sich alle, die zugestimmt haben", () => {
      const g = game({ dialogs: [vote] }, ["a", "b"]);
      g.use("a");
      g.command("b", choose("bauer"));
      g.command("a", choose("bauer"));
      expect(g.state().progress.memories).toMatchObject([{ decision: "zug", option: "e4", players: ["a", "b"] }]);
    });

    it("vergessen die Stimme, wenn jemand weggeht, und warten auf ihn", () => {
      const g = game({ dialogs: [vote] }, ["a", "b"]);
      g.use("a");
      g.command("b", choose("bauer"));
      g.command("b", { type: "setAway", away: true });
      g.command("a", choose("bauer"));
      expect(g.state().dialogs[0]).toMatchObject({ node: "wahl", votes: { a: "bauer" } });
    });

    it("gehen allein sofort weiter", () => {
      const g = game({ dialogs: [vote] });
      g.use();
      g.command("a", choose("bauer"));
      expect(g.state().dialogs[0]?.node).toBe("gezogen");
    });
  });
});

describe("Ein Zug pro Tag", () => {
  /** Dieselbe Form wie das Beispiel in content/, einmal ganz durchgespielt. Statt 19 Uhr (F3) löst hier die Schleuse aus. */
  it("läuft vom Brett über die Entscheidung bis zum Gegenzug", () => {
    const g = game({
      quests: [
        {
          id: "zug-pro-tag",
          start: { on: used },
          steps: [
            { id: "ziehen", done: { when: [{ is: "decided", decision: "zug" }] } },
            { id: "abwarten", done: { when: [{ is: "messageReceived", message: "gegenzug" }] } },
          ],
        },
      ],
      dialogs: [
        {
          id: "brett",
          start: { on: used, when: [{ is: "not", condition: { is: "decided", decision: "zug" } }] },
          repeats: true,
          nodes: [
            {
              id: "wahl",
              speaker: null,
              lines: ["Weiß ist am Zug."],
              choices: [
                { id: "bauer", text: "Bauer", effects: [{ do: "decide", decision: "zug", option: "e4" }] },
                { id: "nicht", text: "Noch nicht" },
              ],
            },
          ],
        },
      ],
      messages: [message("gegenzug", { start: { when: [opened, { is: "decided", decision: "zug", option: "e4" }] }, delaySeconds: 1 })],
    });
    const choose = (choice: string) => ({ type: "chooseInDialog", dialog: "brett", node: "wahl", choice }) as const;
    g.use();
    g.command("a", choose("nicht"));
    g.use();
    g.command("a", choose("bauer"));
    g.use();
    expect(g.state().dialogs).toEqual([]);
    expect(g.state().progress.quests).toEqual([{ quest: "zug-pro-tag", status: "active", step: "abwarten" }]);
    g.openSluice();
    g.run(1.1);
    expect(g.state().progress.quests).toEqual([{ quest: "zug-pro-tag", status: "done", step: null }]);
  });
});
