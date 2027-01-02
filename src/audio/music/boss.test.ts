import { describe, expect, it } from "vitest";
import type { BossState, GameHandle, GameState } from "../../contracts";
import { bossContent, bossFight, bossSpot } from "../../core/testBoss";
import { createSoloSession } from "../../core/soloSession";
import { isMourning } from "../mourning";
import type { Stage } from "../stage";
import type { Surroundings } from "../surroundings";
import { createRandom } from "../synth";
import { BOSS_LEVELS, BOSS_PHRASE_SECONDS, type BossCue, createBossMusic, cueOf, MOTIF, PHRASES, renderBossPhrase, SETS, type BossSet } from "./boss";
import { MUSIC_RATE, PIECE_NAMES, PLACES } from "./fragments";
import { amount } from "./listen";
import { createMusicPlayer } from "./player";
import { hertzOf, readMelody } from "./score";

const rms = (samples: Float32Array, from: number, to: number) => Math.sqrt(samples.subarray(from, to).reduce((sum, value) => sum + value * value, 0) / (to - from));

/** Schreibt mit, was klingen soll. */
function deck() {
  let clock = 0;
  const played: { readonly from: number; readonly at: number; gain: number; stoppedIn: number | null }[] = [];
  const stage = {
    now: () => clock,
    music(_: unknown, { gain, at = clock }: { readonly gain: number; readonly at?: number }) {
      const entry: (typeof played)[number] = { from: clock, at, gain, stoppedIn: null };
      played.push(entry);
      return { move: (next: number) => void (entry.gain = next), stop: (seconds: number) => void (entry.stoppedIn ??= seconds) };
    },
  } as unknown as Stage;
  return { stage, played, tick: (seconds: number) => void (clock += seconds), now: () => clock };
}

