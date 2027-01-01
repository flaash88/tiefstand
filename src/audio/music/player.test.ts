import { describe, expect, it } from "vitest";
import type { GameHandle, GameState } from "../../contracts";
import { createSoloSession } from "../../core/soloSession";
import { loadContent } from "../../engine/content";
import type { LoweringTime } from "../lowering";
import type { Stage } from "../stage";
import type { Surroundings } from "../surroundings";
import { createRandom } from "../synth";
import { BAR_SECONDS, LAND, PIECE_NAMES, PLACES, type RenderedMusic } from "./fragments";
import { PIECE_IDS, secondsOf } from "./pieces";
import { createMusicPlayer, LEVELS } from "./player";
import { LAYERS, PHRASES } from "./rhythm";
import { WHOLE_LEVELS } from "./wholes";

const content = loadContent();
const session = createSoloSession(content, { seed: 1 });
const playersAt = (position: { readonly x: number; readonly y: number }) => session.state.players.map((player) => ({ ...player, position }));

const HARBOR = { x: 56, y: 8 };
const NOON = 12 * 60;
const outside: Surroundings = { isSubmerged: false, waves: 0.5, wavesSide: 0, wind: 0.2, enclosed: 0 };
const still: LoweringTime = { share: null, since: Infinity };

/** Ein Spiel, das stillsteht, und eine Bühne, die nur mitschreibt. */
function setup(at: { readonly x: number; readonly y: number }, change: Partial<GameState> = {}) {
  let state: GameState = { ...session.state, clock: { day: 2, minuteOfDay: NOON }, players: playersAt(at), ...change };
  const played: { readonly music: RenderedMusic; readonly options: Parameters<Stage["music"]>[1]; gain: number; side: number; stoppedIn: number | null; readonly at: number }[] = [];
  let clock = 0;
  const stage = {
    now: () => clock,
    music(music: RenderedMusic, options: Parameters<Stage["music"]>[1]) {
      const entry: (typeof played)[number] = { music, options, gain: options.gain, side: options.side ?? 0, stoppedIn: null, at: clock };
      played.push(entry);
      return {
        move: (gain: number, side: number) => Object.assign(entry, { gain, side }),
        stop: (seconds: number) => Object.assign(entry, { stoppedIn: seconds }),
      };
    },
  } as unknown as Stage;
  const game = { content, localPlayer: session.localPlayer, get state() { return state; } } as unknown as GameHandle;
  const player = createMusicPlayer(game, stage, createRandom(5));
  for (const piece of PIECE_NAMES) for (const place of PLACES) player.add({ place, piece, channels: [] });
  const pass = (seconds: number, around = outside, isOnAir = false, lowering = still) => {
    for (let time = 0; time < seconds; time += 0.5) {
      clock += 0.5;
      player.update(0.5, around, lowering, isOnAir);
    }
  };
  /** Jemand hat es auf die Figur abgesehen. */
  const fight = (seconds: number, around = outside) => {
    for (const phrase of PHRASES) for (const layer of LAYERS) player.addRhythm({ layer, phrase, channels: [] });
    for (let time = 0; time < seconds; time += 0.1) {
      clock += 0.1;
      player.update(0.1, around, still, false, { isThreatened: true, isUrgent: false });
    }
  };
  return { played, player, pass, fight, now: () => clock, /** Die Bühne läuft weiter, das Spiel steht. */ wait: (seconds: number) => void (clock += seconds), change: (next: Partial<GameState>) => (state = { ...state, ...next }) };
}

