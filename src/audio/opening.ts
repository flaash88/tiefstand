import { LAST_STROKE, TEARS_AT } from "../art/opening/scene";
import { needleAt } from "../art/opening/voice";
import { LOOP_RATE, RATE, type Loops } from "./library";
import { MUSIC_RATE, type RenderedMusic } from "./music/fragments";
import { levelOf, partsOf, type SoundName } from "./sounds";
import { createRandom, type Samples } from "./synth";
import { createVariation } from "./variation";

/**
 * Die Klänge der Eröffnung. Oben die Partitur: was wann zu hören ist, allein aus der Zeit gerechnet. Darunter das Pult, das
 * sie spielt. Es hat eigene Regler, weil nach dem Überspringen auch das verstummen muss, was gerade noch nachklingt.
 */

/** Der große Zeiger springt auf 19 Uhr. */
const JUMPS_AT = 9.9;
const SWITCHED_ON = 12.3;
const SWITCHED_OFF = 22.6;
/** Davor ist vom Meer und vom Hafen des Spiels nichts zu hören. */
const WORLD_FROM = 41;
/** Die ersten vier Töne der Titelmelodie. Was danach käme, gehört dem Startbildschirm, darum ist sie vor dem nächsten Takt weg. */
export const MELODY = { from: 42, to: 45.9 };

/** Stärken von 0 bis 1. */
export interface OpeningMix {
  /** Regen am Fenster. */
  readonly rain: number;
  /** Dumpfe Stille im Nebel. Ganz still klänge nach einem Fehler. */
  readonly fog: number;
  /** Wasser am Rumpf. */
  readonly water: number;
  readonly melody: number;
  /** Was von der Welt des Spiels schon zu hören ist. */
  readonly world: number;
  /** Kanal des Funks, wie `Stage.radio`. */
  readonly radio: number;
}
const SILENT: OpeningMix = { rain: 0, fog: 0, water: 0, melody: 0, world: 0, radio: 0 };

type Curve = readonly (readonly [at: number, level: number])[];
const CURVES = {
  // Ist die Kamera ganz nah an der Uhr oder am Gerät, tritt der Regen zurück. Der Nebel nimmt ihn fast ganz weg.
  rain: [[0, 0], [0.9, 1], [8.7, 1], [9.3, 0.42], [11.6, 0.42], [12.4, 0.3], [18, 0.3], [18.8, 0.5], [21.5, 0.32], [SWITCHED_OFF, 0.2], [23.4, 0.1], [29.2, 0.05], [30, 0]],
  fog: [[18.7, 0], [23.2, 1], [29.4, 1], [31, 0.25], [37.5, 0]],
  water: [[29.6, 0], [30.7, 1], [37.4, 1], [38.4, 0.42], [41, 0.42], [46.5, 0.15], [48, 0.05]],
  melody: [[MELODY.from - 0.01, 1], [44.9, 1], [45.8, 0]],
  world: [[WORLD_FROM, 0], [44.5, 0.4], [47.6, 1]],
} satisfies Readonly<Record<string, Curve>>;

const smooth = (share: number) => share * share * (3 - 2 * share);

function heightOf(curve: Curve, seconds: number): number {
  const next = curve.findIndex(([at]) => at > seconds);
  const [after, before] = [curve[next], curve[next - 1]];
  if (!after) return curve.at(-1)?.[1] ?? 0;
  if (!before) return after[1];
  return before[1] + (after[1] - before[1]) * smooth((seconds - before[0]) / (after[0] - before[0]));
}

/** So stark rauscht der offene Kanal, wenn niemand spricht, und so viel kommt mit der Stimme dazu. Mehr als sonst am Funk: Man sitzt direkt davor. */
const [OPEN_CHANNEL, VOICE] = [0.24, 1];

