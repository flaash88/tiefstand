import { describe, expect, it } from "vitest";
import {
  IDLE_INPUT,
  type GameEvent,
  type GameState,
  type MapFile,
  type PlayerCommand,
  type PlayerInput,
} from "../contracts";
import { createSimulation } from "./simulation";
import { testContent, testMap, testTuning } from "./testContent";
import { testGame } from "./testGame";

const HALL = ["............", "............", "............", "............", "............", "############"];

const setup = (map: MapFile = testMap(HALL, { x: 2, y: 4 }), players?: string[]) => testGame(testContent(map), players);

describe("Spielfigur", () => {
  it("beginnt mittig im Startfeld und bleibt auf dem Boden stehen", () => {
    const { run, player } = setup();
    expect(player().position).toEqual({ x: 2.5, y: 5 });
    run(1);
    expect(player().position).toEqual({ x: 2.5, y: 5 });
    expect(player().pose).toBe("idle");
  });

  it("läuft mit der Geschwindigkeit aus den Spielwerten und schaut in Laufrichtung", () => {
    const { run, player } = setup();
    run(0.5, { a: { moveX: 1 } });
    expect(player().position.x).toBeCloseTo(5.5);
    expect([player().facing, player().pose]).toEqual(["right", "run"]);
    run(0.25, { a: { moveX: -1 } });
    expect(player().position.x).toBeCloseTo(4);
    run(0.1);
    expect([player().facing, player().pose]).toEqual(["left", "idle"]);
  });

  it("läuft bei halb ausgelenktem Stick halb so schnell, aber nie schneller als erlaubt", () => {
    const half = setup();
    half.run(0.5, { a: { moveX: 0.5 } });
    expect(half.player().position.x).toBeCloseTo(4);
    const over = setup();
    over.run(0.5, { a: { moveX: 3 } });
    expect(over.player().position.x).toBeCloseTo(5.5);
  });

  it("hält an Wänden und am Kartenrand", () => {
    const { run, player } = setup(testMap(["......", "...#..", "...#..", "######"], { x: 1, y: 2 }));
    run(1, { a: { moveX: 1 } });
    expect(player().position.x).toBeCloseTo(3 - 0.4);
    run(1, { a: { moveX: -1 } });
    expect(player().position.x).toBeCloseTo(0.4);
  });

  it("fällt, landet auf der Kachel und meldet die Landung einmal", () => {
    const { run, player, heard } = setup(testMap(HALL, { x: 2, y: 1 }));
    run(0.1);
    expect(player().pose).toBe("fall");
    run(1);
    expect(player().position.y).toBe(5);
    expect(heard("playerLanded")).toEqual([{ player: "a", speed: expect.any(Number) }]);
    expect(heard("playerLanded")[0]?.speed).toBeGreaterThan(5);
  });

  it("springt so hoch wie in den Spielwerten und je Tastendruck nur einmal", () => {
    const { step, player, heard } = setup();
    let top = 5;
    for (let i = 0; i < 120; i++) {
      step({ a: { jump: true } });
      top = Math.min(top, player().position.y);
    }
    expect(5 - top).toBeCloseTo(testTuning.player.jumpHeight, 1);
    expect(heard("playerJumped")).toEqual([{ player: "a" }]);
    expect(player().position.y).toBe(5);
    step();
    step({ a: { jump: true } });
    expect(heard("playerJumped")).toHaveLength(2);
  });

  it("springt nicht mitten in der Luft", () => {
    const { run, heard } = setup(testMap(HALL, { x: 2, y: 1 }));
    run(0.2);
    run(0.05, { a: { jump: true } });
    expect(heard("playerJumped")).toEqual([]);
  });

  it("stößt sich den Kopf an der Decke", () => {
    const { step, player } = setup(testMap(["######", "......", "......", "######"], { x: 1, y: 2 }));
    let top = 3;
    for (let i = 0; i < 60; i++) {
      step({ a: { jump: i === 0 } });
      top = Math.min(top, player().position.y);
    }
    expect(top).toBeCloseTo(1 + 1.8);
    expect(player().position.y).toBe(3);
  });

  it("fällt nie schneller als erlaubt und nicht durch dünnen Boden", () => {
    const deep = [...Array.from({ length: 60 }, () => "..."), "###", "..."];
    const { run, player, heard } = setup(testMap(deep, { x: 1, y: 1 }));
    run(6);
    expect(player().position.y).toBe(60);
    expect(heard("playerLanded")).toEqual([{ player: "a", speed: testTuning.player.maxFallSpeed }]);
  });
});

