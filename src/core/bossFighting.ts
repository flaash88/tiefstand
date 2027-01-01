import { STEP_SECONDS, type BossObject, type BossState, type FallingRock, type PlayerId, type PlayerState, type Vec2 } from "../contracts";
import { buildingsIn, returnBuildings } from "./bossArena";
import { boxesOf, boxOfTile, findBoss, nameOfBoss, overlaps, reachOf, sectionOf, updateBoss, type BossSetup, type Box } from "./bossState";
import { hurtPlayer } from "./fighting";
import { clamp, EPSILON } from "./geometry";
import { planLimeback } from "./limeback";
import { randomAt } from "./random";
import { emit, type Step } from "./step";
import { countDown } from "./stranded";
import type { World } from "./world";

const PLANS = { limeback: planLimeback };
/** So weit fliegt, wen ein Stein trifft. */
const ROCK_KNOCKBACK = 3;
const PILLAR_WIDTH = 2;
/** Eine Säule, die er beim Losrollen schon berührt, hält ihn nicht auf. */
const TOO_NEAR = 0.5;

/** Ein Schritt im Kampf: Wer in der Arena steht, ist `fighters`, mindestens einer. */
export function fightOn(step: Step, setup: BossSetup, fighters: readonly PlayerState[]): void {
  const { def } = setup;
  const boss = findBoss(step.state, setup.object.id);
  if (!boss) return;
  const { phase } = boss.action;
  const elapsedSeconds = boss.action.elapsedSeconds + STEP_SECONDS;
  const attack = boss.action.attack === undefined ? undefined : def.attacks[boss.action.attack];
  const isOver = (seconds: number) => elapsedSeconds >= seconds - EPSILON;
  const rest = () => updateBoss(step, boss.id, { action: { phase: "idle", elapsedSeconds: 0 }, pauseSeconds: sectionOf(def, boss).pauseSeconds, moving: 0 });
  const goOn = () => updateBoss(step, boss.id, { action: { ...boss.action, elapsedSeconds } });

  if (phase === "idle") return think(step, setup, boss, elapsedSeconds, fighters);
  if (phase === "wake") return isOver(def.wakeSeconds) ? rest() : goOn();
  if (phase === "open") return isOver(def.openSeconds) ? rest() : goOn();
  if (phase === "dazed") return isOver(sectionOf(def, boss).dazedSeconds ?? 0) ? rest() : goOn();
  if (!attack) return rest();
  if (phase === "recover") return isOver(attack.recoverSeconds) ? rest() : goOn();
  if (phase === "announce") {
    if (!isOver(attack.announceSeconds)) return goOn();
    updateBoss(step, boss.id, { action: { ...boss.action, phase: "attack", elapsedSeconds: 0, struck: [] } });
    emit(step, "bossAttacked", { ...nameOfBoss(boss), attack: boss.action.attack ?? "" });
    if (attack.rocks) loosenRocks(step, setup, fighters, attack.rocks);
    return;
  }

  goOn();
  const isStopped = attack.speed !== undefined && charge(step, setup, attack.speed);
  strike(step, setup, fighters);
  if (!isStopped && isOver(attack.attackSeconds)) finish(step, setup);
}

const nearest = (boss: BossState, fighters: readonly PlayerState[]) =>
  fighters.reduce((best, other) => (Math.abs(other.position.x - boss.position.x) < Math.abs(best.position.x - boss.position.x) ? other : best));

function think(step: Step, setup: BossSetup, boss: BossState, elapsedSeconds: number, fighters: readonly PlayerState[]): void {
  const plan = PLANS[setup.def.behavior](setup, boss, nearest(boss, fighters));
  updateBoss(step, boss.id, { facing: plan.facing, pauseSeconds: countDown(boss.pauseSeconds), action: { ...boss.action, elapsedSeconds } });
  if (plan.attack !== undefined) {
    const { announceSeconds = 0 } = setup.def.attacks[plan.attack] ?? {};
    updateBoss(step, boss.id, { moving: 0, action: { phase: "announce", elapsedSeconds: 0, attack: plan.attack } });
    emit(step, "bossAnnounced", { ...nameOfBoss(boss), attack: plan.attack, seconds: announceSeconds });
    return;
  }
  walk(step, setup, plan.walk);
  if (plan.needsPillar && !boss.rocks.some(({ pillar }) => pillar !== undefined)) loosenPillar(step, setup, boss);
}