describe("Die Musik des Bosses", () => {
  const phrases = SETS.flatMap((set) => [...PHRASES[set].keys()].map((phrase) => [set, phrase] as const));

  it.each(phrases)("%s, Satz %i: ausgesteuert, sauber, klingt aus und ist immer gleich gerechnet", (set, phrase) => {
    const { channels } = renderBossPhrase(set, phrase);
    expect(channels).toHaveLength(2);
    for (const samples of channels) {
      expect(samples.every(Number.isFinite)).toBe(true);
      expect(samples.reduce((peak, value) => Math.max(peak, Math.abs(value)), 0)).toBeLessThanOrEqual(0.9);
      expect(Math.abs(samples.at(-1) ?? 1)).toBeLessThan(0.002);
      expect(rms(samples, 0, MUSIC_RATE)).toBeGreaterThan(0.004);
    }
    expect(renderBossPhrase(set, phrase).channels[0]).toEqual(channels[0]);
  });

  it("im Meer, im Kampf und auf dem Weg sind es dieselben fünf Töne, nur der letzte Schritt ist einmal groß und einmal klein", () => {
    const first = (set: BossSet, phrase: number, voice: number) => {
      const steps = readMelody(PHRASES[set][phrase]?.[voice]?.notes ?? [], 3).map(({ pitch }) => pitch);
      return steps.slice(0, 5).map((pitch) => pitch - (steps[0] ?? 0));
    };
    expect(first("water", 0, 0)).toEqual(MOTIF.home);
    expect(first("lead", 0, 0)).toEqual(MOTIF.home);
    expect(first("one", 1, 2)).toEqual(MOTIF.fight);
    expect(first("three", 0, 0)).toEqual(MOTIF.fight);
  });

  it("der letzte Ton des Motivs steht wirklich in der Aufnahme", () => {
    const [left = new Float32Array()] = renderBossPhrase("water", 0).channels;
    const beat = BOSS_PHRASE_SECONDS / 12;
    // H, nicht B: Daran hängt, ob es nach Zuhause klingt.
    const [major, minor] = [71, 70].map((pitch) => amount(left, MUSIC_RATE, hertzOf(pitch), 8 * beat, 10 * beat));
    expect(major).toBeGreaterThan((minor ?? 0) * 4);
  });

  it("jeder Satz füllt seine vier Takte, und der Schlag fällt auf die Eins", () => {
    const lengths = phrases.flatMap(([set, phrase]) => (PHRASES[set][phrase] ?? []).flatMap(({ notes }) => (notes ? [notes.length] : [])));
    expect(new Set(lengths)).toEqual(new Set([4]));
    const [left = new Float32Array()] = renderBossPhrase("one", 0).channels;
    expect(rms(left, 0, 0.15 * MUSIC_RATE)).toBeGreaterThan(rms(left, 0.35 * MUSIC_RATE, 0.5 * MUSIC_RATE));
  });

  describe("Ablauf", () => {
    const start = (sets: readonly BossSet[] = SETS) => {
      const { stage, played, tick } = deck();
      const music = createBossMusic(stage);
      for (const set of sets) for (const phrase of PHRASES[set].keys()) music.add({ set, phrase, channels: [] });
      const pass = (seconds: number, cue: Partial<BossCue>, mayPlay = true) => {
        for (let time = 0; time < seconds; time += 0.1) {
          music.update({ isHere: true, set: null, isSoothed: false, ...cue }, mayPlay);
          tick(0.1);
        }
      };
      return { music, played, pass };
    };

    it("Satz an Satz ohne Lücke", () => {
      const { played, pass } = start();
      pass(30, { set: "one" });
      expect(played.length).toBeGreaterThanOrEqual(5);
      for (let i = 1; i < played.length; i++) expect(played[i]!.at - played[i - 1]!.at).toBeCloseTo(BOSS_PHRASE_SECONDS, 5);
      expect(played.every(({ gain }) => gain === BOSS_LEVELS.one)).toBe(true);
    });

    it("ein neuer Abschnitt löst den alten ab, Ruhe ist still", () => {
      const { played, pass, music } = start();
      pass(3, { set: "one" });
      pass(2, { set: null });
      expect(music.isPlaying).toBe(false);
      expect(played.every(({ stoppedIn }) => stoppedIn !== null)).toBe(true);
      const before = played.length;
      pass(0.2, { set: "two" });
      expect(played.length).toBe(before + 1);
    });

    it("weicht dem Funk schneller als einer Pause im Kampf", () => {
      const [quick, slow] = [start(), start()];
      quick.pass(3, { set: "one" });
      quick.pass(0.2, { set: "one" }, false);
      slow.pass(3, { set: "one" });
      slow.pass(0.2, { set: null });
      expect(quick.played[0]?.stoppedIn).toBeLessThan(slow.played[0]?.stoppedIn ?? 0);
    });

    it("Wasser wechselt die Fassung mitten im Satz, ohne neu anzusetzen", () => {
      const { played, pass } = start();
      pass(2, { set: "three" });
      expect(played.map(({ gain }) => gain)).toEqual([BOSS_LEVELS.three, 0]);
      pass(1, { set: "three", isSoothed: true });
      expect(played.map(({ gain }) => gain)).toEqual([0, BOSS_LEVELS.water]);
      expect(played[0]?.at).toBe(played[1]?.at);
    });

    it("solange noch gerechnet wird, bleibt es still, und es fehlt nichts", () => {
      const { played, pass } = start(["water"]);
      pass(3, { set: "one" });
      expect(played).toEqual([]);
    });
  });

  it("jede Phase des Kampfs weiß, was klingt", () => {
    const f = bossFight();
    f.stand(33);
    f.step();
    const cue = (section: number, change: Partial<BossState>) => {
      f.enter(section, change);
      const { set, isSoothed, isHere } = cueOf(f.content, f.state(), "a");
      return [isHere, set, isSoothed];
    };
    expect(cue(0, { mode: "waiting" })).toEqual([true, null, false]);
    expect(cue(0, {})).toEqual([true, "one", false]);
    expect(cue(0, { mode: "resting" })).toEqual([true, null, false]);
    expect(cue(1, { wetSeconds: 5 })).toEqual([true, "two", false]);
    expect(cue(2, { wetSeconds: 0 })).toEqual([true, "three", false]);
    expect(cue(2, { wetSeconds: 5 })).toEqual([true, "three", true]);
    expect(cue(2, { mode: "yielded" })).toEqual([true, null, false]);
    expect(cue(2, { mode: "leading" })).toEqual([true, "lead", false]);
    expect(cue(2, { mode: "settled" })).toEqual([false, null, false]);
    f.stand(3);
    expect(cueOf(f.content, f.state(), "a").isHere).toBe(false);
  });
});

