import type { BossState, ObjectId } from "../contracts";
import { findBoss, isBossCrusted, nameOfBoss, updateBoss } from "./bossState";
import { emit, type Step } from "./step";
import { countDown, wetSecondsOf } from "./stranded";

/** Wasser trifft ihn. */
export function soakBoss(step: Step, id: ObjectId): void {
  const boss = findBoss(step.state, id);
  const wetSeconds = wetSecondsOf(step.content);
  if (!boss || boss.wetSeconds === wetSeconds || boss.mode === "settled") return;
  if (boss.wetSeconds === 0) emit(step, "bossSoaked", nameOfBoss(boss));
  if (isBossCrusted(boss)) emit(step, "bossCrustChanged", { ...nameOfBoss(boss), change: "dissolved" });
  updateBoss(step, id, { wetSeconds });
}

/** Lässt trocknen und wieder verkrusten. */
export function weatherBoss(step: Step, boss: BossState): void {
  const { crust } = boss;
  const wetSeconds = countDown(boss.wetSeconds);
  const brokenSeconds = countDown(crust?.brokenSeconds ?? 0);
  if (wetSeconds === boss.wetSeconds && brokenSeconds === (crust?.brokenSeconds ?? 0)) return;
  const change = { wetSeconds, crust: crust && { hits: crust.brokenSeconds > 0 && brokenSeconds === 0 ? 0 : crust.hits, brokenSeconds } };
  updateBoss(step, boss.id, change);
  if (boss.wetSeconds > 0 && wetSeconds === 0) emit(step, "bossDried", nameOfBoss(boss));
  if (!isBossCrusted(boss) && isBossCrusted({ ...boss, ...change })) emit(step, "bossCrustChanged", { ...nameOfBoss(boss), change: "returned" });
}