/** Bewegt ihn auf seinem Boden zur Seite und meldet, ob er dabei an dessen Rand kam. Was im Weg steht, löst sich. */
export function walk(step: Step, setup: BossSetup, speed: number): boolean {
  const { object, def } = setup;
  const boss = findBoss(step.state, object.id);
  if (!boss) return false;
  const { width, shoves } = sectionOf(def, boss);
  const wanted = boss.position.x + speed * STEP_SECONDS;
  const x = clamp(wanted, object.floor.from + width / 2, object.floor.to - width / 2);
  const isMoving = Math.abs(x - boss.position.x) > EPSILON;
  if (isMoving || boss.moving !== 0) updateBoss(step, boss.id, { position: { x, y: boss.position.y }, moving: isMoving ? speed : 0 });
  if (isMoving && shoves) {
    const { body } = boxesOf(def, { ...boss, position: { x, y: boss.position.y } });
    returnBuildings(step, buildingsIn(step, object).filter((tile) => overlaps(boxOfTile(tile), body)));
  }
  return speed !== 0 && x !== wanted;
}

/** Ein Angriff im Lauf. Meldet, ob ihn etwas aufgehalten hat. */
function charge(step: Step, setup: BossSetup, speed: number): boolean {
  const { object, def } = setup;
  const before = findBoss(step.state, object.id);
  if (!before) return true;
  const side = before.facing === "right" ? 1 : -1;
  const isAtEdge = walk(step, setup, side * speed);
  const boss = findBoss(step.state, object.id);
  if (!boss) return true;
  const { width, bumps, dazedSeconds } = sectionOf(def, boss);
  const frontOf = ({ position }: BossState) => position.x + (side * width) / 2;
  const [from, to] = [frontOf(before) - side * TOO_NEAR, frontOf(boss)];
  const pillar = bumps === undefined ? -1 : (object.pillars ?? []).findIndex((x, index) => boss.pillars[index] && (x - from) * side >= 0 && (to - x) * side >= 0);
  if (pillar >= 0 && dazedSeconds !== undefined) {
    updateBoss(step, boss.id, {
      bumps: boss.bumps + 1,
      attacks: boss.attacks + 1,
      pillars: boss.pillars.map((stands, index) => stands && index !== pillar),
      moving: 0,
      action: { phase: "dazed", elapsedSeconds: 0 },
    });
    emit(step, "bossBumped", { ...nameOfBoss(boss), side, on: "pillar", pillar, counts: true });
    return true;
  }
  if (!isAtEdge) return false;
  emit(step, "bossBumped", { ...nameOfBoss(boss), side, on: "wall", counts: false });
  finish(step, setup);
  return true;
}

/** Der Angriff ist vorbei. Nach jedem dritten liegt er offen. */
function finish(step: Step, { object, def }: BossSetup): void {
  const boss = findBoss(step.state, object.id);
  if (!boss) return;
  const attacks = boss.attacks + 1;
  const isOpen = attacks % def.openAfterAttacks === 0;
  updateBoss(step, boss.id, { attacks, moving: 0, action: { ...boss.action, phase: isOpen ? "open" : "recover", elapsedSeconds: 0 } });
  if (isOpen) emit(step, "bossOpened", { ...nameOfBoss(boss), seconds: def.openSeconds });
}

const boxOfPlayer = (step: Step, { position: { x, y } }: PlayerState): Box => {
  const { width, height } = step.content.tuning.player;
  return { left: x - width / 2, right: x + width / 2, top: y - height, bottom: y };
};

function strike(step: Step, { object, def }: BossSetup, fighters: readonly PlayerState[]): void {
  const boss = findBoss(step.state, object.id);
  const attack = boss?.action.attack === undefined ? undefined : def.attacks[boss.action.attack];
  if (!boss || !attack) return;
  const box = reachOf(attack, boss);
  const { struck = [] } = boss.action;
  const { damage, knockback, breaksGuard } = attack;
  // Einen Schritt länger, damit es auch beim Aufschlag noch gilt.
  const trailSeconds = attack.rocks && boss.rocks.length > 0 ? Math.max(...boss.rocks.map(({ secondsLeft }) => secondsLeft)) + STEP_SECONDS : 0;
  const hit = fighters.filter((player) => {
    if (struck.includes(player.id) || !overlaps(boxOfPlayer(step, player), box)) return false;
    return hurtPlayer(step, player.id, { by: boss.boss, attacker: boss.id, damage, knockback, from: boss.position, breaksGuard, trailSeconds }) !== "missed";
  });
  const now = findBoss(step.state, object.id);
  if (hit.length > 0 && now?.action.phase === "attack") updateBoss(step, boss.id, { action: { ...now.action, struck: [...struck, ...hit.map(({ id }) => id)] } });
}

