import type { Vec2 } from "../../contracts";
import type { Playing, Stage } from "../stage";
import { createDayPlan, distanceTo, isAtHome, OUT_OF_EARSHOT, shareAt, type Hour, type Place } from "./dayPlan";
import { PIECES_OF_DAY, REEF_VERSIONS, secondsOf, type DayPiece, type PieceId, type RenderedPiece } from "./pieces";
import { createReefPlan } from "./reefPlan";

/** Ganze Stücke im Spiel: morgens und abends im Hafen, dazwischen ab und zu unterwegs im Riff. Nie zwei zugleich. */

/** So laut sind sie. Gemessen klingen trocken und nass damit gleich laut, und beide stehen unter dem Funkgerät. */
export const WHOLE_LEVELS: Readonly<Record<PieceId, number>> = { morning: 0.36, evening: 0.36, "reef-dry": 0.65, "reef-wet": 0.25 };
/** So viel bleibt davon, solange jemand mit einem spricht. */
const WHILE_TALKING = 0.4;
/** Wer den Hafen verlässt, dem geht es langsam verloren. */
const LEFT_BEHIND = 5;
/** Kommt etwas Wichtiges, geht die Musik schnell, aber nicht schlagartig. */
export const GIVE_WAY = 1.2;
/** So lange liegt zwischen einem Bruchstück und einem ganzen Stück mindestens Stille, davor und danach. */
export const BEFORE_PIECE = 25;
export const AFTER_PIECE = 60;
/** Reicht die Luft gerade nicht, wartet es noch so lange. */
const CATCH_BREATH = 3;
/** Beide Fassungen brauchen genau denselben Anfang. */
const TOGETHER = 0.05;

export interface Whereabouts {
  readonly position: Vec2;
  readonly hour: Hour;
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
  stop(seconds: number): void;
}

export function createWholes(stage: Pick<Stage, "music" | "now">, harbours: readonly Place[], random: () => number): Wholes {
  const day = createDayPlan(random);
  const reef = createReefPlan(random, secondsOf("reef-dry"));
  /** Eines belegt zwölf Megabyte. Es liegt nur so lange bereit, bis es erklungen ist. */
  const ready = new Map<PieceId, RenderedPiece>();
  let playing: { readonly name: DayPiece | "reef"; readonly tracks: readonly { readonly id: PieceId; readonly track: Playing; gain: number }[] } | null = null;
  let quiet = 0;

  const levelOf = (id: PieceId, { position, isSubmerged, isTalking }: Now): number => {
    const place = id === "reef-dry" ? Number(!isSubmerged) : id === "reef-wet" ? Number(isSubmerged) : shareAt(distanceTo(harbours, position));
    return WHOLE_LEVELS[id] * place * (isTalking ? WHILE_TALKING : 1);
  };
  const stop = (seconds: number) => {
    for (const { track } of playing?.tracks ?? []) track.stop(seconds);
    playing = null;
  };
  function start(name: DayPiece | "reef", now: Now): void {
    const at = stage.now() + TOGETHER;
    const ids: readonly PieceId[] = name === "reef" ? REEF_VERSIONS : [name];
    const ended = () => {
      if (playing === started) playing = null;
    };
    const started: NonNullable<typeof playing> = {
      name,
      tracks: ids.flatMap((id) => {
        const piece = ready.get(id);
        if (!piece) return [];
        ready.delete(id);
        const gain = levelOf(id, now);
        return [{ id, gain, track: stage.music(piece, { gain, at, muffled: id !== "reef-wet", ended }) }];
      }),
    };
    playing = started;
  }
  const isReefReady = () => REEF_VERSIONS.every((id) => ready.has(id));

  return {
    add: (piece) => void ready.set(piece.piece, piece),
    wants({ position, hour }) {
      const distance = distanceTo(harbours, position);
      const daily = distance < OUT_OF_EARSHOT ? day.wants(hour) : null;
      if (daily && !ready.has(daily)) return daily;
      return (!isAtHome(distance) && !playing && reef.wants(hour) && REEF_VERSIONS.find((id) => !ready.has(id))) || null;
    },
    update(seconds, now) {
      const distance = distanceTo(harbours, now.position);
      if (playing && now.isUnwelcome) stop(GIVE_WAY);
      if (playing && playing.name !== "reef" && distance > OUT_OF_EARSHOT) stop(LEFT_BEHIND);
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
        if (reef.advance(seconds, silence, now.hour, isReefReady())) start("reef", now);
      } else if (!now.isSubmerged) {
        const name = day.advance(seconds, silence, now.hour, (piece) => ready.has(piece));
        if (name) start(name, now);
      }
    },
    get isPlaying() {
      return playing !== null;
    },
    isExpected({ position, hour }) {
      if (!isAtHome(distanceTo(harbours, position))) return isReefReady() && reef.wants(hour);
      return day.wants(hour, BEFORE_PIECE) !== null && PIECES_OF_DAY.some((id) => ready.has(id));
    },
    soften(share) {
      for (const { track, gain } of playing?.tracks ?? []) track.move(gain * share, 0);
    },
    stop,
  };
}