describe("Der Boss und die übrige Musik", () => {
  const outside: Surroundings = { isSubmerged: false, waves: 0.5, wavesSide: 0, wind: 0.2, enclosed: 0, cavern: 0 };
  const content = bossContent(0);
  const session = createSoloSession(content, { seed: 1 });
  const me = session.localPlayer;

  function setup(change: (state: GameState) => GameState, isWet = false) {
    const { stage, played, tick, now } = deck();
    const state = change(session.state);
    const game = { content, localPlayer: me, state, world: { ...session.world, isWet: () => isWet } } as unknown as GameHandle;
    const player = createMusicPlayer(game, stage, createRandom(5));
    for (const set of SETS) for (const phrase of PHRASES[set].keys()) player.addBoss({ set, phrase, channels: [] });
    const pass = (seconds: number, around = outside, isOnAir = false) => {
      for (let time = 0; time < seconds; time += 0.25) {
        player.update(0.25, around, { share: null, since: Infinity }, isOnAir, { isThreatened: false, isUrgent: false });
        tick(0.25);
      }
    };
    return { player, played, pass, now, addFragments: () => PIECE_NAMES.forEach((piece) => PLACES.forEach((place) => player.add({ place, piece, channels: [] }))) };
  }
  const place = (state: GameState, x: number, minuteOfDay = 12 * 60): GameState => ({ ...state, clock: { day: 3, minuteOfDay }, players: state.players.map((player) => ({ ...player, position: { x, y: bossSpot.y + 1 } })) });
  const fighting = (state: GameState): GameState => {
    const f = bossFight();
    f.enter(0, { hunts: [me] });
    return { ...state, bosses: [f.boss()] };
  };

  it("im Meer hört man ihn einmal, wenn man ihm nahe kommt, und dann lange nicht mehr", () => {
    const { played, pass } = setup((state) => place(state, bossSpot.x - 8), true);
    pass(60, { ...outside, isSubmerged: true });
    expect(played).toHaveLength(PHRASES.water.length);
    expect(played[1]!.at - played[0]!.at).toBeCloseTo(BOSS_PHRASE_SECONDS, 5);
    pass(120, { ...outside, isSubmerged: true });
    expect(played).toHaveLength(PHRASES.water.length);
  });

  it("weit weg bleibt es still", () => {
    const { played, pass } = setup((state) => place(state, bossSpot.x - 30), true);
    pass(60, { ...outside, isSubmerged: true });
    expect(played).toEqual([]);
  });

  it("auch kurz vor 19 Uhr hat der Kampf Musik, weil die Uhr stillsteht. Dem Funk weicht sie trotzdem", () => {
    const { played, pass } = setup((state) => fighting(place(state, 33, 19 * 60 - 1)));
    pass(3);
    expect(played).toHaveLength(1);
    pass(1, outside, true);
    expect(played[0]?.stoppedIn).not.toBeNull();
  });

  it("an dem Abend, an dem er fehlt, spielt nichts, am nächsten Mittag wieder", () => {
    const { decision, slay, release } = content.bosses![0]!.fates;
    const after = (option: string, day: number, minuteOfDay: number) => (state: GameState): GameState => ({
      ...place(state, 3, minuteOfDay),
      clock: { day, minuteOfDay },
      progress: { ...state.progress, decisions: { [decision]: option }, memories: [{ decision, option, day: 3, surfaceY: 0, position: null, players: [me] }] },
    });
    const count = (...when: Parameters<typeof after>) => {
      const { played, pass, addFragments } = setup(after(...when));
      addFragments();
      pass(60);
      return played.length;
    };
    expect(count(slay.option, 3, 21 * 60)).toBe(0);
    expect(count(release.option, 3, 21 * 60)).toBe(1);
    expect(count(slay.option, 4, 12 * 60)).toBe(1);
    expect(isMourning(content, after(slay.option, 4, 2 * 60)(session.state))).toBe(true);
    expect(isMourning(content, after(slay.option, 3, 12 * 60)(session.state))).toBe(false);
  });
});
