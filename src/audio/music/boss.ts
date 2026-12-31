import type { GameContent, GameState, PlayerId } from "../../contracts";
import { bossObjects, findBoss, isInArena } from "../../core/bossState";
import type { Playing, Stage } from "../stage";
import { createRandom, type Samples } from "../synth";
import { BAR_SECONDS, MUSIC_RATE } from "./fragments";
import { barrel, glass, harmonium, piano, strings, wood, type Instrument, type Tone } from "./instruments";
import { mixDown, type Part } from "./mix";
import { hertzOf, readMelody } from "./score";

/**
 * Die Musik des Kalkrückens. Alles kommt aus fünf Tönen: eine Quinte hinauf, ein Schritt zurück, einer tiefer, und dann ein Schritt nach
 * oben. Im Meer ist der letzte Schritt groß, und es klingt nach Zuhause. Im Kampf ist er klein, und dieselben Töne klingen nach
 * Not. Wer beides gehört hat, erkennt ihn wieder, ohne dass es jemand sagt.
 *
 * Alle Sätze sind vier Takte lang, im Dreier und im Tempo der Titelmelodie an Land.
 */
export const MOTIF = { home: [0, 7, 5, 2, 4], fight: [0, 7, 5, 2, 3] } as const;

/** `one` bis `three`: die Abschnitte. `water`: dieselben fünf Töne in Ruhe, im Meer und wo ihn Wasser berührt. `lead`: auf dem Weg. */
export const SETS = ["water", "one", "two", "three", "lead"] as const;
export type BossSet = (typeof SETS)[number];

const BARS = 4;
export const BOSS_PHRASE_SECONDS = BARS * BAR_SECONDS;
const TAIL = 1.4;
const BEAT = BAR_SECONDS / 3;

export interface RenderedBossMusic {
  readonly set: BossSet;
  readonly phrase: number;
  readonly channels: readonly Samples[];
}

/** Eine Stimme: vier Takte Noten, oder vier Takte zu sechs Achteln für alles, was man schlägt. */
interface Voice {
  readonly on: Instrument;
  readonly notes?: readonly string[];
  readonly strokes?: { readonly pitch: number; readonly bars: readonly string[] };
  /** Wie viel vom Notenwert klingt. */
  readonly hold?: number;
  readonly gain: number;
  readonly pan?: number;
  readonly room?: number;
}

const LOW_E = 40;
const HEAVY_STEPS: Voice = { on: barrel, strokes: { pitch: LOW_E, bars: ["X.....", "X...x.", "X.....", "X.x.x."] }, gain: 1, pan: -0.08, room: 0.14 };
const TURNING: Voice = { on: barrel, strokes: { pitch: LOW_E, bars: ["X..x..", "X..x..", "X..x..", "X..x.x"] }, gain: 1, pan: -0.08, room: 0.12 };
const CLATTER: Voice = { on: wood, strokes: { pitch: 74, bars: ["..x..x", "..x..x", "..x..x", "..xx.x"] }, gain: 0.34, pan: 0.35, room: 0.2 };
/** Ein Balg, der unter allem weiteratmet. */
const drone = (notes: readonly string[], gain = 0.3): Voice => ({ on: harmonium, notes, hold: 0.97, gain, pan: -0.15, room: 0.3 });
const run = (notes: readonly string[]): Voice => ({ on: strings, notes, hold: 0.85, gain: 0.62, pan: 0.12, room: 0.12 });

const RUN = "E3:0.5 B3:0.5 A3:0.5 F#3:0.5 G3:0.5 B3:0.5";
/** Einen Halbton höher, als rutschte ihm der Boden weg. */
const RUN_UP = "F3:0.5 C4:0.5 Bb3:0.5 G3:0.5 Ab3:0.5 C4:0.5";

