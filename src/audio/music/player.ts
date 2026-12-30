import type { GameHandle } from "../../contracts";
import { allHold } from "../../core/conditions";
import { dangerOf } from "../heartbeat";
import type { LoweringTime } from "../lowering";
import type { Playing, Stage } from "../stage";
import type { Surroundings } from "../surroundings";
import { createConductor, isSilent, LAST_NOTE, placesFor, silenceFrom, type Moment } from "./conductor";
import { LAND, type MusicPlace, type RenderedMusic } from "./fragments";
import { createRhythm, type RenderedRhythm, type Threat } from "./rhythm";

/** Leise genug, dass man sich fragt, ob da etwas war. Wind und Wellen bleiben daneben hörbar. */
export const LEVELS: Readonly<Record<MusicPlace, number>> = { radio: 0.4, wind: 0.3, veit: 0.17, land: 0.28, water: 0.2 };
/** Was so viele Felder entfernt ist, ist halb so laut. */
const HALF_AS_LOUD = 9;
const FULLY_ASIDE = 18;
/** Kommt etwas Wichtiges, geht die Musik schnell, aber nicht schlagartig. */
const GIVE_WAY = 1.2;
const PAUSED = 0.3;
/** In der Pause hört der Rhythmus auf. Danach setzt er neu ein, wenn dann noch jemand da ist. */
const PAUSE_FADE = 0.6;
/** So lange bleibt es nach einem Kampf mindestens still. */
const AFTER_FIGHT = 18;
/** So laut ist die Probe am Regler. */
const SAMPLE = 0.3;
const WHISTLER = "veit";
/** So lange muss die Luft bis zur Warnung noch reichen, damit ein Stück ausklingen kann. */
const BREATH = 10;
/** Kam der Rechner ins Stocken, zählt höchstens so viel Zeit. */
const LONGEST_STEP = 1;
const NO_THREAT: Threat = { isThreatened: false, isUrgent: false };

export interface MusicPlayer {
  add(piece: RenderedMusic): void;
  addRhythm(rhythm: RenderedRhythm): void;
  update(seconds: number, around: Surroundings, lowering: LoweringTime, isOnAir: boolean, threat?: Threat): void;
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
  const rhythm = createRhythm(stage);
  /** `beat`: eine Eins des Stücks, nach der Uhr der Bühne. Nur an Land hat es einen Takt, zu dem der Rhythmus passt. */
  let current: { readonly place: MusicPlace; readonly playing: Playing; readonly beat: number | null } | null = null;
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
    addRhythm: rhythm.add,
    update(seconds, around, lowering, isOnAir, threat = NO_THREAT) {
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
      rhythm.update(Math.min(seconds, LONGEST_STEP), threat, !isSilent(moment, LAST_NOTE), current?.beat ?? null);
      // Zum Rhythmus passt nur, was denselben Takt hat. Alles andere macht ihm Platz.
      if (current && (isSilent(moment, LAST_NOTE) || (rhythm.isPlaying && current.beat === null))) {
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
      const next = conductor.advance(Math.min(seconds, LONGEST_STEP), Math.max(silenceFrom(moment), threat.isThreatened || rhythm.isPlaying ? AFTER_FIGHT : 0), places, (place) =>
        pieces.flatMap(({ place: at, piece }) => (at === place && piece !== "title" ? [piece] : [])),
      );
      const music = next && pieces.find(({ place, piece }) => place === next.place && piece === next.piece);
      if (!next || !music) return;
      heardAt = placed(next.place, around);
      const [gain, side] = heardAt;
      const started = {
        place: next.place,
        beat: next.place === "land" ? stage.now() + LAND.lead : null,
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
      rhythm.stop(PAUSE_FADE);
      const [gain, side] = heardAt;
      current?.playing.move(gain * PAUSED, side);
    },
    halt() {
      rhythm.stop(0);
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
