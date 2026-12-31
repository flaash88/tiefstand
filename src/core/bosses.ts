import { STEP_SECONDS, type BossState, type ObjectId, type PlayerId } from "../contracts";
import { restoreArena } from "./bossArena";
import { awaitFate, followHome } from "./bossFate";
import { advanceRocks, fightOn } from "./bossFighting";
import { bossObjects, boxesOf, boxOfTile, fightersIn, findBoss, freshSection, homeOf, isFighting, nameOfBoss, overlaps, playersIn, setupOf, updateBoss, type BossSetup } from "./bossState";
import { soakBoss, weatherBoss } from "./bossWater";
import { EPSILON, firstTile, lastTile } from "./geometry";
import { emit, type Step } from "./step";

/** Ist die Arena so lange leer, legt er sich wieder hin, und der Abschnitt beginnt von vorn. */
const FORGETS_AFTER = 10;

/** Lässt jeden Boss einen Schritt weitermachen, sobald sein Platz trocken liegt. */
export function advanceBosses(step: Step): void {
  for (const { id } of bossObjects(step.content)) {
    const setup = setupOf(step.content, id);
    if (setup) advanceBoss(step, setup);
  }
}

function advanceBoss(step: Step, setup: BossSetup): void {
  const { object } = setup;
  const before = findBoss(step.state, object.id);
  if (!before) return strandBoss(step, setup);
  if (before.mode === "settled") return;
  if (isInWater(step, setup, before)) soakBoss(step, object.id);
  else weatherBoss(step, before);
  hunt(step, object.id, isFighting(before) ? fightersIn(step.state, object).map(({ id }) => id) : []);
  advanceRocks(step, setup);
  const boss = findBoss(step.state, object.id);
  if (!boss) return;
  switch (boss.mode) {
    case "waiting":
      return watch(step, setup, boss);
    case "fighting":
      return fight(step, setup, boss);
    case "resting":
      return catchBreath(step, setup, boss);
    case "yielded":
      return awaitFate(step, setup, boss);
    case "leading":
      followHome(step, setup, boss);
  }
}

function strandBoss(step: Step, { object, def }: BossSetup): void {
  if (step.worldOf(step.state).isWet(object.x, object.y)) return;
  const boss: BossState = {
    id: object.id,
    boss: def.id,
    mode: "waiting",
    ...freshSection(def, 0),
    position: homeOf(object),
    facing: "left",
    hunts: [],
    wetSeconds: 0,
    pillars: (object.pillars ?? []).map(() => true),
    rocks: [],
    losses: 0,
    votes: {},
  };
  step.state = { ...step.state, bosses: [...(step.state.bosses ?? []), boss] };
  emit(step, "bossStranded", nameOfBoss(boss));
}

/** Steht er im Wasser, oder läuft gerade welches über ihn? */
function isInWater(step: Step, { def }: BossSetup, boss: BossState): boolean {
  const { body } = boxesOf(def, boss);
  if (step.state.water.spills?.some(({ cells }) => cells.some((cell) => overlaps(boxOfTile(cell), body)))) return true;
  const world = step.worldOf(step.state);
  const row = lastTile(body.bottom);
  for (let x = firstTile(body.left); x <= lastTile(body.right); x++) if (world.isWet(x, row)) return true;
  return false;
}

function hunt(step: Step, id: ObjectId, hunts: readonly PlayerId[]): void {
  const before = findBoss(step.state, id)?.hunts ?? [];
  if (before.length !== hunts.length || before.some((player, index) => player !== hunts[index])) updateBoss(step, id, { hunts });
}

/** Er liegt da, bis jemand nahe kommt oder ihn trifft. */
function watch(step: Step, { object, def }: BossSetup, boss: BossState): void {
  const fighters = fightersIn(step.state, object);
  const isHit = boss.hitAtTick === step.state.tick;
  if (fighters.length === 0 || !(isHit || fighters.some(({ position }) => Math.abs(position.x - boss.position.x) <= def.wakesWithin))) return;
  // Gebautes bleibt stehen: Wer sich vorbereitet hat, soll etwas davon haben.
  restoreArena(step, object, true);
  updateBoss(step, boss.id, { mode: "fighting", action: { phase: "wake", elapsedSeconds: 0 }, hunts: fighters.map(({ id }) => id) });
  emit(step, "bossWoke", { ...nameOfBoss(boss), section: boss.section, seconds: def.wakeSeconds });
}

