import {
  CAVE_VERSION,
  IDLE_INPUT,
  MAX_PLAYERS,
  type GameContent,
  type GameEvent,
  type GameState,
  type PlayerCommand,
  type PlayerFocus,
  type PlayerId,
  type PlayerInput,
} from "../contracts";
import { advanceActors } from "./actors";
import { stationsInReach } from "./benches";
import { advanceBundles } from "./bundles";
import { unpack } from "./carrying";
import { advanceDrops } from "./drops";
import { advanceBosses } from "./bosses";
import { bossFocus } from "./bossFate";
import { drawChart, NO_CHART } from "./chart";
import { advanceClock } from "./clock";
import { outfitOf } from "./clothes";
import { runCommand } from "./commands";
import { buildPreview, currentTarget, miningProgress } from "./digging";
import { worksWithTool } from "./fighter";
import { trajectoryOf } from "./fighting";
import { nearbyUsable } from "./fittings";
import { pushedBy, rollStones } from "./lureStones";
import { ringMementos } from "./mementos";
import { withWorkbench } from "./harborRoom";
import { createLearner, withKnownRecipes } from "./learning";
import { handOutPieces } from "./spoils";
import { gadgetPreview } from "./gadgets";
import { collectGifts } from "./gifts";
import { aimedObject, isInHarbor, spawnPoint } from "./objects";
import { createPlayer, stepPlayer } from "./players";
import { emit, findPlayer, type Step } from "./step";
import { advanceStory } from "./story";
import { isThreatened } from "./stranded";
import { nearbyRestPlace } from "./resting";
import { sleepsUntil } from "./sleeping";
import { strand } from "./strandings";
import { moveIn } from "./reunion";
import { advanceProjectiles } from "./projectiles";
import { advanceWater } from "./water";
import { isStepAimed, nearbyStep, tipSteps } from "./tiltSteps";
import { raiseWedges } from "./wedge";
import { advanceWheels, fillNewBasins } from "./wheels";
import { createWorld, type World } from "./world";

export interface StepRequest {
  /** Fehlt ein Spieler, gilt für ihn: nichts gedrückt. */
  readonly inputs: readonly PlayerInput[];
  /** Werden in dieser Reihenfolge ausgeführt, vor der Bewegung. */
  readonly commands: readonly PlayerCommand[];
}

export interface StepResult {
  readonly state: GameState;
  readonly events: readonly GameEvent[];
}

/**
 * Die Spielregeln. Merkt sich selbst nichts: Alles Veränderliche steht im `GameState`, der hinein- und hinausgereicht wird.
 * Derselbe Code läuft allein im Browser und im Koop auf dem Server.
 */
export interface Simulation {
  start(options: { readonly seed: number; readonly players: readonly PlayerId[] }): GameState;
  /** Rechnet genau STEP_SECONDS weiter und lässt den übergebenen Zustand unverändert. */
  step(state: GameState, request: StepRequest): StepResult;
  /** Führt nur Befehle aus. Dabei vergeht keine Zeit, und niemand bewegt sich. */
  obey(state: GameState, commands: readonly PlayerCommand[]): StepResult;
  worldOf(state: GameState): World;
  focusOf(state: GameState, player: PlayerId): PlayerFocus;
}

const NO_FOCUS: PlayerFocus = { targetTile: null, miningProgress: 0, nearbyObject: null, aimedObject: null, inHarbor: false };

/** Nach dem Laden steht vielleicht etwas am Hafen, das vorher in der Tasche war. */
function tellKept(step: Step): void {
  const { kept, ...state } = step.state;
  if (!kept) return;
  step.state = state;
  emit(step, "itemsKept", kept);
}

