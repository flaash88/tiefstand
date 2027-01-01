import type { Vec2 } from "../../contracts";
import type { Playing, Stage } from "../stage";
import { createDayPlan, distanceTo, isAtHome, OUT_OF_EARSHOT, shareAt, type Hour, type Place } from "./dayPlan";
import { PIECES_OF_DAY, REEF_VERSIONS, secondsOf, type DayPiece, type PieceId, type RenderedPiece } from "./pieces";
import { createReefPlan } from "./reefPlan";

/** Ganze Stücke im Spiel: morgens, mittags und abends im Hafen, dazwischen ab und zu unterwegs im Riff und in der Tiefe. Nie zwei zugleich. */

/** So laut sind sie. Gemessen klingen trocken und nass damit gleich laut, und beide stehen unter dem Funkgerät. */
export const WHOLE_LEVELS: Readonly<Record<PieceId, number>> = { morning: 0.36, evening: 0.36, jetty: 0.32, "reef-dry": 0.65, "reef-wet": 0.25, deep: 0.3 };
/** So viel bleibt davon, solange jemand mit einem spricht. */
const WHILE_TALKING = 0.4;
/** Wer den Hafen verlässt, dem geht es langsam verloren. */
const LEFT_BEHIND = 5;
/** Kommt etwas Wichtiges, geht die Musik schnell, aber nicht schlagartig. */
export const GIVE_WAY = 1.2;
/** So lange liegt zwischen einem Bruchstück und einem ganzen Stück mindestens Stille, davor und danach. */
export const BEFORE_PIECE = 20;
export const AFTER_PIECE = 45;
/** So viele Felder unter dem ersten Meeresspiegel beginnt für die Musik die Tiefe, ob nass oder schon trocken. */
const DEEP = 14;
/** Reicht die Luft gerade nicht, wartet es noch so lange. */
const CATCH_BREATH = 3;
/** Beide Fassungen brauchen genau denselben Anfang. */
const TOGETHER = 0.05;

type Name = DayPiece | "reef" | "deep";
const tracksOf = (name: Name): readonly PieceId[] => (name === "reef" ? REEF_VERSIONS : [name]);
const isOfDay = (name: Name): boolean => (PIECES_OF_DAY as readonly Name[]).includes(name);

export interface Whereabouts {
  readonly position: Vec2;
  readonly hour: Hour;
  /** Ein Bruchstück ist an der Reihe. Unterwegs lässt ein ganzes Stück ihm den Vortritt, im Hafen nicht, denn dort käme es sonst an diesem Tag nicht mehr. */
  readonly isFragmentDue?: boolean;
}

export interface Now extends Whereabouts {
  readonly isSubmerged: boolean;
  /** Die Luft reicht noch eine Weile, oder man braucht keine. */
  readonly hasBreath: boolean;
  /** So viele Sekunden Stille stehen mindestens noch aus. */
  readonly silence: number;
  readonly isTalking: boolean;
  /** Etwas Wichtigeres ist da: Funk, Gefahr, Absenken, Kampf. */
  readonly isUnwelcome: boolean;
}

export interface Wholes {
  add(piece: RenderedPiece): void;
  /** Dieses Stück wird bald gebraucht und fehlt noch. */
  wants(where: Whereabouts): PieceId | null;
  update(seconds: number, now: Now): void;
  readonly isPlaying: boolean;
  /** Gleich ist eines an der Reihe, und es liegt bereit. */
  isExpected(where: Whereabouts): boolean;
  /** So viel leiser, solange das Spiel ruht. */
  soften(share: number): void;
  /** Klingt gerade eines, hört man es so laut wie im Spiel, auch aus der Ferne und in der Pause. `false`: Es klingt keines. */
  present(): boolean;
  stop(seconds: number): void;
}