const two = () => setup(testMap(HALL, { x: 5, y: 4 }), ["a", "b"]);

describe("Zwei Spieler in einer Welt", () => {
  it("bewegen sich unabhängig voneinander", () => {
    const { run, player, heard } = two();
    run(0.5, { a: { moveX: 1 }, b: { moveX: -1, jump: true } });
    expect(player("a").position).toEqual({ x: expect.closeTo(8.5), y: 5 });
    expect(player("b").position.x).toBeCloseTo(2.5);
    expect(player("b").position.y).toBeLessThan(5);
    expect(heard("playerJumped")).toEqual([{ player: "b" }]);
  });

  it("behalten je eigene Luft und eigenes Inventar", () => {
    const { state } = two();
    expect(state().players.map(({ id, presence, airSeconds, inventory }) => ({ id, presence, airSeconds, inventory }))).toEqual([
      { id: "a", presence: "here", airSeconds: 30, inventory: { counts: {} } },
      { id: "b", presence: "here", airSeconds: 30, inventory: { counts: {} } },
    ]);
  });

  it("bleiben stehen, wenn von ihnen keine Eingabe kommt", () => {
    const { run, player } = two();
    run(0.5, { a: { moveX: 1 } });
    expect(player("b").position).toEqual({ x: 5.5, y: 5 });
  });

  it("stört eine Eingabe oder ein Befehl von Fremden nicht", () => {
    const { step, state, heard } = two();
    const before = state().players;
    step({ fremd: { moveX: 1 } }, [{ player: "fremd", command: { type: "setAway", away: true } }]);
    expect(state().players).toEqual(before);
    expect(heard("commandRejected")).toEqual([]);
  });
});

const isDigging = (tick: number) => tick >= 100 && tick < 180;

/** Ein festes, aber abwechslungsreiches Drehbuch: laufen, springen, tauchen, klettern, graben, bauen, benutzen. */
const script = (tick: number): PlayerInput[] => [
  {
    player: "a",
    input: {
      ...IDLE_INPUT,
      moveX: (Math.floor(tick / 37) % 3) - 1,
      moveY: (Math.floor(tick / 61) % 3) - 1,
      jump: tick % 50 < 4,
      mine: tick % 120 < 70,
      build: tick % 40 === 0,
      ...(tick > 420 && { aim: { x: 2 + (tick % 7), y: 3 + (tick % 3) } }),
    },
  },
  {
    player: "b",
    input: {
      ...IDLE_INPUT,
      // Dazwischen bleibt b kurz stehen und gräbt.
      moveX: isDigging(tick) ? 0 : (Math.floor(tick / 23) % 5) / 2 - 1,
      jump: tick % 97 < 70 && !isDigging(tick),
      mine: tick % 90 > 40,
      interact: tick % 30 < 10,
    },
  },
];
const BUSY_COMMANDS: Readonly<Record<number, PlayerCommand>> = {
  240: { player: "b", command: { type: "craft", recipe: "ladder" } },
  241: { player: "a", command: { type: "selectPlaceable", item: "ladder" } },
  150: { player: "a", command: { type: "chooseInDialog", dialog: "plausch", node: "n", choice: "ja" } },
  300: { player: "b", command: { type: "setAway", away: true } },
  400: { player: "b", command: { type: "setAway", away: false } },
  5: { player: "a", command: { type: "repairSluice", sluice: "tor" } },
  6: { player: "a", command: { type: "setSluiceConsent", sluice: "tor", consent: true } },
  290: { player: "b", command: { type: "setSluiceConsent", sluice: "tor", consent: true } },
};
const BUSY_MAP = testMap(
  ["............", "............", "......##....", "..#....H....", "..kk...H#...", "kkkkk.kkkkkk", "........kkkk", "wc......kkkk", "############"],
  { x: 4, y: 3 },
  6,
  [
    { id: "kiste", kind: "pickup", x: 4, y: 4, contents: { item: "chalk", count: 5 } },
    { id: "tor", kind: "sluice", x: 4, y: 4, repairCost: [], lowersToY: 8 },
  ],
);
const BUSY_CONTENT = testContent(BUSY_MAP, {
  tuning: { ...testTuning, water: { loweringSeconds: 4 }, time: { ...testTuning.time, startMinuteOfDay: 1130 } },
  quests: [
    {
      id: "graben",
      start: { on: { on: "gameStart" } },
      steps: [{ id: "s", done: { when: [{ is: "hasItems", item: "chalk", count: 3 }] } }],
      onDone: [{ do: "giveItems", item: "ladder", count: 1 }, { do: "startDialog", dialog: "plausch" }],
    },
  ],
  texts: {
    items: {},
    quests: {},
    voices: [],
    dialogs: [{ id: "plausch", nodes: [{ id: "n", speaker: null, lines: ["?"], choices: [{ id: "ja", text: "Ja" }] }] }],
    messages: [
      { id: "spaeter", voice: "v", start: { on: { on: "gameStart" } }, delaySeconds: 4, noise: 0, lines: ["…"] },
    ],
  },
});

