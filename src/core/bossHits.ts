import type { AttackDef, BossState, GameContent, GameState, ItemId, ObjectId, PlayerId, Vec2 } from "../contracts";
import { boxesOf, bossesOf, findBoss, fullHealth, gapToBox, isBossCrusted, isExposed, nameOfBoss, nearestIn, playersIn, sectionOf, setupOf, updateBoss, type Box } from "./bossState";
import { emit, type Step } from "./step";

/** Lässt sich gerade überhaupt etwas gegen ihn ausrichten? In der Ruhe zwischen zwei Abschnitten und nach dem Kampf nicht. */
const isTarget = ({ mode, action }: BossState) => (mode === "waiting" || mode === "fighting") && action.phase !== "wake";

export interface BossTarget {
  readonly id: ObjectId;
  readonly box: Box;
  /** Hier prallt es ab. */
  readonly isHard: boolean;
}

/** Was von hier aus an Bossen in Reichweite ist. Kommt man an eine verwundbare Stelle heran, zählt die. */
export function bossTargets(content: GameContent, state: GameState, from: Vec2, reach: number): readonly BossTarget[] {
  return bossesOf(state).flatMap((boss): readonly BossTarget[] => {
    const setup = setupOf(content, boss.id);
    if (!setup || !isTarget(boss)) return [];
    const { soft, body } = boxesOf(setup.def, boss);
    if (soft && gapToBox(soft, from) <= reach) return [{ id: boss.id, box: soft, isHard: false }];
    return gapToBox(body, from) <= reach ? [{ id: boss.id, box: body, isHard: true }] : [];
  });
}

/** Die Stelle, auf die man bei diesem Ziel zeigt. */
export const aimPoint = ({ box }: BossTarget, from: Vec2): Vec2 => nearestIn(box, from);

export interface BossBlow {
  readonly weapon: ItemId;
  readonly heavy: boolean;
  readonly strength: number;
  readonly isHard: boolean;
}

/** Ein Treffer: Schwachstelle, dann Kruste, wie bei den Kleinen. Umwerfen, heranziehen oder festhalten lässt er sich nicht. */
export function hitBoss(step: Step, player: PlayerId, id: ObjectId, attack: AttackDef, { weapon, heavy, strength, isHard }: BossBlow): void {
  const { combat } = step.content.tuning;
  const setup = setupOf(step.content, id);
  const before = findBoss(step.state, id);
  if (!combat || !setup || !before) return;
  const { def, object } = setup;
  const crusted = isBossCrusted(before);
  const report = { ...nameOfBoss(before), player, weapon, heavy, crusted };
  if (isHard || before.mode === "waiting") {
    // Wer ihn aus dem Schlaf holt, hat damit noch nichts gewonnen.
    emit(step, "bossHit", { ...report, damage: 0, weakSpot: false, glanced: true, isLast: false });
    updateBoss(step, id, { hitAtTick: step.state.tick });
    return;
  }
  // Der erste Treffer entscheidet, ob er es mit zweien zu tun hat.
  const healthFactor = before.healthFactor ?? (playersIn(step.state, object).length > 1 ? def.sharedHealthFactor : 1);
  const now = before.healthFactor === undefined ? before.health * healthFactor : before.health;
  const weakSpot = isExposed(before);
  const damage = strength * (weakSpot ? combat.weakSpotFactor : 1) * (crusted ? combat.crust.damageFactor : 1);
  const { bumps = 0 } = sectionOf(def, before);
  const least = bumps > 0 ? Math.ceil(fullHealth(def, { ...before, healthFactor }) * (1 - Math.min(1, before.bumps / bumps))) : 0;
  const health = Math.min(Math.round(now), Math.max(least, Math.round(now - damage)));
  const isLast = health === 0;
  emit(step, "bossHit", { ...report, damage: Math.round(now) - health, weakSpot, glanced: false, isLast });
  updateBoss(step, id, { health, healthFactor, hitAtTick: step.state.tick });
  if (!isLast && crusted && attack.kind === "strike" && attack.breaksCrust) crack(step, id, sectionOf(def, before).crustHits ?? 1);
}

function crack(step: Step, id: ObjectId, needed: number): void {
  const boss = findBoss(step.state, id);
  if (!boss?.crust) return;
  const hits = boss.crust.hits + 1;
  const isBroken = hits >= needed;
  updateBoss(step, id, { crust: { hits, brokenSeconds: isBroken ? (step.content.tuning.combat?.crust.brokenSeconds ?? 0) : 0 } });
  emit(step, "bossCrustChanged", { ...nameOfBoss(boss), change: isBroken ? "broken" : "cracked" });
}
