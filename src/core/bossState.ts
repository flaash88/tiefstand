import type { Area, BossArena, BossAttackDef, BossDef, BossObject, BossSectionDef, BossState, GameContent, GameState, ObjectId, PlayerState, TilePos, Vec2 } from "../contracts";
import { clamp } from "./geometry";
import type { Step } from "./step";

/** Ein Boss mit allem, was über ihn feststeht. */
export interface BossSetup {
  readonly object: BossObject;
  readonly def: BossDef;
}

export const bossObjects = ({ map }: GameContent): readonly BossObject[] => map.objects.filter((object): object is BossObject => object.kind === "boss");

export function setupOf(content: GameContent, id: ObjectId): BossSetup | undefined {
  const object = bossObjects(content).find((candidate) => candidate.id === id);
  const def = content.bosses?.find((candidate) => candidate.id === object?.boss);
  return object && def && { object, def };
}

export const bossesOf = ({ bosses = [] }: GameState): readonly BossState[] => bosses;
export const findBoss = (state: GameState, id: ObjectId): BossState | undefined => bossesOf(state).find((boss) => boss.id === id);

export function updateBoss(step: Step, id: ObjectId, change: Partial<BossState>): void {
  step.state = { ...step.state, bosses: bossesOf(step.state).map((boss) => (boss.id === id ? { ...boss, ...change } : boss)) };
}

export const nameOfBoss = ({ id, boss, position }: BossState) => ({ boss: id, kind: boss, at: position });

export function sectionOf(def: BossDef, { section }: Pick<BossState, "section">): BossSectionDef {
  const found = def.sections[section] ?? def.sections.at(-1);
  if (!found) throw new Error(`Boss ${def.id}: kein Abschnitt`);
  return found;
}

/** Volles Leben in diesem Abschnitt, zu zweit mehr. */
export const fullHealth = (def: BossDef, boss: Pick<BossState, "section" | "healthFactor">): number => Math.round(sectionOf(def, boss).health * (boss.healthFactor ?? 1));

/** So liegt er da, wenn dieser Abschnitt beginnt. */
export const freshSection = (def: BossDef, section: number, healthFactor?: number): Pick<BossState, "section" | "health" | "action" | "attacks" | "pauseSeconds" | "bumps" | "crust" | "moving"> => ({
  section,
  health: fullHealth(def, { section, healthFactor }),
  action: { phase: "idle", elapsedSeconds: 0 },
  attacks: 0,
  pauseSeconds: sectionOf(def, { section }).pauseSeconds,
  bumps: 0,
  crust: sectionOf(def, { section }).crustHits === undefined ? null : { hits: 0, brokenSeconds: 0 },
  moving: 0,
});

export const homeOf = ({ x, y }: BossObject): Vec2 => ({ x: x + 0.5, y: y + 1 });

// ---- Wer ist in der Arena? ----

export const isInArea = ({ x, y, width, height }: Area, at: Vec2): boolean => at.x >= x && at.x < x + width && at.y >= y && at.y < y + height;

/** Steht die Figur in der Arena? Gemessen wird knapp über den Füßen, sonst zählte der Boden darunter. */
export const isInArena = ({ arena }: BossArena, { position: { x, y } }: Pick<PlayerState, "position">): boolean => isInArea(arena, { x, y: y - 0.01 });

export const playersIn = (state: GameState, object: BossArena): readonly PlayerState[] =>
  state.players.filter((player) => player.presence !== "gone" && isInArena(object, player));

/** Wer drinnen noch auf den Beinen ist. Wer gerade nicht verbunden ist, wird nicht gejagt. */
export const fightersIn = (state: GameState, object: BossArena): readonly PlayerState[] =>
  playersIn(state, object).filter(({ presence, blackout }) => presence === "here" && !blackout);

/** Der Boss, in dessen Arena dieser Punkt liegt, solange nichts entschieden ist. */
export const arenaAt = (content: GameContent, state: GameState, at: Vec2): BossObject | undefined =>
  bossObjects(content).find((object) => isInArea(object.arena, at) && findBoss(state, object.id)?.mode !== "settled");

export const isFighting = ({ mode }: BossState): boolean => mode === "fighting" || mode === "resting";

// ---- Umriss ----

export interface Box {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

/** Was an ihm gerade verwundbar ist, und woran alles abprallt. */
export function boxesOf(def: BossDef, boss: BossState): { readonly soft: Box | null; readonly body: Box } {
  const { width, height, softHeight, isClosed } = sectionOf(def, boss);
  const { x, y } = boss.position;
  const body = { left: x - width / 2, right: x + width / 2, top: y - height, bottom: y };
  if (isClosed && !isExposed(boss)) return { soft: null, body };
  return { soft: softHeight === undefined ? body : { ...body, top: y - softHeight }, body };
}

/** Liegt er offen da? Dann zählt jeder Treffer als Schwachstelle. */
export const isExposed = ({ action }: BossState): boolean => action.phase === "open" || action.phase === "dazed";

export const nearestIn = ({ left, right, top, bottom }: Box, { x, y }: Vec2): Vec2 => ({ x: clamp(x, left, right), y: clamp(y, top, bottom) });

export function gapToBox(box: Box, from: Vec2): number {
  const at = nearestIn(box, from);
  return Math.hypot(from.x - at.x, from.y - at.y);
}

/** Was dieser Angriff gerade trifft. */
export function reachOf({ from, to, height }: BossAttackDef, { position: { x, y }, facing }: BossState): Box {
  const forward = facing === "right" ? 1 : -1;
  return { left: x + Math.min(from * forward, to * forward), right: x + Math.max(from * forward, to * forward), top: y - height, bottom: y };
}

export const overlaps = (a: Box, b: Box): boolean => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

export const boxOfTile = ({ x, y }: TilePos): Box => ({ left: x, right: x + 1, top: y, bottom: y + 1 });

/** Greift er so nah an diesem Feld gerade an, dass man dort nichts setzen kann? */
export const isBossContested = (content: GameContent, state: GameState, { x, y }: TilePos, radius: number): boolean =>
  bossesOf(state).some((boss) => {
    if (boss.mode !== "fighting" || (boss.action.phase !== "announce" && boss.action.phase !== "attack")) return false;
    const setup = setupOf(content, boss.id);
    return setup !== undefined && gapToBox(boxesOf(setup.def, boss).body, { x: x + 0.5, y: y + 0.5 }) < radius;
  });

export const isBossCrusted = ({ crust, wetSeconds }: BossState): boolean => crust !== null && crust.brokenSeconds === 0 && wetSeconds === 0;
