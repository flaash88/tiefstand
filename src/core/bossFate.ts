import type { BossFate, BossFocus, BossState, CommandFailure, GameCommand, GameState, PlayerId, PlayerState } from "../contracts";
import { buildingsIn, returnBuildings } from "./bossArena";
import { walk } from "./bossFighting";
import { bossesOf, bossObjects, fightersIn, findBoss, fullHealth, isBossCrusted, isInArea, isInArena, nameOfBoss, setupOf, updateBoss, type BossSetup } from "./bossState";
import { applyEffects } from "./effects";
import { emit, type Step } from "./step";
import { changeTiles } from "./water";

/** So nah am Wasser ist er daheim. */
const ARRIVED = 0.1;

export function chooseFate(step: Step, player: PlayerState, { boss: id, fate }: Extract<GameCommand, { type: "chooseFate" }>): CommandFailure | null {
  const setup = setupOf(step.content, id);
  if (!setup) return "unknownId";
  const boss = findBoss(step.state, id);
  if (boss?.mode === "leading" || boss?.mode === "settled") return "alreadyDone";
  if (boss?.mode !== "yielded") return "notReady";
  // Zurückziehen geht von überall.
  if (fate !== null && !isInArena(setup.object, player)) return "wrongPlace";
  vote(step, boss, player.id, fate);
  return null;
}

function vote(step: Step, boss: BossState, player: PlayerId, fate: BossFate | null): void {
  if ((boss.votes[player] ?? null) === fate) return;
  const { [player]: _, ...others } = boss.votes;
  updateBoss(step, boss.id, { votes: fate === null ? others : { ...others, [player]: fate } });
  emit(step, "bossVoteChanged", { ...nameOfBoss(boss), player, fate });
}

/** Reißt die Verbindung, zählt keine Hand. */
export function withdrawFates(step: Step, player: PlayerId): void {
  for (const boss of bossesOf(step.state)) vote(step, boss, player, null);
}

/** Was für seinen Heimweg schon dasteht. */
const houseOf = (step: Step, { object, def }: BossSetup) => buildingsIn(step, object).filter((change) => change.tile === def.fates.release.needs.tile && isInArea(object.building, change));

/** Wollen alle dasselbe, ist es entschieden. Heim geht es erst mit einem neuen Haus. */
export function awaitFate(step: Step, setup: BossSetup, boss: BossState): void {
  const { object, def } = setup;
  const present = step.state.players.filter(({ presence }) => presence !== "gone").map(({ id }) => id);
  const [fate] = present.map((id) => boss.votes[id]);
  if (!fate || present.some((id) => boss.votes[id] !== fate)) return;
  if (fate === "release") {
    const { count } = def.fates.release.needs;
    const house = houseOf(step, setup).slice(0, count);
    if (house.length < count) return;
    const world = step.worldOf(step.state);
    changeTiles(step, house.map(({ x, y }) => ({ x, y, tile: world.originalAt(x, y) })));
  }
  returnBuildings(step, buildingsIn(step, object));
  updateBoss(step, boss.id, { fate, votes: {}, mode: fate === "release" ? "leading" : "yielded" });
  emit(step, "bossFateChosen", { ...nameOfBoss(boss), fate });
  applyEffects(step, [{ do: "decide", decision: def.fates.decision, option: def.fates[fate].option }], null, present);
  if (fate === "slay") settleBoss(step, setup, fate);
}

/** Er folgt, solange jemand vor ihm auf dem Weg zum Wasser ist. */
export function followHome(step: Step, setup: BossSetup, boss: BossState): void {
  const { object, def } = setup;
  const way = object.homeX - boss.position.x;
  const side = way < 0 ? -1 : 1;
  const isLed = fightersIn(step.state, object).some(({ position }) => (position.x - boss.position.x) * side > 0);
  if (isLed) updateBoss(step, boss.id, { facing: side < 0 ? "left" : "right" });
  walk(step, setup, isLed ? side * def.fates.release.walkSpeed : 0);
  const { position } = findBoss(step.state, boss.id) ?? boss;
  if ((object.homeX - position.x) * side < ARRIVED) settleBoss(step, setup, "release");
}

function settleBoss(step: Step, { object, def }: BossSetup, fate: BossFate): void {
  updateBoss(step, object.id, { mode: "settled", moving: 0 });
  const boss = findBoss(step.state, object.id);
  if (boss) emit(step, "bossSettled", { ...nameOfBoss(boss), fate });
  applyEffects(step, def.fates[fate].effects, null);
}

/** Was die Oberfläche über den Boss zeigt, in dessen Arena die Figur steht. */
export function bossFocus(step: Pick<Step, "content" | "worldOf" | "events">, state: GameState, player: PlayerState): BossFocus | null {
  const { content } = step;
  const object = bossObjects(content).find((candidate) => isInArena(candidate, player));
  const boss = object && findBoss(state, object.id);
  const setup = boss && setupOf(content, boss.id);
  if (!boss || !setup || boss.mode === "settled") return null;
  const { needs } = setup.def.fates.release;
  return {
    id: boss.id,
    boss: boss.boss,
    mode: boss.mode,
    section: boss.section,
    maxHealth: setup.def.sections.map((_, section) => fullHealth(setup.def, { section, healthFactor: boss.healthFactor })),
    health: boss.health,
    isCrusted: isBossCrusted(boss),
    ...(boss.mode === "yielded" && { house: { built: Math.min(needs.count, houseOf({ ...step, state }, setup).length), needed: needs.count } }),
    votes: boss.votes,
    losses: boss.losses,
  };
}

const isAlone = ({ players }: GameState): boolean => players.filter(({ presence }) => presence !== "gone").length === 1;

/** Steht die Uhr still? Nur wer allein gegen einen Boss kämpft, bekommt die Zeit geschenkt. */
export const isClockHeld = (state: GameState): boolean =>
  isAlone(state) && bossesOf(state).some(({ mode, hunts }) => (mode === "fighting" || mode === "resting") && hunts.length > 0);