export function mixAt(seconds: number): OpeningMix {
  const isOn = seconds > SWITCHED_ON && seconds < SWITCHED_OFF;
  return {
    rain: heightOf(CURVES.rain, seconds),
    fog: heightOf(CURVES.fog, seconds),
    water: heightOf(CURVES.water, seconds),
    melody: heightOf(CURVES.melody, seconds),
    world: heightOf(CURVES.world, seconds),
    // Solange es keine Aufnahme gibt, spricht das Rauschen, und zwar genau so, wie der Zeiger am Gerät ausschlägt. Röhren
    // brauchen einen Moment, darum kommt es mit dem Licht.
    radio: isOn ? (OPEN_CHANNEL + VOICE * needleAt(seconds)) * Math.min(1, (seconds - SWITCHED_ON) / 0.6) : 0,
  };
}

/** Ein einzelner Klang zu seiner Zeit. */
export interface OpeningCue {
  readonly at: number;
  readonly sound: SoundName;
  readonly gain: number;
  readonly pitch?: number;
  /** -1 ist links, 1 ist rechts. */
  readonly side?: number;
  /** Gehört zum Regler des Funks statt zu dem der Welt. */
  readonly isRadio?: true;
}

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, index) => from + index);

/** Bei 10 tickt es nicht, da hat der Zeiger schon das Wort. Sitzt man vor dem Funkgerät, ist die Uhr nur noch im Rücken. */
const TICKS: readonly OpeningCue[] = range(1, 22)
  .filter((second) => second !== 10)
  .map((second) => ({
    at: second,
    sound: "clock-tick",
    gain: second < 9 ? 0.75 : second < 12 ? 1.25 : 0.36,
    // Tick und Tack.
    pitch: second % 2 ? 1 : 0.9,
    side: second < 9 ? 0.2 : second < 12 ? 0 : 0.35,
  }));

/** Tropfen am Blech, in unregelmäßigen Abständen. Sie werden mit dem Regen leiser. */
function dropsOnTin(): readonly OpeningCue[] {
  const random = createRandom(19);
  const drops: OpeningCue[] = [];
  for (let at = 0.7; at < 28; at += (at < SWITCHED_OFF ? 0.35 : 1.6) + 1.1 * random()) {
    // Fällt ein Tropfen fast mit dem Ticken zusammen, klingt es, als stolperte die Uhr.
    if (at < SWITCHED_OFF && Math.abs(at - Math.round(at)) < 0.2) continue;
    drops.push({ at, sound: "rain-drop", gain: heightOf(CURVES.rain, at) * (0.35 + 0.65 * random()), pitch: 0.8 + 0.4 * random(), side: -0.15 - 0.45 * random() });
  }
  return drops;
}

const ROWING = [30.6, 32.6, 34.6, 36.6];

const MOMENTS: readonly OpeningCue[] = [
  { at: JUMPS_AT, sound: "clock-jump", gain: 1.2 },
  { at: JUMPS_AT + 0.09, sound: "clock-strike", gain: 1.5 },
  { at: SWITCHED_ON, sound: "toggle", gain: 1, side: 0.1 },
  { at: SWITCHED_ON + 0.06, sound: "radio-on", gain: 0.7, isRadio: true },
  { at: SWITCHED_OFF, sound: "toggle", gain: 0.8, pitch: 0.92, side: 0.1 },
  { at: SWITCHED_OFF, sound: "radio-off", gain: 1, isRadio: true },
  // Von weitem: ein letzter Schlag, es gleitet aus, dann sitzt es auf.
  { at: LAST_STROKE, sound: "oar", gain: 0.42, pitch: 1.12 },
  { at: LAST_STROKE + 0.22, sound: "oarlock", gain: 0.5, pitch: 1.1 },
  { at: 39.7, sound: "lap", gain: 0.32, pitch: 1.1 },
  { at: 40.3, sound: "landing", gain: 1, side: 0.08 },
  { at: 40.75, sound: "hull", gain: 0.55, pitch: 0.92 },
  { at: 41.45, sound: "rope", gain: 0.6, side: 0.2 },
  { at: 42.05, sound: "step-wood", gain: 0.75, pitch: 0.94, side: 0.12 },
  { at: 43.3, sound: "creak", gain: 0.42, pitch: 0.96, side: 0.15 },
  { at: 44.9, sound: "rope", gain: 0.34, pitch: 1.05, side: 0.3 },
  { at: 45.5, sound: "lap", gain: 0.5, side: -0.1 },
  { at: 46.3, sound: "gull", gain: 0.4, pitch: 1.04, side: 0.6 },
];

