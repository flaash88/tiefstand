import type { BuildProblem, GameContent, GameState, PlacedId, PlayerId, PlayerState, TileDef, TilePos, TiltDef, TiltStepState } from "../contracts";
import { bossesOf, setupOf, boxesOf } from "./bossState";
import { EPSILON } from "./geometry";
import { holdsPlaced } from "./placed";
import { alongStep, coversTile, depthIn, outerEdge, reachOf, tiltStepsOf, topOf, wallEdge } from "./ramps";
import { emit, findPlayer, type Step } from "./step";
import { speciesOf, strandedOf } from "./stranded";
import type { World } from "./world";

/** So nah an seiner Oberkante steht jemand darauf. */
const ON = 0.01;
/** Ab der Hälfte seiner Länge kippt er. */
const TIPS_AT = 0.5;
/** So nah stellt man sich unten an sein Ende, um ihn zurückzustellen. */
const BESIDE = 1.2;

export const isWall = (def: TileDef | undefined): boolean => def?.solid === true && !def.oneWay && !def.stands && def.turnsTo === undefined;

type Lie = Pick<TiltStepState, "x" | "y" | "side" | "fields">;

/** Wie er läge, wenn er bis zu diesem Feld reicht: von der nächsten Wand in derselben Reihe aus. `null`: Dort ist keine. */
export function stepTo(world: World, { fields: most }: TiltDef, at: TilePos): Lie | null {
  for (const fields of [1, 2, 3] as const) {
    if (fields > most) break;
    for (const side of [1, -1] as const) {
      const x = at.x - side * (fields - 1);
      const isOpen = Array.from({ length: fields }, (_, column) => world.tileAt(x + side * column, at.y)).every((tile) => tile === null);
      if (isOpen && world.isInside(x - side, at.y) && isWall(world.defAt(x - side, at.y))) return { x, y: at.y, side, fields };
    }
  }
  return null;
}

export const tilesOf = ({ x, y, side, fields }: Lie): TilePos[] => Array.from({ length: fields }, (_, column) => ({ x: x + side * column, y }));

/** Warum er so nicht liegen kann. `problemAt` prüft ein einzelnes Feld. */
export function stepProblem(lie: Lie | null, problemAt: (at: TilePos) => BuildProblem | null): BuildProblem | null {
  if (!lie) return "noSupport";
  for (const at of tilesOf(lie)) {
    const problem = problemAt(at);
    if (problem) return problem;
  }
  return null;
}

function updateTiltStep(step: Step, id: PlacedId, drop: number): void {
  step.state = { ...step.state, placed: (step.state.placed ?? []).map((thing) => (thing.id === id && thing.kind === "tiltStep" ? { ...thing, drop } : thing)) };
}

const isHere = ({ presence, blackout }: PlayerState) => presence === "here" && !blackout;

/** Steht jemand mit den Füßen auf ihm? */
function standsOn(lie: TiltStepState, { x, y }: { readonly x: number; readonly y: number }): boolean {
  const top = topOf(lie, x);
  return top !== null && Math.abs(y - top) < ON;
}

const weighsOn = (lie: TiltStepState, player: PlayerState | undefined): boolean =>
  player !== undefined && isHere(player) && standsOn(lie, player.position) && alongStep(lie, player.position.x) > TIPS_AT;

/** So tief darf er höchstens kippen. */
export function mostDrop({ items }: GameContent, { item, fields }: Pick<TiltStepState, "item" | "fields">): number {
  const def = items.find(({ id }) => id === item);
  return ((def?.kind === "fixture" && def.tilt?.steepness) || 0) * fields;
}

/** Wie tief er hier kippen könnte: bis zum Boden unter seinem Ende, aber nie steiler als erlaubt. */
function dropOf(content: GameContent, world: World, lie: TiltStepState): number {
  const most = mostDrop(content, lie);
  for (let drop = 1; drop < most; drop++) {
    const column = lie.x + lie.side * (Math.ceil(reachOf({ ...lie, drop })) - 1);
    if (world.isSolid(column, lie.y + drop)) return drop;
  }
  return most;
}