/** `surfaceY`: der Meeresspiegel zu Beginn. */
export function createWholes(stage: Pick<Stage, "music" | "now">, harbours: readonly Place[], surfaceY: number, random: () => number): Wholes {
  const day = createDayPlan(random);
  const reef = createReefPlan(random, Math.max(secondsOf("reef-dry"), secondsOf("deep")));
  /** Eines belegt zwölf Megabyte. Es liegt nur so lange bereit, bis es erklungen ist. */
  const ready = new Map<PieceId, RenderedPiece>();
  let playing: { readonly name: Name; readonly tracks: readonly { readonly id: PieceId; readonly track: Playing; gain: number }[] } | null = null;
  let quiet = 0;

  const levelOf = (id: PieceId, { position, isSubmerged, isTalking }: Now): number => {
    const place = id === "reef-dry" ? Number(!isSubmerged) : id === "reef-wet" ? Number(isSubmerged) : id === "deep" ? 1 : shareAt(distanceTo(harbours, position));
    return WHOLE_LEVELS[id] * place * (isTalking ? WHILE_TALKING : 1);
  };
  const stop = (seconds: number) => {
    for (const { track } of playing?.tracks ?? []) track.stop(seconds);
    playing = null;
  };
  function start(name: Name, now: Now): void {
    const at = stage.now() + TOGETHER;
    const ended = () => {
      if (playing === started) playing = null;
    };
    const started: NonNullable<typeof playing> = {
      name,
      tracks: tracksOf(name).flatMap((id) => {
        const piece = ready.get(id);
        if (!piece) return [];
        ready.delete(id);
        const gain = levelOf(id, now);
        return [{ id, gain, track: stage.music(piece, { gain, at, muffled: id !== "reef-wet" && id !== "deep", ended }) }];
      }),
    };
    playing = started;
  }
  /** Was hier draußen erklingt. */
  const outThere = ({ y }: Vec2): "reef" | "deep" => (y >= surfaceY + DEEP ? "deep" : "reef");
  const isReady = (name: Name) => tracksOf(name).every((id) => ready.has(id));

  return {
    add: (piece) => void ready.set(piece.piece, piece),
    wants({ position, hour }) {
      const distance = distanceTo(harbours, position);
      const daily = distance < OUT_OF_EARSHOT ? day.wants(hour) : null;
      if (daily && !ready.has(daily)) return daily;
      return (!isAtHome(distance) && !playing && reef.wants(hour) && tracksOf(outThere(position)).find((id) => !ready.has(id))) || null;
    },
    update(seconds, now) {
      const distance = distanceTo(harbours, now.position);
      if (playing && now.isUnwelcome) stop(GIVE_WAY);
      if (playing && isOfDay(playing.name) && distance > OUT_OF_EARSHOT) stop(LEFT_BEHIND);
      quiet = playing ? AFTER_PIECE : Math.max(0, quiet - seconds);
      if (playing) {
        // Ein Gespräch beendet es nicht, es tritt nur zurück. Sonst hörte man es morgens im Hafen nie zu Ende.
        for (const part of playing.tracks) {
          part.gain = levelOf(part.id, now);
          part.track.move(part.gain, 0);
        }
        return;
      }
      const silence = Math.max(now.silence, quiet, now.hasBreath ? 0 : CATCH_BREATH);
      if (!isAtHome(distance)) {
        const name = outThere(now.position);
        if (reef.advance(seconds, now.isFragmentDue ? Math.max(silence, BEFORE_PIECE) : silence, now.hour, isReady(name))) start(name, now);
      } else if (!now.isSubmerged) {
        const name = day.advance(seconds, silence, now.hour, (piece) => ready.has(piece));
        if (name) start(name, now);
      }
    },
    get isPlaying() {
      return playing !== null;
    },
    isExpected({ position, hour, isFragmentDue }) {
      if (!isAtHome(distanceTo(harbours, position))) return !isFragmentDue && isReady(outThere(position)) && reef.wants(hour);
      return day.wants(hour, BEFORE_PIECE) !== null && PIECES_OF_DAY.some((id) => ready.has(id));
    },
    soften(share) {
      for (const { track, gain } of playing?.tracks ?? []) track.move(gain * share, 0);
    },
    present() {
      // Von trocken und nass bleibt still, was gerade still ist.
      for (const { id, track, gain } of playing?.tracks ?? []) if (gain > 0) track.move(WHOLE_LEVELS[id], 0);
      return playing !== null;
    },
    stop,
  };
}
