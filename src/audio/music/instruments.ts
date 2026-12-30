import { createBand, type Samples } from "../synth";

/**
 * Instrumente, die klingen dürfen wie gebaut: Jedes ist eine kleine Rechnung, die ihren Ton auf eine Spur legt. Zeiten in
 * Sekunden, Tonhöhen in Hertz. Ohne Browser, damit man sie nachmessen kann.
 */

export interface Tone {
  readonly at: number;
  readonly seconds: number;
  readonly hertz: number;
  /** Anschlag, 0 bis 1. Klavier und Saiten klingen lauter auch heller. */
  readonly gain: number;
}

export interface Tape {
  readonly samples: Samples;
  readonly rate: number;
  readonly random: () => number;
}

export type Instrument = (tape: Tape, tones: readonly Tone[]) => void;

const SILENCE = Math.log(1000);
const cents = (value: number) => 2 ** (value / 1200);
const around = (random: () => number, share: number) => 1 + (random() * 2 - 1) * share;

interface Partial {
  readonly at: number;
  readonly hertz: number;
  readonly gain: number;
  /** Zeit, bis nur noch ein Tausendstel übrig ist. */
  readonly decay: number;
  /** So lange braucht der Ton, bis er ganz da ist. */
  readonly rise?: number;
  /** Ab hier wird gedämpft, wie wenn der Filz zurückfällt. */
  readonly until?: number;
  readonly damping?: number;
}

/** Ein ausschwingender Ton. Rechnet ohne Sinus je Wert, davon klingen in einem Lied Tausende. */
function ring({ samples, rate }: Tape, { at, hertz, gain, decay, rise = 0, until = Infinity, damping = 0.12 }: Partial): void {
  if (hertz > rate * 0.42) return;
  const start = Math.round(at * rate);
  const turn = 2 * Math.cos((2 * Math.PI * hertz) / rate);
  const loss = Math.exp(-SILENCE / (decay * rate));
  const damped = Math.exp(-SILENCE / (damping * rate));
  const release = until === Infinity ? Infinity : Math.round((until - at) * rate);
  const end = Math.min(samples.length - start, Math.ceil(Math.min(decay, release / rate + damping) * rate));
  let [before, now, level] = [0, Math.sin((2 * Math.PI * hertz) / rate), gain];
  for (let index = 0; index < end; index++) {
    const next = turn * now - before;
    samples[start + index] = (samples[start + index] ?? 0) + before * level * (index < rise * rate ? index / (rise * rate) : 1);
    [before, now] = [now, next];
    level *= index < release ? loss : damped;
  }
}

/** Ein kurzes Geräusch im Anschlag: Filz, Finger, Schlägel. */
function tap({ samples, rate, random }: Tape, at: number, hertz: number, decay: number, gain: number): void {
  const start = Math.round(at * rate);
  const band = createBand(rate, 1.2);
  const end = Math.min(samples.length - start, Math.ceil(decay * rate));
  for (let index = 0; index < end; index++) {
    const rise = Math.min(1, index / (0.0015 * rate));
    samples[start + index] = (samples[start + index] ?? 0) + band(random() * 2 - 1, hertz) * rise * Math.exp((-SILENCE * index) / (decay * rate)) * gain;
  }
}

/** Ein Klavier, das lange niemand gestimmt hat: zwei Saiten je Ton, die nicht ganz einig sind. Die zweite ist leiser, sonst löschen sie einander aus. */
export const piano: Instrument = (tape, tones) => {
  for (const { at, seconds, hertz, gain } of tones) {
    // Jede Taste ist immer gleich verstimmt, nicht jedes Mal anders.
    const key = Math.round(12 * Math.log2(hertz / 440));
    const off = Math.sin(key * 12.9898) * 5;
    const long = Math.min(7, 4.6 * (262 / hertz) ** 0.55);
    for (const [string, detune] of [off - 3.2, off + 3.6].entries()) {
      for (let partial = 1; partial <= 14; partial++) {
        const stretch = partial * Math.sqrt(1 + 0.00045 * partial * partial);
        // Der Hammer trifft bei einem Achtel der Saite, dort fehlen Obertöne. Leise gespielt ist er weicher.
        const colour = Math.abs(Math.sin((partial * Math.PI) / 8.3)) / partial ** (1.45 + 0.5 * (1 - gain));
        ring(tape, { at: at + string * 0.0006, hertz: hertz * stretch * cents(detune), gain: gain * colour * (string === 0 ? 0.85 : 0.39), decay: long / (1 + 0.32 * (partial - 1)), rise: 0.003, until: at + seconds, damping: 0.22 });
      }
    }
    tap(tape, at, 420, 0.05, gain * 0.22);
    tap(tape, at, 2300, 0.018, gain * gain * 0.1);
  }
};

