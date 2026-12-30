import type { BossAttackId, BossState, PlayerState } from "../contracts";
import { sectionOf, type BossSetup } from "./bossState";

/** Was ein Boss als Nächstes tut, solange er nicht gerade angreift. */
export interface BossPlan {
  /** Tempo zur Seite, nach rechts positiv. */
  readonly walk: number;
  readonly facing: BossState["facing"];
  /** Diesen Angriff kündigt er jetzt an. */
  readonly attack?: BossAttackId;
  /** Es steht keine Säule mehr: Eine neue muss her, bevor er weitermacht. */
  readonly needsPillar?: boolean;
}

/** So lange versucht er, jemanden zu erreichen. Dann schlägt er dort zu, wo er steht. */
const PATIENCE = 4;
/** So viel innerhalb seiner Reichweite muss jemand stehen, bevor er ausholt. */
const MARGIN = 0.5;
/** Ohne Haus läuft er weg, wenn ihm jemand so nahe kommt, und hält erst in `CALM` Feldern Abstand wieder an. */
const SCARED = 4;
const CALM = 6.5;
/** Einen Angriff im Lauf beginnt er aus dieser Entfernung. */
const DASHES_WITHIN = 6;

const towards = (way: number): BossState["facing"] => (way < 0 ? "left" : "right");

/** Der Kalkrücken: drei Abschnitte, drei Arten sich zu bewegen. `prey` ist, wer ihm am nächsten steht. */
export function planLimeback({ object, def }: BossSetup, boss: BossState, prey: PlayerState): BossPlan {
  const section = sectionOf(def, boss);
  const way = prey.position.x - boss.position.x;
  const next = section.pattern[boss.attacks % section.pattern.length];
  const attack = next === undefined ? undefined : def.attacks[next];
  const isReady = boss.pauseSeconds === 0 && attack !== undefined;
  const speed = section.speed * (boss.wetSeconds > 0 ? (section.wetSpeedFactor ?? 1) : 1);

  if (section.bumps !== undefined) {
    if (!boss.pillars.includes(true)) return { walk: 0, facing: boss.facing, needsPillar: true };
    return { walk: 0, facing: towards(way), ...(isReady && { attack: next }) };
  }
  if (boss.wreckX === undefined) {
    const isNear = attack !== undefined && Math.abs(way) <= attack.to - MARGIN;
    if (isReady && (isNear || boss.action.elapsedSeconds >= PATIENCE)) return { walk: 0, facing: towards(way), attack: next };
    return { walk: isNear ? 0 : Math.sign(way) * speed, facing: towards(way) };
  }

  // Ohne Haus. Nass ist er zu müde zum Zwicken.
  const distance = Math.abs(way);
  if (isReady && boss.wetSeconds === 0 && distance <= (attack.speed === undefined ? attack.to : DASHES_WITHIN)) return { walk: 0, facing: towards(way), attack: next };
  const isFleeing = boss.moving !== 0 && Math.sign(boss.moving) !== Math.sign(way);
  if (distance < (isFleeing ? CALM : SCARED)) {
    const flight = way > 0 ? -1 : 1;
    const edge = flight < 0 ? object.floor.from + section.width / 2 : object.floor.to - section.width / 2;
    // In der Ecke dreht er sich um.
    return Math.abs(boss.position.x - edge) < 0.1 ? { walk: 0, facing: towards(way) } : { walk: flight * speed, facing: towards(flight) };
  }
  const home = boss.wreckX - boss.position.x;
  // Zu seinem alten Haus traut er sich nur, wenn dort niemand steht.
  const isGuarded = Math.abs(prey.position.x - boss.wreckX) < CALM && Math.sign(way) === Math.sign(home);
  return Math.abs(home) < 0.5 || (isGuarded && distance < CALM) ? { walk: 0, facing: towards(way) } : { walk: Math.sign(home) * speed, facing: towards(home) };
}
