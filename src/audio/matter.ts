import type { Track } from "./synth";

/** Ein Teil eines Klangs. Jeder wird für sich gerechnet und erst beim Spielen dazugelegt, jedes Mal ein wenig anders. */
export interface Part {
  /** Beginn in Sekunden. */
  readonly at?: number;
  readonly seconds: number;
  /** Anteil an der Lautstärke des Klangs. */
  readonly level: number;
  readonly paint: (track: Track) => void;
}

export interface Recipe {
  /** Wie viele Fassungen es gibt, sonst `TAKES`. Was man selten hört, braucht weniger und ist beim Start schneller fertig. */
  readonly takes?: number;
  /** Lautstärke im Spiel, 1 ist volle Aussteuerung. */
  readonly level: number;
  /** Gestimmt: weicht in der Höhe kaum ab. */
  readonly tuned?: true;
  /** Kurze Töne haben drei: Anschlag, Körper, Nachklang. */
  readonly parts: readonly Part[];
}

/** Luftblase: Je größer, desto tiefer. Beim Aufsteigen wird sie höher. */
export const bubble = (track: Track, at: number, gain: number, hertz = 620) => {
  const from = track.vary(hertz, 0.35);
  track.tone({ at, from, to: from * 1.6, decay: track.vary(0.07, 0.3), attack: 0.005, gain });
};

/** Ein angetipptes Glas: Steigt ein Ton hell auf, liegt etwas Neues in der Hand. Der Ton bleibt, das Glas ist jedes Mal ein anderes. */
export const chime = (track: Track, tone: number, at: number, gain: number) => {
  track.tone({ at, from: tone, decay: track.vary(0.42, 0.12), attack: 0.003, gain });
  track.tone({ at, from: tone * track.vary(2.76, 0.012), decay: track.vary(0.16, 0.25), gain: gain * track.vary(0.32, 0.35) });
  track.tone({ at, from: tone * track.vary(5.4, 0.02), decay: 0.06, gain: gain * track.vary(0.14, 0.5) });
};
/** Der Fingernagel am Glas. */
export const clink = (track: Track, at = 0, gain = 1) => track.ring({ at, gain, strike: 0.0008, modes: [[track.vary(3100, 0.1), 0.02, 1], [track.vary(4700, 0.1), 0.012, 0.6]] });
/** Was im Glas noch weitersingt, zwei Oktaven höher und mit einem leisen Schweben. */
export const shimmer = (track: Track, tone: number, seconds: number) => {
  for (const detune of [1, track.vary(1.004, 0.002)]) track.tone({ from: tone * 4 * detune, decay: seconds, attack: 0.05, gain: 0.5 });
  track.grains({ over: seconds * 0.6, count: 6, low: 3200, high: 6400, decay: 0.01, gain: 0.25 });
};

/** Splitter, Brocken, Brösel: Jeder ist ein eigener kleiner Körper und schlägt für sich auf. */
export function debris(track: Track, { over, count, low, high, decay }: { readonly over: number; readonly count: number; readonly low: number; readonly high: number; readonly decay: number }): void {
  for (let index = 0; index < count; index++) {
    const place = track.random() ** 1.5;
    const hertz = low * (high / low) ** track.random();
    const length = decay * (0.5 + track.random());
    track.ring({ at: place * over, gain: (0.35 + 0.65 * track.random()) * (1 - 0.7 * place), strike: 0.001, modes: [[hertz, length, 1], [hertz * 1.73, length * 0.6, 0.5]] });
  }
}

/** Holz, das unter Last ruckt: viele kleine Stöße, erst zögernd, dann schneller, durch denselben Balken. */
export function groanWood(track: Track, seconds: number, pulses: readonly [from: number, to: number], modes: readonly (readonly [number, number, number])[]): void {
  for (let at = 0.01; at < seconds; ) {
    const share = at / seconds;
    track.ring({ at, gain: Math.sin(Math.PI * Math.min(1, share * 0.94 + 0.06)) ** 1.2 * (0.6 + 0.4 * track.random()), strike: 0.0025, modes: modes.map(([hertz, length, gain]) => [hertz * (1 + 0.05 * share), length, gain]) });
    at += track.vary(1 / (pulses[0] + (pulses[1] - pulses[0]) * share), 0.18);
  }
}
