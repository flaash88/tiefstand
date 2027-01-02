import { TICKS_PER_SECOND, type PlayerId, type PlayerState, type RadioMessageId } from "../contracts";
import type { MountAudio, SoundControls } from "../contracts/modules";
import { bossObjects, findBoss } from "../core/bossState";
import { watchPresence } from "../engine/presence";
import { createAmbience, type Spot } from "./ambience";
import { createBenchEars } from "./benches";
import { createBossEars } from "./bossFight";
import { BRITTLE, crumbleAfter } from "./crumble";
import { createFight, weaknessOf } from "./fight";
import { beatsAt, dangerOf } from "./heartbeat";
import { RATE, type Loops, type Rendered } from "./library";
import { backgroundOf, cuesBetween, isDay, mixAt, type LoweringTime } from "./lowering";
import { createBasinEars } from "./basin";
import { chestSound, createHomeEars, materialOfPlaced, setSound } from "./home";
import { createLootEars } from "./loot";
import { createMotion, groundOf, hasWetFeet, type Motion } from "./motion";
import type { RenderedMusic } from "./music/fragments";
import type { RenderedBossMusic } from "./music/boss";
import type { DayPiece } from "./music/pieces";
import { createMusicPlayer, type MusicPlayer } from "./music/player";
import type { RenderedRhythm, Threat } from "./music/rhythm";
import { isMourning } from "./mourning";
import { createOpening, createOpeningDesk, MELODY, type Opening, type OpeningPlayer } from "./opening";
import { OPENING_RECIPES, type OpeningSound } from "./openingSounds";
import { materialOf, type SoundName } from "./sounds";
import { createSmithEars } from "./smith";
import { createSpoilEars } from "./spoils";
import { createStage, type Placement, type Sounding, type Stage } from "./stage";
import { listen, type Surroundings } from "./surroundings";
import { createRandom, type Samples } from "./synth";
import { CHANNELS, createVolumes } from "./volume";

export { mountTitleMusic } from "./title";

/** Höhe der Ohren als Anteil der Körpergröße. Dort geht unter Wasser auch die Luft aus. */
const EAR = 0.65;
/** So oft hört sich das Spiel um, in Millisekunden. Öfter merkt niemand. */
const LISTEN_EVERY_MS = 100;
/** Was so viele Felder entfernt ist, ist halb so laut. */
const HALF_AS_LOUD = 7;
/** Ab hier ist es ganz auf einer Seite. */
const FULLY_ASIDE = 18;
/** In der Pause rauscht die Welt leise weiter. So hört man am Regler gleich, was man einstellt. */
const PAUSED = 0.3;
/** Wem schwarz vor Augen wird, dem geht auch die Welt weg. */
const FAINT = 0.35;
/** Wer an der Oberfläche treibt, wippt über die Grenze. Dann platscht es nicht jedes Mal. */
const SPLASH_GAP_MS = 600;
const FASTEST_DIVE = 11;
/** Zieht das Meer ab, sackt eine treibende Figur nach. Erst ab diesem Tempo fällt sie wirklich hinein. */
const REAL_FALL = 5;
/** Sinkt der Pegel an jemandem vorbei, tropft es nur ab. */
const RUNS_DRY = 0.4;
/** Wer aus dem Wasser kommt, hat noch so viele nasse Schritte. */
const WET_STEPS = 7;
/** Schnell nacheinander Gefundenes klettert die Tonleiter hinauf, in Halbtönen. */
const SCALE = [0, 2, 4, 7, 9, 12];
const STREAK_MS = 1600;
/** Der erste Schlag ist nur zu ahnen, die letzten hört man in den Ohren. */
const QUIET_HEART = 0.4;
/** Wer an der Oberfläche strampelt, taucht dabei immer wieder kurz ein. So oft hört man es höchstens, das Ein- und das Auftauchen für sich. */
const DIVE_GAP_MS = 1500;
/** So lange hält man nach dem Eintauchen den Atem an. */
const HOLD_BREATH_MS = 1200;
/** Mehrere Funde auf einmal kommen kurz nacheinander, in Sekunden. */
const ARPEGGIO = 0.06;
const AT_ONCE_MS = 20;
/** So viele Sekunden vor ihrem ersten Ton wird die Titelmelodie der Eröffnung gerechnet. Früher hat das Laden der Welt Vorrang. */
const MELODY_LEAD = 22;
/** Alle so viele Sekunden atmet man unter Wasser aus, mindestens und höchstens. Mit knapper Luft öfter. */
const BREATHS = [2.6, 4.4] as const;
/** So nah am Steg hört man den Hafen, in Feldern. */
const HARBOR_NEARBY = 14;
/** So nah an seinem Platz wird die Musik eines Bosses gerechnet, in Feldern. Bis man bei ihm ist, liegt sie bereit. */
const BOSS_PREPARED_WITHIN = 90;
/** So viele Felder rechts vom linken Rand des Hafens steht der Mast. */
const MAST = 1.5;
/** Nach einer Ohnmacht ist es erst kurz still. */
const WAKE_DELAY = 0.35;
const FADE_OUT_MS = 180;
/** Erst danach darf ein Klang los. `keydown` und `pointerup` zählen in jedem Browser. */
const GESTURES = ["pointerdown", "pointerup", "keydown"] as const;
/** Der Regler meldet beim Ziehen jeden Schritt, zu hören sind einzelne Proben. */
const SAMPLE_GAP_MS = 140;
/** Mit dem Schalter ist die Musik fast sofort weg, aber ohne Knacks. */
const SWITCH_FADE = 0.25;