describe("Gleicher Anfang und gleiche Eingaben", () => {
  const play = (from: number, to: number, start?: GameState, reverse = false) => {
    const simulation = createSimulation(BUSY_CONTENT);
    let state = start ?? simulation.start({ seed: 7, players: ["a", "b"] });
    const events: GameEvent[] = [];
    for (let tick = from; tick < to; tick++) {
      const inputs = script(tick);
      const command = BUSY_COMMANDS[tick];
      const result = simulation.step(state, {
        inputs: reverse ? inputs.toReversed() : inputs,
        commands: command ? [command] : [],
      });
      state = result.state;
      events.push(...result.events);
    }
    return { state, events };
  };

  it("ergeben denselben Endzustand und dieselben Ereignisse", () => {
    const first = play(0, 600);
    expect(play(0, 600)).toEqual(first);
    // Das Drehbuch taugt nur etwas, wenn darin auch alles vorkommt.
    const names = new Set(first.events.map(({ name }) => name));
    for (const name of ["playerJumped", "playerEnteredWater", "tileMined", "tileBuilt", "itemCrafted", "questEnded", "dialogEnded", "radioMessageReceived", "waterLoweringFinished", "hourStruck"] as const) {
      expect(names).toContain(name);
    }
    expect(first.state.tileChanges).toContainEqual({ x: 0, y: 7, tile: "dry-weed" });
  });

  it("auch wenn der Zustand an beliebiger Stelle als JSON gespeichert und in einer neuen Simulation geladen wird", () => {
    const whole = play(0, 600).state;
    // Spieler b hält den Sprung über die Landung hinaus. Fehlt der gedrückte Knopf im Zustand, springt er nach dem Laden neu.
    for (let cut = 1; cut < 600; cut += 7) {
      const saved: GameState = JSON.parse(JSON.stringify(play(0, cut).state));
      expect(play(cut, 600, saved).state, `Schnitt bei ${cut}`).toEqual(whole);
    }
  });

  it("auch wenn die Eingaben eines Schritts in anderer Reihenfolge eintreffen", () => {
    expect(play(0, 600, undefined, true).state).toEqual(play(0, 600).state);
  });

  it("und der alte Zustand bleibt dabei unverändert", () => {
    const { state } = play(0, 100);
    const copy = structuredClone(state);
    play(100, 200, state);
    expect(state).toEqual(copy);
  });
});

describe("Abwesend", () => {
  it("steht die Figur still, während die anderen weiterspielen", () => {
    const { command, run, player, heard } = setup(undefined, ["a", "b"]);
    command("a", { type: "setAway", away: true });
    run(0.5, { a: { moveX: 1, jump: true }, b: { moveX: 1 } });
    expect(player("a")).toMatchObject({ presence: "away", position: { x: 2.5, y: 5 }, pose: "idle" });
    expect(player("b").position.x).toBeCloseTo(5.5);
    command("a", { type: "setAway", away: false });
    run(0.5, { a: { moveX: 1 } });
    expect(player("a").position.x).toBeCloseTo(5.5);
    expect(heard("playerPresenceChanged")).toEqual([
      { player: "a", presence: "away" },
      { player: "a", presence: "here" },
    ]);
  });

  it("fällt die Figur noch sicher zu Boden, wenn die Verbindung im Sprung abreißt", () => {
    const { step, command, run, player } = setup();
    step({ a: { jump: true } });
    command("a", { type: "setAway", away: true });
    run(2);
    expect(player().position.y).toBe(5);
  });

  it("geht außer Zurückkommen kein Befehl", () => {
    const { command, heard } = setup();
    command("a", { type: "setAway", away: true });
    command("a", { type: "craft", recipe: "x" });
    expect(heard("commandRejected")).toEqual([{ player: "a", command: { type: "craft", recipe: "x" }, reason: "away" }]);
  });
});

