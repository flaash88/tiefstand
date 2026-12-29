import type { GameHandle } from "../../contracts";
import { allHold } from "../../core/conditions";
import { dangerOf } from "../heartbeat";
import type { LoweringTime } from "../lowering";
import type { Playing, Stage } from "../stage";
import type { Surroundings } from "../surroundings";
import { createConductor, isSilent, LAST_NOTE, placesFor, silenceFrom, type Moment } from "./conductor";
import type { MusicPlace, RenderedMusic } from "./fragments";

/** Leise genug, dass man sich fragt, ob da etwas war. Wind und Wellen bleiben daneben hörbar. */
export const LEVELS: Readonly<Record<MusicPlace, number>> = { radio: 0.4, wind: 0.3, veit: 0.17, land: 0.28, water: 0.2 };
/** Was so viele Felder entfernt ist, ist halb so laut. */
const HALF_AS_LOUD = 9;
const FULLY_ASIDE = 18;
/** Kommt etwas Wichtiges, geht die Musik schnell, aber nicht schlagartig. */
const GIVE_WAY = 1.2;
const PAUSED = 0.3;
/** So laut ist die Probe am Regler. */
const SAMPLE = 0.3;
const WHISTLER = "veit";
/** So lange muss die Luft bis zur Warnung noch reichen, damit ein Stück ausklingen kann. */
const BREATH = 10;
/** Kam der Rechner ins Stocken, zählt höchstens so viel Zeit. */
const LONGEST_STEP = 1;

export interface MusicPlayer {
  add(piece: RenderedMusic): void;
  update(seconds: number, around: Surroundings, lowering: LoweringTime, isOnAir: boolean): void;
  /** Hält still und wird leiser, solange das Spiel ruht. */
  rest(): void;
  /** Der Ton schläft. Was gerade klang, ist danach vorbei. */
  halt(): void;
  /** Am Regler: ein paar Töne, damit man hört, was man einstellt. */
  sample(): void;
}

export function createMusicPlayer(game: GameHandle, stage: Stage, random: () => number): MusicPlayer {
  const { tuning, map } = game.content;
  const pieces: RenderedMusic[] = [];
  const conductor = createConductor(random);
  let current: { readonly place: MusicPlace; readonly playing: Playing } | null = null;
  let probe: Playing | null = null;
  let isResting = false;
  let heardAt: readonly [gain: number, side: number] = [0, 0];

  const radios = map.objects.filter(({ kind }) => kind === "radio");
  const homes = map.objects.filter((object) => object.kind === "voice" && object.voice === WHISTLER);

  /** Abstand und Seite, bezogen auf die eigenen Ohren. */
  function hear(objects: typeof map.objects): { readonly distance: number; readonly side: number } {
    const own = game.state.players.find(({ id }) => id === game.localPlayer);
    const present = own ? objects.filter((object) => allHold(game.state, "when" in object ? object.when : undefined, null)) : [];
    const [nearest] = present
      .map(({ x, y }) => [x + 0.5 - (own?.position.x ?? 0), y - (own?.position.y ?? 0)] as const)
      .map(([dx, dy]) => ({ distance: Math.hypot(dx, dy), side: Math.max(-0.8, Math.min(0.8, dx / FULLY_ASIDE)) }))
      .toSorted((a, b) => a.distance - b.distance);
    return nearest ?? { distance: Infinity, side: 0 };
  }
  function placed(place: MusicPlace, around: Surroundings): readonly [gain: number, side: number] {
    if (place !== "radio" && place !== "veit") return [LEVELS[place], place === "wind" ? around.wavesSide * 0.5 : 0];
    const { distance, side } = hear(place === "radio" ? radios : homes);
    return [LEVELS[place] / (1 + (distance / HALF_AS_LOUD) ** 2), side];
  }

  return {
    add: (piece) => void pieces.push(piece),
    update(seconds, around, lowering, isOnAir) {
      isResting = false;
      // Wer weiterspielt, hat genug gehört.
      probe?.stop(GIVE_WAY);
      probe = null;
      const { state, localPlayer } = game;
      const own = state.players.find(({ id }) => id === localPlayer);
      if (!own) return;
      const moment: Moment = {
        minuteOfDay: state.clock.minuteOfDay,
        dayLengthSeconds: tuning.time.dayLengthSeconds,
        isOnAir,
        isLowering: lowering.share !== null,
        sinceLowering: lowering.since,
        isInDanger: Boolean(own.blackout) || dangerOf(own.airSeconds, tuning.air.warningSeconds) > 0,
        isTalking: state.dialogs.some(({ startedBy }) => startedBy === localPlayer),
      };
      if (current && isSilent(moment, LAST_NOTE)) {
        current.playing.stop(GIVE_WAY);
        current = null;
      }
      if (current) {
        heardAt = placed(current.place, around);
        current.playing.move(...heardAt);
      }
      // Veit pfeift erst, wenn man ihn kennt. Sonst fiele er sich beim ersten Treffen selbst ins Wort.
      const toVeit = state.progress.foundVoices.includes(WHISTLER) ? hear(homes).distance : Infinity;
      const hasBreath = own.airSeconds >= tuning.air.warningSeconds + BREATH;
      const places = !hasBreath ? [] : placesFor({ isSubmerged: around.isSubmerged, wind: around.wind, toRadio: hear(radios).distance, toVeit });
      const next = conductor.advance(Math.min(seconds, LONGEST_STEP), silenceFrom(moment), places, (place) =>
        pieces.flatMap(({ place: at, piece }) => (at === place && piece !== "title" ? [piece] : [])),
      );
      const music = next && pieces.find(({ place, piece }) => place === next.place && piece === next.piece);
      if (!next || !music) return;
      heardAt = placed(next.place, around);
      const [gain, side] = heardAt;
      const started = {
        place: next.place,
        playing: stage.music(music, {
          gain,
          side,
          onAir: next.place === "radio",
          muffled: next.place !== "water",
          ended: () => {
            if (current === started) current = null;
          },
        }),
      };
      current = started;
    },
    rest() {
      if (isResting) return;
      isResting = true;
      const [gain, side] = heardAt;
      current?.playing.move(gain * PAUSED, side);
    },
    halt() {
      for (const playing of [current?.playing, probe]) playing?.stop(0);
      [current, probe] = [null, null];
    },
    sample() {
      const music = pieces.find(({ place }) => place === "land") ?? pieces[0];
      if (!music) return;
      // Zwei Stücke auf einmal wären Durcheinander.
      current?.playing.stop(0.3);
      current = null;
      probe?.stop(0.1);
      probe = stage.music(music, { gain: SAMPLE });
    },
  };
}
