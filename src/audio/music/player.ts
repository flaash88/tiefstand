import type { GameHandle, PlayerState } from "../../contracts";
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
import { LAND, type MusicPlace, type RenderedMusic } from "./fragments";
import type { PieceId, RenderedPiece } from "./pieces";
import { createRhythm, type RenderedRhythm, type Threat } from "./rhythm";
import { AFTER_PIECE, BEFORE_PIECE, createWholes, GIVE_WAY } from "./wholes";

/** Leise genug, dass man sich fragt, ob da etwas war. Wind und Wellen bleiben daneben hörbar. */
export const LEVELS: Readonly<Record<MusicPlace, number>> = { radio: 0.4, wind: 0.3, veit: 0.17, land: 0.28, water: 0.2 };
/** Was so viele Felder entfernt ist, ist halb so laut. */
const HALF_AS_LOUD = 9;
const FULLY_ASIDE = 18;
const PAUSED = 0.3;
/** In der Pause hört der Rhythmus auf. Danach setzt er neu ein, wenn dann noch jemand da ist. */
const PAUSE_FADE = 0.6;
/** So lange bleibt es nach einem Kampf mindestens still. */
const AFTER_FIGHT = 18;
/** So lange klingt ein ganzes Stück am Regler in voller Lautstärke, in Sekunden. Danach tritt es in der Pause wieder zurück. */
const PRESENTS = 5;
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
  wants(): PieceId | null;
  update(seconds: number, around: Surroundings, lowering: LoweringTime, isOnAir: boolean, threat?: Threat): void;
  /** Hält still und wird leiser, solange das Spiel ruht. */
  rest(): void;
  /** Der Ton schläft, oder die Musik ist aus. Was gerade klang, ist danach vorbei, auf Wunsch in so vielen Sekunden. */
  halt(seconds?: number): void;
  /** Am Regler: ein paar Töne, damit man hört, was man einstellt. Klingt gerade ein ganzes Stück, ist es selbst die Probe. */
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
  const wholes = createWholes(stage, map.objects.filter((object) => object.kind === "harbor"), map.startSurfaceY, random);
  const whereIs = ({ position }: PlayerState) => ({ position, hour: { ...game.state.clock, dayLengthSeconds: tuning.time.dayLengthSeconds } });
  let probe: Playing | null = null;
  let isResting = false;
  /** Nach der Uhr der Bühne. `null`: Am Regler dreht gerade niemand. */
  let presentsUntil: number | null = null;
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

  const readyAt = (place: MusicPlace) => pieces.flatMap(({ place: at, piece }) => (at === place && piece !== "title" ? [piece] : []));

  return {
    add: (piece) => void pieces.push(piece),
    addRhythm: rhythm.add,
    addBoss: boss.add,
    addPiece: wholes.add,
    wants() {
      const own = game.state.players.find(({ id }) => id === game.localPlayer);
      return own ? wholes.wants(whereIs(own)) : null;
    },
    update(seconds, around, lowering, isOnAir, threat = NO_THREAT) {
      isResting = false;
      presentsUntil = null;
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
      // Veit pfeift erst, wenn man ihn kennt. Sonst fiele er sich beim ersten Treffen selbst ins Wort.
      const toVeit = state.progress.foundVoices.includes(WHISTLER) ? hear(homes).distance : Infinity;
      const hasBreath = own.airSeconds >= tuning.air.warningSeconds + BREATH;
      if (!greeting && !current && !wholes.isPlaying && hasBreath && around.isSubmerged && !isSilent(moment) && !threat.isThreatened && greetedSince > GREETS_AGAIN && isNearPeacefulBoss(own.position)) {
        const playing = boss.greet(BOSS_LEVELS.water);
        if (playing) {
          greeting = { playing, left: PHRASES.water.length * BOSS_PHRASE_SECONDS };
          greetedSince = 0;
        }
      }
      const isTaken = cue.isHere || greeting !== null || isMourning(game.content, state);
      const silence = Math.max(silenceFrom(moment), isTaken || threat.isThreatened || rhythm.isPlaying ? AFTER_FIGHT : 0);
      const hereabouts = placesFor({ isSubmerged: around.isSubmerged, wind: around.wind, toRadio: hear(radios).distance, toVeit });
      const places = hasBreath ? hereabouts : [];
      // Der Vortritt hängt nicht an der Luft. Sonst schöben Bruchstück und Stück einander bei jedem Tauchgang wieder hinaus.
      const isFragmentDue = conductor.isDue(hereabouts, readyAt);
      wholes.update(Math.min(seconds, LONGEST_STEP), {
        ...whereIs(own),
        isSubmerged: around.isSubmerged,
        hasBreath: hasBreath || !around.isSubmerged,
        silence: current ? BEFORE_PIECE : silence,
        isFragmentDue,
        isTalking: moment.isTalking,
        isUnwelcome: isSilent({ ...moment, isTalking: false }, LAST_NOTE) || cue.isHere || rhythm.isPlaying,
      });
      const room = wholes.isPlaying ? AFTER_PIECE : wholes.isExpected({ ...whereIs(own), isFragmentDue }) ? BEFORE_PIECE : 0;
      const next = conductor.advance(Math.min(seconds, LONGEST_STEP), Math.max(silence, room), places, readyAt);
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
      if (isResting) {
        if (presentsUntil === null || stage.now() < presentsUntil) return;
        presentsUntil = null;
        wholes.soften(PAUSED);
        return;
      }
      isResting = true;
      presentsUntil = null;
      rhythm.stop(PAUSE_FADE);
      boss.stop(PAUSE_FADE);
      farewell(PAUSE_FADE);
      const [gain, side] = heardAt;
      current?.playing.move(gain * PAUSED, side);
      wholes.soften(PAUSED);
    },
    halt(seconds = 0) {
      rhythm.stop(seconds);
      boss.stop(seconds);
      farewell(seconds);
      wholes.stop(seconds);
      for (const playing of [current?.playing, probe]) playing?.stop(seconds);
      [current, probe] = [null, null];
    },
    sample() {
      if (wholes.present()) {
        presentsUntil = stage.now() + PRESENTS;
        return;
      }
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