/** Bis hierher kommt er an dieser Stelle hinunter, auch nur im Vorbeischwingen. */
function sweepTo(tipped: TiltStepState, x: number): number {
  const top = topOf(tipped, x);
  const along = (x - wallEdge(tipped)) * tipped.side;
  if (top !== null || along < 0 || along > tipped.fields) return top ?? -Infinity;
  return tipped.y + Math.min(tipped.drop, Math.sqrt(tipped.fields ** 2 - along ** 2));
}

/** Ist unter ihm etwas im Weg: Festes, Aufgestelltes, eine Figur oder ein Tier? */
function isBlockedBelow({ content, state }: Step, world: World, lie: TiltStepState, drop: number): boolean {
  const tipped = { ...lie, drop };
  for (const [column, { x }] of tilesOf(lie).entries()) {
    const low = lie.y + depthIn(tipped, column);
    for (let row = lie.y; row < low - EPSILON; row++) {
      if (world.isSolid(x, row) || (row > lie.y && holdsPlaced(state, { x, y: row }))) return true;
    }
  }
  const isInWay = (x: number, y: number, width: number, height: number) => {
    const nearest = [x - width / 2, x, x + width / 2].map((edge) => sweepTo(tipped, edge));
    return y > lie.y + ON && nearest.some((low) => y - height < low);
  };
  const { width, height } = content.tuning.player;
  return (
    state.players.some(({ presence, position }) => presence !== "gone" && isInWay(position.x, position.y, width, height)) ||
    strandedOf(state).some((actor) => {
      const def = speciesOf(content, actor);
      return def !== undefined && isInWay(actor.position.x, actor.position.y, def.width, def.height);
    }) ||
    bossesOf(state).some((boss) => {
      const setup = setupOf(content, boss.id);
      if (!setup || boss.mode === "settled") return false;
      const { left, right, top, bottom } = boxesOf(setup.def, boss).body;
      return isInWay((left + right) / 2, bottom, right - left, bottom - top);
    })
  );
}

/** Wer auf die äußere Hälfte tritt, kippt ihn. `before`: wo alle eben noch waren. */
export function tipSteps(step: Step, before: readonly PlayerState[]): void {
  for (const lie of tiltStepsOf(step.state.placed)) {
    if (lie.drop > 0) continue;
    const heavy = step.state.players.find((player) => weighsOn(lie, player));
    if (!heavy) continue;
    const world = step.worldOf(step.state);
    const drop = dropOf(step.content, world, lie);
    const name = { player: heavy.id, x: lie.x, y: lie.y, placed: lie.id };
    if (drop > 0 && !isBlockedBelow(step, world, lie, drop)) {
      updateTiltStep(step, lie.id, drop);
      emit(step, "tiltStepTipped", name);
    } else if (!weighsOn(lie, before.find(({ id }) => id === heavy.id))) emit(step, "tiltStepStuck", name);
  }
}

/** Der gekippte Steg, an dessen unterem Ende die Figur steht. Solange jemand auf ihm ist, bleibt er liegen. */
export function nearbyStep(content: GameContent, state: GameState, player: PlayerState): TiltStepState | null {
  const { reach } = content.tuning.player;
  const { x, y } = player.position;
  return (
    tiltStepsOf(state.placed).find(
      (lie) =>
        lie.drop > 0 &&
        Math.abs(x - outerEdge(lie)) <= BESIDE &&
        y > lie.y + lie.drop - ON &&
        y - content.tuning.player.height <= lie.y + lie.drop + reach &&
        !state.players.some(({ presence, position }) => presence !== "gone" && standsOn(lie, position)) &&
        !strandedOf(state).some(({ position }) => standsOn(lie, position)),
    ) ?? null
  );
}

/** Zeigt sie genau auf diesen Steg? */
export function isStepAimed(content: GameContent, state: GameState, player: PlayerState): boolean {
  const { aim } = player.control.lastInput;
  const lie = aim && nearbyStep(content, state, player);
  return lie != null && coversTile(lie, { x: Math.floor(aim?.x ?? 0), y: Math.floor(aim?.y ?? 0) });
}

export function raiseStep(step: Step, id: PlayerId, lie: TiltStepState): void {
  if (!findPlayer(step.state, id)) return;
  updateTiltStep(step, lie.id, 0);
  emit(step, "tiltStepRaised", { player: id, x: lie.x, y: lie.y, placed: lie.id });
}
