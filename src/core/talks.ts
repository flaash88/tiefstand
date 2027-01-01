import {
  IDLE_INPUT,
  STEP_SECONDS,
  type Facing,
  type GameContent,
  type GameState,
  type InputFrame,
  type PlayerId,
  type PlayerState,
  type VoiceObject,
} from "../contracts";
import { clamp, EPSILON } from "./geometry";
import { isSwimming, movePlayer } from "./movement";
import { findPlayer, updatePlayer, type Step } from "./step";
import type { World } from "./world";

/** So weit neben der Person steht man, von Mitte zu Mitte. Das zweite gilt, wenn dort schon jemand steht. */
const DISTANCES = [2, 3.1];
/** Gehen statt laufen, als Anteil des Lauftempos. */
const WALK = 0.6;
/** Länger geht niemand für ein Gespräch. */
const LONGEST_WALK_STEPS = 120;
/** Höher oder tiefer als so viele Felder redet man nicht mehr nebeneinander. */
const LEVEL = 1;
/** Zwischen zwei Figuren bleibt so viel Luft, in Feldern. */
const ELBOW_ROOM = 0.25;

const middleOf = ({ x, y }: VoiceObject) => ({ x: x + 0.5, y: y + 1 });

/** Die Figur spricht diese Person an: Sie sucht sich einen Platz daneben und geht hin. */
export function startTalk(step: Step, id: PlayerId, object: VoiceObject): void {
  const player = findPlayer(step.state, id);
  const world = step.worldOf(step.state);
  if (!player || player.pose === "climb" || isSwimming(player, world, step.content.tuning.player)) return;
  const person = middleOf(object);
  const offset = player.position.x - person.x;
  // Wer mittendrin steht, geht dorthin, wohin die Person ohnehin schaut.
  const own = Math.abs(offset) < EPSILON ? (object.facing === "left" ? -1 : 1) : Math.sign(offset);
  const spots = DISTANCES.flatMap((distance) => [person.x + own * distance, person.x - own * distance]);
  const standX = spots.find((x) => isFree(step, player, x) && canWalkTo(step.content, world, player, x, person.y));
  updatePlayer(step, id, { talk: { with: object.id, standX: standX ?? player.position.x } });
}

function isFree({ state, content }: Step, player: PlayerState, x: number): boolean {
  const { width, height } = content.tuning.player;
  return state.players.every(
    ({ id, presence, position, talk }) =>
      id === player.id || presence === "gone" || Math.abs(position.y - player.position.y) >= height || Math.abs((talk?.standX ?? position.x) - x) >= width + ELBOW_ROOM,
  );
}

/** Geht den Weg in Gedanken: Kommt die Figur dort auf gleicher Höhe an, ohne zu springen? `level`: So viele Felder darf es danebenliegen. */
export function canWalkTo({ tuning }: GameContent, world: World, player: PlayerState, x: number, feetY: number, longestSteps = LONGEST_WALK_STEPS, level = LEVEL): boolean {
  let walker = player;
  for (let i = 0; i < longestSteps; i++) {
    if (Math.abs(walker.position.x - x) < EPSILON && walker.pose === "idle") return Math.abs(walker.position.y - feetY) <= level;
    walker = movePlayer(walker, walkTo(walker, x, tuning.player.runSpeed), world, tuning.player, STEP_SECONDS).player;
    // Nur zu tief ist zu spät: Wer gerade springt, kommt noch herunter.
    if (walker.position.y - feetY > LEVEL + 1 || isSwimming(walker, world, tuning.player)) return false;
  }
  return false;
}

export function walkTo({ position }: PlayerState, x: number, runSpeed: number): InputFrame {
  const missing = x - position.x;
  if (Math.abs(missing) < EPSILON) return IDLE_INPUT;
  return { ...IDLE_INPUT, moveX: clamp(missing / (runSpeed * STEP_SECONDS), -WALK, WALK) };
}

export const isInDialog = ({ dialogs }: Pick<GameState, "dialogs">, id: PlayerId) => dialogs.some(({ startedBy }) => startedBy === id);

/** Im Gespräch geht die Figur von selbst an ihren Platz und bleibt dort. `null`: Sie redet mit niemandem und gehorcht der Eingabe. */
export function talkInput(step: Step, id: PlayerId): InputFrame | null {
  const player = findPlayer(step.state, id);
  if (!player?.talk) return null;
  if (!isInDialog(step.state, id)) {
    updatePlayer(step, id, { talk: null });
    return null;
  }
  return walkTo(player, player.talk.standX, step.content.tuning.player.runSpeed);
}

/** Wer an seinem Platz steht, schaut die Person an. */
export function facePartner(step: Step, id: PlayerId): void {
  const player = findPlayer(step.state, id);
  const { talk } = player ?? {};
  if (!player || !talk || Math.abs(player.position.x - talk.standX) > EPSILON) return;
  const person = step.content.map.objects.find((object) => object.id === talk.with);
  if (person) updatePlayer(step, id, { facing: player.position.x < person.x + 0.5 ? "right" : "left" });
}

/** Wohin diese Person schaut: zu dem, der mit ihr redet, sonst wie auf der Karte. */
export function gazeOf(state: Pick<GameState, "players" | "dialogs">, object: VoiceObject): Facing {
  const partner = state.players.find(({ id, talk }) => talk?.with === object.id && isInDialog(state, id));
  if (!partner?.talk) return object.facing ?? "right";
  return partner.talk.standX < middleOf(object).x ? "left" : "right";
}