export const PHRASES: Readonly<Record<BossSet, readonly (readonly Voice[])[]>> = {
  water: [
    [
      { on: glass, notes: ["G4:2 D5:1", "C5:3", "A4:2 B4:1", "r:3"], hold: 1.7, gain: 0.8, pan: 0.15, room: 0.5 },
      drone(["G2:3", "C3:3", "D3:3", "G2:3"], 0.16),
    ],
    [
      { on: glass, notes: ["r:1 G5:2", "D5:1 C5:2", "A4:3", "B4:3"], hold: 1.7, gain: 0.62, pan: -0.25, room: 0.6 },
      { on: glass, notes: ["G3:3", "E4:3", "D4:3", "G3:3"], hold: 1.4, gain: 0.4, pan: 0.3, room: 0.5 },
      drone(["G2:3", "C3:3", "D3:3", "G2:3"], 0.16),
    ],
  ],
  // Ein Hügel, der aufsteht. Schwer und langsam, und dazwischen ist Platz.
  one: [
    [HEAVY_STEPS, drone(["E2:3", "E2:3", "F2:3", "E2:3"], 0.34)],
    [HEAVY_STEPS, drone(["E2:3", "E2:3", "B2:3", "E2:3"]), { on: strings, notes: ["E3:2 B3:1", "A3:3", "F#3:2 G3:1", "r:3"], hold: 0.8, gain: 0.95, pan: 0.15, room: 0.16 }],
    [
      HEAVY_STEPS,
      CLATTER,
      drone(["E2:3", "F2:3", "F2:3", "E2:3"]),
      // Die Quinte ist verbeult.
      { on: strings, notes: ["E3:2 Bb3:1", "A3:2 G#3:1", "F3:3", "E3:1 r:2"], hold: 0.8, gain: 0.95, pan: 0.15, room: 0.16 },
    ],
  ],
  // Es dreht sich, und es hält nicht an.
  two: [
    [TURNING, run([RUN, RUN, RUN, RUN]), drone(["E2:3", "E2:3", "E2:3", "E2:3"], 0.24)],
    [TURNING, CLATTER, run([RUN, RUN, RUN_UP, RUN_UP]), drone(["E2:3", "E2:3", "F2:3", "F2:3"], 0.24)],
    [TURNING, CLATTER, run([RUN, RUN_UP, RUN, RUN]), { on: piano, notes: ["E2:1 r:2", "F2:1 r:2", "E2:1 r:2", "B2:1 E2:1 r:1"], hold: 0.9, gain: 0.5, pan: -0.2, room: 0.2 }],
  ],
  // Ohne Haus. Fast nichts mehr da, und das Wenige zittert.
  three: [
    [
      { on: piano, notes: ["E5:2 B5:1", "A5:3", "F#5:2 G5:1", "r:3"], hold: 0.9, gain: 0.42, pan: 0.1, room: 0.4 },
      { on: strings, notes: ["E3:0.5 r:1 E3:0.5 r:1", "C3:0.5 r:1 C3:0.5 r:1", "B2:0.5 r:1 B2:0.5 r:1", "E3:0.5 r:2.5"], hold: 0.7, gain: 0.45, pan: -0.15, room: 0.2 },
      { on: barrel, strokes: { pitch: LOW_E, bars: ["x.x...", "x.x...", "x.x...", "x.x..."] }, gain: 0.55, room: 0.15 },
    ],
    [
      { on: piano, notes: ["r:1 E5:1 r:1", "B5:1 A5:2", "r:1 F#5:2", "G5:3"], hold: 0.9, gain: 0.4, pan: 0.1, room: 0.4 },
      { on: strings, notes: ["E3:0.5 r:1 E3:0.5 r:1", "C3:0.5 r:1 C3:0.5 r:1", "D3:0.5 r:1 D3:0.5 r:1", "E3:0.5 r:2.5"], hold: 0.7, gain: 0.45, pan: -0.15, room: 0.2 },
      { on: barrel, strokes: { pitch: LOW_E, bars: ["x.x...", "x.x...", "x.x...", "x.x.x."] }, gain: 0.55, room: 0.15 },
    ],
  ],
  // Trocken und hölzern, aber im Schritt, und der letzte Ton ist wieder der große.
  lead: [
    [
      { on: strings, notes: ["G3:2 D4:1", "C4:3", "A3:2 B3:1", "r:3"], hold: 0.75, gain: 0.8, pan: 0.15, room: 0.18 },
      { on: wood, strokes: { pitch: 67, bars: ["x..x..", "x..x..", "x..x..", "x..x.x"] }, gain: 0.4, pan: -0.25, room: 0.2 },
      drone(["G2:3", "C3:3", "D3:3", "G2:3"], 0.17),
    ],
    [
      { on: strings, notes: ["D4:2 G4:1", "E4:3", "D4:1 C4:1 A3:1", "B3:3"], hold: 0.75, gain: 0.8, pan: 0.15, room: 0.18 },
      { on: glass, notes: ["r:3", "r:1 G5:2", "r:3", "r:1 D5:2"], hold: 1.4, gain: 0.3, pan: -0.4, room: 0.5 },
      { on: wood, strokes: { pitch: 67, bars: ["x..x..", "x..x..", "x..x..", "x....."] }, gain: 0.4, pan: -0.25, room: 0.2 },
      drone(["G2:3", "C3:3", "D3:3", "G2:3"], 0.17),
    ],
  ],
};
/** So viel Raum hat jeder Satz: Im Wasser schwebt es, an Land ist es trocken. */
const ECHOES: Readonly<Record<BossSet, number>> = { water: 2.4, one: 0.7, two: 0.5, three: 1.1, lead: 0.8 };

