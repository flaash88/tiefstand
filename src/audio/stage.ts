import type { SoundChannel } from "../contracts/modules";
import { LOOP_RATE, RATE, type Loops } from "./library";
import { levelOf, type SoundName } from "./sounds";
import type { LoweringMix } from "./lowering";
import { MUSIC_RATE, type RenderedMusic } from "./music/fragments";
import type { Surroundings } from "./surroundings";
import { createRandom, type Samples } from "./synth";

export interface Placement {
  readonly gain?: number;
  /** 1 ist unverändert, 2 eine Oktave höher. */
  readonly pitch?: number;
  /** -1 ist links, 1 ist rechts. */
  readonly side?: number;
  /** In Sekunden ab jetzt. */
  readonly delay?: number;
  /** Klingt direkt am Ohr: weder dumpf unter Wasser noch leise in der Pause. Es gilt nur der Regler dieses Kanals. */
  readonly direct?: Exclude<SoundChannel, "all">;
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

/** Alle Klangquellen und ihr Weg zum Lautsprecher. Kennt das Spiel nicht, nur was gerade zu hören ist. */
export interface Stage {
  play(name: SoundName, placement?: Placement): void;
  /** `onAir`: aus einem Funkgerät. `muffled`: Unter Wasser wird es dumpf. Unabhängig davon gilt der Regler für Musik. */
  music(piece: RenderedMusic, options: { readonly gain: number; readonly side?: number; readonly onAir?: boolean; readonly muffled?: boolean; readonly ended?: () => void }): Playing;
  /** Meer, Wind und Hall. `lowering` nur, solange das Absenken noch zu hören ist. */
  surround(surroundings: Surroundings, lowering: Pick<LoweringMix, "flow" | "rumble" | "calm">): void;
  /** Stärke des Funkrauschens, 0 ist aus. */
  radio(strength: number): void;
  /** 0 ist still. */
  setLoudness(channel: SoundChannel, loudness: number): void;
  /** Dämpft nur die Welt, zum Beispiel in der Pause. */
  hush(share: number): void;
}

/** Verstärkung der Dauerklänge bei voller Stärke. Leise genug, dass Schritte und Schläge darüber stehen. */
const LEVELS = { waves: 0.42, surf: 0.5, wind: 0.6, whistle: 0.12, deep: 0.32, flow: 0.62, rumble: 0.7, radio: 0.3, echo: 0.55 };
/** Tonhöhe, ab der über und unter Wasser alles verschluckt wird, in Hertz. */
const CLEAR = 18_000;
const MUFFLED = 620;
/** So träge folgen die Klänge der Welt, in Sekunden. Beim Abtauchen geht es schnell, sonst schleicht es sich ein. */
const DIVE = 0.05;
const DRIFT = 0.7;

/** `takes` füllt sich nach und nach. Ein Klang, von dem es noch keine Fassung gibt, bleibt still. */
export function createStage(context: BaseAudioContext, loops: Loops, takes: ReadonlyMap<SoundName, readonly Samples[]>): Stage {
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
  const channels = { all: master, world: gain(0, master), radio: gain(0, master), music: gain(0, master) };
  const world = gain(1, channels.world);
  /** Hier geht alles durch, was über Wasser klingt. Unter Wasser bleibt davon ein dumpfer Rest. */
  const air = filter("lowpass", CLEAR, 0.4, world);

  /** Musik, die in der Welt spielt, geht unter Wasser genauso unter. */
  const musicAir = filter("lowpass", CLEAR, 0.4, channels.music);
  const musicSet = filter("highpass", 420, 0.6, filter("lowpass", 2600, 0.6, musicAir));

  const echoSend = gain(0);
  const cave = context.createConvolver();
  cave.buffer = bufferOf(loops.cave);
  echoSend.connect(cave);
  cave.connect(air);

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
  wavesSide.connect(air);
  const waves = gain(0, wavesSide);
  const surge = gain(0.6 * LEVELS.waves, waves);
  sway(surge.gain, 0.45 * LEVELS.waves, 8.3, 5.1);
  // Ganz unten dröhnt es nur in Kopfhörern, kleine Lautsprecher geben es gar nicht wieder.
  loop(deep, filter("lowpass", 520, 0.3, filter("highpass", 110, 0.5, surge)));
  const spray = gain(0.42 * LEVELS.surf, waves);
  sway(spray.gain, 0.4 * LEVELS.surf, 8.3, 5.1);
  loop(soft, filter("bandpass", 1500, 0.4, spray));

  // Wind: ein breites Band, dessen Tonhöhe wandert, und ein Pfeifen, das erst bei Sturm dazukommt.
  const wind = gain(0, air);
  const gust = gain(0.65 * LEVELS.wind, wind);
  sway(gust.gain, 0.35 * LEVELS.wind, 11.7, 4.3);
  const howl = filter("bandpass", 420, 0.9, gust);
  sway(howl.frequency, 170, 11.7, 6.9);
  loop(soft, howl);
  const whistle = gain(0, air);
  const reed = filter("bandpass", 1050, 14, whistle);
  sway(reed.frequency, 330, 13.1, 5.7);
  loop(soft, reed);

  // Unter Wasser: Druck auf den Ohren. Läuft am dumpfen Filter vorbei, er ist schon tief.
  const depths = gain(0, world);
  loop(deep, filter("lowpass", 260, 0.5, filter("highpass", 60, 0.5, depths)));

  // Ablaufendes Meer.
  const flowing = gain(0, air);
  loop(deep, filter("lowpass", 900, 0.4, filter("highpass", 80, 0.5, flowing)));
  loop(soft, filter("bandpass", 700, 0.5, flowing));

  // Das Grollen geht durch den Fels und damit auch unter Wasser ungedämpft ans Ohr.
  const rumbling = gain(0, world);
  loop(deep, filter("lowpass", 170, 0.8, filter("highpass", 38, 0.5, rumbling)));

  const receiver = filter("highpass", 420, 0.6, filter("lowpass", 2600, 0.6, channels.radio));
  const onAir = gain(0, channels.radio);
  loop(bufferOf([loops.radio], LOOP_RATE), onAir);

  const buffers = new Map<Samples, AudioBuffer>();
  const lastTake = new Map<SoundName, number>();
  /** Nie zweimal hintereinander dieselbe Fassung. */
  const bufferFor = (name: SoundName) => {
    const ready = takes.get(name) ?? [];
    const step = ready.length > 1 ? 1 + Math.floor(random() * (ready.length - 1)) : 0;
    const take = ((lastTake.get(name) ?? 0) + step) % Math.max(1, ready.length);
    const samples = ready[take];
    if (!samples) return null;
    lastTake.set(name, take);
    const buffer = buffers.get(samples) ?? bufferOf([samples]);
    buffers.set(samples, buffer);
    return buffer;
  };

  let wasSubmerged = false;

  return {
    play(name, { gain: share = 1, pitch = 1, side = 0, delay = 0, direct, onAir: isOnAir = false } = {}) {
      const buffer = bufferFor(name);
      if (!buffer) return;
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = pitch * (0.97 + random() * 0.06);
      const place = context.createStereoPanner();
      place.pan.value = Math.max(-1, Math.min(1, side));
      const level = gain(share * levelOf(name));
      source.connect(place).connect(level);
      if (isOnAir) level.connect(receiver);
      else if (direct) level.connect(channels[direct]);
      else {
        level.connect(air);
        level.connect(echoSend);
      }
      source.addEventListener("ended", () => level.disconnect());
      source.start(context.currentTime + delay);
    },
    music({ channels: samples }, { gain: share, side = 0, onAir: isFromSet = false, muffled = false, ended }) {
      const source = context.createBufferSource();
      source.buffer = bufferOf(samples, MUSIC_RATE);
      const place = context.createStereoPanner();
      place.pan.value = side;
      const level = gain(share, isFromSet ? musicSet : muffled ? musicAir : channels.music);
      const fade = gain(1, level);
      source.connect(place).connect(fade);
      source.addEventListener("ended", () => {
        level.disconnect();
        ended?.();
      });
      source.start();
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
    surround({ isSubmerged, waves: near, wavesSide: side, wind: strength, enclosed }, { flow, rumble, calm }) {
      const pace = isSubmerged === wasSubmerged ? DRIFT : DIVE;
      if (isSubmerged !== wasSubmerged) for (const { frequency } of [air, musicAir]) glide(frequency, isSubmerged ? MUFFLED : CLEAR, DIVE);
      wasSubmerged = isSubmerged;
      glide(waves.gain, near * calm, DRIFT);
      glide(wavesSide.pan, side, DRIFT);
      glide(wind.gain, strength * calm, pace);
      glide(whistle.gain, LEVELS.whistle * calm * strength ** 3, DRIFT);
      glide(depths.gain, isSubmerged ? LEVELS.deep : 0, pace);
      glide(echoSend.gain, enclosed * LEVELS.echo, DRIFT);
      glide(flowing.gain, flow * LEVELS.flow, DRIFT);
      glide(rumbling.gain, rumble * LEVELS.rumble, DRIFT);
    },
    radio: (strength) => glide(onAir.gain, strength * LEVELS.radio, 0.03),
    setLoudness: (channel, loudness) => glide(channels[channel].gain, loudness, 0.04),
    hush: (share) => glide(world.gain, share, 0.25),
  };
}