describe("Öffnen der Schleuse", () => {
  const base = testMap(HALL, { x: 2, y: 4 });
  const map: MapFile = {
    ...base,
    objects: [...base.objects, { id: "tor", kind: "sluice", x: 4, y: 4, repairCost: [], lowersToY: 3 }],
  };
  const agree = { type: "setSluiceConsent", sluice: "tor", consent: true } as const;
  const disagree = { ...agree, consent: false } as const;
  const repaired = (players: string[]) => {
    const game = setup(map, players);
    game.patch({ progress: { ...game.state().progress, repairedSluices: ["tor"] } });
    return game;
  };

  it("braucht allein nur die eigene Zustimmung", () => {
    const { command, state, heard } = repaired(["a"]);
    command("a", agree);
    expect(state().progress).toMatchObject({ openedSluices: ["tor"], sluiceConsents: [] });
    expect(heard("sluiceOpened")).toEqual([{ sluice: "tor" }]);
  });

  it("braucht zu zweit beide", () => {
    const { command, state, heard } = repaired(["a", "b"]);
    command("a", agree);
    command("a", agree);
    expect(state().progress).toMatchObject({ openedSluices: [], sluiceConsents: [{ sluice: "tor", players: ["a"] }] });
    command("b", agree);
    expect(state().progress).toMatchObject({ openedSluices: ["tor"], sluiceConsents: [] });
    expect(heard("sluiceConsentChanged")).toEqual([
      { sluice: "tor", player: "a", consent: true },
      { sluice: "tor", player: "b", consent: true },
    ]);
  });

  it("lässt sich bis dahin zurücknehmen", () => {
    const { command, state } = repaired(["a", "b"]);
    command("a", agree);
    command("a", disagree);
    command("b", agree);
    expect(state().progress).toMatchObject({ openedSluices: [], sluiceConsents: [{ sluice: "tor", players: ["b"] }] });
  });

  it("wartet auf Abwesende und vergisst deren Zustimmung", () => {
    const { command, state } = repaired(["a", "b"]);
    command("b", agree);
    command("b", { type: "setAway", away: true });
    command("a", agree);
    expect(state().progress).toMatchObject({ openedSluices: [], sluiceConsents: [{ sluice: "tor", players: ["a"] }] });
  });

  it("wartet nicht auf Ausgestiegene", () => {
    const { command, state, patch } = repaired(["a", "b"]);
    patch({ players: state().players.map((player) => (player.id === "b" ? { ...player, presence: "gone" } : player)) });
    command("a", agree);
    expect(state().progress.openedSluices).toEqual(["tor"]);
  });

  it("geht nicht bei unbekannter, kaputter oder schon offener Schleuse", () => {
    const broken = setup(map);
    broken.command("a", { ...agree, sluice: "nirgends" });
    broken.command("a", { ...agree, sluice: "start" });
    broken.command("a", agree);
    expect(broken.heard("commandRejected").map(({ reason }) => reason)).toEqual(["unknownId", "unknownId", "notReady"]);
    const open = repaired(["a"]);
    open.command("a", agree);
    open.command("a", disagree);
    expect(open.heard("commandRejected").map(({ reason }) => reason)).toEqual(["alreadyDone"]);
    expect(open.state().progress.openedSluices).toEqual(["tor"]);
  });
});

describe("Simulation", () => {
  it("beginnt mit Startwert, Uhrzeit und Pegel aus den Inhalten", () => {
    const { state } = setup();
    expect(state()).toMatchObject({ seed: 1, tick: 0, clock: { day: 1, minuteOfDay: 1020 }, water: { surfaceY: 100 } });
  });

  it("zählt jeden Schritt", () => {
    const { run, state } = setup();
    run(1);
    expect(state().tick).toBe(60);
  });

  it("lehnt Karten ohne eindeutigen Startpunkt ab", () => {
    const map = testMap(HALL, { x: 1, y: 1 });
    expect(() => createSimulation(testContent({ ...map, objects: [] }))).toThrow(/spawn/);
  });

  it("lehnt keine, doppelte oder zu viele Spieler ab", () => {
    const { simulation } = setup();
    for (const players of [[], ["a", "a"], ["a", "b", "c", "d", "e"]]) {
      expect(() => simulation.start({ seed: 1, players })).toThrow(/Spieler/);
    }
  });
});
