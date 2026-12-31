import type { GameHandle } from "../../contracts";
import { allHold } from "../../core/conditions";
import { isClockHeld } from "../../core/bossFate";
import { peacefulBosses } from "../../core/peaceful";
import type { World } from "../../core/world";
import { dangerOf } from "../heartbeat";
import type { LoweringTime } from "../lowering";
import { isMourning } from "../mourning";
import type { Playing, Stage } from "../stage";
import type { Surroundings } from "../surroundings";
import { BOSS_LEVELS, BOSS_PHRASE_SECONDS, createBossMusic, cueOf, PHRASES, type RenderedBossMusic } from "./boss";
import { createConductor, isSilent, LAST_NOTE, placesFor, silenceFrom, type Moment } from "./conductor";
import { createDayPlan, distanceTo, isAtHome, OUT_OF_EARSHOT, shareAt, type Hour } from "./dayPlan";
import { LAND, type MusicPlace, type RenderedMusic } from "./fragments";
import type { DayPiece, RenderedPiece } from "./pieces";
import { createRhythm, type RenderedRhythm, type Threat } from "./rhythm";

/** Leise genug, dass man sich fragt, ob da etwas war. Wind und Wellen bleiben daneben hörbar. */
export const LEVELS: Readonly<Record<MusicPlace, number>> = { radio: 0.4, wind: 0.3, veit: 0.17, land: 0.28, water: 0.2 };
/** Ein ganzes Stück ist dichter als ein Bruchstück, darum steht es tiefer. */
export const PIECE_LEVEL = 0.36;
/** So viel bleibt davon, solange jemand mit einem spricht. */
const WHILE_TALKING = 0.4;
/** Wer den Hafen verlässt, dem geht es langsam verloren. */
const LEFT_BEHIND = 5;
/** So lange liegt zwischen einem Bruchstück und einem ganzen Stück mindestens Stille, davor und danach. */
const BEFORE_PIECE = 25;
const AFTER_PIECE = 90;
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
/** So nah muss man einem Boss im Meer kommen, damit man seine Töne hört, in Feldern. Und so lange bleibt es danach still um ihn, in Sekunden. */
const GREETS_WITHIN = 16;
const GREETS_AGAIN = 300;
/** Weit weg von der Stunde, die dem Funk gehört. */
const NOON = 12 * 60;
const NO_THREAT: Threat = { isThreatened: false, isUrgent: false };

export interface MusicPlayer {
  add(piece: RenderedMusic): void;
  addRhythm(rhythm: RenderedRhythm): void;
  addBoss(piece: RenderedBossMusic): void;
  addPiece(piece: RenderedPiece): void;
  /** Dieses Stück wird bald gebraucht und fehlt noch. */
  wants(): DayPiece | null;
  update(seconds: number, around: Surroundings, lowering: LoweringTime, isOnAir: boolean, threat?: Threat): void;
  /** Hält still und wird leiser, solange das Spiel ruht. */
  rest(): void;
  /** Der Ton schläft, oder die Musik ist aus. Was gerade klang, ist danach vorbei, auf Wunsch in so vielen Sekunden. */
  halt(seconds?: number): void;
  /** Am Regler: ein paar Töne, damit man hört, was man einstellt. */
  sample(): void;
}