/** Gezupfte Saite, aus der Mitte: Ein Ruck läuft im Kreis und wird bei jeder Runde weicher. */
export const strings: Instrument = ({ samples, rate, random }, tones) => {
  for (const { at, seconds, hertz, gain } of tones) {
    const start = Math.round(at * rate);
    // Der Weichmacher verzögert um einen halben Wert, der Rest wird zwischen zwei Werten abgelesen.
    const round = rate / hertz - 0.5;
    const size = Math.floor(round);
    const share = round - size;
    const line = new Float32Array(size + 1);
    let soft = 0;
    // Dicke Saiten geben dem Finger nach und zischen nicht.
    const edge = (0.06 + 0.2 * gain) * Math.min(1.6, (hertz / 220) ** 0.5);
    for (let index = 0; index <= size; index++) {
      soft += ((random() * 2 - 1) - soft) * edge;
      line[index] = soft;
    }
    // Beim Zupfen nahe am Steg fehlt, was dort einen Knoten hat.
    const pick = Math.max(1, Math.round(size * 0.21));
    const plucked = line.map((value, index) => value - (line[(index + size - pick) % size] ?? 0) * 0.85);
    const loss = Math.exp(-SILENCE / (hertz * Math.min(3.2, 2.4 * (220 / hertz) ** 0.5)));
    const damped = Math.exp(-SILENCE / (hertz * 0.16));
    const release = Math.round(seconds * rate);
    const end = Math.min(samples.length - start, release + Math.round(0.2 * rate));
    let [place, last, lagged] = [0, 0, 0];
    const length = size + 1;
    for (let index = 0; index < end; index++) {
      const now = plucked[place] ?? 0;
      // Eine Runde zurück liegt `now`, einen Wert näher `newer`.
      const newer = plucked[(place + 1) % length] ?? 0;
      const read = newer * (1 - share) + now * share;
      const next = (read + lagged) * 0.5 * (index < release ? loss : damped);
      lagged = read;
      plucked[place] = next;
      place = (place + 1) % length;
      last += (next - last) * 0.85;
      samples[start + index] = (samples[start + index] ?? 0) + last * gain * 1.5 * Math.min(1, index / (0.002 * rate));
    }
  }
};

/** Harmonium: Zungen, die erst Luft brauchen, und ein Balg, der nie ganz ruhig ist. */
export const harmonium: Instrument = ({ samples, rate, random }, tones) => {
  for (const { at, seconds, hertz, gain } of tones) {
    const start = Math.round(at * rate);
    const [attack, release] = [0.09, 0.22];
    const end = Math.min(samples.length - start, Math.ceil((seconds + release) * rate));
    const reeds = [cents(-2.5 * around(random, 0.4)), cents(3 * around(random, 0.4))];
    const count = Math.min(14, Math.floor(5200 / hertz));
    const colours = Array.from({ length: count }, (_, index) => {
      const partial = index + 1;
      return (partial % 2 === 1 ? 1 : 0.62) / partial ** 1.25;
    });
    const phases = reeds.map(() => random() * 2 * Math.PI);
    const bellows = random() * 7;
    for (let index = 0; index < end; index++) {
      const time = index / rate;
      const air = Math.min(1, time / attack) * (time < seconds ? 1 : Math.max(0, 1 - (time - seconds) / release));
      const breath = 1 + 0.06 * Math.sin(2 * Math.PI * 0.43 * (at + time) + bellows) + 0.025 * Math.sin(2 * Math.PI * 4.7 * time);
      let value = 0;
      for (const [reed, detune] of reeds.entries()) {
        const phase = (phases[reed] ?? 0) + (2 * Math.PI * hertz * detune) / rate;
        phases[reed] = phase;
        // Obertöne aus einer Rechnung: sin(n·x) aus den beiden davor.
        const turn = 2 * Math.cos(phase);
        let [before, now] = [0, Math.sin(phase)];
        for (const colour of colours) {
          value += now * colour;
          [before, now] = [now, turn * now - before];
        }
      }
      samples[start + index] = (samples[start + index] ?? 0) + value * air * air * breath * gain * 0.2;
    }
  }
};

/** Glas, mit dem Finger angetippt und danach locker gehalten. */
export const glass: Instrument = (tape, tones) => {
  for (const { at, seconds, hertz, gain } of tones) {
    const long = 4.2 * (523 / hertz) ** 0.4;
    const held = { rise: 0.0035, until: at + seconds, damping: 1.1 };
    // Kein Glas ist ganz rund, darum schwebt der Grundton.
    ring(tape, { at, hertz: hertz * cents(-1.8), gain: gain * 0.72, decay: long, ...held });
    ring(tape, { at, hertz: hertz * cents(2.1), gain: gain * 0.16, decay: long * 0.9, ...held });
    ring(tape, { at, hertz: hertz * 2.003, gain: gain * 0.13, decay: long * 0.5, rise: 0.002 });
    ring(tape, { at, hertz: hertz * 2.76, gain: gain * 0.17, decay: long * 0.24, rise: 0.002 });
    ring(tape, { at, hertz: hertz * 5.4, gain: gain * gain * 0.09, decay: 0.16, rise: 0.002 });
    tap(tape, at, 3600, 0.012, gain * 0.05);
  }
};