export const CUES: readonly OpeningCue[] = [
  ...TICKS,
  ...dropsOnTin(),
  ...MOMENTS,
  ...ROWING.flatMap((at, index): readonly OpeningCue[] => [
    { at, sound: "oar", gain: 1 - 0.05 * index, side: -0.12 },
    // Erst unter Zug knarrt das Holz.
    { at: at + 0.22, sound: "oarlock", gain: 1.3, side: 0.06 },
  ]),
  ...[29.95, 31.9, 33.7, 35.8].map((at, index): OpeningCue => ({ at, sound: "hull", gain: 0.5 + 0.15 * (index % 2), pitch: 1.06 - 0.05 * index, side: 0.15 })),
].toSorted((a, b) => a.at - b.at);

/** Was in dieser Spanne beginnt, das Ende eingeschlossen. */
export const cuesBetween = (after: number, until: number): readonly OpeningCue[] => CUES.filter(({ at }) => at > after && at <= until);

/** So viele Sekunden im Voraus werden Klänge bestellt. Damit tickt die Uhr auch dann gleichmäßig, wenn ein Bild hängt. */
export const AHEAD = 0.4;
/** Ein so großer Sprung nach vorn ist kein hängendes Bild mehr. Dann passt auch nicht mehr, was gerade nachklingt. */
const ELSEWHERE = 3;
/** Steht die Zeit so viele Millisekunden, verstummt alles. */
const STANDS_STILL = 90;
/** Hängt ein Bild, vergeht zwischen zwei Blicken viel Zeit. Ein einzelner heißt noch nicht, dass die Eröffnung steht. */
const LONGEST_LOOK = 35;

/** Woran die Eröffnung dreht. */
export interface OpeningDesk {
  /** `delay`: in so vielen Sekunden. */
  play(cue: OpeningCue, delay: number): void;
  mix(mix: OpeningMix): void;
  /** So viele Sekunden ist die Melodie schon gelaufen. `null`: Sie schweigt. Darf jedes Bild kommen. */
  melody(position: number | null): void;
  /** Lässt sofort alles verstummen, auch Bestelltes. Mit dem nächsten `mix` geht es weiter. */
  hush(): void;
}

export interface Opening {
  /**
   * Einmal je Bild, `now` in Millisekunden. `desk` fehlt, solange der Browser keinen Ton erlaubt. Die Zeit läuft dann stumm
   * weiter, und nichts davon wird nachgeholt.
   */
  follow(seconds: number, now: number, desk: OpeningDesk | null): void;
  /** Was gerade gilt. Steht die Zeit, ist alles still. */
  readonly mix: OpeningMix;
}

export function createOpening(): Opening {
  let heard: number | null = null;
  /** Bis hierher sind alle Klänge bestellt. */
  let ordered = 0;
  let mix = SILENT;
  let lookedAt = 0;
  let still = 0;

  function rest(desk: OpeningDesk | null): void {
    if (mix === SILENT) return;
    mix = SILENT;
    desk?.hush();
    // Was in der Zwischenzeit noch begonnen hat, war schon zu hören. Der Rest kommt, wenn es weitergeht.
    ordered = Math.min(ordered, (heard ?? 0) + still / 1000);
  }
  return {
    get mix() {
      return mix;
    },
    follow(seconds, now, desk) {
      still = seconds === heard ? still + Math.min(LONGEST_LOOK, now - lookedAt) : 0;
      lookedAt = now;
      if (seconds === heard) {
        // Hier wartet der Film auf die Welt. Man sieht weiter Nebel und Meer, also hört man sie auch.
        if (still >= STANDS_STILL && seconds !== TEARS_AT) rest(desk);
        return;
      }
      const isElsewhere = heard === null || seconds < heard || seconds - heard > ELSEWHERE;
      heard = seconds;
      mix = mixAt(seconds);
      if (isElsewhere) desk?.hush();
      if (isElsewhere || !desk) ordered = seconds;
      if (!desk) return;
      for (const cue of cuesBetween(Math.max(ordered, seconds), seconds + AHEAD)) desk.play(cue, cue.at - seconds);
      ordered = Math.max(ordered, seconds + AHEAD);
      desk.mix(mix);
      desk.melody(seconds >= MELODY.from && seconds < MELODY.to ? seconds - MELODY.from : null);
    },
  };
}

