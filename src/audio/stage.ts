import { LOOP_RATE, RATE, type Loops } from "./library";
import { createCrowd, rankOf, type Rank } from "./crowd";
import { levelOf, partsOf, type SoundName } from "./sounds";
import type { LoweringMix } from "./lowering";
import { MUSIC_RATE, type RenderedMusic } from "./music/fragments";
import type { Surroundings } from "./surroundings";
import { createRandom, type Samples } from "./synth";
import { createVariation } from "./variation";
import type { Channel } from "./volume";

export interface Placement {
  readonly gain?: number;
  /** 1 ist unverändert, 2 eine Oktave höher. */
  readonly pitch?: number;
  /** -1 ist links, 1 ist rechts. */
  readonly side?: number;
  /** In Sekunden ab jetzt. */
  readonly delay?: number;
  /** Klingt direkt am Ohr: weder dumpf unter Wasser noch leise in der Pause. Es gilt nur der Regler dieses Kanals. Nie der für Musik, sonst fehlte ein Hinweis, wenn sie aus ist. */
  readonly direct?: Exclude<Channel, "all" | "music">;
  /** Kommt durchs Funkgerät: am Regler des Funks, ohne Höhen und Tiefen. Geht `direct` vor. */
  readonly onAir?: boolean;
}

/** Ein laufendes Stück Musik. */
export interface Playing {
  /** Lautstärke und Seite, während man sich bewegt. */
  move(gain: number, side: number): void;
  /** Lässt es in so vielen Sekunden verklingen. */
  stop(seconds: number): void;
}

/** Ein Ton, der sich noch abbrechen lässt. */
export interface Sounding {
  cut(): void;
}

/** Alle Klangquellen und ihr Weg zum Lautsprecher. Kennt das Spiel nicht, nur was gerade zu hören ist. */
export interface Stage {
  /** `null`: Es ist nichts zu hören, weil es zu voll ist oder der Klang noch fehlt. */
  play(name: SoundName, placement?: Placement): Sounding | null;
  /** Die Uhr des Tongeräts, in Sekunden. */
  now(): number;
  /** `at`: beginnt genau dann, nach der Uhr aus `now`. `onAir`: aus einem Funkgerät. `muffled`: Unter Wasser wird es dumpf. Unabhängig davon gilt der Regler für Musik. */
  music(piece: Pick<RenderedMusic, "channels">, options: { readonly gain: number; readonly at?: number; readonly side?: number; readonly onAir?: boolean; readonly muffled?: boolean; readonly ended?: () => void }): Playing;
  /** Meer, Wind und Hall. `lowering` nur, solange das Absenken noch zu hören ist. */
  surround(surroundings: Surroundings, lowering: Pick<LoweringMix, "flow" | "rumble" | "calm">): void;
  /** Stärke des Funkrauschens, 0 ist aus. */
  radio(strength: number): void;
  /** 0 ist still. */
  setLoudness(channel: Channel, loudness: number): void;
  /** Macht Platz für das, was gerade Vorrang hat. `null`: Alles klingt wie immer. */
  giveWay(to: Urgent | null): void;
  /** Dämpft nur die Welt, zum Beispiel in der Pause. */
  hush(share: number): void;
  /** Ganz bei der Arbeit vor sich: Meer und Wind treten zurück. Danach kommen sie langsam wieder. */
  concentrate(isBusy: boolean): void;
}

/** Was Vorrang vor allem Übrigen hat, siehe `Rank` in crowd.ts: ein Angriff, der gleich kommt, die eigene Luft, dann eine Stimme. */
export type Urgent = "warning" | "life" | "voice";
/** So viel bleibt dann vom Rest. Wer weiter unten steht, macht mehr Platz. */
const YIELDING: Readonly<Record<Urgent, Readonly<Record<"voice" | "own" | "foes" | "music" | "ambience", number>>>> = {
  warning: { voice: 0.75, own: 0.75, foes: 0.6, music: 0.5, ambience: 0.5 },
  life: { voice: 0.75, own: 0.75, foes: 0.65, music: 0.5, ambience: 0.5 },
  voice: { voice: 1, own: 0.75, foes: 0.65, music: 0.5, ambience: 0.5 },
};
const FREE = { voice: 1, own: 1, foes: 1, music: 1, ambience: 1 };
/** So schnell machen alle Platz, in Sekunden. Eine Warnung ist schon halb vorbei, bis das andere so weit wäre. */
const MAKES_WAY: Readonly<Record<Urgent, number>> = { warning: 0.03, life: 0.2, voice: 0.2 };
const COMES_BACK = 0.2;
/** So viel bleibt bei der Arbeit von Meer und Wind: 8 dB weniger. Die Stille nach dem Absenken bleibt viel leiser. */
export const FARAWAY = 0.4;
/** So träge treten sie zurück und kommen wieder, in Sekunden. Gehen sie, rückt gerade das Bild heran. Kommen sie, klingt das fertige Stück noch nach. */
const RECEDES = 0.4;
const RETURNS = 1.3;
/** So schnell verstummt, wer für etwas Wichtigeres Platz macht, in Sekunden. */
const CUT = 0.03;