export function createMusicPlayer(game: GameHandle, stage: Pick<Stage, "music" | "now">, random: () => number): MusicPlayer {
  const { tuning, map } = game.content;
  const pieces: RenderedMusic[] = [];
  const conductor = createConductor(random);
  const rhythm = createRhythm(stage);
  const boss = createBossMusic(stage);
  /** Die Begrüßung im Meer: wie lange sie noch klingt und seit wann sie her ist. */
  let greeting: { readonly playing: Playing; left: number } | null = null;
  let greetedSince = Infinity;
  /** `beat`: eine Eins des Stücks, nach der Uhr der Bühne. Nur an Land hat es einen Takt, zu dem der Rhythmus passt. */
  let current: { readonly place: MusicPlace; readonly playing: Playing; readonly beat: number | null } | null = null;
  /** Das Stück zur Tageszeit. Es liegt nur so lange bereit, bis es erklungen ist. */
  const plan = createDayPlan(random);
  const ready = new Map<DayPiece, RenderedPiece>();
  let daily: Playing | null = null;
  let dailyGain = 0;
  const harbours = map.objects.filter((object) => object.kind === "harbor");
  const hourOf = (): Hour => ({ ...game.state.clock, dayLengthSeconds: tuning.time.dayLengthSeconds });
  const dismiss = (seconds: number) => {
    daily?.stop(seconds);
    daily = null;
  };
  let probe: Playing | null = null;
  let isResting = false;
  let heardAt: readonly [gain: number, side: number] = [0, 0];

  const farewell = (seconds: number) => {
    greeting?.playing.stop(seconds);
    greeting = null;
  };
  const isNearPeacefulBoss = ({ x, y }: { readonly x: number; readonly y: number }) =>
    peacefulBosses(game.content, game.state, game.world as World).some(({ position }) => Math.hypot(position.x - x, position.y - y) < GREETS_WITHIN);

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
    addBoss: boss.add,
    addPiece: (piece) => void ready.set(piece.piece, piece),
    wants() {
      const own = game.state.players.find(({ id }) => id === game.localPlayer);
      const piece = own && distanceTo(harbours, own.position) < OUT_OF_EARSHOT ? plan.wants(hourOf()) : null;
      return piece && !ready.has(piece) ? piece : null;
    },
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
        isAsleep: Boolean(own.sleep),
      };
      const cue = cueOf(game.content, state, localPlayer);
      // Wer allein kämpft, dem steht die Uhr still. Stünde sie auf kurz vor 19 Uhr, bliebe sonst der ganze Kampf stumm.
      const mayPlay = !isSilent(isClockHeld(state) ? { ...moment, minuteOfDay: NOON } : moment, LAST_NOTE);
      boss.update(cue, mayPlay);
      rhythm.update(Math.min(seconds, LONGEST_STEP), cue.isHere ? NO_THREAT : threat, !cue.isHere && mayPlay, current?.beat ?? null);
      greetedSince += seconds;
      if (greeting && (greeting.left -= seconds) <= 0) greeting = null;
      if (greeting && (!mayPlay || !around.isSubmerged || threat.isThreatened)) farewell(GIVE_WAY);
      // Zum Rhythmus passt nur, was denselben Takt hat. Alles andere macht ihm Platz.
      if (current && (isSilent(moment, LAST_NOTE) || cue.isHere || (rhythm.isPlaying && current.beat === null))) {
        current.playing.stop(GIVE_WAY);
        current = null;
      }
      if (current) {
        heardAt = placed(current.place, around);
        current.playing.move(...heardAt);
      }
      const distance = distanceTo(harbours, own.position);
      if (daily && distance > OUT_OF_EARSHOT) dismiss(LEFT_BEHIND);
      // Ein Gespräch beendet es nicht, es tritt nur zurück. Sonst hörte man es morgens im Hafen nie zu Ende.
      if (daily && (isSilent({ ...moment, isTalking: false }, LAST_NOTE) || cue.isHere || rhythm.isPlaying)) dismiss(GIVE_WAY);
      if (daily) {
        dailyGain = PIECE_LEVEL * shareAt(distance) * (moment.isTalking ? WHILE_TALKING : 1);
        daily.move(dailyGain, 0);
      }
      // Veit pfeift erst, wenn man ihn kennt. Sonst fiele er sich beim ersten Treffen selbst ins Wort.
      const toVeit = state.progress.foundVoices.includes(WHISTLER) ? hear(homes).distance : Infinity;
      const hasBreath = own.airSeconds >= tuning.air.warningSeconds + BREATH;
      if (!greeting && !current && !daily && hasBreath && around.isSubmerged && !isSilent(moment) && !threat.isThreatened && greetedSince > GREETS_AGAIN && isNearPeacefulBoss(own.position)) {
        const playing = boss.greet(BOSS_LEVELS.water);
        if (playing) {
          greeting = { playing, left: PHRASES.water.length * BOSS_PHRASE_SECONDS };
          greetedSince = 0;
        }
      }
      const isTaken = cue.isHere || greeting !== null || isMourning(game.content, state);
      const silence = Math.max(silenceFrom(moment), isTaken || threat.isThreatened || rhythm.isPlaying ? AFTER_FIGHT : 0);
      if (!daily && isAtHome(distance) && !around.isSubmerged) {
        const name = plan.advance(Math.min(seconds, LONGEST_STEP), current ? BEFORE_PIECE : silence, hourOf(), (piece) => ready.has(piece));
        const piece = name && ready.get(name);
        if (piece) {
          ready.delete(piece.piece);
          dailyGain = PIECE_LEVEL * shareAt(distance);
          const started = stage.music(piece, {
            gain: dailyGain,
            muffled: true,
            ended: () => {
              if (daily === started) daily = null;
            },
          });
          daily = started;
        }
      }
      // Ist gleich ein ganzes Stück an der Reihe, kommt kein Bruchstück mehr dazwischen.
      const isExpected = isAtHome(distance) && ready.size > 0 && plan.wants(hourOf(), BEFORE_PIECE) !== null;
      const places = !hasBreath ? [] : placesFor({ isSubmerged: around.isSubmerged, wind: around.wind, toRadio: hear(radios).distance, toVeit });
      const next = conductor.advance(Math.min(seconds, LONGEST_STEP), Math.max(silence, daily ? AFTER_PIECE : isExpected ? BEFORE_PIECE : 0), places, (place) =>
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
      boss.stop(PAUSE_FADE);
      farewell(PAUSE_FADE);
      const [gain, side] = heardAt;
      current?.playing.move(gain * PAUSED, side);
      daily?.move(dailyGain * PAUSED, 0);
    },
    halt(seconds = 0) {
      rhythm.stop(seconds);
      boss.stop(seconds);
      farewell(seconds);
      dismiss(seconds);
      for (const playing of [current?.playing, probe]) playing?.stop(seconds);
      [current, probe] = [null, null];
    },
    sample() {
      const music = pieces.find(({ place }) => place === "land") ?? pieces[0];
      if (!music) return;
      // Zwei Stücke auf einmal wären Durcheinander.
      current?.playing.stop(0.3);
      current = null;
      dismiss(0.3);
      probe?.stop(0.1);
      probe = stage.music(music, { gain: SAMPLE });
    },
  };
}
