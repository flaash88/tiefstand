/**
 * Werkzeug, mit dem Klänge gemalt werden: eine leere Tonspur, auf die Töne, Rauschen und Körner kommen. Ohne Browser,
 * damit sich jeder Klang in Tests nachmessen lässt. Zeiten in Sekunden, Tonhöhen in Hertz.
 */

export type Samples = Float32Array<ArrayBuffer>;

/** Fester Pseudozufall von 0 bis 1. Gleicher Startwert, gleicher Klang. */
export function createRandom(seed: number): () => number {
  let state = (seed + 1) * 0x9e3779b9;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** Bandfilter, dessen Tonhöhe sich von Wert zu Wert ändern darf. `sharpness`: je höher, desto schmaler. */
export function createBand(rate: number, sharpness: number): (input: number, frequency: number) => number {
  let first = 0;
  let second = 0;
  let tuned = 0;
  let g = 0;
  const damping = 1 / sharpness;
  return (input, frequency) => {
    if (frequency !== tuned) {
      tuned = frequency;
      g = Math.tan((Math.PI * Math.min(frequency, rate * 0.45)) / rate);
    }
    const high = (input - (damping + g) * first - second) / (1 + g * (g + damping));
    const band = g * high + first;
    first = g * high + band;
    const low = g * band + second;
    second = g * band + low;
    return band * damping;
  };
}

interface Sound {
  readonly at?: number;
  readonly gain: number;
  /** Zeit, bis der Klang auf ein Tausendstel gefallen ist. */
  readonly decay: number;
  /** Zeit bis zur vollen Lautstärke. */
  readonly attack?: number;
  readonly from: number;
  /** Zieltonhöhe am Ende von `decay`. Fehlt sie, bleibt die Tonhöhe. */
  readonly to?: number;
}

interface Hiss extends Sound {
  readonly sharpness?: number;
}

interface Grains {
  readonly at?: number;
  /** Über diese Zeit verteilen sich die Körner, am Anfang dichter. */
  readonly over: number;
  readonly count: number;
  readonly low: number;
  readonly high: number;
  readonly decay: number;
  readonly gain: number;
}

/** Ein angeschlagener Körper. Ein kurzes Geräusch stößt ihn an, und er schwingt in seinen eigenen Tönen nach. */
interface Ring {
  readonly at?: number;
  readonly gain: number;
  /** Eigentöne: Tonhöhe, Zeit bis zum Verklingen und Stärke. */
  readonly modes: readonly (readonly [hertz: number, seconds: number, gain: number])[];
  /** Wie lang der Anstoß dauert. Kurz ist hart, lang ist weich. */
  readonly strike?: number;
}

/** Eine Stimme aus vielen Obertönen, die einen Bogen macht: hinauf und wieder hinunter. */
interface Call {
  readonly at?: number;
  readonly gain: number;
  readonly seconds: number;
  readonly from: number;
  readonly top: number;
  readonly to: number;
  /** Welche Gegend von Obertönen heraussticht, in Hertz. */
  readonly formant: number;
  /** 0 ist rein, 1 ist heiser. */
  readonly rough: number;
}

export interface Track {
  tone(sound: Sound): void;
  hiss(sound: Hiss): void;
  ring(ring: Ring): void;
  call(call: Call): void;
  /** Viele kurze Geräusche: Brösel, Splitter, Tropfen. */
  grains(grains: Grains): void;
  /** Gleicher Klang, aber jedes Mal ein wenig anders. */
  vary(value: number, share?: number): number;
  readonly random: () => number;
}

const SILENCE = Math.log(1000);
/** Damit kein Klang mit einem Knacken beginnt oder endet. */
const SHORTEST_ATTACK = 0.0015;
const FADE_OUT = 0.012;

/** Malt einen Klang und bringt ihn auf volle Aussteuerung. Wie laut er im Spiel ist, steht bei den Klängen. */
export function render(seconds: number, rate: number, seed: number, paint: (track: Track) => void): Samples {
  const samples = new Float32Array(Math.ceil(seconds * rate));
  const random = createRandom(seed);

  const add = ({ at = 0, gain, decay, attack = SHORTEST_ATTACK, from, to = from }: Sound, wave: (frequency: number) => number) => {
    const start = Math.round(at * rate);
    const length = Math.min(samples.length - start, Math.ceil((attack + decay) * rate));
    for (let index = 0; index < length; index++) {
      const time = index / rate;
      const rise = Math.min(1, time / attack);
      const fall = Math.exp(-SILENCE * (Math.max(0, time - attack) / decay));
      const frequency = to === from ? from : from * (to / from) ** Math.min(1, time / decay);
      samples[start + index] = (samples[start + index] ?? 0) + wave(frequency) * rise * fall * gain;
    }
  };
  const track: Track = {
    random,
    vary: (value, share = 0.08) => value * (1 + (random() * 2 - 1) * share),
    tone(sound) {
      let phase = 0;
      add(sound, (frequency) => {
        phase += (2 * Math.PI * frequency) / rate;
        return Math.sin(phase);
      });
    },
    hiss(sound) {
      const { sharpness = 0.8 } = sound;
      const band = createBand(rate, sharpness);
      // Ein schmales Band lässt weniger durch. Ausgeglichen meint `gain` überall ungefähr dasselbe.
      const level = Math.sqrt(1 + sharpness) * 1.6;
      add(sound, (frequency) => band(random() * 2 - 1, frequency) * level);
    },
    ring({ at = 0, gain, modes, strike = 0.0015 }) {
      const start = Math.round(at * rate);
      const push = Math.max(2, Math.round(strike * rate));
      // Alle Eigentöne bekommen denselben Stoß, wie bei einem echten Körper.
      const blow = Float32Array.from({ length: push }, (_, index) => (random() * 2 - 1) * Math.sin((Math.PI * (index + 0.5)) / push));
      for (const [hertz, ringing, share] of modes) {
        const length = Math.min(samples.length - start, Math.ceil(ringing * rate) + push);
        if (length <= 0) continue;
        const band = createBand(rate, Math.max(0.7, (Math.PI * hertz * ringing) / SILENCE));
        const sounding = Float32Array.from({ length }, (_, index) => band(blow[index] ?? 0, hertz));
        // Ein langer Ton nimmt vom Stoß weniger auf. Auf gleiche Höhe gebracht meint `share` überall dasselbe.
        let peak = 0;
        for (const value of sounding) peak = Math.max(peak, Math.abs(value));
        for (let index = 0; index < length; index++) samples[start + index] = (samples[start + index] ?? 0) + ((sounding[index] ?? 0) / (peak || 1)) * share * gain;
      }
    },
    call({ at = 0, gain, seconds: lasting, from, top, to, formant, rough }) {
      const start = Math.round(at * rate);
      const length = Math.min(samples.length - start, Math.round(lasting * rate));
      const [climb, turn] = [0.28, 12];
      let phase = 0;
      let wobble = 0;
      for (let index = 0; index < length; index++) {
        const share = index / length;
        const bend = share < climb ? from + (top - from) * Math.sin(((share / climb) * Math.PI) / 2) : top + (to - top) * ((share - climb) / (1 - climb)) ** 1.4;
        wobble += (random() * 2 - 1 - wobble) * (turn / 100);
        phase += (2 * Math.PI * bend * (1 + wobble * 0.02 * rough)) / rate;
        let sum = 0;
        for (let part = 1; part <= 7 && part * bend < rate * 0.4; part++) {
          const distance = Math.log2((part * bend) / formant);
          sum += Math.sin(phase * part) * Math.exp(-distance * distance * 1.6);
        }
        const flutter = 1 - rough * 0.5 * (0.5 + 0.5 * Math.sin((2 * Math.PI * 62 * index) / rate));
        const shape = Math.min(1, share / 0.12) * Math.min(1, (1 - share) / 0.4) ** 1.5;
        samples[start + index] = (samples[start + index] ?? 0) + sum * flutter * shape * gain;
      }
    },
    grains({ at = 0, over, count, low, high, decay, gain }) {
      for (let index = 0; index < count; index++) {
        const place = random() ** 1.6;
        const from = low * (high / low) ** random();
        track.hiss({ at: at + place * over, from, sharpness: 3, decay: decay * (0.5 + random()), gain: gain * (0.4 + 0.6 * random()) * (1 - 0.6 * place) });
      }
    },
  };
  paint(track);

  const fade = Math.min(samples.length, Math.round(FADE_OUT * rate));
  for (let index = 0; index < fade; index++) samples[samples.length - 1 - index] = (samples[samples.length - 1 - index] ?? 0) * (index / fade);
  return toFullScale(samples);
}

function toFullScale(samples: Samples): Samples {
  let peak = 0;
  for (const value of samples) peak = Math.max(peak, Math.abs(value));
  if (peak > 0) for (let index = 0; index < samples.length; index++) samples[index] = (samples[index] ?? 0) / peak;
  return samples;
}

/** Endlosschleife: Der Anfang blendet in das über, was nach dem Ende käme. So hört man keine Naht. */
export function toLoop(length: number, overlap: number, next: () => number): Samples {
  const samples = new Float32Array(length);
  for (let index = 0; index < length; index++) samples[index] = next();
  for (let index = 0; index < overlap; index++) {
    const share = index / overlap;
    // Unabhängiges Rauschen addiert sich nach Leistung, darum die Wurzel.
    samples[index] = (samples[index] ?? 0) * Math.sqrt(share) + next() * Math.sqrt(1 - share);
  }
  return toFullScale(samples);
}

/** `soft` klingt nach Regen und Gischt, `deep` nach Brandung und Tiefe. */
export function noiseLoop(kind: "soft" | "deep", seconds: number, rate: number, seed: number): Samples {
  const random = createRandom(seed);
  let slow = 0;
  let middle = 0;
  let quick = 0;
  const next = () => {
    const white = random() * 2 - 1;
    if (kind === "deep") {
      // Zieht langsam zur Mitte zurück, sonst wandert die Spur davon.
      slow = slow * 0.995 + white * 0.05;
      return slow;
    }
    slow = 0.99765 * slow + white * 0.099046;
    middle = 0.963 * middle + white * 0.2965164;
    quick = 0.57 * quick + white * 1.0526913;
    return slow + middle + quick + white * 0.1848;
  };
  return toLoop(Math.round(seconds * rate), Math.round(0.25 * rate), next);
}

/** Leerer Funkkanal: schmales Rauschen, das im Takt gesprochener Silben an- und abschwillt, dazu Knacken. */
export function staticLoop(seconds: number, rate: number, seed: number): Samples {
  const random = createRandom(seed);
  const body = createBand(rate, 0.7);
  const edge = createBand(rate, 1.4);
  let syllable = 0.6;
  let target = 0.6;
  let crackle = 0;
  const next = () => {
    if (random() < 5.5 / rate) target = 0.35 + 0.65 * random();
    syllable += (target - syllable) * (28 / rate);
    if (random() < 9 / rate) crackle = (random() < 0.5 ? -1 : 1) * (0.5 + random());
    crackle *= 1 - 2600 / rate;
    const white = random() * 2 - 1;
    return (body(white, 1500) + edge(white, 2700) * 0.5) * syllable + crackle * 0.35;
  };
  return toLoop(Math.round(seconds * rate), Math.round(0.1 * rate), next);
}

/** Nachhall einer Höhle für den Faltungshall: Rauschen, das verklingt und dabei dumpfer wird. */
export function caveEcho(seconds: number, rate: number, seed: number, walls: readonly number[] = [0.019, 0.034, 0.061]): Samples {
  return render(seconds, rate, seed, (track) => {
    track.hiss({ from: 2400, to: 500, decay: seconds, gain: 1, sharpness: 0.5 });
    // Die ersten Wände, einzeln zu hören.
    for (const at of walls) track.hiss({ at, from: 1500, decay: 0.02, gain: 1.6 });
  });
}
