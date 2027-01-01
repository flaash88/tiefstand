import type { MusicPiece, MusicPlace } from "./fragments";

/**
 * Wann ein Bruchstück erklingt und wo. Meistens nicht. Alles in echten Sekunden, denn die Stille soll sich für den Menschen
 * lang anfühlen, nicht für die Uhr im Spiel.
 */

/** Zwischen zwei Bruchstücken. Ein Tag im Spiel dauert zwölf Minuten, es kommen also etwa drei. */
const SHORTEST_GAP = 170;
const LONGEST_GAP = 300;
/** Ein neues Spiel beginnt gut eine Minute vor dem ersten Pegeldienst. Wer bis dahin nicht funkt, hört das Funkgerät schon einmal spielen. */
const [FIRST_FROM, FIRST_TO] = [22, 38];
/** Wer Veit trifft, soll ihn pfeifen hören, sobald er sich unbeobachtet fühlt. Einmal wartet das nicht auf die lange Pause. */
const WHISTLES_AFTER = 1.5;
/** So weit muss das letzte Bruchstück dafür zurückliegen. */
const APART = 30;
/** So lange bleibt es nach Funk und Gesprächen mindestens noch still. */
const SETTLE = 18;
/** Nach knapper Luft kürzer. Wer immer wieder bis zur Warnung taucht, hörte sonst unter Wasser nie etwas. */
const CATCH_BREATH = 6;
/** Passt es gerade nirgends, versucht sie es so viele Sekunden später wieder. */
const TRY_AGAIN = 5;
/** So lange vor 19 Uhr beginnt nichts mehr, und danach wartet die Musik, ob der Funk kommt. Höchstens ein Achtel des Tags. */
const BEFORE_NEWS = 25;
/** Was da noch klingt, darf ausreden, aber nicht länger als bis hierher. */
export const LAST_NOTE = 12;
const AFTER_NEWS = 20;
const NEWS_MINUTE = 19 * 60;
const MINUTES_PER_DAY = 24 * 60;
/** Nach dem Absenken gehört die Stille dem trockenen Riff. */
const AFTER_LOWERING = 45;

export interface Moment {
  readonly minuteOfDay: number;
  readonly dayLengthSeconds: number;
  /** Jemand spricht über Funk, oder es rauscht. */
  readonly isOnAir: boolean;
  readonly isLowering: boolean;
  /** Sekunden, seit das Meer zur Ruhe kam. `Infinity`, wenn das nicht in diesem Spiel war. */
  readonly sinceLowering: number;
  /** Knappe Luft, Ohnmacht. */
  readonly isInDanger: boolean;
  readonly isTalking: boolean;
  /** Wer die Augen zu hat, hört nichts Neues mehr beginnen. */
  readonly isAsleep?: boolean;
}

/** Gehört dieser Augenblick jemand anderem? `beforeNews`: So viele Sekunden vor 19 Uhr zählt schon dazu. */
export function isSilent({ minuteOfDay, dayLengthSeconds, isOnAir, isLowering, sinceLowering, isInDanger, isTalking, isAsleep }: Moment, beforeNews = BEFORE_NEWS): boolean {
  if (isOnAir || isLowering || sinceLowering < AFTER_LOWERING || isInDanger || isTalking || isAsleep) return true;
  const secondsPerMinute = dayLengthSeconds / MINUTES_PER_DAY;
  const until = ((NEWS_MINUTE - minuteOfDay + MINUTES_PER_DAY) % MINUTES_PER_DAY) * secondsPerMinute;
  const most = dayLengthSeconds / 8;
  return until <= Math.min(most, beforeNews) || dayLengthSeconds - until < Math.min(most, AFTER_NEWS);
}

/** So viele Sekunden Stille stehen von diesem Augenblick an mindestens aus. 0: Es darf etwas kommen. */
export function silenceFrom(moment: Moment): number {
  if (!isSilent(moment)) return 0;
  return isSilent({ ...moment, isInDanger: false }) ? SETTLE : CATCH_BREATH;
}

export interface Listener {
  readonly isSubmerged: boolean;
  readonly wind: number;
  /** Felder bis zum Funkgerät und bis zu Veit. `Infinity`, wenn es sie hier nicht gibt. */
  readonly toRadio: number;
  readonly toVeit: number;
}

const NEAR_RADIO = 8;
const NEAR_VEIT = 18;
const WINDY = 0.45;

/** Woher die Melodie hier kommen kann, das Besondere zuerst. */
export function placesFor({ isSubmerged, wind, toRadio, toVeit }: Listener): readonly MusicPlace[] {
  if (isSubmerged) return ["water"];
  const places: MusicPlace[] = [];
  if (toVeit <= NEAR_VEIT) places.push("veit");
  if (toRadio <= NEAR_RADIO) places.push("radio");
  if (wind >= WINDY) places.push("wind");
  return [...places, "land"];
}

export interface Choice {
  readonly place: MusicPlace;
  readonly piece: MusicPiece;
}

type Ready = (place: MusicPlace) => readonly MusicPiece[];

export interface Conductor {
  /** Hier ist ein Bruchstück an der Reihe, es wartet nur noch auf Ruhe. */
  isDue(places: readonly MusicPlace[], ready: Ready): boolean;
  /** Lässt Zeit vergehen. Antwortet, wenn jetzt etwas erklingen soll. `silence`: aus `silenceFrom`. `ready`: was schon gerechnet ist. */
  advance(seconds: number, silence: number, places: readonly MusicPlace[], ready: Ready): Choice | null;
}

export function createConductor(random: () => number): Conductor {
  const between = (from: number, to: number) => from + (to - from) * random();
  let wait = between(FIRST_FROM, FIRST_TO);
  /** Zuletzt gehörte Stellen, die jüngste am Ende. */
  let heard: readonly MusicPlace[] = [];
  let lastPiece: MusicPiece | null = null;
  let since = Infinity;
  /** Die Pause zwischen zwei Bruchstücken, ohne was sonst noch Stille verlangt. */
  let gap = wait;
  const isFirstWhistle: Conductor["isDue"] = (places, ready) => places.includes("veit") && !heard.includes("veit") && ready("veit").length > 0;
  return {
    isDue: (places, ready) => isFirstWhistle(places, ready) || (gap <= 0 && places.some((place) => ready(place).length > 0)),
    advance(seconds, silence, places, ready) {
      wait -= seconds;
      gap -= seconds;
      since += seconds;
      if (silence > 0) wait = Math.max(wait, silence);
      else if (isFirstWhistle(places, ready) && since > APART) wait = Math.min(wait, WHISTLES_AFTER);
      if (wait > 0) return null;
      // Wo es am längsten her ist. Beim ersten Mal zählt die Reihenfolge von `places`.
      const [place] = places.filter((option) => ready(option).length > 0).toSorted((a, b) => heard.indexOf(a) - heard.indexOf(b));
      if (!place) {
        wait = TRY_AGAIN;
        return null;
      }
      const pieces = ready(place);
      const others = pieces.filter((option) => option !== lastPiece);
      const piece = others[Math.floor(random() * others.length)] ?? pieces[0];
      if (!piece) return null;
      wait = between(SHORTEST_GAP, LONGEST_GAP);
      gap = wait;
      heard = [...heard.filter((option) => option !== place), place];
      lastPiece = piece;
      since = 0;
      return { place, piece };
    },
  };
}
