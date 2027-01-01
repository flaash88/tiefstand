import type { DayPiece } from "./pieces";

/**
 * Wann im Hafen ein ganzes Stück erklingt: eines am Morgen, eines mittags am Steg, eines am Abend nach dem Pegeldienst, jedes höchstens einmal am Tag.
 * Wer dann woanders ist, hört es nicht, und es wird auch nicht nachgeholt.
 */

/** In dieser Zeit darf es beginnen, in Minuten des Tages. Was vor 19 Uhr beginnt, ist damit auch vorher zu Ende. */
const HOURS: Readonly<Record<DayPiece, { readonly from: number; readonly to: number }>> = {
  morning: { from: 6 * 60, to: 9 * 60 },
  jetty: { from: 10 * 60, to: 15.5 * 60 },
  evening: { from: 19 * 60, to: 22.5 * 60 },
};
const NAMES = Object.keys(HOURS) as readonly DayPiece[];
/** So viele Sekunden vorher wird es gerechnet. */
const AHEAD = 40;
/** Damit es nicht jeden Tag auf die Minute genau beginnt, in Sekunden. */
const LATEST = 14;
const MINUTES_PER_DAY = 24 * 60;

/** Der Hafen als Rechteck ab (x,y) nach rechts unten. */
export interface Place {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** So viele Felder um den Hafen gehört er noch dazu. */
const AT_HOME = 7;
/** Von da an ist das Stück halb so laut, je weiter weg, desto leiser. Und wer so weit weg ist, für den hört es auf. */
const HALF_AS_LOUD = 13;
export const OUT_OF_EARSHOT = 34;

/** Felder bis zum Rand des Hafens, 0 ist mittendrin. `Infinity`, wenn die Karte keinen hat. */
export function distanceTo(places: readonly Place[], { x, y }: { readonly x: number; readonly y: number }): number {
  return Math.min(Infinity, ...places.map((place) => Math.hypot(Math.max(place.x - x, 0, x - place.x - place.width), Math.max(place.y - y, 0, y - place.y - place.height))));
}
export const isAtHome = (distance: number): boolean => distance <= AT_HOME;
/** Wie viel vom Stück in diesem Abstand noch zu hören ist. */
export const shareAt = (distance: number): number => 1 / (1 + (Math.max(0, distance - AT_HOME) / HALF_AS_LOUD) ** 2);

export interface Hour {
  readonly day: number;
  readonly minuteOfDay: number;
  readonly dayLengthSeconds: number;
}

export interface DayPlan {
  /** Dieses Stück ist in so vielen Sekunden an der Reihe. `null`: keines. */
  wants(hour: Hour, ahead?: number): DayPiece | null;
  /** Lässt Zeit vergehen. Antwortet, wenn jetzt eines beginnt. `silence`: So viele Sekunden Stille stehen mindestens noch aus. */
  advance(seconds: number, silence: number, hour: Hour, isReady: (piece: DayPiece) => boolean): DayPiece | null;
}

export function createDayPlan(random: () => number): DayPlan {
  const heardOn = new Map<DayPiece, number>();
  let wait = random() * LATEST;
  const dueAt = ({ day, minuteOfDay, dayLengthSeconds }: Hour, ahead: number) => {
    const early = (ahead * MINUTES_PER_DAY) / dayLengthSeconds;
    return NAMES.find((name) => heardOn.get(name) !== day && minuteOfDay >= HOURS[name].from - early && minuteOfDay < HOURS[name].to) ?? null;
  };
  return {
    wants: (hour, ahead = AHEAD) => dueAt(hour, ahead),
    advance(seconds, silence, hour, isReady) {
      const piece = dueAt(hour, 0);
      // Gewartet wird nur, solange eines an der Reihe ist. Die Stille davor zählt mit.
      wait = Math.max(piece ? wait - seconds : wait, silence);
      if (!piece || wait > 0 || !isReady(piece)) return null;
      heardOn.set(piece, hour.day);
      wait = random() * LATEST;
      return piece;
    },
  };
}