function fight(step: Step, setup: BossSetup, boss: BossState): void {
  if (boss.health === 0) return endSection(step, setup, boss);
  const fighters = fightersIn(step.state, setup.object);
  if (fighters.length === 0) return wait(step, setup, boss);
  if (boss.absentSeconds !== undefined || boss.lost) updateBoss(step, boss.id, { absentSeconds: undefined, lost: undefined });
  fightOn(step, setup, fighters);
}

/** Drinnen steht niemand mehr: Entweder sind alle gefallen, oder sie sind gegangen. */
function wait(step: Step, setup: BossSetup, boss: BossState): void {
  const inside = playersIn(step.state, setup.object);
  const fallen = inside.filter(({ blackout }) => blackout);
  const lost = boss.lost ?? (fallen.length > 0 ? { fromStart: fallen.some(({ fighter }) => fighter?.difficulty === "harsh") } : undefined);
  const absentSeconds = inside.length > 0 ? undefined : (boss.absentSeconds ?? 0) + STEP_SECONDS;
  if (absentSeconds !== undefined && (lost || absentSeconds >= FORGETS_AFTER - EPSILON)) return restart(step, setup, boss, lost);
  updateBoss(step, boss.id, { absentSeconds, lost, moving: 0, ...(boss.action.phase !== "idle" && { action: { phase: "idle", elapsedSeconds: 0 } }) });
}

/** Alles steht wieder da wie zuvor, und er wartet auf den nächsten Versuch. */
function restart(step: Step, { object, def }: BossSetup, boss: BossState, lost: BossState["lost"]): void {
  const section = lost?.fromStart ? 0 : boss.section;
  const losses = boss.losses + (lost ? 1 : 0);
  restoreArena(step, object);
  updateBoss(step, boss.id, {
    ...freshSection(def, section),
    mode: "waiting",
    position: homeOf(object),
    facing: "left",
    wetSeconds: 0,
    pillars: boss.pillars.map(() => true),
    rocks: [],
    healthFactor: undefined,
    absentSeconds: undefined,
    lost: undefined,
    losses,
    ...(section === 0 && { wreckX: undefined }),
  });
  emit(step, "bossWaits", { ...nameOfBoss({ ...boss, position: homeOf(object) }), section, isLoss: lost !== undefined, losses });
}

function endSection(step: Step, { object, def }: BossSetup, boss: BossState): void {
  const isLast = boss.section === def.sections.length - 1;
  // Bricht das Haus, bleibt es liegen, wo er gerade ist.
  const losesHouse = def.sections[boss.section]?.isClosed === true;
  updateBoss(step, boss.id, { mode: isLast ? "yielded" : "resting", moving: 0, rocks: [], action: { phase: "idle", elapsedSeconds: 0 }, ...(losesHouse && { wreckX: boss.position.x }) });
  emit(step, "bossSectionEnded", { ...nameOfBoss(boss), section: boss.section, seconds: isLast ? 0 : def.restSeconds });
  if (!isLast) return;
  restoreArena(step, object);
  updateBoss(step, boss.id, { hunts: [], votes: {} });
  emit(step, "bossYielded", nameOfBoss(boss));
}

function catchBreath(step: Step, { def }: BossSetup, boss: BossState): void {
  const elapsedSeconds = boss.action.elapsedSeconds + STEP_SECONDS;
  if (elapsedSeconds < def.restSeconds - EPSILON) return updateBoss(step, boss.id, { action: { phase: "idle", elapsedSeconds } });
  const section = boss.section + 1;
  updateBoss(step, boss.id, { ...freshSection(def, section, boss.healthFactor), mode: "fighting" });
  emit(step, "bossSectionStarted", { ...nameOfBoss(boss), section });
}