interface Feet {
  readonly motion: Motion;
  wetSteps: number;
  isWet: boolean;
  splashedAt: number;
}

export const mountAudio: MountAudio = (game) => {
  const { tuning } = game.content;
  const volumes = createVolumes(() => window.localStorage);
  const random = createRandom(11);
  const listeners = new AbortController();
  const { signal } = listeners;

  let context: AudioContext | null = null;
  let stage: Stage | null = null;
  let loops: Loops | null = null;
  const takes = new Map<SoundName, Samples[][]>();
  let music: MusicPlayer | null = null;
  /** Fertige Musik, solange der Browser noch keinen Ton erlaubt. */
  const waitingMusic: RenderedMusic[] = [];
  const waitingRhythm: RenderedRhythm[] = [];
  const waitingBoss: RenderedBossMusic[] = [];
  /** Rechnet die Musik des Bosses, sobald man in seine Nähe kommt. */
  let bossRenderer: Worker | null = null;
  /** Rechnet gerade das Stück einer Tageszeit. */
  let dailyRenderer: { readonly piece: DayPiece; readonly worker: Worker } | null = null;
  /** Bis dahin steht ein Angriff bevor, der einen selbst meint. */
  let radioNoise: number | null = null;
  let around: Surroundings | null = null;
  let listenedAt = -Infinity;
  let sampledAt = -Infinity;
  const ambience = createAmbience(random);
  let nextBreath = 0;
  /** Der Rechenschritt, in dem zuletzt mürber Kalk brach. */
  let crumbledAt = -Infinity;
  let isUnder: boolean | null = null;
  const dippedAt = { press: -Infinity, relief: -Infinity };
  let streak = 0;
  let foundAt = -Infinity;
  let foundAtOnce = 0;
  let heartbeats = 0;
  let lastAir = Infinity;
  let hasGasped = false;
  let sleep = 0;
  let speaking: RadioMessageId | undefined;
  let nextBehind = 0;
  /** Rechenschritt, in dem das Meer zur Ruhe kam. Wer in der Stille danach lädt, wartet noch auf ihren Funkspruch und findet sie so wieder. */
  let settledAt = Math.max(
    -Infinity,
    ...game.state.progress.pendingMessages.flatMap(({ message, atTick }) => {
      const spoken = game.content.texts.messages.find(({ id }) => id === message);
      return spoken?.start?.on?.on === "waterLoweringFinished" ? [atTick - (spoken.delaySeconds ?? 0) * TICKS_PER_SECOND] : [];
    }),
  );
  let heardLowering: LoweringTime | null = null;
  let opening: Opening | null = null;
  let openingSeconds = 0;
  let desk: OpeningPlayer | null = null;
  let melodist: Worker | null = null;
  let melody: RenderedMusic | null = null;

  const feet = new Map<PlayerId, Feet>();
  const feetOf = (id: PlayerId) => {
    const known = feet.get(id) ?? { motion: createMotion(tuning.player.width / 2), wetSteps: 0, isWet: false, splashedAt: -Infinity };
    feet.set(id, known);
    return known;
  };
  const playerOf = (id: PlayerId) => game.state.players.find((player) => player.id === id);
  const earOf = ({ position }: PlayerState) => ({ x: position.x, y: position.y - tuning.player.height * EAR });

  /** Was geschieht, während der Ton schläft, wird nicht nachgeholt. Und hinter der Eröffnung läuft das Spiel noch stumm an. */
  const play = (name: SoundName, placement?: Placement): Sounding | null => (context?.state === "running" && !opening ? (stage?.play(name, placement) ?? null) : null);
  /** Klang an einer Stelle der Welt, so wie ihn die eigene Figur hört. */
  const playAt = (name: SoundName, at: { readonly x: number; readonly y: number }, { gain = 1, atLeast = 0, ...placement }: Placement & { readonly atLeast?: number } = {}): Sounding | null => {
    const own = playerOf(game.localPlayer);
    if (!own) return null;
    const ear = earOf(own);
    const [dx, dy] = [at.x - ear.x, at.y - ear.y];
    const distance = Math.max(0, Math.hypot(dx, dy) - tuning.player.reach);
    return play(name, { ...placement, gain: Math.max(atLeast, gain / (1 + (distance / HALF_AS_LOUD) ** 2)), side: dx / FULLY_ASIDE });
  };

  let isPresent = watchPresence(window, (present) => {
    isPresent = present;
    wake();
  });

  /** Es braucht beides: die Erlaubnis des Browsers und die fertigen Klänge. */
  function build(): void {
    if (!context || !loops || stage) return;
    stage = createStage(context, loops, takes);
    music = createMusicPlayer(game, stage, createRandom(13));
    for (const piece of waitingMusic.splice(0)) music.add(piece);
    for (const rhythm of waitingRhythm.splice(0)) music.addRhythm(rhythm);
    for (const piece of waitingBoss.splice(0)) music.addBoss(piece);
    wake();
  }
  const renderer = new Worker(new URL("./render.worker.ts", import.meta.url), { type: "module" });
  renderer.addEventListener("message", ({ data }: MessageEvent<Rendered>) => {
    if (data.kind === "take") {
      const parts = takes.get(data.name) ?? [];
      parts[data.part] = [...(parts[data.part] ?? []), data.samples];
      takes.set(data.name, parts);
      return;
    }
    if (data.kind === "music") {
      if (music) music.add(data.music);
      else waitingMusic.push(data.music);
      return;
    }
    if (data.kind === "rhythm") {
      if (music) music.addRhythm(data.rhythm);
      else waitingRhythm.push(data.rhythm);
      return;
    }
    if (data.kind === "boss" || data.kind === "piece") return;
    ({ loops } = data);
    build();
  });
  const prepareBoss = () => {
    const own = playerOf(game.localPlayer);
    if (bossRenderer || !own || !loops) return;
    const isNear = bossObjects(game.content).some(({ id, x, y }) => findBoss(game.state, id)?.mode !== "settled" && Math.hypot(x - own.position.x, y - own.position.y) < BOSS_PREPARED_WITHIN);
    if (!isNear) return;
    bossRenderer = new Worker(new URL("./render.worker.ts", import.meta.url), { type: "module", name: "boss" });
    bossRenderer.addEventListener("message", ({ data }: MessageEvent<Rendered>) => {
      if (data.kind !== "boss") return;
      if (music) music.addBoss(data.boss);
      else waitingBoss.push(data.boss);
    });
  };

  const prepareDaily = () => {
    const piece = music?.wants();
    if (!piece || dailyRenderer?.piece === piece) return;
    dailyRenderer?.worker.terminate();
    const worker = new Worker(new URL("./render.worker.ts", import.meta.url), { type: "module", name: piece });
    dailyRenderer = { piece, worker };
    worker.addEventListener("message", ({ data }: MessageEvent<Rendered>) => {
      if (data.kind !== "piece") return;
      music?.addPiece(data.piece);
      dailyRenderer = null;
    });
  };

  /** Ton gibt es nur, solange jemand am Spiel sitzt und ihn hören will. Er klingt kurz aus, statt abzureißen. */
  function wake(): void {
    clearTimeout(sleep);
    if (!context) return;
    const loudness = isPresent ? volumes.loudnessOf("all") : 0;
    for (const channel of CHANNELS) stage?.setLoudness(channel, channel === "all" ? loudness : volumes.loudnessOf(channel));
    for (const channel of ["all", "world", "radio", "music"] as const) desk?.setLoudness(channel, channel === "all" ? loudness : volumes.loudnessOf(channel));
    // Ohne Erlaubnis des Browsers schlägt das fehl. Die nächste Taste versucht es wieder.
    if (loudness > 0) context.resume().catch(() => {});
    else sleep = window.setTimeout(() => void context?.suspend().catch(() => {}), FADE_OUT_MS);
  }
  const start = () => {
    // Ein Finger, der erst aufkommt, reicht dem Browser noch nicht.
    if (context?.state === "running" || !(navigator.userActivation?.hasBeenActive ?? true)) return;
    try {
      context ??= new AudioContext({ latencyHint: "interactive", sampleRate: RATE });
      build();
    } catch {
      // Kein Tongerät oder ein alter Browser. Das Spiel geht auch stumm.
      return;
    }
    wake();
  };
  for (const type of GESTURES) window.addEventListener(type, start, { signal, capture: true });

  const splash = (id: PlayerId, name: "splash" | "surface") => {
    const player = playerOf(id);
    const state = feetOf(id);
    if (!player || performance.now() - state.splashedAt < SPLASH_GAP_MS) return;
    if (game.state.water.lowering && Math.abs(player.velocity.y) < REAL_FALL) return;
    state.splashedAt = performance.now();
    const speed = Math.min(1, Math.abs(player.velocity.y) / FASTEST_DIVE);
    playAt(name, player.position, { gain: 0.25 + 0.75 * speed, pitch: 1.15 - 0.25 * speed });
  };
  const collected = (source: "mined" | "pickup" | "gift" | "loot") => {
    if (source !== "mined") {
      play("gift", { delay: spoils.giftDelay() });
      return;
    }
    const now = performance.now();
    foundAtOnce = now - foundAt < AT_ONCE_MS ? foundAtOnce + 1 : 0;
    streak = now - foundAt < STREAK_MS ? Math.min(streak + 1, SCALE.length - 1) : 0;
    foundAt = now;
    // Erst bricht der Stein, dann liegt er in der Hand.
    play("found", { pitch: 2 ** ((SCALE[streak] ?? 0) / 12), delay: 0.09 + foundAtOnce * ARPEGGIO });
  };

  const { events } = game;
  const stopListening = [
    events.on("playerEnteredWater", ({ player }) => splash(player, "splash")),
    events.on("playerLeftWater", ({ player }) => splash(player, "surface")),
    events.on("playerJumped", ({ player: id }) => {
      const player = playerOf(id);
      if (player && player.pose !== "swim") playAt("step-plant", player.position, { gain: 0.6, pitch: 1.2 });
    }),
    events.on("playerLanded", ({ player: id, speed }) => {
      const player = playerOf(id);
      if (!player) return;
      const ground = groundOf(player, game.world, tuning.player.width / 2) ?? "stone";
      const force = Math.min(1, speed / tuning.player.maxFallSpeed);
      playAt(ground === "water" ? "step-water" : `step-${ground}`, player.position, { gain: 0.8 + 1.8 * force, pitch: 0.95 - 0.25 * force });
    }),
    events.on("tileMined", ({ x, y, tile }) => {
      const place = { x: x + 0.5, y: y + 0.5 };
      if (tile !== BRITTLE) {
        playAt(`break-${materialOf(tile)}`, place);
        return;
      }
      playAt("crumble", place, crumbleAfter(crumbledAt, game.state.tick));
      crumbledAt = game.state.tick;
    }),
    events.on("tileBuilt", ({ x, y, tile }) => {
      const own = setSound(tile);
      playAt(own ?? `hit-${materialOf(tile)}`, { x: x + 0.5, y: y + 0.5 }, own ? {} : { pitch: 0.8, gain: 1.1 });
    }),
    events.on("itemCollected", ({ player, source, item, count, at }) => {
      // Beute klingt erst, wenn sie bei der Figur ankommt.
      if (player === game.localPlayer && !(source === "loot" && loot.spill(item, count, at))) collected(source);
    }),
    // Alles auf einmal wieder da, das klingt wie ein Geschenk.
    events.on("bundleCollected", ({ player }) => player === game.localPlayer && collected("gift")),
    // Was in eine Truhe geht oder herauskommt, klingt nach ihrem Holz, siehe `home.ts`.
    events.on("itemMoved", (moved) => moved.player === game.localPlayer && chestSound(moved) === null && play("stow")),
    // Wer selbst schmiedet, hört am Ende sein Stück. Der Knopf hat seinen eigenen Ton.
    events.on("itemCrafted", ({ player }) => player === game.localPlayer && !smithing.isAtWork(player) && play("craft")),
    events.on("stationBuilt", ({ player }) => player === game.localPlayer && play("station-built")),
    events.on("waterLoweringStarted", ({ sluice }) => {
      const gate = game.content.map.objects.find(({ id }) => id === sluice);
      if (gate) playAt("gate", { x: gate.x + 0.5, y: gate.y });
      // Den Schlag spürt man im ganzen Riff, auch zu zweit und auch, wer gerade am anderen Ende taucht.
      play("boom", { direct: "world" });
    }),
    events.on("waterLoweringFinished", () => {
      settledAt = game.state.tick;
    }),
    events.on("playerBlackedOut", ({ player }) => player === game.localPlayer && play("faint", { direct: "world" })),
    events.on("playerWokeUp", ({ player }) => {
      // Im Hafen ist niemand aufgetaucht, dort platscht nichts.
      feetOf(player).splashedAt = performance.now();
      if (player !== game.localPlayer) return;
      // Was die Ohren zuletzt gehört haben, war noch am Unglücksort.
      isUnder = null;
      around = null;
      listenedAt = -Infinity;
      play("wake", { direct: "world", delay: WAKE_DELAY });
    }),
  ];

  const fight = createFight(game, { at: playAt, own: play });
  const boss = createBossEars(game, { at: playAt, own: play });
  const loot = createLootEars(game, play);
  const home = createHomeEars(game, playAt);
  const smithing = createSmithEars(game, playAt);
  const benches = createBenchEars(game, playAt, random, smithing.isAtWork);
  const basins = createBasinEars(game, playAt);
  const spoils = createSpoilEars(game, playAt, play);
  /** Wie ernst es gerade ist. Danach richtet sich der Rhythmus. */
  const threatOf = (own: PlayerState | undefined): Threat => {
    const isThreatened = game.focusOf(game.localPlayer).isThreatened ?? false;
    const isAttacked = (game.state.actors ?? []).some((actor) => actor.kind === "stranded" && actor.action.target === game.localPlayer && (actor.action.phase === "announce" || actor.action.phase === "attack"));
    return { isThreatened, isUrgent: isAttacked || (isThreatened && own !== undefined && weaknessOf(own) > 0) };
  };

  /** Schritte, Züge und Schläge aller Spieler. */
  const move = () => {
    const { state, world } = game;
    for (const player of state.players) {
      if (player.presence === "gone") continue;
      const steps = feetOf(player.id);
      const isWet = hasWetFeet(player, world, steps.isWet);
      if (steps.isWet && !isWet) {
        steps.wetSteps = WET_STEPS;
        // Wer selbst herausklettert, war schon zu hören.
        if (state.water.lowering && performance.now() - steps.splashedAt >= SPLASH_GAP_MS) {
          steps.splashedAt = performance.now();
          playAt("surface", player.position, { gain: RUNS_DRY });
        }
      }
      if (isWet) steps.wetSteps = 0;
      steps.isWet = isWet;
      const { targetTile, miningProgress } = game.focusOf(player.id);
      const tile = targetTile && world.tileAt(targetTile.x, targetTile.y);
      const material = (tile === null && targetTile && materialOfPlaced(state, targetTile)) || materialOf(tile);
      for (const { sound, gain, pitch } of steps.motion.update(player, state.tick, world, { progress: targetTile ? miningProgress : 0, material })) {
        const isHit = sound.startsWith("hit-") && targetTile;
        playAt(sound, isHit ? { x: targetTile.x + 0.5, y: targetTile.y + 0.5 } : player.position, { gain, pitch });
        if (!sound.startsWith("step-") || steps.wetSteps === 0) continue;
        playAt("step-water", player.position, { gain: (0.6 * steps.wetSteps) / WET_STEPS, pitch: 1.3 });
        steps.wetSteps--;
      }
    }
  };

  const harbors = game.content.map.objects.filter((object) => object.kind === "harbor");
  const spotOf = ({ id, position, pose }: PlayerState, { isSubmerged, waves, wind, enclosed }: Surroundings): Spot => {
    const { water, clock } = game.state;
    const startsAt = game.content.map.startSurfaceY;
    const time = loweringTime();
    const { calm, dripping } = mixAt(time);
    const isDriedUp = water.surfaceY > startsAt && position.y > startsAt && pose !== "swim" && !feetOf(id).isWet;
    const isAtHarbor = harbors.some(
      ({ x, y, width, height }) => Math.hypot(position.x - Math.max(x, Math.min(x + width, position.x)), position.y - Math.max(y, Math.min(y + height, position.y))) < HARBOR_NEARBY,
    );
    return { isSubmerged, isAtHarbor, isDriedUp, isDay: isDay(clock.minuteOfDay), waves, wind, enclosed, calm, dripping, since: time.since, isMourning: isMourning(game.content, game.state) };
  };

  /** Was der Ort von selbst tut, und der eigene Atem unter Wasser. */
  const murmur = (now: number, seconds: number) => {
    const own = playerOf(game.localPlayer);
    if (!own || !around) return;
    const { position } = own;
    const [harbor] = harbors;
    for (const { sound, from, gain, pitch } of ambience.advance(seconds, spotOf(own, around))) {
      const aside = (random() * 2 - 1) * 9;
      if (from === "far") play(sound, { gain, pitch, side: random() * 1.6 - 0.8 });
      else if (from === "near" || !harbor) playAt(sound, { x: position.x + aside, y: position.y - 3 }, { gain, pitch });
      else playAt(sound, from === "mast" ? { x: harbor.x + MAST, y: harbor.y } : { x: harbor.x + random() * harbor.width, y: harbor.y + harbor.height }, { gain, pitch });
    }
    const danger = dangerOf(own.airSeconds, tuning.air.warningSeconds);
    // Der Kopf geht unter oder kommt heraus. Beim ersten Mal weiß niemand, wo er vorher war.
    if (isUnder !== around.isSubmerged) {
      const moment = around.isSubmerged ? "press" : "relief";
      const isMoment = isUnder !== null && now - dippedAt[moment] >= DIVE_GAP_MS && !own.blackout;
      isUnder = around.isSubmerged;
      if (isUnder) nextBreath = Math.max(nextBreath, now + HOLD_BREATH_MS);
      // Wer nach Luft schnappt, atmet schon hörbar auf. Und wem das Meer davonläuft, der ist nicht aufgetaucht.
      if (isMoment && (isUnder || (danger === 0 && !hasGasped && game.state.water.lowering === null))) {
        dippedAt[moment] = now;
        play(moment, { direct: "world" });
      }
    }
    if (around.isSubmerged && !own.blackout && now > nextBreath) {
      const [least, most] = BREATHS;
      nextBreath = now + (least + random() * (most - least)) * 1000 * (1 - 0.45 * Math.max(danger, weaknessOf(own)));
      play("breath", { direct: "world", pitch: 0.92 + random() * 0.16 });
    }
  };

  /** Nur das eigene Herz, und es schlägt am Ohr, nicht in der Welt. */
  const strain = () => {
    const own = playerOf(game.localPlayer);
    if (!own) return;
    const { warningSeconds } = tuning.air;
    const danger = dangerOf(own.airSeconds, warningSeconds);
    const beats = Math.ceil(beatsAt(own.airSeconds, warningSeconds));
    if (beats > heartbeats) play("heart", { gain: QUIET_HEART + (1 - QUIET_HEART) * danger, direct: "world" });
    heartbeats = beats;
    // Der erste Atemzug nach einem knappen Tauchgang. Wer ohnmächtig war, hat sofort wieder volle Luft und holt keinen.
    if (dangerOf(lastAir, warningSeconds) > 0 && own.airSeconds > lastAir && danger > 0 && !hasGasped) {
      hasGasped = true;
      play("gasp", { direct: "world" });
    } else if (own.airSeconds < lastAir) hasGasped = false;
    lastAir = own.airSeconds;
  };

  const loweringTime = (): LoweringTime => {
    const { water, tick } = game.state;
    const { lowering } = water;
    return { share: lowering && lowering.elapsedSeconds / lowering.durationSeconds, since: (tick - settledAt) / TICKS_PER_SECOND };
  };

  /** Was beim Absenken zu seiner Zeit kommt, und was hinter der Stimme im Funk zu hören ist. */
  const stageLowering = (now: number) => {
    const time = loweringTime();
    for (const { sound, side, gain, pitch, onlyByDay } of cuesBetween(heardLowering, time)) {
      if (!onlyByDay || isDay(game.state.clock.minuteOfDay)) play(sound, { side, gain, pitch });
    }
    heardLowering = time;
    const behind = radioNoise === null ? null : backgroundOf(speaking);
    if (!behind || now < nextBehind) return;
    nextBehind = now + behind.everySeconds * 1000 * (0.7 + random() * 0.6);
    play(behind.sound, { gain: behind.gain, pitch: behind.pitch, onAir: true });
  };

  /** Die Eröffnung hat ihr eigenes Pult. Vom Spiel klingt daneben nur, was sie schon durchlässt. */
  const stageOpening = (now: number) => {
    if (!opening || !stage) return;
    if (!desk && context && loops) {
      desk = createOpeningDesk(context, loops, takes, () => melody);
      wake();
    }
    opening.follow(openingSeconds, now, desk);
    stage.setLoudness("world", volumes.loudnessOf("world") * opening.mix.world);
    stage.radio(opening.mix.radio);
    if (melodist || openingSeconds < MELODY.from - MELODY_LEAD) return;
    melodist = new Worker(new URL("./render.worker.ts", import.meta.url), { type: "module", name: "title" });
    melodist.addEventListener("message", ({ data }: MessageEvent<Rendered>) => {
      if (data.kind === "music") melody = data.music;
    });
  };
  const endOpening = () => {
    if (!opening) return;
    desk?.close();
    melodist?.terminate();
    [opening, desk, melodist, melody] = [null, null, null, null];
    // Die kommen nicht wieder.
    for (const name of Object.keys(OPENING_RECIPES) as OpeningSound[]) takes.delete(name);
    stage?.radio(0);
    // Das Spiel kommt über `hush` weich dazu, auch wenn jemand gleich am Anfang überspringt.
    stage?.setLoudness("world", volumes.loudnessOf("world"));
  };
  const isShortOfAir = () => {
    const own = playerOf(game.localPlayer);
    return own !== undefined && !own.blackout && dangerOf(own.airSeconds, tuning.air.warningSeconds) > 0;
  };

  let frame = 0;
  let conductedAt = 0;
  let heardAt = 0;
  const update = () => {
    frame = requestAnimationFrame(update);
    if (!stage || context?.state !== "running") {
      opening?.follow(openingSeconds, performance.now(), null);
      heardLowering = null;
      music?.halt();
      conductedAt = performance.now();
      return;
    }
    const now = performance.now();
    stageOpening(now);
    // Vor dem ersten Rechenschritt läuft der Anfang der Geschichte. Der gehört mit zum Spiel und klingt voll.
    const isResting = game.paused && game.state.tick > 0;
    if (now - listenedAt > LISTEN_EVERY_MS) {
      listenedAt = now;
      const own = playerOf(game.localPlayer);
      if (volumes.isMusicOn()) prepareBoss();
      if (own) around = listen(game.world, earOf(own), game.state.water.surfaceY);
      if (around) stage.surround(around, mixAt(loweringTime()));
      stage.hush(opening ? Number(opening.mix.world > 0) : isResting ? PAUSED : own?.blackout ? FAINT : 1);
    }
    stage.giveWay(!isResting && (fight.isWarned() || boss.isWarned()) ? "warning" : isShortOfAir() ? "life" : radioNoise === null ? null : "voice");
    if (!opening) stage.radio(radioNoise === null || isResting ? 0 : 0.3 + 0.7 * radioNoise);
    if (!volumes.isMusicOn()) {
      music?.halt(SWITCH_FADE);
      conductedAt = now;
    }
    if (game.paused || opening) {
      music?.rest();
      conductedAt = now;
      return;
    }
    if (volumes.isMusicOn() && around && now - conductedAt > LISTEN_EVERY_MS) {
      music?.update((now - conductedAt) / 1000, around, loweringTime(), radioNoise !== null, threatOf(playerOf(game.localPlayer)));
      conductedAt = now;
      prepareDaily();
    }
    move();
    fight.update(around?.isSubmerged ?? false);
    boss.update();
    loot.update();
    home.update();
    benches.update();
    smithing.update();
    basins.update();
    murmur(now, Math.min(1, (now - heardAt) / 1000));
    heardAt = now;
    strain();
    stageLowering(now);
  };
  update();

  const sound: SoundControls = {
    volumeOf: volumes.read,
    setVolume(channel, next) {
      volumes.write(channel, next);
      wake();
      if (performance.now() - sampledAt < SAMPLE_GAP_MS) return;
      sampledAt = performance.now();
      if (channel === "radio") stage?.play("radio-on", { direct: "radio" });
      else if (channel === "music") {
        if (context?.state === "running") music?.sample();
      } else stage?.play("found", { direct: "world" });
    },
    isMusicOn: volumes.isMusicOn,
    switchMusic(isOn) {
      if (isOn === volumes.isMusicOn()) return;
      volumes.switchMusic(isOn);
      wake();
      // Ein paar Töne zur Antwort. Beim Ausschalten antwortet die Stille.
      if (isOn && context?.state === "running") music?.sample();
    },
    radio(noise, message) {
      if ((noise === null) !== (radioNoise === null)) play(noise === null ? "radio-off" : "radio-on", { direct: "radio" });
      radioNoise = noise;
      speaking = message;
    },
    opening(seconds) {
      if (seconds === null) {
        endOpening();
        return;
      }
      openingSeconds = seconds;
      if (opening) return;
      opening = createOpening();
      // Die Taste, die das Spiel gestartet hat, zählt dem Browser auch noch für diesen Ton.
      start();
    },
  };

  return {
    sound,
    destroy() {
      cancelAnimationFrame(frame);
      clearTimeout(sleep);
      listeners.abort();
      renderer.terminate();
      melodist?.terminate();
      bossRenderer?.terminate();
      dailyRenderer?.worker.terminate();
      for (const stop of stopListening) stop();
      fight.stop();
      boss.stop();
      home.destroy();
      benches.destroy();
      smithing.destroy();
      basins.destroy();
      spoils.destroy();
      void context?.close().catch(() => {});
      context = null;
      stage = null;
      music = null;
    },
  };
};