function tonesOf({ notes, strokes, hold = 1, gain }: Voice, random: () => number): readonly Tone[] {
  const human = () => 0.92 + 0.16 * random();
  // Eine Hand trifft nie auf die Millisekunde. Der erste Schlag sitzt, sonst holpert der Übergang.
  const around = (at: number) => (at === 0 ? 0 : at + (random() - 0.5) * 0.014);
  if (strokes) {
    return strokes.bars.flatMap((bar, index) =>
      [...bar].flatMap((sign, eighth): Tone[] => (sign === "." ? [] : [{ at: around((index * 3 + eighth / 2) * BEAT), seconds: BEAT / 2, hertz: hertzOf(strokes.pitch), gain: gain * (sign === "X" ? 0.9 : 0.5) * human() }])),
    );
  }
  return readMelody(notes ?? [], 3).map(({ at, beats, pitch }) => ({ at: around(at * BEAT), seconds: beats * hold * BEAT, hertz: hertzOf(pitch), gain: gain * human() }));
}

export function renderBossPhrase(set: BossSet, phrase: number): RenderedBossMusic {
  const random = createRandom(SETS.indexOf(set) * 17 + phrase + 301);
  const parts = (PHRASES[set][phrase] ?? []).map((voice): Part => {
    const samples: Samples = new Float32Array(Math.ceil((BOSS_PHRASE_SECONDS + TAIL) * MUSIC_RATE));
    voice.on({ samples, rate: MUSIC_RATE, random }, tonesOf(voice, random));
    return { samples, gain: 1, pan: voice.pan ?? 0, room: voice.room ?? 0.15 };
  });
  return { set, phrase, channels: mixDown(parts, MUSIC_RATE, ECHOES[set]) };
}
export function* renderBossMusic(): Generator<RenderedBossMusic> {
  for (const set of SETS) for (const phrase of PHRASES[set].keys()) yield renderBossPhrase(set, phrase);
}

// ---- Wann was ----

/** Was der Kampf gerade von der Musik will. */
export interface BossCue {
  /** Solange das gilt, schweigt alles andere: Hier hat nur der Boss Musik, und wo er keine hat, ist es still. */
  readonly isHere: boolean;
  /** Was jetzt klingt. `null`: Stille. */
  readonly set: BossSet | null;
  /** Wasser läuft über ihn. Dann kehrt für einen Augenblick die ruhige Fassung zurück. */
  readonly isSoothed: boolean;
}
const NOTHING: BossCue = { isHere: false, set: null, isSoothed: false };
const SECTIONS = ["one", "two", "three"] as const;

export function cueOf(content: GameContent, state: GameState, me: PlayerId): BossCue {
  const own = state.players.find(({ id }) => id === me);
  if (!own || own.blackout) return NOTHING;
  for (const object of bossObjects(content)) {
    const boss = findBoss(state, object.id);
    if (!boss || boss.mode === "settled" || !isInArena(object, own)) continue;
    // Solange er wartet, hört man nur seinen Atem. Zwischen den Abschnitten und vor der Wahl ist Stille.
    const set = boss.mode === "leading" ? "lead" : boss.mode === "fighting" ? (SECTIONS[boss.section] ?? "three") : null;
    return { isHere: true, set, isSoothed: set === "three" && boss.wetSeconds > 0 };
  }
  return NOTHING;
}