// ---- Was von der Decke kommt ----

function addRocks(step: Step, setup: BossSetup, rocks: readonly FallingRock[]): void {
  const boss = findBoss(step.state, setup.object.id);
  if (!boss) return;
  updateBoss(step, boss.id, { rocks: [...boss.rocks, ...rocks] });
  for (const rock of rocks) emit(step, "rockLoosened", { at: landingOf(step.worldOf(step.state), setup.object, rock), seconds: rock.secondsLeft, ...(rock.pillar !== undefined && { pillar: rock.pillar }) });
}

/** Einer fällt dorthin, wo gerade jemand steht, die übrigen links und rechts davon. */
function loosenRocks(step: Step, setup: BossSetup, fighters: readonly PlayerState[], count: number): void {
  const { rocks } = setup.def;
  if (!rocks) return;
  const { from, to } = setup.object.floor;
  const places = fighters.map(({ position }) => position.x);
  const [middle = from] = places;
  for (let i = 1; places.length < count; i++) places.push(middle + (i % 2 === 1 ? 1 : -1) * Math.ceil(i / 2) * rocks.spread);
  addRocks(step, setup, places.slice(0, count).map((x) => ({ x: clamp(x, from, to), secondsLeft: rocks.fallSeconds })));
}

function loosenPillar(step: Step, setup: BossSetup, { id, position }: BossState): void {
  const { rocks } = setup.def;
  const places = (setup.object.pillars ?? []).map((x, pillar) => ({ x, pillar }));
  if (!rocks || places.length === 0) return;
  // Nicht auf ihn drauf, sonst käme er nicht in Schwung.
  const free = places.filter(({ x }) => Math.abs(x - position.x) > sectionOf(setup.def, { section: 0 }).width);
  const choice = free.length > 0 ? free : places;
  const chosen = choice[Math.floor(randomAt(step.state, `saeule:${id}`) * choice.length)];
  if (chosen) addRocks(step, setup, [{ ...chosen, secondsLeft: rocks.fallSeconds }]);
}

/** Wo er aufschlägt: auf dem Ersten, was darunter fest ist, also auch auf einem Steg über dem Kopf. Eine Säule steht immer am Boden. */
export function landingOf(world: World, object: BossObject, { x, pillar }: Pick<FallingRock, "x" | "pillar">): Vec2 {
  const floor = object.y + 1;
  if (pillar !== undefined) return { x, y: floor };
  let { y } = object.arena;
  while (y < floor && !world.isSolid(Math.floor(x), y)) y++;
  return { x, y };
}

/** Lässt alles weiterfallen, was sich gelöst hat. */
export function advanceRocks(step: Step, setup: BossSetup): void {
  const boss = findBoss(step.state, setup.object.id);
  const { rocks } = setup.def;
  if (!boss || !rocks || boss.rocks.length === 0) return;
  const moved = boss.rocks.map((rock) => ({ ...rock, secondsLeft: countDown(rock.secondsLeft) }));
  updateBoss(step, boss.id, { rocks: moved.filter(({ secondsLeft }) => secondsLeft > 0) });
  /** Wer schon einen davon abbekommen oder abgefangen hat. */
  const struck = new Set<PlayerId>();
  for (const rock of moved.filter(({ secondsLeft }) => secondsLeft === 0)) land(step, setup, rock, rocks, struck);
}

function land(step: Step, setup: BossSetup, rock: FallingRock, { damage, width }: { readonly damage: number; readonly width: number }, struck: Set<PlayerId>): void {
  const boss = findBoss(step.state, setup.object.id);
  if (!boss) return;
  const { pillar } = rock;
  const at = landingOf(step.worldOf(step.state), setup.object, rock);
  if (pillar !== undefined) updateBoss(step, boss.id, { pillars: boss.pillars.map((stands, index) => stands || index === pillar) });
  emit(step, "rockLanded", { at, ...(pillar !== undefined && { pillar }) });
  const half = (pillar === undefined ? width : PILLAR_WIDTH) / 2;
  const path: Box = { left: at.x - half, right: at.x + half, top: setup.object.arena.y, bottom: at.y };
  for (const player of step.state.players) {
    if (struck.has(player.id) || !overlaps(boxOfPlayer(step, player), path)) continue;
    const outcome = hurtPlayer(step, player.id, { by: boss.boss, attacker: "", damage, knockback: ROCK_KNOCKBACK, from: { x: at.x, y: player.position.y } });
    if (outcome !== "missed") struck.add(player.id);
  }
}
