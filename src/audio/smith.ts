import { TICKS_PER_SECOND, type GameHandle, type PlayerId, type Vec2 } from "../contracts";
import type { SoundName } from "./sounds";
import type { Sounding } from "./stage";

type PlayAt = (name: SoundName, at: { readonly x: number; readonly y: number }, how?: { readonly gain?: number; readonly pitch?: number }) => Sounding | null;

/** So lange schwillt es an, bevor der richtige Moment da ist, in Sekunden. */
const SWELL = 0.42;
/** So spät darf es noch anfangen. */
const LATE = 0.08;
const BREATH_EVERY = 1;
/** Gute Schläge hintereinander klettern, in Halbtönen: D, E, Fis, A, H, D. */
const CLIMB = [0, 2, 4, 7, 9, 12];
/** Nach dem letzten Schlag. Das Bild dazu malt `src/art/forging/smithing.ts`: So lange dauert es, bis es ins Wasser taucht und bis es glänzt. */
export const QUENCH_AFTER = 1.2;
export const SHOWN_AFTER = 3.1;
/** Wer in der Zwischenzeit so weit weggeht, in Feldern, steckt es gleich ein. Der letzte Schlag darf noch kurz allein klingen. */
const LEFT = 0.3;
const TAKEN_AFTER = 0.4;
/** War der Ton so lange weg, wird nichts nachgeholt, in Sekunden. */
const MISSED = 0.5;

interface Working {
  /** Gute Schläge ohne einen schlechten dazwischen. */
  streak: number;
  /** Zeit bis zum richtigen Moment, als zuletzt nachgesehen wurde. */
  moment: number;
  breathAt: number;
  /** Was gerade anschwillt. Kommt der Moment nicht mehr, hört es auf. */
  swell: Sounding | null;
  /** Fertig, das Abschrecken und das Ansehen kommen noch. */
  ending: { readonly since: number; readonly from: Vec2; readonly isFine: boolean; isQuenched: boolean } | null;
  /** In diesem Rechenschritt fertig geworden. */
  isJustDone: boolean;
}

/** Wer schmiedet, und was man davon hört. Jeder in der Nähe hört es, auch beim Zuschauen. */
export function createSmithEars(game: Pick<GameHandle, "events" | "state">, playAt: PlayAt) {
  const working = new Map<PlayerId, Working>();
  const placeOf = (player: PlayerId) => game.state.players.find(({ id }) => id === player)?.position;
  const at = (player: PlayerId, name: SoundName, pitch = 1) => {
    const place = placeOf(player);
    return place ? playAt(name, { x: place.x, y: place.y - 1 }, { pitch }) : null;
  };
  const now = () => game.state.tick / TICKS_PER_SECOND;
  const begin = (player: PlayerId): Working => {
    const work: Working = { streak: 0, moment: Infinity, breathAt: now(), swell: null, ending: null, isJustDone: false };
    working.set(player, work);
    return work;
  };
  const hush = (work: Working | undefined) => {
    work?.swell?.cut();
    if (work) work.swell = null;
  };
  /** Wie das Stück geworden ist. Nur wenn es nicht schon lange her ist. */
  const reveal = (player: PlayerId, { since, isFine }: NonNullable<Working["ending"]>) => {
    if (now() - since < SHOWN_AFTER + MISSED) at(player, isFine ? "smith-fine" : "smith-done");
  };
  const stop = (player: PlayerId) => {
    hush(working.get(player));
    working.delete(player);
  };

  const { events } = game;
  const stops = [
    events.on("workStarted", ({ player }) => {
      // Gleich das nächste Stück: Dann kommt der Klang für das letzte jetzt.
      const ending = working.get(player)?.ending;
      if (ending) reveal(player, ending);
      stop(player);
      begin(player);
    }),
    events.on("workStruck", ({ player, result }) => {
      const work = working.get(player) ?? begin(player);
      work.moment = Infinity;
      hush(work);
      if (result === "good") {
        at(player, "smith-good", 2 ** ((CLIMB[Math.min(work.streak, CLIMB.length - 1)] ?? 0) / 12));
        work.streak++;
      } else {
        // Zu früh ist das Eisen noch zäh, zu spät schon wieder hart.
        at(player, "smith-bad", result === "early" ? 0.94 : 1.08);
        work.streak = 0;
      }
    }),
    events.on("workHeated", ({ player }) => at(player, "smith-ready")),
    events.on("workCooled", ({ player }) => {
      hush(working.get(player));
      at(player, "smith-back");
    }),
    events.on("workFinished", ({ player, isFine }) => {
      const work = working.get(player) ?? begin(player);
      const from = placeOf(player);
      work.isJustDone = true;
      if (from) work.ending = { since: now(), from, isFine, isQuenched: false };
    }),
    events.on("workStopped", ({ player }) => stop(player)),
  ];

  return {
    /** Bis zum Ende des Rechenschritts, in dem das Stück fertig wurde. */
    isAtWork: (player: PlayerId): boolean => {
      const work = working.get(player);
      return work !== undefined && (work.ending === null || work.isJustDone);
    },
    /** Vom ersten Griff bis man das fertige Stück gesehen hat. */
    isAbsorbed: (player: PlayerId): boolean => working.has(player),
    update(): void {
      const time = now();
      // Nach dem Laden mitten in der Arbeit kommt kein `workStarted` mehr.
      for (const { id, handiwork } of game.state.players) {
        if (!handiwork || working.has(id)) continue;
        const { blows } = handiwork;
        begin(id).streak = blows.length - 1 - blows.findLastIndex((blow) => blow !== "good");
      }
      for (const [player, work] of working) {
        const own = game.state.players.find(({ id }) => id === player);
        const { ending } = work;
        work.isJustDone = false;
        if (!own) {
          stop(player);
          continue;
        }
        if (ending) {
          const since = time - ending.since;
          const isLeaving = Math.hypot(own.position.x - ending.from.x, own.position.y - ending.from.y) > LEFT;
          if (!ending.isQuenched && since >= QUENCH_AFTER && !isLeaving) {
            ending.isQuenched = true;
            if (since < QUENCH_AFTER + MISSED) at(player, "smith-quench");
          }
          // Auch wer es eilig hat, hört, ob es gut gelungen ist.
          if (since < (isLeaving ? TAKEN_AFTER : SHOWN_AFTER)) continue;
          reveal(player, ending);
          stop(player);
          continue;
        }
        const { handiwork } = own;
        if (!handiwork) {
          stop(player);
          continue;
        }
        if (handiwork.phase === "heating") {
          work.moment = Infinity;
          if (time < work.breathAt) continue;
          work.breathAt = time + BREATH_EVERY;
          at(player, "smith-breath");
          continue;
        }
        work.breathAt = time;
        const moment = handiwork.momentInSeconds ?? Infinity;
        // Mittendrin fängt es nicht an, sonst läge sein Höhepunkt zu spät.
        if (moment <= SWELL && moment > SWELL - LATE && work.moment > SWELL) work.swell = at(player, "smith-swell");
        work.moment = moment;
      }
    },
    destroy: () => stops.forEach((off) => off()),
  };
}