/** Verstärkung der Dauerklänge bei voller Stärke. */
const LEVELS = { rain: 0.2, pane: 0.2, fog: 0.17, water: 0.42, ripple: 0.13, melody: 0.3 };
/** In höchstens 0,2 Sekunden ist Ruhe: So träge schließt der Regler, und dann hört jede Quelle wirklich auf. */
const CLOSING = 0.03;
const CLOSED = 0.18;
/** So träge folgen die Dauerklänge. */
const FOLLOWING = 0.05;

export interface OpeningPlayer extends OpeningDesk {
  setLoudness(channel: "all" | "world" | "radio" | "music", loudness: number): void;
  /** Vorbei. Danach ist es stumm, und nichts läuft mehr. */
  close(): void;
}

/** `melody`: die Musik vom Startbildschirm, sobald sie gerechnet ist. */
export function createOpeningDesk(context: BaseAudioContext, loops: Loops, takes: ReadonlyMap<SoundName, readonly (readonly Samples[])[]>, melody: () => RenderedMusic | null): OpeningPlayer {
  const variation = createVariation(createRandom(23));
  /** Alles, was noch läuft oder bestellt ist. */
  const sources = new Set<AudioScheduledSourceNode>();
  /** Davon die einzelnen Klänge, jeder mit seinem Regler. */
  const voices = new Map<GainNode, readonly AudioScheduledSourceNode[]>();
  const buffers = new Map<Samples, AudioBuffer>();

  const gain = (value: number, target: AudioNode) => {
    const node = context.createGain();
    node.gain.value = value;
    node.connect(target);
    return node;
  };
  const filter = (type: BiquadFilterType, frequency: number, sharpness: number, target: AudioNode) => {
    const node = context.createBiquadFilter();
    node.type = type;
    node.frequency.value = frequency;
    node.Q.value = sharpness;
    node.connect(target);
    return node;
  };
  const glide = (param: AudioParam, value: number, seconds: number) => param.setTargetAtTime(value, context.currentTime, seconds);
  const bufferOf = (channels: readonly Samples[], rate: number) => {
    const buffer = context.createBuffer(channels.length, channels[0]?.length ?? 1, rate);
    for (const [index, samples] of channels.entries()) buffer.copyToChannel(samples, index);
    return buffer;
  };
  const bufferFor = (samples: Samples) => {
    const buffer = buffers.get(samples) ?? bufferOf([samples], RATE);
    buffers.set(samples, buffer);
    return buffer;
  };
  let isClosed = false;
  const keep = <Source extends AudioScheduledSourceNode>(source: Source): Source => {
    sources.add(source);
    source.addEventListener("ended", () => {
      sources.delete(source);
      if (isClosed && sources.size === 0) all.disconnect();
    });
    return source;
  };

  const all = gain(0, context.destination);
  const fader = gain(0, all);
  const channels = { all, world: gain(0, fader), radio: gain(0, fader), music: gain(0, fader) };
  const silence = (level: GainNode, playing: Iterable<AudioScheduledSourceNode>) => {
    glide(level.gain, 0, CLOSING);
    for (const source of playing) source.stop(context.currentTime + CLOSED);
  };

  /** Rechts um die Hälfte versetzt, dann klingt eine Schleife so weit wie zwei. */
  const wide = (samples: Samples) => {
    const half = samples.length >> 1;
    const other = new Float32Array(samples.length);
    other.set(samples.subarray(half));
    other.set(samples.subarray(0, half), samples.length - half);
    return bufferOf([samples, other], LOOP_RATE);
  };
  const loop = (buffer: AudioBuffer, target: AudioNode) => {
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(target);
    keep(source).start();
  };
  const sway = (target: AudioParam, amount: number, period: number) => {
    const wave = context.createOscillator();
    wave.frequency.value = 1 / period;
    const depth = context.createGain();
    depth.gain.value = amount;
    wave.connect(depth).connect(target);
    keep(wave).start();
  };
  const soft = wide(loops.soft);
  const deep = wide(loops.deep);

  // Die Scheibe nimmt dem Regen die Höhen. Darunter rauscht es tief am Dach.
  const rain = gain(0, channels.world);
  const shower = gain(LEVELS.rain, rain);
  sway(shower.gain, 0.18 * LEVELS.rain, 7.3);
  loop(soft, filter("highpass", 260, 0.5, filter("lowpass", 1100, 0.5, shower)));
  loop(deep, filter("lowpass", 330, 0.4, filter("highpass", 90, 0.5, gain(LEVELS.pane, rain))));
  const fog = gain(0, channels.world);
  loop(deep, filter("lowpass", 190, 0.5, filter("highpass", 75, 0.5, gain(LEVELS.fog, fog))));
  // Unten hebt und senkt sich das Meer, darüber plätschert es am Holz, beides nicht im selben Takt.
  const water = gain(0, channels.world);
  const swell = gain(0.7 * LEVELS.water, water);
  sway(swell.gain, 0.3 * LEVELS.water, 4);
  loop(deep, filter("lowpass", 620, 0.4, filter("highpass", 100, 0.5, swell)));
  const ripple = gain(LEVELS.ripple, water);
  sway(ripple.gain, 0.65 * LEVELS.ripple, 2.7);
  loop(soft, filter("bandpass", 1150, 0.7, ripple));

  const tuneLevel = gain(0, channels.music);
  let tune: AudioBufferSourceNode | null = null;
  function stopTune(): void {
    tune?.stop(context.currentTime + CLOSED);
    tune = null;
  }

  return {
    play({ sound, gain: share, pitch = 1, side = 0, isRadio }, delay) {
      const parts = takes.get(sound) ?? [];
      const plans = variation.plan(sound, partsOf(sound).map((_, part) => parts[part]?.length ?? 0));
      if (plans.length === 0) return;
      const level = gain(share * levelOf(sound), isRadio ? channels.radio : channels.world);
      const place = context.createStereoPanner();
      place.pan.value = side;
      place.connect(level);
      let sounding = 0;
      const playing = plans.flatMap((plan) => {
        const samples = parts[plan.part]?.[plan.take];
        if (!samples) return [];
        const source = context.createBufferSource();
        source.buffer = bufferFor(samples);
        source.playbackRate.value = pitch * plan.pitch;
        source.connect(gain(plan.gain, place));
        sounding++;
        source.addEventListener("ended", () => {
          if (--sounding > 0) return;
          level.disconnect();
          voices.delete(level);
        });
        keep(source).start(context.currentTime + delay + plan.delay / pitch);
        return [source];
      });
      voices.set(level, playing);
    },
    mix(mix) {
      glide(fader.gain, 1, FOLLOWING);
      glide(rain.gain, mix.rain, FOLLOWING);
      glide(fog.gain, mix.fog, FOLLOWING);
      glide(water.gain, mix.water, FOLLOWING);
      glide(tuneLevel.gain, mix.melody * LEVELS.melody, FOLLOWING);
    },
    melody(position) {
      if (position === null) {
        stopTune();
        return;
      }
      const music = tune ? null : melody();
      if (!music) return;
      tune = context.createBufferSource();
      tune.buffer = bufferOf(music.channels, MUSIC_RATE);
      // Ging es dazwischen nicht weiter, setzt sie mitten im Ton ein. Der Übergang macht das weich.
      const entry = gain(0, tuneLevel);
      glide(entry.gain, 1, position > 0.1 ? 0.06 : 0.001);
      tune.connect(entry);
      keep(tune).start(context.currentTime, position);
    },
    hush() {
      silence(fader, []);
      for (const [level, playing] of voices) silence(level, playing);
      stopTune();
    },
    setLoudness: (channel, loudness) => glide(channels[channel].gain, loudness, 0.04),
    close() {
      isClosed = true;
      silence(fader, sources);
    },
  };
}
