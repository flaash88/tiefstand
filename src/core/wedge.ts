import { STEP_SECONDS, type GadgetPreview, type GameContent, type GameState, type ItemId, type PlayerId, type PlayerState, type SpeciesDef, type StrandedState, type TilePos, type WedgeDef, type WedgeState } from "../contracts";
import { updateFighter } from "./fighter";
import { EPSILON, lastTile } from "./geometry";
import { hasItems } from "./inventory";
import { occupiesTile } from "./objects";
import { standingOn } from "./placed";
import { canReachTo } from "./sight";
import { emit, type Step } from "./step";
import { nameOf, updateStranded } from "./stranded";
import type { World } from "./world";
import { isReserved } from "./zones";

/** So weit von der Mitte seines Feldes steht seine schräge Fläche, zu beiden Seiten. */
const HALF = 0.2;
/** So nah steht man daneben, von Mitte zu Mitte. */
const BESIDE = 1;
/** Weiter weg liegt er für immer außer Sicht. Dann stellt man ihn einfach neu auf. */
const FORGOTTEN = 40;

const isWedge = (thing: { readonly kind: string }): thing is WedgeState => thing.kind === "wedge";
const wedgesOf = ({ placed = [] }: GameState): readonly WedgeState[] => placed.filter(isWedge);
const ownWedge = (state: GameState, id: PlayerId) => wedgesOf(state).find(({ owner }) => owner === id);

function updateWedge(step: Step, id: string, change: Partial<WedgeState>): void {
  step.state = { ...step.state, placed: (step.state.placed ?? []).map((thing) => (thing.id === id && isWedge(thing) ? { ...thing, ...change } : thing)) };
}

/** Wo er stünde: unter dem Zielpunkt auf dem Boden, ohne Zielpunkt vor den Füßen. `null`: Dort ist etwas Festes. */
function spotFor(world: World, { position, facing, control }: PlayerState, reach: number): TilePos | null {
  const { aim } = control.lastInput;
  const at = aim ? { x: Math.floor(aim.x), y: Math.floor(aim.y) } : { x: Math.floor(position.x) + (facing === "right" ? 1 : -1), y: lastTile(position.y) };
  if (!world.isInside(at.x, at.y) || world.isSolid(at.x, at.y)) return null;
  for (let y = at.y; y <= at.y + reach; y++) if (world.isSolid(at.x, y + 1)) return { x: at.x, y };
  return at;
}

export function wedgePreview(content: GameContent, state: GameState, world: World, player: PlayerState, gadget: ItemId, { reach }: WedgeDef): GadgetPreview | null {
  const at = spotFor(world, player, reach);
  if (!at) return null;
  const own = ownWedge(state, player.id);
  const { x, y } = player.position;
  const isFallen = own?.isFlat === true && Math.hypot(own.x + 0.5 - x, own.y + 1 - y) <= FORGOTTEN;
  const isTaken =
    (state.placed ?? []).some((thing) => thing !== own && standingOn(thing).some(({ x: column, y: row }) => column === at.x && row === at.y)) ||
    content.map.objects.some((object) => object.x === at.x && object.y === at.y && occupiesTile(state, object));
  const problem =
    Math.hypot(at.x + 0.5 - x, at.y + 1 - y) > reach + 0.5
      ? "tooFar"
      : !canReachTo(world, player, at, content.tuning.player)
        ? "blocked"
        : isFallen
          ? "fallen"
          : isTaken
            ? "occupied"
            : isReserved(content.map, at)
              ? "protected"
              : world.isSolid(at.x, at.y + 1)
                ? null
                : "noSupport";
  return { kind: "wedge", gadget, at, problem };
}

/** Stellt ihn auf. Stand er schon woanders, steht er jetzt hier. */
export function setWedge(step: Step, player: PlayerState, gadget: ItemId, use: WedgeDef): void {
  updateFighter(step, player.id, { queued: null });
  const preview = wedgePreview(step.content, step.state, step.worldOf(step.state), player, gadget, use);
  if (preview?.kind !== "wedge" || preview.problem !== null) return;
  const { id: owner } = player;
  const wedge: WedgeState = { id: `wedge-${owner}`, kind: "wedge", item: gadget, ...preview.at, owner, isFlat: false, raisingSeconds: 0 };
  step.state = { ...step.state, placed: [...(step.state.placed ?? []).filter((thing) => !isWedge(thing) || thing.owner !== owner), wedge] };
  emit(step, "wedgeSet", { player: owner, gadget, ...preview.at, placed: wedge.id });
}

/**
 * Rollt er in diesem Schritt gegen einen aufrechten, klappt der Keil um. Liefert, auf welcher Seite er stand, sonst 0. Dann prallt er
 * davon ab wie von einer Wand. `fromX`: wo er eben noch war.
 */
export function hitWedge(step: Step, fromX: number, actor: StrandedState, def: SpeciesDef): -1 | 0 | 1 {
  const { x, y } = actor.position;
  const side = x === fromX ? 0 : x > fromX ? 1 : -1;
  if (side === 0) return 0;
  const face = (wedge: WedgeState) => wedge.x + 0.5 - side * HALF;
  const isMet = (wedge: WedgeState) =>
    !wedge.isFlat &&
    y > wedge.y + EPSILON &&
    y - def.height < wedge.y + 1 &&
    (face(wedge) - fromX) * side >= def.width / 2 - EPSILON &&
    (face(wedge) - x) * side < def.width / 2;
  const [met] = wedgesOf(step.state).filter(isMet).toSorted((a, b) => (a.x - b.x) * side);
  if (!met) return 0;
  updateStranded(step, actor.id, { position: { x: face(met) - (side * def.width) / 2, y } });
  updateWedge(step, met.id, { isFlat: true, raisingSeconds: 0 });
  emit(step, "wedgeFolded", { ...nameOf(actor), placed: met.id });
  return side;
}

/** Wer neben einem umgeklappten stehen bleibt, richtet ihn auf. Wer seinen weglegt, lässt auch keinen stehen: Das Ding gibt es nur einmal. */
export function raiseWedges(step: Step): void {
  const isOwned = ({ owner, item }: WedgeState) => step.state.players.some(({ id, inventory }) => id === owner && hasItems(inventory, { item, count: 1 }));
  if (!wedgesOf(step.state).every(isOwned)) step.state = { ...step.state, placed: (step.state.placed ?? []).filter((thing) => !isWedge(thing) || isOwned(thing)) };
  for (const wedge of wedgesOf(step.state)) {
    if (!wedge.isFlat) continue;
    const helper = step.state.players.find(
      ({ presence, blackout, position }) => presence === "here" && !blackout && Math.abs(wedge.x + 0.5 - position.x) <= BESIDE && lastTile(position.y) === wedge.y,
    );
    const raisingSeconds = helper ? wedge.raisingSeconds + STEP_SECONDS : 0;
    const item = step.content.items.find(({ id }) => id === wedge.item);
    const needed = item?.kind === "gadget" && item.use.kind === "wedge" ? item.use.raiseSeconds : 0;
    if (!helper || raisingSeconds < needed - EPSILON) {
      if (raisingSeconds !== wedge.raisingSeconds) updateWedge(step, wedge.id, { raisingSeconds });
      continue;
    }
    updateWedge(step, wedge.id, { isFlat: false, raisingSeconds: 0 });
    emit(step, "wedgeRaised", { player: helper.id, placed: wedge.id });
  }
}