/** Ein Stück Holz auf einer Schnur, mit dem Knöchel geschlagen. Kurz und trocken. */
export const wood: Instrument = (tape, tones) => {
  for (const { at, hertz, gain } of tones) {
    ring(tape, { at, hertz, gain: gain * 0.9, decay: 0.42 * (330 / hertz) ** 0.4, rise: 0.001 });
    ring(tape, { at, hertz: hertz * 3.93, gain: gain * 0.24, decay: 0.09, rise: 0.001 });
    ring(tape, { at, hertz: hertz * 9.4, gain: gain * 0.08, decay: 0.035, rise: 0.001 });
    tap(tape, at, 1300, 0.02, gain * 0.3);
  }
};

/** Ein leeres Fass, mit der flachen Hand geschlagen. Der tiefste Ton trägt nicht durch kleine Lautsprecher, die Oktave darüber schon. */
export const barrel: Instrument = (tape, tones) => {
  for (const { at, hertz, gain } of tones) {
    ring(tape, { at, hertz, gain, decay: 0.62, rise: 0.004 });
    ring(tape, { at, hertz: hertz * 1.98, gain: gain * 0.5, decay: 0.38, rise: 0.003 });
    ring(tape, { at, hertz: hertz * 3.11, gain: gain * 0.22 * gain, decay: 0.2, rise: 0.002 });
    tap(tape, at, 480, 0.05, gain * 0.28);
  }
};

/** Kürzere Lücken (in Sekunden) überbrückt der Atem. */
const SAME_BREATH = 0.012;
/** So stark schwankt der Atem. */
const SWAY = 0.08;

/** Ein Mensch, der vor sich hin pfeift: ein Atem je Bogen, die Töne rutschen ineinander, lange Töne beben erst am Ende. */
export const whistle: Instrument = ({ samples, rate, random }, tones) => {
  const breath = createBand(rate, 9);
  const air = createBand(rate, 0.9);
  // Gefilterter Zufall wird klein, und zwar je nach Abtastrate verschieden.
  const swaying = SWAY * Math.sqrt(6 * 0.05 * rate);
  let [phase, glide, level, sway] = [0, tones[0]?.hertz ?? 1000, 0, 0];
  for (const [place, { at, seconds, hertz, gain }] of tones.entries()) {
    const start = Math.round(at * rate);
    const following = tones[place + 1];
    // Schließt der nächste Ton an, bleibt der Atem stehen. Sonst verklingt er.
    const isBound = following !== undefined && following.at - (at + seconds) < SAME_BREATH;
    const end = Math.min(samples.length - start, isBound ? Math.round(following.at * rate) - start : Math.round((seconds + 0.22) * rate));
    const previous = tones[place - 1];
    const gap = previous === undefined ? Infinity : at - (previous.at + previous.seconds);
    const isFresh = gap >= SAME_BREATH;
    // Man trifft den Ton nie ganz und kommt nach einer Pause leicht von unten, jedes Mal anders.
    const aim = hertz * cents((random() * 2 - 1) * 5);
    if (isFresh) glide = aim * cents(gap > 0.15 ? -25 - random() * 45 : -random() * 20);
    const drift = random() * 6;
    for (let index = 0; index < end; index++) {
      const time = index / rate;
      glide += (aim - glide) * (1 - Math.exp(-1 / (0.016 * rate)));
      const tremble = Math.min(1, Math.max(0, (time - 0.24) / 0.35)) * 13 * Math.sin(2 * Math.PI * 5.4 * time) + 3 * Math.sin(2 * Math.PI * 1.3 * time + drift);
      const now = glide * cents(tremble);
      phase += (2 * Math.PI * now) / rate;
      const isSounding = time < seconds || isBound;
      // Gebundene Töne bekommen einen kleinen Stoß mit der Zunge, sonst verschwimmen Wiederholungen.
      const tongue = isFresh ? 1 : 1 - 0.45 * Math.exp(-time / 0.022);
      const target = isSounding ? gain * tongue * (1 - 0.18 * Math.min(1, time / Math.max(0.3, seconds))) : 0;
      level += (target - level) * (1 - Math.exp(-1 / ((isSounding ? 0.014 : 0.03) * rate)));
      const white = random() * 2 - 1;
      sway += (white - sway) * (1 - Math.exp(-1 / (0.05 * rate)));
      const value = Math.sin(phase) + 0.045 * Math.sin(2 * phase) + 0.012 * Math.sin(3 * phase) + breath(white, now) * 0.85 + air(white, 3200) * 0.05;
      samples[start + index] = (samples[start + index] ?? 0) + value * level * (1 + swaying * sway) * 0.6;
    }
    if (!isBound) level = 0;
  }
};
