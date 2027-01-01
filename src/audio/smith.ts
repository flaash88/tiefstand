import { TICKS_PER_SECOND, type GameHandle, type PlayerId, type Vec2 } from "../contracts";
import type { SoundName } from "./sounds";

type PlayAt = (name: SoundName, at: { readonly x: number; readonly y: number }, how?: { readonly gain?: number; readonly pitch?: number }) => unknown;

/** So lange schwillt es an, bevor der richtige Moment da ist, in Sekunden. */
const SWELL = 0.42;
const BREATH_EVERY = 1;
/** Gute Schläge hintereinander klettern, in Halbtönen: D, E, Fis, A, H, D. */
const CLIMB = [0, 2, 4, 7, 9, 12];
/** Nach dem letzten Schlag. Das Bild dazu malt `src/art/forging/smithing.ts`: So lange dauert es, bis es ins Wasser taucht und bis es glänzt. */
export const QUENCH_AFTER = 1.2;
export const SHOWN_AFTER = 3.1;
/** Wer in der Zwischenzeit so weit weggeht, in Feldern, hat es schon eingesteckt. */
const LEFT = 0.3;

interface Working {
  /** Gute Schläge ohne einen schlechten dazwischen. */
  streak: number;
  /** Zeit bis zum richtigen Moment, als zuletzt nachgesehen wurde. */
  moment: number;
  breathAt: number;
  /** Fertig, das Abschrecken und das Ansehen kommen noch. */
  ending: { readonly since: number; readonly from: Vec2; readonly isFine: boolean; heard: number } | null;
  /** In diesem Rechenschritt fertig geworden. */
  isJustDone: boolean;
}

/** Wer schmiedet, und was man davon hört. Jeder in der Nähe hört es, auch beim Zuschauen. */
export function createSmithEars(game: Pick<GameHandle, "events" | "state">, playAt: PlayAt) {
  const working = new Map<PlayerId, Working>();
  const placeOf = (player: PlayerId) => game.state.players.find(({ id }) => id === player)?.position;
  const at = (player: PlayerId, name: SoundName, pitch = 1) => {
    const place = placeOf(player);
    if (place) playAt(name, { x: place.x, y: place.y - 1 }, { pitch });
  };
  const now = () => game.state.tick / TICKS_PER_SECOND;
  const begin = (player: PlayerId): Working => {
    const work: Working = { streak: 0, moment: Infinity, breathAt: now(), ending: null, isJustDone: false };
    working.set(player, work);
    return work;
  };

  const { events } = game;
  const stops = [
    events.on("workStarted", ({ player }) => begin(player)),
    events.on("workStruck", ({ player, result }) => {
      const work = working.get(player) ?? begin(player);
      work.moment = Infinity;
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
    events.on("workCooled", ({ player }) => at(player, "smith-back")),
    events.on("workFinished", ({ player, isFine }) => {
      const work = working.get(player) ?? begin(player);
      const from = placeOf(player);
      work.isJustDone = true;
      if (from) work.ending = { since: now(), from, isFine, heard: 0 };
    }),
    events.on("workStopped", ({ player }) => working.delete(player)),
  ];

  return {
    /** Bis zum Ende des Rechenschritts, in dem das Stück fertig wurde. */
    isAtWork: (player: PlayerId): boolean => {
      const work = working.get(player);
      return work !== undefined && (work.ending === null || work.isJustDone);
    },
    update(): void {
      const time = now();
      for (const [player, work] of working) {
        const own = game.state.players.find(({ id }) => id === player);
        const { ending } = work;
        work.isJustDone = false;
        if (!own || (ending && Math.hypot(own.position.x - ending.from.x, own.position.y - ending.from.y) > LEFT)) {
          working.delete(player);
          continue;
        }
        if (ending) {
          const since = time - ending.since;
          if (ending.heard === 0 && since >= QUENCH_AFTER) {
            ending.heard = 1;
            at(player, "smith-quench");
          }
          if (since < SHOWN_AFTER) continue;
          at(player, ending.isFine ? "smith-fine" : "smith-done");
          working.delete(player);
          continue;
        }
        const { handiwork } = own;
        // Nach dem Laden steht niemand mehr an der Esse.
        if (!handiwork) continue;
        if (handiwork.phase === "heating") {
          work.moment = Infinity;
          if (time < work.breathAt) continue;
          work.breathAt = time + BREATH_EVERY;
          at(player, "smith-breath");
          continue;
        }
        work.breathAt = time;
        const moment = handiwork.momentInSeconds ?? Infinity;
        if (moment <= SWELL && moment > 0 && work.moment > SWELL) at(player, "smith-swell");
        work.moment = moment;
      }
    },
    destroy: () => stops.forEach((stop) => stop()),
  };
}
