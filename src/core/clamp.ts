import { STEP_SECONDS, type ClampDef, type GadgetPreview, type GameContent, type GameState, type InputFrame, type ItemId, type PlayerId, type PlayerState, type Rope, type StrandedState } from "../contracts";
import { gadgetOf, updateFighter } from "./fighter";
import { approach, EPSILON, lastTile } from "./geometry";
import { hasItems } from "./inventory";
import { isStuckAt, isSwimming, type MovementResult } from "./movement";
import { emit, findPlayer, updatePlayer, type Step } from "./step";
import { countDown, letLoose, strandedOf, updateStranded } from "./stranded";
import type { World } from "./world";

/** So viele Felder vor der Figur darf die Kante höchstens liegen. */
const EDGE_WITHIN = 2;
/** Für weniger lohnt sich keine Leine, das ist ein Hüpfer. */
const WORTHWHILE = 2;
/** So lange in der Luft, dass kein später Absprung mehr zählt. */
const LONG_AGO = 1;

const stands = ({ content }: Pick<Step, "content">, world: World, player: PlayerState): boolean =>
  !player.rope && (player.pose === "idle" || player.pose === "run") && !isSwimming(player, world, content.tuning.player);

const hookedBy = (state: GameState, id: PlayerId): StrandedState | undefined => strandedOf(state).find(({ hooked, isRescued }) => !isRescued && hooked?.player === id);

/** Was die Klemme gerade täte. Ein Tier am Haken geht vor. */
export function clampPreview(content: GameContent, state: GameState, world: World, player: PlayerState, gadget: ItemId, use: ClampDef): GadgetPreview | null {
  if (!stands({ content }, world, player)) return null;
  const caught = hookedBy(state, player.id);
  if (caught) return { kind: "leash", gadget, at: player.position, actor: caught.id };
  const rope = ropeFrom(world, player, gadget, use);
  return rope && { kind: "rope", ...rope };
}

/** Sucht die nächste Kante, dorthin, wohin die Figur zielt oder schaut, und misst, wie weit es dort hinuntergeht. */
function ropeFrom(world: World, { position, facing, control }: PlayerState, gadget: ItemId, { ropeLength }: ClampDef): Rope | null {
  const { aim } = control.lastInput;
  const side = aim && aim.x !== position.x ? Math.sign(aim.x - position.x) : facing === "right" ? 1 : -1;
  const ground = lastTile(position.y) + 1;
  for (let ahead = 0; ahead <= EDGE_WITHIN; ahead++) {
    const column = Math.floor(position.x) + side * ahead;
    if (world.isSolid(column, ground - 1) || world.isSolid(column, ground - 2)) return null;
    if (world.isSolid(column, ground)) continue;
    if (world.isClimbable(column, ground)) return null;
    let bottom = ground;
    while (bottom < ground + ropeLength && !world.isSolid(column, bottom)) bottom++;
    // Durch die Salzschicht trägt einen nichts.
    const end = Math.min(bottom, world.saltY);
    return end - ground < WORTHWHILE ? null : { gadget, at: { x: side > 0 ? column : column + 1, y: ground }, to: { x: column + 0.5, y: end } };
  }
  return null;
}

/** Jeder hat nur eine Klemme. Setzt er sie neu an, kommt frei, was noch daran hängt. */
function takeBack(step: Step, id: PlayerId): void {
  for (const actor of strandedOf(step.state)) if (actor.leash?.player === id) letLoose(step, actor);
}

// ---- Mit Tier ----

/** Klemmt die Leine des Tiers fest, das die Figur am Haken hat. Meldet, ob es eines gab. */
export function holdFast(step: Step, player: PlayerState): boolean {
  const gadget = gadgetOf(step.content, player);
  if (gadget?.use.kind !== "clamp" || !stands(step, step.worldOf(step.state), player)) return false;
  const caught = hookedBy(step.state, player.id);
  if (!caught) return false;
  takeBack(step, player.id);
  const { position: at, id } = player;
  const length = Math.hypot(caught.position.x - at.x, caught.position.y - at.y);
  updateStranded(step, caught.id, { hooked: null, leash: { player: id, gadget: gadget.id, at, side: caught.position.x < at.x ? -1 : 1, length, secondsLeft: gadget.use.holdSeconds } });
  emit(step, "clampSet", { player: id, gadget: gadget.id, at, actor: caught.id });
  return true;
}