describe("Musik im Spiel", () => {
  it("kommt am Hafen zuerst leise aus dem Funkgerät", () => {
    const { played, pass } = setup(HARBOR);
    pass(40);
    expect(played).toHaveLength(1);
    expect(played[0]?.music.place).toBe("radio");
    expect(played[0]?.options.onAir).toBe(true);
    expect(played[0]?.gain).toBeLessThan(0.45);
  });

  it("wird leiser und wandert zur Seite, wenn man weggeht", () => {
    const { played, pass, change } = setup(HARBOR);
    pass(40);
    const near = played[0]?.gain ?? 0;
    change({ players: playersAt({ x: 76, y: 8 }) });
    pass(1);
    expect(played[0]?.gain).toBeLessThan(near / 3);
    expect(played[0]?.side).toBeLessThan(-0.5);
  });

  it("weicht dem Funk sofort", () => {
    const { played, pass } = setup(HARBOR);
    pass(40);
    pass(1, outside, true);
    expect(played[0]?.stoppedIn).toBeLessThan(2);
  });

  it("schweigt um 19 Uhr", () => {
    const { played, pass } = setup(HARBOR, { clock: { day: 2, minuteOfDay: 19 * 60 - 5 } });
    pass(600);
    expect(played).toHaveLength(0);
  });

  it("klingt unter Wasser anders als an Land und wird nicht zusätzlich dumpf", () => {
    const { played, pass } = setup({ x: 30, y: 18 });
    pass(40, { ...outside, isSubmerged: true });
    pass(400);
    expect(played[0]?.music.place).toBe("water");
    expect(played[0]?.options.muffled).toBe(false);
    expect(played[1]?.music.place).toBe("land");
    expect(played[1]?.options.muffled).toBe(true);
  });

  it("Veit pfeift erst, wenn man ihn kennt, und nur in seiner Nähe", () => {
    const dry = { progress: { ...session.state.progress, openedSluices: ["riffschleuse"], foundVoices: ["veit"] } };
    const at = (x: number, change: Partial<GameState>) => {
      const { played, pass } = setup({ x, y: 27 }, change);
      pass(40);
      return played[0]?.music.place;
    };
    expect(at(80, {})).toBe("land");
    expect(at(80, { progress: { ...dry.progress, foundVoices: [] } })).toBe("land");
    expect(at(80, dry)).toBe("veit");
    expect(at(40, dry)).toBe("land");
  });

  it("sein Pfeifen kommt aus seiner Richtung und bleibt zurück", () => {
    const { played, pass, change } = setup({ x: 80, y: 27 }, { progress: { ...session.state.progress, openedSluices: ["riffschleuse"], foundVoices: ["veit"] } });
    pass(3);
    const near = played[0]?.gain ?? 0;
    expect(played[0]?.music.place).toBe("veit");
    change({ players: playersAt({ x: 50, y: 27 }) });
    pass(1);
    expect(played[0]?.gain).toBeLessThan(near / 3);
    expect(played[0]?.side).toBeGreaterThan(0.5);
  });

  it("kommt im Freien aus dem Wind", () => {
    const { played, pass } = setup({ x: 30, y: 8 });
    pass(40, { ...outside, wind: 0.6 });
    expect(played[0]?.music.place).toBe("wind");
  });

  it("im Kampf macht ein Bruchstück dem Rhythmus Platz, und es beginnt kein neues", () => {
    const { played, pass, fight } = setup(HARBOR);
    pass(40);
    expect(played).toHaveLength(1);
    fight(400);
    expect(played[0]?.stoppedIn).toBeLessThan(2);
    expect(played.slice(1).every(({ options }) => options.at !== undefined)).toBe(true);
  });

  it("spielt an Land schon Musik, setzt der Rhythmus auf ihrer Eins ein", () => {
    const { played, pass, fight } = setup({ x: 30, y: 27 });
    while (played.length === 0) pass(0.5);
    expect(played[0]?.music.place).toBe("land");
    pass(0.5);
    fight(3);
    expect(played[0]?.stoppedIn).toBeNull();
    const [first] = played.slice(1).map(({ options }) => options.at ?? NaN);
    const begun = played[0]?.at ?? NaN;
    const bars = ((first ?? NaN) - begun - LAND.lead) / BAR_SECONDS;
    expect(bars).toBeCloseTo(Math.round(bars), 6);
  });

  it("in der Pause hört auch der Rhythmus auf", () => {
    const { player, played, fight } = setup({ x: 30, y: 27 });
    fight(3);
    const layers = played.filter(({ options }) => options.at !== undefined);
    expect(layers.length).toBeGreaterThan(0);
    player.rest();
    for (const { stoppedIn } of layers) expect(stoppedIn).toBeLessThan(1);
  });

  it("ist nirgends laut", () => {
    for (const level of Object.values(LEVELS)) expect(level).toBeLessThan(0.45);
  });

  it.each<readonly [string, Partial<GameState>, LoweringTime]>([
    ["knapper Luft", { players: session.state.players.map((player) => ({ ...player, position: HARBOR, airSeconds: 1 })) }, still],
    ["einem Gespräch", { dialogs: [{ startedBy: session.localPlayer }] as unknown as GameState["dialogs"] }, still],
    ["dem Absenken", {}, { share: 0.3, since: Infinity }],
    ["der Stille danach", {}, { share: null, since: 5 }],
    ["19 Uhr, zehn Sekunden vorher", { clock: { day: 2, minuteOfDay: 19 * 60 - 20 } }, still],
  ])("verklingt bei %s", (_, change, lowering) => {
    const game = setup(HARBOR);
    game.pass(40);
    game.change(change);
    game.pass(1, outside, false, lowering);
    expect(game.played[0]?.stoppedIn).toBeLessThan(2);
  });

  it("beginnt beim Tauchen nur, wenn die Luft für das ganze Stück reicht", () => {
    const { played, player, change } = setup({ x: 75, y: 15 });
    const { baseSeconds } = content.tuning.air;
    const beneath = { ...outside, isSubmerged: true };
    // Immer wieder hinunter, bis die Warnung kommt, dann vier Sekunden Luft holen.
    const dive = baseSeconds - content.tuning.air.warningSeconds + 2;
    const begun: { readonly place: string; readonly air: number }[] = [];
    for (let time = 0; time < 3000; time += 0.5) {
      const under = time % (dive + 4);
      const air = under < dive ? baseSeconds - under : baseSeconds;
      change({ players: playersAt({ x: 75, y: 15 }).map((own) => ({ ...own, airSeconds: air })) });
      const before = played.length;
      player.update(0.5, under < dive ? beneath : outside, still, false);
      const [latest] = played.slice(before);
      if (latest) begun.push({ place: latest.music.place, air });
    }
    expect(begun.length).toBeGreaterThan(8);
    expect(begun.filter(({ place }) => place === "water").length).toBeGreaterThan(begun.length / 2);
    for (const { air } of begun) expect(air).toBeGreaterThanOrEqual(content.tuning.air.warningSeconds + 10);
  });

  it("ist vorbei, wenn der Ton zwischendurch schlief", () => {
    const { played, player, pass } = setup(HARBOR);
    pass(40);
    player.halt();
    expect(played[0]?.stoppedIn).toBe(0);
  });

  it("macht am Regler der Probe Platz", () => {
    const { played, player, pass } = setup(HARBOR);
    pass(40);
    player.rest();
    player.sample();
    expect(played[0]?.stoppedIn).toBeLessThan(1);
    expect(played[1]?.stoppedIn).toBeNull();
  });

  it("lässt beim Einstellen immer nur eine Probe hören", () => {
    const { played, player } = setup(HARBOR);
    player.sample();
    player.sample();
    expect(played.map(({ stoppedIn }) => stoppedIn)).toEqual([0.1, null]);
  });

  it("beendet die Probe, sobald man weiterspielt", () => {
    const { played, player, pass } = setup(HARBOR);
    player.sample();
    pass(0.5);
    expect(played[0]?.stoppedIn).toBeLessThan(2);
  });

  it("tritt in der Pause zurück und kommt danach wieder", () => {
    const { played, player, pass } = setup(HARBOR);
    pass(40);
    const before = played[0]?.gain ?? 0;
    player.rest();
    expect(played[0]?.gain).toBeLessThan(before / 2);
    pass(0.5);
    expect(played[0]?.gain).toBeCloseTo(before);
  });

  it("wird durch die Pause auch aus der Ferne nicht lauter und springt nicht zur Mitte", () => {
    const { played, player, pass, change } = setup(HARBOR);
    pass(40);
    change({ players: playersAt({ x: 80, y: 8 }) });
    pass(1);
    const [gain = 0, side] = [played[0]?.gain, played[0]?.side];
    player.rest();
    expect(played[0]?.gain).toBeLessThan(gain);
    expect(played[0]?.side).toBe(side);
  });
});