/** Verstärkung der Dauerklänge bei voller Stärke. Leise genug, dass Schritte und Schläge darüber stehen. */
const LEVELS = { waves: 0.42, surf: 0.5, wind: 0.6, whistle: 0.12, deep: 0.32, flow: 0.62, rumble: 0.7, radio: 0.3, echo: 0.55, cavern: 0.6, cavernUnder: 0.3 };
/** Tonhöhe, ab der über und unter Wasser alles verschluckt wird, in Hertz. */
const CLEAR = 18_000;
const MUFFLED = 620;
/** So träge folgen die Klänge der Welt, in Sekunden. Beim Abtauchen geht es schnell, sonst schleicht es sich ein. */
const DIVE = 0.05;
const DRIFT = 0.7;

/** `takes`: je Klang seine Teile, je Teil die Fassungen. Füllt sich nach und nach. Ein Klang, dem noch ein Teil fehlt, bleibt still. */
export function createStage(context: BaseAudioContext, loops: Loops, takes: ReadonlyMap<SoundName, readonly (readonly Samples[])[]>): Stage {
  const random = createRandom(7);

  const gain = (value: number, target?: AudioNode) => {
    const node = context.createGain();
    node.gain.value = value;
    if (target) node.connect(target);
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
  const bufferOf = (channels: readonly Samples[], rate = RATE) => {
    const buffer = context.createBuffer(channels.length, channels[0]?.length ?? 1, rate);
    for (const [index, samples] of channels.entries()) buffer.copyToChannel(samples, index);
    return buffer;
  };
  const loop = (buffer: AudioBuffer, ...targets: readonly AudioNode[]) => {
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    for (const target of targets) source.connect(target);
    source.start(0, random() * buffer.duration);
  };
  /** Langsames Schwanken. Zwei ungleiche Takte übereinander wiederholen sich nie hörbar. */
  const sway = (target: AudioParam, amount: number, ...periods: readonly number[]) => {
    for (const period of periods) {
      const wave = context.createOscillator();
      wave.frequency.value = 1 / period;
      wave.connect(gain(amount / periods.length)).connect(target);
      wave.start();
    }
  };
  const glide = (param: AudioParam, value: number, seconds: number) => param.setTargetAtTime(value, context.currentTime, seconds);

  // Der Begrenzer greift nur, wenn vieles zugleich kracht. Er verhindert, dass es dann kratzt.
  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -9;
  limiter.knee.value = 6;
  limiter.ratio.value = 12;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.18;
  limiter.connect(context.destination);
  const master = gain(0, limiter);
  const channels = { all: master, world: gain(0, master), radio: gain(0, master), music: gain(0, master), voice: gain(0, master) };
  const world = gain(1, channels.world);
  /** Hier geht alles durch, was über Wasser klingt. Unter Wasser bleibt davon ein dumpfer Rest. */
  const air = filter("lowpass", CLEAR, 0.4, world);
  /** Wer wem Platz macht, siehe `YIELDING`. Die Umgebung hat zwei Wege, weil manches am dumpfen Filter vorbeigeht. */
  const own = gain(1, air);
  const foes = gain(1, air);
  /** Eine Warnung geht am dumpfen Filter vorbei. Auch mit dem Kopf unter Wasser muss man sie erkennen. */
  const warnings = gain(1, world);
  const ambience = gain(1, air);
  const ground = gain(1, world);
  /** Meer und Wind allein, siehe `concentrate`. */
  const weather = gain(1, ambience);
  const busOf: Readonly<Record<Rank, GainNode>> = { warning: warnings, life: own, own, foe: foes, world: ambience };
  const radio = gain(1, channels.radio);
  const score = gain(1, channels.music);

  /** Musik, die in der Welt spielt, geht unter Wasser genauso unter. */
  const musicAir = filter("lowpass", CLEAR, 0.4, score);
  const musicSet = filter("highpass", 420, 0.6, filter("lowpass", 2600, 0.6, musicAir));

  const echoOf = (samples: Loops["cave"]) => {
    const send = gain(0);
    const room = context.createConvolver();
    room.buffer = bufferOf(samples);
    send.connect(room);
    room.connect(air);
    return send;
  };
  const echoSend = echoOf(loops.cave);
  const cavernSend = echoOf(loops.cavern);

  /** Dieselbe Schleife, rechts um die Hälfte versetzt: klingt so weit wie zwei und kostet nur eine. */
  const wide = (samples: Samples) => {
    const half = samples.length >> 1;
    const other = new Float32Array(samples.length);
    other.set(samples.subarray(half));
    other.set(samples.subarray(0, half), samples.length - half);
    return bufferOf([samples, other], LOOP_RATE);
  };
  const soft = wide(loops.soft);
  const deep = wide(loops.deep);

  // Meer: unten Brandung, darüber Gischt, die mit jeder Welle kommt und geht.
  const wavesSide = context.createStereoPanner();
  wavesSide.connect(weather);
  const waves = gain(0, wavesSide);
  const surge = gain(0.6 * LEVELS.waves, waves);
  sway(surge.gain, 0.45 * LEVELS.waves, 8.3, 5.1);
  // Ganz unten dröhnt es nur in Kopfhörern, kleine Lautsprecher geben es gar nicht wieder.
  loop(deep, filter("lowpass", 520, 0.3, filter("highpass", 110, 0.5, surge)));
  const spray = gain(0.42 * LEVELS.surf, waves);
  sway(spray.gain, 0.4 * LEVELS.surf, 8.3, 5.1);
  loop(soft, filter("bandpass", 1500, 0.4, spray));

  // Wind: ein breites Band, dessen Tonhöhe wandert, und ein Pfeifen, das erst bei Sturm dazukommt.
  const wind = gain(0, weather);
  const gust = gain(0.65 * LEVELS.wind, wind);
  sway(gust.gain, 0.35 * LEVELS.wind, 11.7, 4.3);
  const howl = filter("bandpass", 420, 0.9, gust);
  sway(howl.frequency, 170, 11.7, 6.9);
  loop(soft, howl);
  const whistle = gain(0, weather);
  const reed = filter("bandpass", 1050, 14, whistle);
  sway(reed.frequency, 330, 13.1, 5.7);
  loop(soft, reed);

  // Unter Wasser: Druck auf den Ohren. Läuft am dumpfen Filter vorbei, er ist schon tief.
  const depths = gain(0, ground);
  loop(deep, filter("lowpass", 260, 0.5, filter("highpass", 60, 0.5, depths)));

  // Ablaufendes Meer.
  const flowing = gain(0, ambience);
  loop(deep, filter("lowpass", 900, 0.4, filter("highpass", 80, 0.5, flowing)));
  loop(soft, filter("bandpass", 700, 0.5, flowing));

  // Das Grollen geht durch den Fels und damit auch unter Wasser ungedämpft ans Ohr.
  const rumbling = gain(0, ground);
  loop(deep, filter("lowpass", 170, 0.8, filter("highpass", 38, 0.5, rumbling)));

  /** Steht nur offen, solange jemand spricht. Nach dem Klick ist sofort Ruhe, auch wenn dahinter gerade noch etwas schwappt. */
  const spoken = gain(0, radio);
  const receiver = filter("highpass", 420, 0.6, filter("lowpass", 2600, 0.6, spoken));
  const onAir = gain(0, spoken);
  loop(bufferOf([loops.radio], LOOP_RATE), onAir);

  const buffers = new Map<Samples, AudioBuffer>();
  const bufferFor = (samples: Samples) => {
    const buffer = buffers.get(samples) ?? bufferOf([samples]);
    buffers.set(samples, buffer);
    return buffer;
  };
  const variation = createVariation(random);
  const crowd = createCrowd();
  const voices = new Map<number, { readonly level: GainNode; readonly sources: readonly AudioBufferSourceNode[] }>();

  const cut = (id: number) => {
    const leaving = voices.get(id);
    if (!leaving) return;
    glide(leaving.level.gain, 0, CUT / 3);
    for (const source of leaving.sources) source.stop(context.currentTime + CUT);
  };

  let urgent: Urgent | null = null;
  let wasBusy = false;
  let wasSubmerged = false;
  /** Nur dann rechnet der lange Hall mit. Ohne Zufluss schläft er von selbst ein. */
  let isInCavern = false;

  return {
    play(name, { gain: share = 1, pitch = 1, side = 0, delay = 0, direct, onAir: isOnAir = false } = {}) {
      const parts = takes.get(name) ?? [];
      const ready = partsOf(name).map((_, part) => parts[part]?.length ?? 0);
      if (ready.includes(0)) return null;
      const start = context.currentTime + delay;
      const loudness = share * levelOf(name);
      const verdict = crowd.admit(name, isOnAir ? "radio" : direct ? "ear" : "world", start, loudness);
      if (verdict.kind === "skip") return null;
      const plans = variation.plan(name, ready);
      if (verdict.instead !== undefined) cut(verdict.instead);
      const { id } = verdict;
      const place = context.createStereoPanner();
      place.pan.value = Math.max(-1, Math.min(1, side));
      const level = gain(loudness);
      place.connect(level);
      if (isOnAir) level.connect(receiver);
      else if (direct) level.connect(direct === "radio" ? radio : channels[direct]);
      else {
        level.connect(busOf[rankOf(name)]);
        level.connect(echoSend);
        if (isInCavern) level.connect(cavernSend);
      }
      let sounding = plans.length;
      const sources = plans.flatMap((plan) => {
        const samples = parts[plan.part]?.[plan.take];
        if (!samples) return [];
        const source = context.createBufferSource();
        source.buffer = bufferFor(samples);
        source.playbackRate.value = pitch * plan.pitch;
        source.connect(gain(plan.gain)).connect(place);
        source.addEventListener("ended", () => {
          if (--sounding > 0) return;
          level.disconnect();
          voices.delete(id);
          crowd.ended(id);
        });
        source.start(start + plan.delay / pitch);
        return [source];
      });
      voices.set(id, { level, sources });
      return { cut: () => cut(id) };
    },
    now: () => context.currentTime,
    music({ channels: samples }, { gain: share, at = 0, side = 0, onAir: isFromSet = false, muffled = false, ended }) {
      const source = context.createBufferSource();
      source.buffer = bufferOf(samples, MUSIC_RATE);
      const place = context.createStereoPanner();
      place.pan.value = side;
      const level = gain(share, isFromSet ? musicSet : muffled ? musicAir : score);
      const fade = gain(1, level);
      source.connect(place).connect(fade);
      source.addEventListener("ended", () => {
        level.disconnect();
        ended?.();
      });
      source.start(at);
      return {
        move(next, nextSide) {
          glide(level.gain, next, 0.25);
          glide(place.pan, nextSide, 0.25);
        },
        stop(seconds) {
          glide(fade.gain, 0, seconds / 4);
          source.stop(context.currentTime + seconds);
        },
      };
    },
    surround({ isSubmerged, waves: near, wavesSide: side, wind: strength, enclosed, cavern }, { flow, rumble, calm }) {
      const pace = isSubmerged === wasSubmerged ? DRIFT : DIVE;
      if (isSubmerged !== wasSubmerged) for (const { frequency } of [air, musicAir]) glide(frequency, isSubmerged ? MUFFLED : CLEAR, DIVE);
      wasSubmerged = isSubmerged;
      isInCavern = cavern > 0;
      glide(waves.gain, near * calm, DRIFT);
      glide(wavesSide.pan, side, DRIFT);
      glide(wind.gain, strength * calm, pace);
      glide(whistle.gain, LEVELS.whistle * calm * strength ** 3, DRIFT);
      glide(depths.gain, isSubmerged ? LEVELS.deep * calm : 0, pace);
      glide(echoSend.gain, enclosed * (1 - cavern) * LEVELS.echo, DRIFT);
      // Unter Wasser trägt der Fels den Ton weiter, leise und dumpf, denn auch der Hall geht durch `air`.
      glide(cavernSend.gain, cavern * (isSubmerged ? LEVELS.cavernUnder : LEVELS.cavern), DRIFT);
      glide(flowing.gain, flow * LEVELS.flow, DRIFT);
      glide(rumbling.gain, rumble * LEVELS.rumble, DRIFT);
    },
    radio(strength) {
      glide(onAir.gain, strength * LEVELS.radio, 0.03);
      glide(spoken.gain, strength > 0 ? 1 : 0, 0.012);
    },
    setLoudness: (channel, loudness) => glide(channels[channel].gain, loudness, 0.04),
    giveWay(to) {
      if (to === urgent) return;
      urgent = to;
      const share = to ? YIELDING[to] : FREE;
      const pace = to ? MAKES_WAY[to] : COMES_BACK;
      for (const node of [ambience, ground]) glide(node.gain, share.ambience, pace);
      glide(own.gain, share.own, pace);
      glide(foes.gain, share.foes, pace);
      glide(radio.gain, share.voice, pace);
      glide(score.gain, share.music, pace);
    },
    hush: (share) => glide(world.gain, share, 0.25),
    concentrate(isBusy) {
      if (isBusy === wasBusy) return;
      wasBusy = isBusy;
      glide(weather.gain, isBusy ? FARAWAY : 1, isBusy ? RECEDES : RETURNS);
    },
  };
}
