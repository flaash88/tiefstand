import { TICKS_PER_SECOND, type PlayerId, type PlayerState, type RadioMessageId } from "../contracts";
import type { MountAudio, SoundControls } from "../contracts/modules";
import { watchPresence } from "../engine/presence";
import { beatsAt, dangerOf } from "./heartbeat";
import { RATE, type Loops, type Rendered } from "./library";
import { backgroundOf, cuesBetween, isDay, mixAt, type LoweringTime } from "./lowering";
import { createMotion, groundOf, hasWetFeet, type Motion } from "./motion";
import type { RenderedMusic } from "./music/fragments";
import { createMusicPlayer, type MusicPlayer } from "./music/player";
import { materialOf, type SoundName } from "./sounds";
import { createStage, type Placement, type Stage } from "./stage";
import { listen, type Surroundings } from "./surroundings";
import { createRandom, type Samples } from "./synth";
import { CHANNELS, createVolumes, loudnessOf } from "./volume";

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
/** Solange der Funk spricht, tritt das tosende Meer zurück. */
const LISTENING = 0.5;
/** Nach einer Ohnmacht ist es erst kurz still. */
const WAKE_DELAY = 0.35;
const FADE_OUT_MS = 180;
/** Erst danach darf ein Klang los. `keydown` und `pointerup` zählen in jedem Browser. */
const GESTURES = ["pointerdown", "pointerup", "keydown"] as const;
/** Der Regler meldet beim Ziehen jeden Schritt, zu hören sind einzelne Proben. */
const SAMPLE_GAP_MS = 140;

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
  const takes = new Map<SoundName, Samples[]>();
  let music: MusicPlayer | null = null;
  /** Fertige Musik, solange der Browser noch keinen Ton erlaubt. */
  const waitingMusic: RenderedMusic[] = [];
  let radioNoise: number | null = null;
  let around: Surroundings | null = null;
  let listenedAt = -Infinity;
  let sampledAt = -Infinity;
  let nextDrip = 0;
  let nextBubbles = 0;
  let streak = 0;
  let foundAt = -Infinity;
  let heartbeats = 0;
  let lastAir = Infinity;
  let hasGasped = false;
  let sleep = 0;
  let speaking: RadioMessageId | undefined;
  let nextBehind = 0;
  /** Rechenschritt, in dem das Meer zur Ruhe kam. */
  let settledAt = -Infinity;
  let heardLowering: LoweringTime | null = null;

  const feet = new Map<PlayerId, Feet>();
  const feetOf = (id: PlayerId) => {
    const known = feet.get(id) ?? { motion: createMotion(tuning.player.width / 2), wetSteps: 0, isWet: false, splashedAt: -Infinity };
    feet.set(id, known);
    return known;
  };
  const playerOf = (id: PlayerId) => game.state.players.find((player) => player.id === id);
  const earOf = ({ position }: PlayerState) => ({ x: position.x, y: position.y - tuning.player.height * EAR });

  /** Was geschieht, während der Ton schläft, wird nicht nachgeholt. */
  const play = (name: SoundName, placement?: Placement) => {
    if (context?.state === "running") stage?.play(name, placement);
  };
  /** Klang an einer Stelle der Welt, so wie ihn die eigene Figur hört. */
  const playAt = (name: SoundName, at: { readonly x: number; readonly y: number }, { gain = 1, ...placement }: Placement = {}) => {
    const own = playerOf(game.localPlayer);
    if (!own) return;
    const ear = earOf(own);
    const [dx, dy] = [at.x - ear.x, at.y - ear.y];
    const distance = Math.max(0, Math.hypot(dx, dy) - tuning.player.reach);
    play(name, { ...placement, gain: gain / (1 + (distance / HALF_AS_LOUD) ** 2), side: dx / FULLY_ASIDE });
  };

  let isPresent = watchPresence(window, (present) => {
    isPresent = present;
    wake();
  });

  /** Es braucht beides: die Erlaubnis des Browsers und die fertigen Klänge. */
  function build(): void {
    if (!context || !loops || stage) return;
    stage = createStage(context, loops, takes);
    music = createMusicPlayer(game, stage, random);
    for (const piece of waitingMusic.splice(0)) music.add(piece);
    wake();
  }
  const renderer = new Worker(new URL("./render.worker.ts", import.meta.url), { type: "module" });
  renderer.addEventListener("message", ({ data }: MessageEvent<Rendered>) => {
    if (data.kind === "take") {
      takes.set(data.name, [...(takes.get(data.name) ?? []), data.samples]);
      return;
    }
    if (data.kind === "music") {
      if (music) music.add(data.music);
      else waitingMusic.push(data.music);
      return;
    }
    ({ loops } = data);
    build();
  });

  /** Ton gibt es nur, solange jemand am Spiel sitzt und ihn hören will. Er klingt kurz aus, statt abzureißen. */
  function wake(): void {
    clearTimeout(sleep);
    if (!context) return;
    const loudness = isPresent ? loudnessOf(volumes.read("all")) : 0;
    for (const channel of CHANNELS) stage?.setLoudness(channel, channel === "all" ? loudness : loudnessOf(volumes.read(channel)));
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
      play("gift");
      return;
    }
    const now = performance.now();
    streak = now - foundAt < STREAK_MS ? Math.min(streak + 1, SCALE.length - 1) : 0;
    foundAt = now;
    // Erst bricht der Stein, dann liegt er in der Hand.
    play("found", { pitch: 2 ** ((SCALE[streak] ?? 0) / 12), delay: 0.09 });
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
    events.on("tileMined", ({ x, y, tile }) => playAt(`break-${materialOf(tile)}`, { x: x + 0.5, y: y + 0.5 })),
    events.on("tileBuilt", ({ x, y, tile }) => playAt(`hit-${materialOf(tile)}`, { x: x + 0.5, y: y + 0.5 }, { pitch: 0.8, gain: 1.1 })),
    events.on("itemCollected", ({ player, source }) => player === game.localPlayer && collected(source)),
    // Alles auf einmal wieder da, das klingt wie ein Geschenk.
    events.on("bundleCollected", ({ player }) => player === game.localPlayer && collected("gift")),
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
      if (player === game.localPlayer) play("wake", { direct: "world", delay: WAKE_DELAY });
    }),
  ];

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
      const material = materialOf(targetTile && world.tileAt(targetTile.x, targetTile.y));
      for (const { sound, gain, pitch } of steps.motion.update(player, state.tick, world, { progress: targetTile ? miningProgress : 0, material })) {
        const isHit = sound.startsWith("hit-") && targetTile;
        playAt(sound, isHit ? { x: targetTile.x + 0.5, y: targetTile.y + 0.5 } : player.position, { gain, pitch });
        if (!sound.startsWith("step-") || steps.wetSteps === 0) continue;
        playAt("step-water", player.position, { gain: (0.6 * steps.wetSteps) / WET_STEPS, pitch: 1.3 });
        steps.wetSteps--;
      }
    }
  };

  /** Tropfen in Höhlen, Luftblasen unter Wasser. */
  const murmur = (now: number) => {
    const own = playerOf(game.localPlayer);
    if (!own || !around) return;
    if (now > nextDrip) {
      const { dripping } = mixAt(loweringTime());
      nextDrip = now + (900 + random() * 3200) * (1 - 0.88 * dripping);
      const aside = (random() * 2 - 1) * 9;
      if (around.enclosed > 0.5 || (dripping > 0 && !around.isSubmerged)) playAt("drip", { x: own.position.x + aside, y: own.position.y - 3 }, { gain: 1.4 });
    }
    if (now > nextBubbles) {
      nextBubbles = now + 1300 + random() * 2200;
      if (around.isSubmerged) play("bubbles", { pitch: 0.8 + random() * 0.4 });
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

  let frame = 0;
  let conductedAt = 0;
  const update = () => {
    frame = requestAnimationFrame(update);
    if (!stage || context?.state !== "running") {
      heardLowering = null;
      music?.halt();
      conductedAt = performance.now();
      return;
    }
    const now = performance.now();
    // Vor dem ersten Rechenschritt läuft der Anfang der Geschichte. Der gehört mit zum Spiel und klingt voll.
    const isResting = game.paused && game.state.tick > 0;
    if (now - listenedAt > LISTEN_EVERY_MS) {
      listenedAt = now;
      const own = playerOf(game.localPlayer);
      if (own) around = listen(game.world, earOf(own), game.state.water.surfaceY);
      if (around) stage.surround(around, mixAt(loweringTime()));
      const isListening = radioNoise !== null && game.state.water.lowering !== null;
      stage.hush(isResting ? PAUSED : own?.blackout ? FAINT : isListening ? LISTENING : 1);
    }
    stage.radio(radioNoise === null || isResting ? 0 : 0.3 + 0.7 * radioNoise);
    if (game.paused) {
      music?.rest();
      conductedAt = now;
      return;
    }
    if (around && now - conductedAt > LISTEN_EVERY_MS) {
      music?.update((now - conductedAt) / 1000, around, loweringTime(), radioNoise !== null);
      conductedAt = now;
    }
    move();
    murmur(now);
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
    radio(noise, message) {
      if ((noise === null) !== (radioNoise === null)) play(noise === null ? "radio-off" : "radio-on", { direct: "radio" });
      radioNoise = noise;
      speaking = message;
    },
  };

  return {
    sound,
    destroy() {
      cancelAnimationFrame(frame);
      clearTimeout(sleep);
      listeners.abort();
      renderer.terminate();
      for (const stop of stopListening) stop();
      void context?.close().catch(() => {});
      context = null;
      stage = null;
      music = null;
    },
  };
};