/** Leiser als jede Warnung und jeder Treffer, lauter als alles, was sonst im Riff spielt. */
export const BOSS_LEVELS: Readonly<Record<BossSet, number>> = { water: 0.32, one: 0.52, two: 0.5, three: 0.42, lead: 0.42 };
/** So früh ist der nächste Satz bestellt, und so viel Vorlauf braucht ein neuer Einsatz, in Sekunden. */
const AHEAD = 0.4;
const LEAD = 0.05;
const FADE = 1.1;
/** Kommt etwas Wichtigeres, geht es schneller. */
const GIVE_WAY = 0.7;

export interface BossMusic {
  add(piece: RenderedBossMusic): void;
  update(cue: BossCue, mayPlay: boolean): void;
  /** Spielt den Satz aus dem Meer ein einziges Mal. Gibt nichts zurück, solange er noch nicht gerechnet ist. */
  greet(gain: number): Playing | null;
  readonly isPlaying: boolean;
  stop(seconds: number): void;
}

export function createBossMusic(stage: Pick<Stage, "music" | "now">): BossMusic {
  const pieces: RenderedBossMusic[] = [];
  let set: BossSet | null = null;
  let running: { readonly set: BossSet; readonly playing: Playing; readonly until: number }[] = [];
  let nextAt = 0;
  let phrase = 0;

  const has = (wanted: BossSet) => pieces.filter((piece) => piece.set === wanted).length === PHRASES[wanted].length;
  const channelsOf = (wanted: BossSet, index: number) => pieces.find((piece) => piece.set === wanted && piece.phrase === index)?.channels;
  const stop = (seconds: number) => {
    for (const { playing } of running) playing.stop(seconds);
    running = [];
    set = null;
  };

  return {
    add: (piece) => void pieces.push(piece),
    get isPlaying() {
      return set !== null;
    },
    update({ set: wanted, isSoothed }, mayPlay) {
      if (!mayPlay || wanted === null || !has(wanted)) {
        if (set !== null) stop(mayPlay ? FADE : GIVE_WAY);
        return;
      }
      const now = stage.now();
      if (set !== wanted) {
        stop(FADE);
        set = wanted;
        phrase = 0;
        nextAt = now + LEAD;
      } else if (nextAt < now) nextAt = now + LEAD;
      // Beide Fassungen laufen zugleich, nur eine ist zu hören. So wechselt es mitten im Satz, ohne zu holpern.
      const layers: readonly BossSet[] = wanted === "three" && has("water") ? ["three", "water"] : [wanted];
      const levelOf = (layer: BossSet) => (layers.length === 2 && (layer === "water") !== isSoothed ? 0 : BOSS_LEVELS[layer]);
      running = running.filter(({ until }) => until > now);
      for (const { set: layer, playing } of running) playing.move(levelOf(layer), 0);
      if (nextAt - now > AHEAD) return;
      for (const layer of layers) {
        const channels = channelsOf(layer, phrase % PHRASES[layer].length);
        if (channels) running.push({ set: layer, playing: stage.music({ channels }, { gain: levelOf(layer), at: nextAt, muffled: false }), until: nextAt + BOSS_PHRASE_SECONDS + TAIL });
      }
      nextAt += BOSS_PHRASE_SECONDS;
      phrase = (phrase + 1) % PHRASES[wanted].length;
    },
    greet(gain) {
      if (!has("water") || set !== null) return null;
      const at = stage.now() + LEAD;
      const both = PHRASES.water.flatMap((_, index) => {
        const channels = channelsOf("water", index);
        return channels ? [stage.music({ channels }, { gain, at: at + index * BOSS_PHRASE_SECONDS, muffled: false })] : [];
      });
      return { move: (next, side) => both.forEach((playing) => playing.move(next, side)), stop: (seconds) => both.forEach((playing) => playing.stop(seconds)) };
    },
    stop,
  };
}