describe("Das Stück zur Tageszeit", () => {
  const PIECE_LEVEL = WHOLE_LEVELS.morning;
  const DAY = content.tuning.time.dayLengthSeconds;
  /** Wie `setup`, nur läuft die Uhr mit, und wer angespielt wird, hört nach seiner Länge auf. */
  function live(minuteOfDay: number, at = HARBOR) {
    const game = setup(at, { clock: { day: 2, minuteOfDay } });
    const daily = () => game.played.filter(({ music }) => "piece" in music && (PIECE_IDS as readonly string[]).includes(music.piece));
    const lengthOf = ({ music }: (typeof game.played)[number]) => secondsOf(PIECE_IDS.find((id) => id === (music.piece as string)) ?? "morning");
    let sounding: readonly (typeof game.played)[number][] = [];
    let [seconds, most, clock] = [0, 0, { day: 2, minuteOfDay }];
    const pass = (time: number, around = outside, isOnAir = false) => {
      for (let step = 0; step < time; step += 0.5) {
        const wanted = game.player.wants();
        if (wanted) game.player.addPiece({ piece: wanted, channels: [new Float32Array(1), new Float32Array(1)] });
        const before = game.played.length;
        game.pass(0.5, around, isOnAir);
        const all = [...sounding, ...game.played.slice(before)];
        const isOver = (entry: (typeof all)[number]) => entry.stoppedIn !== null || game.now() - entry.at >= (daily().includes(entry) ? lengthOf(entry) : 8);
        sounding = all.filter((entry) => !isOver(entry));
        for (const entry of all) if (isOver(entry) && entry.stoppedIn === null) entry.options.ended?.();
        // Trocken und nass sind zwei Fassungen desselben Stücks.
        most = Math.max(most, sounding.filter(({ music }) => (music.piece as string) !== "reef-wet").length);
        if (sounding.length > 0) seconds += 0.5;
        const later = clock.minuteOfDay + (0.5 / DAY) * 1440;
        clock = later < 1440 ? { ...clock, minuteOfDay: later } : { day: clock.day + 1, minuteOfDay: later - 1440 };
        game.change({ clock });
      }
    };
    return { ...game, pass, daily, clock: () => clock, isSounding: () => sounding.length > 0, seconds: () => seconds, most: () => most };
  }

  it("erklingt morgens im Hafen einmal, draußen nicht", () => {
    const home = live(5.5 * 60);
    home.pass(160);
    expect(home.daily()).toHaveLength(1);
    expect(home.daily()[0]).toMatchObject({ gain: PIECE_LEVEL, stoppedIn: null });
    const outsideOfIt = live(5.5 * 60, { x: 110, y: 8 });
    outsideOfIt.pass(160);
    expect(outsideOfIt.daily().map(({ music }) => music.piece)).not.toContain("morning");
  });

  it("am Steg kommt mittags „Lose Planke“", () => {
    const game = live(9.5 * 60);
    game.pass(100);
    expect(game.daily().map(({ music }) => music.piece)).toEqual(["jetty"]);
  });

  it("tritt für ein Gespräch zurück und kommt wieder, dem Funk weicht es ganz", () => {
    const game = live(6 * 60);
    game.pass(20);
    const [piece] = game.daily();
    game.change({ dialogs: [{ startedBy: session.localPlayer } as GameState["dialogs"][number]] });
    game.pass(2);
    expect(piece?.gain).toBeLessThan(PIECE_LEVEL / 2);
    game.change({ dialogs: [] });
    game.pass(2);
    expect(piece).toMatchObject({ gain: PIECE_LEVEL, stoppedIn: null });
    game.pass(1, outside, true);
    expect(piece?.stoppedIn).toBeLessThan(2);
  });

  it("wird leiser, wenn man geht, und hört auf, wenn man fort ist", () => {
    const game = live(6 * 60);
    game.pass(20);
    const [piece] = game.daily();
    game.change({ players: playersAt({ x: HARBOR.x + 25, y: 8 }) });
    game.pass(1);
    expect(piece?.gain).toBeLessThan(PIECE_LEVEL * 0.8);
    expect(piece?.stoppedIn).toBeNull();
    game.change({ players: playersAt({ x: HARBOR.x + 50, y: 8 }) });
    game.pass(1);
    expect(piece?.stoppedIn).toBeGreaterThan(3);
  });

  it("macht dem Kampf Platz", () => {
    const game = live(6 * 60);
    game.pass(20);
    game.fight(1);
    expect(game.daily()[0]?.stoppedIn).toBeLessThan(2);
  });

  it("ist am Regler selbst die Probe, auch aus der Ferne", () => {
    const game = live(6 * 60);
    game.pass(20);
    const [piece] = game.daily();
    game.change({ players: playersAt({ x: HARBOR.x + 25, y: 8 }) });
    game.pass(1);
    const far = piece?.gain;
    game.player.rest();
    game.player.sample();
    game.player.rest();
    expect(piece).toMatchObject({ gain: PIECE_LEVEL, stoppedIn: null });
    expect(game.played).toHaveLength(1);
    // Bleibt man in der Pause, tritt es nach ein paar Sekunden wieder zurück.
    game.wait(6);
    game.player.rest();
    expect(piece?.gain).toBeCloseTo((far ?? 0) * 0.3);
    game.pass(1);
    expect(piece).toMatchObject({ gain: far, stoppedIn: null });
  });

  it("fängt nicht von vorn an, wenn der Ton zu lange fort war", () => {
    const game = live(6 * 60);
    game.pass(20);
    game.player.halt();
    game.pass(80);
    expect(game.daily()).toHaveLength(1);
  });

  it("schläft man, beginnt nichts", () => {
    const game = live(6 * 60);
    const asleep = playersAt(HARBOR).map((player) => ({ ...player, sleep: { isBed: true, seconds: 0 } }) as (typeof session.state.players)[number]);
    game.change({ players: asleep });
    game.pass(80);
    expect(game.played).toHaveLength(0);
  });

  it("ein ganzer Tag im Hafen: nie zwei zugleich, still um 19 Uhr, und deutlich mehr Stille als Musik", () => {
    const game = live(0);
    const days = 4;
    const tooLate: number[] = [];
    for (let half = 0; half < days * DAY * 2; half++) {
      const { minuteOfDay } = game.clock();
      const fromNews = ((minuteOfDay - 19 * 60) / 1440) * DAY;
      // Um 19 Uhr rauscht es eine halbe Minute lang.
      game.pass(0.5, outside, fromNews >= 0 && fromNews < 30);
      if (fromNews > -11 && fromNews < 40 && game.isSounding()) tooLate.push(fromNews);
    }
    expect(tooLate).toEqual([]);
    expect(game.most()).toBe(1);
    expect(game.daily()).toHaveLength(3 * days);
    const share = game.seconds() / (days * DAY);
    expect(share).toBeGreaterThan(0.22);
    expect(share).toBeLessThan(0.4);
  });

  describe("im Riff", () => {
    const REEF_SPOT = { x: 110, y: 8 };
    const under: Surroundings = { ...outside, isSubmerged: true };
    const versions = (game: ReturnType<typeof live>) => ["reef-dry", "reef-wet"].map((id) => game.daily().findLast(({ music }) => (music.piece as string) === id));
    /** Lässt Zeit vergehen, bis es beginnt. */
    const begun = () => {
      const game = live(8 * 60, REEF_SPOT);
      for (let time = 0; time < 200 && game.daily().length === 0; time++) game.pass(1);
      return game;
    };

    it("beginnen beide Fassungen im selben Augenblick, zu hören ist nur eine", () => {
      const [dry, wet] = versions(begun());
      expect(dry?.options.at).toBe(wet?.options.at);
      expect(dry?.gain).toBe(WHOLE_LEVELS["reef-dry"]);
      expect(wet?.gain).toBe(0);
      expect([dry?.options.muffled, wet?.options.muffled]).toEqual([true, false]);
    });

    it("wechselt beim Abtauchen das Kleid und beim Auftauchen zurück", () => {
      const game = begun();
      const [dry, wet] = versions(game);
      game.pass(1, under);
      expect([dry?.gain, wet?.gain]).toEqual([0, WHOLE_LEVELS["reef-wet"]]);
      game.pass(1);
      expect([dry?.gain, wet?.gain]).toEqual([WHOLE_LEVELS["reef-dry"], 0]);
      expect([dry?.stoppedIn, wet?.stoppedIn]).toEqual([null, null]);
    });

    it("tief unten erklingt „Der Pegel sinkt“, nass wie trocken gleich", () => {
      const game = live(8 * 60, { x: 87, y: 26 });
      for (let time = 0; time < 200 && game.daily().length === 0; time++) game.pass(1, under);
      expect(game.daily().map(({ music }) => music.piece)).toEqual(["deep"]);
      const [deep] = game.daily();
      expect(deep).toMatchObject({ gain: WHOLE_LEVELS.deep });
      expect(deep?.options.muffled).toBe(false);
      game.pass(1);
      expect(deep).toMatchObject({ gain: WHOLE_LEVELS.deep, stoppedIn: null });
    });

    it("am Regler hört man nur die Fassung, die gerade dran ist", () => {
      const game = begun();
      game.player.rest();
      game.player.sample();
      expect(versions(game).map((version) => version?.gain)).toEqual([WHOLE_LEVELS["reef-dry"], 0]);
    });

    it("lässt Veit beim ersten Mal den Vortritt", () => {
      const game = live(8 * 60, REEF_SPOT);
      game.pass(25);
      game.change({ progress: { ...session.state.progress, openedSluices: ["riffschleuse"], foundVoices: ["veit"] }, players: playersAt({ x: 80, y: 27 }) });
      game.pass(5);
      expect(game.played.map(({ music }) => ("place" in music ? music.place : null))).toContain("veit");
      expect(game.daily()).toHaveLength(0);
      game.pass(150);
      expect(game.daily().length).toBeGreaterThan(0);
    });

    it("beide enden zusammen, wenn der Funk kommt", () => {
      const game = begun();
      game.pass(1, outside, true);
      for (const version of versions(game)) expect(version?.stoppedIn).toBeLessThan(2);
    });

    it("wird die Luft knapp, ist es vorbei", () => {
      const game = begun();
      game.pass(1, under);
      game.change({ players: playersAt(REEF_SPOT).map((player) => ({ ...player, airSeconds: content.tuning.air.warningSeconds - 1 })) });
      game.pass(1, under);
      for (const version of versions(game)) expect(version?.stoppedIn).toBeLessThan(2);
    });
  });

  it("ein ganzer Tag unterwegs, morgens und abends daheim: nie zwei zugleich, still um 19 Uhr, ungefähr ein Drittel Musik", () => {
    const game = live(0);
    const days = 4;
    const tooLate: number[] = [];
    for (let half = 0; half < days * DAY * 2; half++) {
      const { minuteOfDay } = game.clock();
      const fromNews = ((minuteOfDay - 19 * 60) / 1440) * DAY;
      const isAway = minuteOfDay >= 9 * 60 && minuteOfDay < 18.5 * 60;
      game.change({ players: playersAt(isAway ? { x: 110, y: 8 } : HARBOR) });
      // Draußen ist man die Hälfte der Zeit unter Wasser, je zehn Sekunden.
      game.pass(0.5, { ...outside, isSubmerged: isAway && half % 40 < 20 }, fromNews >= 0 && fromNews < 30);
      if (fromNews > -11 && fromNews < 40 && game.isSounding()) tooLate.push(fromNews);
    }
    expect(tooLate).toEqual([]);
    expect(game.most()).toBe(1);
    const share = game.seconds() / (days * DAY);
    expect(share).toBeGreaterThan(0.2);
    expect(share).toBeLessThan(0.4);
  });

  it("ein gemischter Tag kommt auf ungefähr ein Drittel Musik", () => {
    const game = live(0);
    const days = 4;
    const [reef, deep] = [{ x: 110, y: 8 }, { x: 87, y: 26 }];
    for (let half = 0; half < days * DAY * 2; half++) {
      const hour = game.clock().minuteOfDay / 60;
      const [at, isWet] = hour >= 8 && hour < 12 ? [reef, half % 40 < 20] : hour >= 14.5 && hour < 18.5 ? [deep, false] : [HARBOR, false];
      game.change({ players: playersAt(at) });
      game.pass(0.5, { ...outside, isSubmerged: isWet }, hour >= 19 && hour < 20);
    }
    const share = game.seconds() / (days * DAY);
    expect(game.most()).toBe(1);
    expect(share).toBeGreaterThan(0.25);
    expect(share).toBeLessThan(0.4);
  });

  it("unterwegs kommen die Bruchstücke der Titelmelodie trotzdem jeden Tag dran", () => {
    const game = live(0);
    const days = 6;
    for (let half = 0; half < days * DAY * 2; half++) {
      const hour = game.clock().minuteOfDay / 60;
      const isAway = hour >= 9 && hour < 18.5;
      game.change({ players: playersAt(isAway ? { x: 110, y: 8 } : HARBOR) });
      game.pass(0.5, { ...outside, isSubmerged: isAway && half % 40 < 20 }, hour >= 19 && hour < 20);
    }
    const fragments = game.played.filter((entry) => !game.daily().includes(entry));
    const byDay = fragments.map(({ at }) => at / DAY).filter((time) => time % 1 > 0.25 && time % 1 < 19 / 24);
    expect(new Set(byDay.map(Math.floor)).size).toBe(days);
    expect(fragments.length / days).toBeGreaterThanOrEqual(1.8);
    expect(fragments.length / days).toBeLessThan(4);
  });

  it.each([[10, 10], [14, 3], [18, 5], [21, 3]])("auch wer immer wieder %i Sekunden taucht und %i Luft holt, hört jeden Tag beides", (dive, rest) => {
    const game = live(0);
    const days = 4;
    const { baseSeconds } = content.tuning.air;
    for (let half = 0; half < days * DAY * 2; half++) {
      const hour = game.clock().minuteOfDay / 60;
      const isAway = hour >= 9 && hour < 18.5;
      const time = (half / 2) % (dive + rest);
      const isUnder = isAway && time < dive;
      game.change({ players: playersAt(isAway ? { x: 110, y: 8 } : HARBOR).map((own) => ({ ...own, airSeconds: isUnder ? baseSeconds - time : baseSeconds })) });
      game.pass(0.5, { ...outside, isSubmerged: isUnder }, hour >= 19 && hour < 20);
    }
    const reef = game.daily().filter(({ music }) => (music.piece as string) === "reef-dry");
    expect(reef.length / days).toBeGreaterThanOrEqual(1.5);
    expect((game.played.length - game.daily().length) / days).toBeGreaterThanOrEqual(1.75);
  });
});