/** Ob sie noch ihm gehört. Wer sie weglegt, hält damit auch nichts mehr. */
const hasGadget = ({ state }: Step, { player, gadget }: NonNullable<StrandedState["leash"]>) =>
  state.players.some(({ id, inventory }) => id === player && hasItems(inventory, { item: gadget, count: 1 }));

/** Lässt die Zeit am Haken und an der Klemme laufen. */
export function wearOff(step: Step, actor: StrandedState): void {
  const { hooked, leash } = actor;
  if (hooked) {
    const secondsLeft = countDown(hooked.secondsLeft);
    updateStranded(step, actor.id, { hooked: secondsLeft > 0 ? { ...hooked, secondsLeft } : null });
  }
  if (!leash) return;
  const secondsLeft = countDown(leash.secondsLeft);
  if (secondsLeft === 0 || !hasGadget(step, leash)) letLoose(step, actor);
  else updateStranded(step, actor.id, { leash: { ...leash, secondsLeft } });
}

// ---- Ohne Tier ----

export function ropeDown(step: Step, player: PlayerState, gadget: ItemId, use: ClampDef): void {
  updateFighter(step, player.id, { queued: null });
  const world = step.worldOf(step.state);
  const rope = stands(step, world, player) ? ropeFrom(world, player, gadget, use) : null;
  if (!rope) return;
  takeBack(step, player.id);
  updatePlayer(step, player.id, { rope });
  emit(step, "clampSet", { player: player.id, gadget, at: rope.at });
}

/** Ein Ruck, und die Klemme ist wieder in der Tasche. */
function pullFree(step: Step, { id, control, rope }: PlayerState): void {
  if (!rope) return;
  updatePlayer(step, id, { rope: null, control: { ...control, airborneSeconds: LONG_AGO } });
  emit(step, "clampLoosened", { player: id, gadget: rope.gadget, at: rope.at });
}

/** Bewegt die Figur an der Leine: über die Kante und dann hinunter. Mit W hält sie an. `null`: Sie hängt nicht mehr daran. */
export function slide(step: Step, id: PlayerId, input: InputFrame): MovementResult | null {
  const player = findPlayer(step.state, id);
  if (!player?.rope) return null;
  const { rope, control, position } = player;
  const gadget = step.content.items.find((item) => item.id === rope.gadget);
  const world = step.worldOf(step.state);
  const { player: tuning } = step.content.tuning;
  const letsGo = input.jump && !control.lastInput.jump;
  // Wer inzwischen ganz woanders ist, etwa nach „Ich stecke fest“, hängt auch nicht mehr daran.
  const isAway = Math.abs(position.x - rope.to.x) > EDGE_WITHIN + 1 || position.y < rope.at.y - EPSILON || position.y > rope.to.y + EPSILON;
  if (gadget?.kind !== "gadget" || gadget.use.kind !== "clamp" || letsGo || isAway || !hasItems(player.inventory, { item: rope.gadget, count: 1 }) || player.blackout || player.fighter?.shove) {
    pullFree(step, player);
    return null;
  }
  const { descendSpeed } = gadget.use;
  const x = approach(position.x, rope.to.x, descendSpeed * STEP_SECONDS);
  const isOver = Math.abs(x - rope.to.x) < EPSILON;
  const y = isOver && input.moveY >= 0 ? Math.min(rope.to.y, position.y + descendSpeed * STEP_SECONDS) : position.y;
  if (isStuckAt({ x, y }, world, tuning)) {
    pullFree(step, player);
    return null;
  }
  const moved: PlayerState = {
    ...player,
    position: { x, y },
    velocity: { x: (x - position.x) / STEP_SECONDS, y: (y - position.y) / STEP_SECONDS },
    facing: rope.at.x < rope.to.x ? "left" : "right",
    pose: isOver ? "climb" : "run",
    control: { ...control, airborneSeconds: LONG_AGO, jumpBufferSeconds: 0 },
  };
  if (y < rope.to.y - EPSILON) return { player: moved, jumped: false, landingSpeed: null };
  updatePlayer(step, id, moved);
  pullFree(step, moved);
  return { player: findPlayer(step.state, id) ?? moved, jumped: false, landingSpeed: null };
}
