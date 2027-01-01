import type { BlowResult, GameContent, GameEventMap, HandiworkState, ItemId, PlacedState, PlayerId, PlayerLook, PlayerState, SmithView, StationState } from "../contracts";
import { jobOf } from "../core/craftable";
import { anvilOf } from "../core/handiwork";

const CLOSE = 0.01;
/** So lange dauert der Schritt zurück an ihren Platz, in Sekunden. */
const STEP_BACK = 0.25;
/** So weit ist sie danach noch von ihrem Platz weg. Gemalt steht sie zwischen Amboss, Feuer und Eimer, im Kern immer am selben Fleck. */
export const stepBack = (offset: number, since: number) => (since >= STEP_BACK ? 0 : offset * (1 - since / STEP_BACK));

export const SMITH_EVENTS = ["workStarted", "workStruck", "workHeated", "workCooled", "workFinished", "workStopped"] as const;
type SmithEvent = (typeof SMITH_EVENTS)[number];

/** Nach dem letzten Schlag steht im Zustand nichts mehr davon. */
interface Ending {
  readonly isFine: boolean;
  readonly x: number;
}
interface Track {
  readonly struckAt: number[];
  readonly phases: number[];
  /** `null`: Sie ist noch auf dem Weg, oder der Stand ist eben geladen. */
  phaseSince: number | null;
  /** Was im Zustand zuletzt zu sehen war. */
  seen: Pick<HandiworkState, "heat" | "blows" | "blowsNeeded"> & { readonly item: ItemId; readonly station: StationState; readonly x: number } | null;
  ending: Ending | null;
}

export interface Smith {
  readonly view: SmithView;
  readonly station: StationState;
}

/** Merkt sich je Figur, was an der Esse wann geschah. Im Zustand steht nur, wie es gerade ist. Zeiten in Sekunden der Simulation. */
export function createSmithing(content: GameContent) {
  const tracks = new Map<PlayerId, Track>();
  const begin = (id: PlayerId): Track => {
    const track: Track = { struckAt: [], phases: [], phaseSince: null, seen: null, ending: null };
    tracks.set(id, track);
    return track;
  };
  const turn = (track: Track, seconds: number) => {
    if (track.phaseSince !== null) track.phases.push(seconds - track.phaseSince);
    track.phaseSince = seconds;
  };

  function working(player: PlayerState, handiwork: HandiworkState, placed: readonly PlacedState[], seconds: number, look: PlayerLook): Smith | null {
    const track = tracks.get(player.id) ?? begin(player.id);
    const station = placed.find((thing): thing is StationState => thing.id === handiwork.placed && thing.kind === "station");
    const item = jobOf(content, handiwork.work)?.item;
    const tuning = content.tuning.handiwork?.[handiwork.kind];
    // Steht sie woanders, passen die Bilder nicht: Dann ginge sie durch die Wand neben der Esse.
    const isThere = station && Math.abs(player.position.x - anvilOf(station)) <= CLOSE;
    if (!isThere || item === undefined || !tuning) return null;
    track.phaseSince ??= seconds;
    const { heat, blows, blowsNeeded, phase, momentInSeconds } = handiwork;
    track.seen = { heat, blows, blowsNeeded, item, station, x: player.position.x };
    return { station, view: { ...viewOf(track, track.seen, seconds, look), step: phase, sincePhase: seconds - track.phaseSince, momentInSeconds, tuning } };
  }

  return {
    /** `seconds`: Zeit im Zustand, wenn das Ereignis ankommt. */
    hear<K extends SmithEvent>(name: K, payload: GameEventMap[K], seconds: number): void {
      const id = payload.player;
      if (name === "workStarted") return void begin(id);
      if (name === "workStopped") return void tracks.delete(id);
      const track = tracks.get(id);
      if (!track) return;
      if (name === "workHeated" || name === "workCooled") return turn(track, seconds);
      if (name === "workStruck") {
        track.struckAt.push(seconds);
        const { result } = payload as { readonly result: BlowResult };
        if (track.seen) track.seen = { ...track.seen, blows: [...track.seen.blows, result] };
        return;
      }
      turn(track, seconds);
      track.ending = track.seen && { isFine: (payload as GameEventMap["workFinished"]).isFine, x: track.seen.x };
    },

    /** Was an der Esse zu sehen ist. `null`: Die Figur sieht aus wie sonst. */
    of(player: PlayerState, placed: readonly PlacedState[], seconds: number, look: PlayerLook): Smith | null {
      if (player.handiwork) return working(player, player.handiwork, placed, seconds, look);
      const track = tracks.get(player.id);
      if (!track) return null;
      const { seen, ending } = track;
      const isStill = ending && player.position.x === ending.x && player.pose === "idle" && !player.fighter?.action && !player.control.mining && !player.control.building && !player.talk && player.presence === "here";
      if (!seen || !isStill || !placed.some(({ id }) => id === seen.station.id)) {
        tracks.delete(player.id);
        return null;
      }
      return { station: seen.station, view: { ...viewOf(track, seen, seconds, look), step: "done", isFine: ending.isFine } };
    },

    /** Alles ist gezeigt. */
    end: (id: PlayerId) => void tracks.delete(id),
  };
}

const viewOf = ({ struckAt, phases }: Track, { item, station, heat, blows, blowsNeeded }: NonNullable<Track["seen"]>, seconds: number, look: PlayerLook) => ({
  look,
  item,
  level: station.level,
  seconds,
  sinceBlows: struckAt.map((at) => seconds - at),
  phases: [...phases],
  heat,
  blows,
  blowsNeeded,
});
