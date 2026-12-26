import { smooth } from "../stilprobe/pixels";

/** Wie viel von jeder Tageszeit gerade gilt, je 0 bis 1. Tagsüber ist alles 0 außer der Sonne. */
export interface Daylight {
  readonly night: number;
  readonly dawn: number;
  readonly dusk: number;
  readonly sun: number;
}

const HOUR = 60;
/** Steigt zwischen den ersten beiden Uhrzeiten an und fällt zwischen den letzten beiden ab. */
const between = (hour: number, [from, full, fading, to]: readonly [number, number, number, number]) => smooth(from, full, hour) * (1 - smooth(fading, to, hour));

/** Tageszeiten aus `SPIELBUCH.md`, Abschnitt 5. Nichts springt, auch nicht um Mitternacht. */
export function daylightAt(minuteOfDay: number): Daylight {
  const hour = minuteOfDay / HOUR;
  return {
    night: Math.max(smooth(19.6, 21.2, hour), 1 - smooth(4.3, 6, hour)),
    dawn: between(hour, [4.4, 5.7, 6.8, 8.4]),
    // Zum Pegeldienst um 19 Uhr steht das Abendlicht am schönsten.
    dusk: between(hour, [17.2, 18.8, 19.8, 21]),
    sun: between(hour, [6.4, 7.8, 19, 20]),
  };
}