export function createSimulation(content: GameContent): Simulation {
  const { map, tiles, tuning } = content;
  const worldOf = createWorld(map, tiles);
  // Fehler in der Karte sollen beim Laden auffallen, nicht erst beim ersten Ohnmächtigen.
  spawnPoint(map);
  const learn = createLearner();
  /** Was ein Befehl bringt, kann der nächste schon verbrauchen. Gelernt ist es trotzdem. */
  const obeyAndLearn = (step: Step, command: PlayerCommand): void => {
    runCommand(step, command);
    learn(step);
  };

  return {
    worldOf,

    focusOf(state, id) {
      const player = findPlayer(state, id);
      if (!player || player.presence === "gone") return NO_FOCUS;
      const world = worldOf(state);
      const outfit = outfitOf(content, player, world);
      if (player.blackout) return { ...NO_FOCUS, outfit };
      // Mit geschlossenen Augen greift man nach nichts. Jede Taste lässt einen aufstehen.
      if (player.sleep) return { ...NO_FOCUS, outfit, inHarbor: isInHarbor(content, state, player) };
      const { object: nearby, fitting, storage, bench } = nearbyUsable(content, state, world, player);
      return {
        // Wer redet, arbeitet nicht. Ohne Rahmen gehört das Bild den beiden.
        targetTile: worksWithTool(player) && !player.talk ? currentTarget(content, state, world, player) : null,
        miningProgress: miningProgress(content, state, world, player),
        buildPreview: worksWithTool(player) && !player.talk && !player.control.lastInput.mine ? buildPreview(content, state, world, player) : null,
        nearbyObject: nearby?.id ?? null,
        aimedObject: aimedObject(content, state, world, player)?.id ?? null,
        inHarbor: isInHarbor(content, state, player),
        outfit,
        nearbyTile: fitting && { ...fitting.tile, isAimed: fitting.isAimed },
        nearbyStorage: storage && { id: storage.storage.id, isAimed: storage.isAimed },
        nearbyStation: bench && { id: bench.bench.id, isAimed: bench.isAimed },
        stations: stationsInReach(content, state, player),
        nearbyStep: nearby || fitting || storage || bench ? null : (nearbyStep(content, state, player)?.id ?? null),
        pushes: pushedBy(content, state, world, player)?.id ?? null,
        // Zeigt man auf den Steg, nimmt E den. Dann soll auch dort stehen, was geschieht.
        nearbyRestPlace: isStepAimed(content, state, player) ? null : (nearbyRestPlace(content, state, world, player)?.id ?? null),
        sleepsUntil: nearby && nearby.kind !== "bed" ? null : sleepsUntil(content, state, player, nearby !== null),
        isThreatened: isThreatened(state, id),
        boss: bossFocus({ content, worldOf, events: [] }, state, player),
        ...(player.fighter && { trajectory: trajectoryOf(content, state, world, player), gadgetPreview: gadgetPreview(content, state, world, player) }),
      };
    },

    start({ seed, players }) {
      if (players.length < 1 || players.length > MAX_PLAYERS || new Set(players).size !== players.length) {
        throw new Error(`1 bis ${MAX_PLAYERS} verschiedene Spieler nötig, bekommen: [${players.join(", ")}]`);
      }
      const state: GameState = {
        mapId: map.id,
        seed,
        tick: 0,
        clock: { day: 1, minuteOfDay: tuning.time.startMinuteOfDay },
        players: players.map((id) => createPlayer(content, id)),
        water: { surfaceY: map.startSurfaceY, lowering: null, pools: [] },
        tileChanges: [],
        bundles: [],
        actors: [],
        placed: [],
        caveVersion: CAVE_VERSION,
        chart: NO_CHART,
        dialogs: [],
        progress: {
          repairedSluices: [],
          sluiceConsents: [],
          openedSluices: [],
          collectedPickups: [],
          foundVoices: [],
          receivedMessages: [],
          pendingMessages: [],
          quests: [],
          endedDialogs: [],
          decisions: {},
          memories: [],
        },
      };
      const step: Step = { content, worldOf, events: [], state };
      fillNewBasins(step);
      strand(step, "start");
      return withKnownRecipes(content, withWorkbench(content, step.state, worldOf(step.state)));
    },

    obey(state, commands) {
      const step: Step = { content, worldOf, events: [], state: unpack(content, state) };
      for (const command of commands) obeyAndLearn(step, command);
      return step;
    },

    step(before, { inputs, commands }) {
      const step: Step = { content, worldOf, events: [], state: unpack(content, before) };
      tellKept(step);
      for (const command of commands) obeyAndLearn(step, command);

      const inputOf = new Map(inputs.map(({ player, input }) => [player, input]));
      for (const player of step.state.players) {
        if (player.presence === "gone") continue;
        stepPlayer(step, player, (player.presence === "here" && inputOf.get(player.id)) || IDLE_INPUT);
      }

      tipSteps(step, before.players);
      rollStones(step);
      ringMementos(step, before.players);
      handOutPieces(step);
      advanceProjectiles(step);
      advanceWheels(step);
      advanceWater(step);
      advanceBundles(step);
      advanceDrops(step);
      collectGifts(step);
      strand(step);
      moveIn(step);
      raiseWedges(step);
      advanceActors(step);
      advanceBosses(step);
      advanceClock(step);
      drawChart(step, before.players);
      learn(step);
      advanceStory(step);
      return { state: { ...step.state, tick: step.state.tick + 1 }, events: step.events };
    },
  };
}
