import type { BossDef, BossLook, BossState } from "../../contracts";
import type { PeacefulBoss } from "../../core/peaceful";
import { isBossCrusted, sectionOf } from "../../core/bossState";

/** So lange sieht er nach einem Treffer getroffen aus. */
const HURT_SECONDS = 0.18;
/** So lange vorher zeigen matte Kristalle, dass die Kruste wiederkommt. */
const FADING_SECONDS = 2;
/** Bilder pro Sekunde, solange er nur daliegt, steht oder frisst. */
const CALM_FPS = 7;
/** Wie viele Felder ein Durchgang beim Gehen und beim Rollen weit ist. */
const STRIDE = 2;
const TURN = 20;
/** So lange dauern Übergänge, die im Kern nur ein Teil von etwas Längerem sind. */
const KNEEL_SECONDS = 1.4;
const BUMP_SECONDS = 0.35;
const BURST_SECONDS = 1.1;
const RISE_SECONDS = 1;
const GET_UP_SECONDS = 0.5;
/** So lange dauert es, bis die sechs Stege auf ihm liegen, bis er zu Kalk geworden ist und bis er im Wasser verschwunden ist. Passt zu den Klängen. */
const HOUSE_SECONDS = 1.3;
const GONE_SECONDS = 5;
export const LEAVE_SECONDS = 2.4;
/** Ab diesem Teil von `dazed` kommt er wieder auf die Beine. */
const GETS_UP_AT = 0.7;

type Frames = Readonly<Record<string, number>>;

export interface BossPicture {
  readonly look: BossLook;
  readonly index: number;
}

/** Was sich nicht aus dem Zustand ablesen lässt. */
export interface Facts {
  readonly sinceHit: number;
  /** Irgendeine laufende Zeit. */
  readonly seconds: number;
  /** Weg in Blickrichtung, in Feldern. Beim Rollen seit dessen Beginn. */
  readonly way: number;
  /** Lag er noch, als das begann, was er gerade tut? */
  readonly wasLying: boolean;
  /** Das letzte Bild des Rollens. */
  readonly impactFrame: number;
  /** Seit wann er tut, was er gerade tut. Kam man erst später dazu: unendlich. */
  readonly sinceBegun: number;
}

/** In diesen Haltungen liegt er. */
export const isLyingIn = (pose: string): boolean => pose === "rest" || pose === "bare-cower";

type Shown = Pick<BossLook, "pose"> & Partial<Pick<BossLook, "after" | "impactFrame">> & { readonly index: number };

const once = (share: number, frames: number) => Math.min(frames - 1, Math.max(0, Math.floor(share * frames + 1e-6)));
const circle = (turns: number, frames: number) => Math.floor((((turns % 1) + 1) % 1) * frames + 1e-6) % frames;

/** Welches Bild den Boss gerade zeigt. `null`: Er ist nicht mehr da. */
export function pictureOf(boss: BossState, def: BossDef, facts: Facts, frames: Frames): BossPicture | null {
  if (boss.mode === "settled" && !(boss.fate === "slay" ? frames.gone : facts.sinceBegun < LEAVE_SECONDS)) return null;
  const { index, ...shown } = shownOf(boss, def, facts, frames);
  const isBare = boss.wreckX !== undefined && shown.pose !== "burst";
  const damage = isBare ? 0 : damageOf(boss);
  return {
    look: { ...shown, inSea: false, crust: isBare ? "none" : crustOf(boss), wet: boss.wetSeconds > 0, hurt: facts.sinceHit < HURT_SECONDS, ...(damage > 0 && { damage }) },
    index,
  };
}

const damageOf = ({ bumps }: BossState): 0 | 1 | 2 | 3 => (bumps >= 3 ? 3 : bumps === 2 ? 2 : bumps === 1 ? 1 : 0);

function crustOf(boss: BossState): BossLook["crust"] {
  const { crust, wetSeconds } = boss;
  if (!crust) return "none";
  if (isBossCrusted(boss)) return crust.hits > 0 ? "cracked" : "whole";
  return Math.max(wetSeconds, crust.brokenSeconds) <= FADING_SECONDS ? "fading" : "none";
}

function shownOf(boss: BossState, def: BossDef, facts: Facts, frames: Frames): Shown {
  const { mode, action, wreckX } = boss;
  const seconds = action.elapsedSeconds;
  const count = (pose: string) => frames[pose] ?? 1;
  const loop = (pose: string): Shown => ({ pose, index: Math.floor(facts.seconds * CALM_FPS) % count(pose) });
  const spread = (pose: string, share: number, more: Omit<Shown, "pose" | "index"> = {}): Shown => ({ pose, index: once(share, count(pose)), ...more });
  const isBare = wreckX !== undefined;
  const isRolling = !isBare && sectionOf(def, boss).bumps !== undefined;

  if (mode === "waiting") return loop(isBare ? "bare-cower" : "asleep");
  if (mode === "yielded") return loop("bare-cower");
  // Übrig bleibt ein Häufchen Kalk neben seinem Haus.
  if (mode === "settled" && boss.fate === "slay") return spread("gone", facts.sinceBegun / GONE_SECONDS);
  if (mode === "settled") return { pose: "home-walk", index: circle((facts.sinceBegun * def.fates.release.walkSpeed) / STRIDE, count("home-walk")) };
  if (mode === "leading") {
    if (facts.sinceBegun < HOUSE_SECONDS) return spread("house", facts.sinceBegun / HOUSE_SECONDS);
    return boss.moving === 0 ? loop("home") : { pose: "home-walk", index: circle(facts.way / STRIDE, count("home-walk")) };
  }
  if (mode === "resting") {
    if (isBare) return seconds < BURST_SECONDS ? spread("burst", seconds / BURST_SECONDS) : loop("bare-cower");
    return seconds < KNEEL_SECONDS ? spread("kneel", seconds / KNEEL_SECONDS) : loop("rest");
  }

  const attack = action.attack === undefined ? undefined : def.attacks[action.attack];
  const after = action.attack === "hammer" || action.attack === "sweep" ? { after: action.attack } : {};
  switch (action.phase) {
    case "wake":
      return isBare ? spread("bare-recover", seconds / def.wakeSeconds, { after: "rest" }) : spread("wake", seconds / def.wakeSeconds);
    case "announce": {
      const share = seconds / (attack?.announceSeconds ?? 1);
      if (isBare) return spread("bare-announce", share);
      return isRolling ? spread("curl", share, facts.wasLying ? { after: "rest" } : {}) : spread(`${action.attack}-announce`, share);
    }
    case "attack":
      if (isRolling) return { pose: "roll", index: circle(facts.way / TURN, count("roll")) };
      return spread(isBare ? "bare-attack" : (action.attack ?? ""), seconds / (attack?.attackSeconds ?? 1));
    case "recover":
      if (isRolling) return tumbled(seconds, attack?.recoverSeconds ?? 1, facts, spread, GETS_UP_AT);
      return spread(isBare ? "bare-recover" : "recover", seconds / (attack?.recoverSeconds ?? 1), after);
    case "open":
      if (isRolling) return tumbled(seconds, def.openSeconds, facts, spread);
      return spread(isBare ? "bare-open" : "open", seconds / def.openSeconds, after);
    case "dazed":
      return tumbled(seconds, sectionOf(def, boss).dazedSeconds ?? 1, facts, spread);
    case "idle":
      break;
  }

  if (!isBare) {
    if (boss.moving !== 0) return { pose: "walk", index: circle(facts.way / STRIDE, count("walk")) };
    return loop(isRolling && facts.wasLying ? "rest" : "stand");
  }
  const isWet = boss.wetSeconds > 0;
  if (boss.moving !== 0) {
    const pose = isWet ? "bare-wade" : "bare-run";
    return { pose, index: circle(facts.way / STRIDE, count(pose)) };
  }
  if (facts.wasLying && seconds < GET_UP_SECONDS) return spread("bare-recover", seconds / GET_UP_SECONDS, { after: "rest" });
  return loop(isWet ? "bare-calm" : "bare");
}

/** Erst prallt er auf, dann liegt er auf dem Rücken und kommt wieder hoch. `from`: Ab diesem Teil des Liegens, wenn es schnell gehen muss. */
function tumbled(seconds: number, whole: number, { impactFrame }: Facts, spread: (pose: string, share: number, more?: Omit<Shown, "pose" | "index">) => Shown, from = 0): Shown {
  if (seconds < BUMP_SECONDS) return spread("bump", seconds / BUMP_SECONDS, { impactFrame });
  // Im letzten Bild steht er, ganz gleich, wie die Rechenschritte fallen.
  return spread("dazed", from + ((1 - from) * (seconds - BUMP_SECONDS)) / Math.max(0.01, whole - BUMP_SECONDS - 0.04));
}

/** Wie weit er im Meer schon steht, 0 bis 1, und seit wann er herausschaut. */
export interface SeaState {
  readonly up: number;
  readonly peekSince: number | null;
}

/** Zwischen Liegen und Stehen steht er ruhig auf. `lapse`: vergangene Zeit seit dem letzten Bild, `way`: Weg in Blickrichtung. */
export function poseInSea(pose: PeacefulBoss["pose"], isWatched: boolean, state: SeaState, seconds: number, lapse: number, way: number, frames: Frames): BossPicture & { readonly state: SeaState } {
  const count = (name: string) => frames[name] ?? 1;
  const isUp = pose !== "asleep";
  const peekSeconds = count("peek") / CALM_FPS;
  const isPeeking = state.peekSince !== null && (seconds - state.peekSince < peekSeconds || (isWatched && !isUp));
  // Erst zieht er den Kopf ganz ein, dann steht er auf.
  const up = isPeeking ? state.up : Math.min(1, Math.max(0, state.up + ((isUp ? 1 : -1) * lapse) / RISE_SECONDS));
  const peekSince = isPeeking ? state.peekSince : up === 0 && isWatched && !isUp ? seconds : null;
  const next = { up, peekSince };
  const show = (name: string, index: number) => ({ look: { pose: name, inSea: true, crust: "none", wet: false, hurt: false } as const, index, state: next });
  if (peekSince !== null) return show("peek", Math.floor((seconds - peekSince) * CALM_FPS + 1e-6) % count("peek"));
  if (up === 0) return show("asleep", Math.floor(seconds * CALM_FPS) % count("asleep"));
  if (up < 1) return show("rise", once(up, count("rise")));
  return pose === "wander" ? show("wander", circle(way / STRIDE, count("wander"))) : show("graze", Math.floor(seconds * CALM_FPS) % count("graze"));
}

/** Alles, was in diesem Abschnitt gleich vorkommt, das Nächste zuerst. So ist es gemalt, bevor es jemand braucht. */
export function likelyPictures(boss: BossState, def: BossDef, frames: Frames): readonly BossPicture[] {
  const { pattern, bumps } = sectionOf(def, boss);
  const isBare = boss.wreckX !== undefined;
  const crust = isBare ? "none" : crustOf(boss);
  const damage = isBare ? 0 : damageOf(boss);
  const base = { inSea: false, crust, wet: boss.wetSeconds > 0, hurt: false, ...(damage > 0 && { damage }) } as const;
  const all = (pose: string, more: Partial<BossLook> = {}): BossPicture[] => Array.from({ length: frames[pose] ?? 0 }, (_, index) => ({ look: { ...more, pose, ...base }, index }));
  if (boss.mode === "yielded") return ["bare-cower", "gone", "house"].flatMap((pose) => all(pose));
  if (boss.mode === "leading") return ["house", "home-walk", "home"].flatMap((pose) => all(pose));
  if (boss.mode === "settled") return [];
  if (isBare) return ["bare-run", "bare", "bare-announce", "bare-attack", "bare-recover", "bare-open", "bare-cower", "bare-wade", "bare-calm"].flatMap((pose) => all(pose));
  const waking = boss.mode === "waiting" ? [...all("wake"), ...all("asleep")] : boss.attacks === 0 ? all("wake") : [];
  if (bumps !== undefined) return [...waking, ...all("curl"), ...all("roll"), ...all("dazed"), ...all("stand"), ...all("rest")];
  const kinds = [...new Set(pattern)];
  const strikes = kinds.flatMap((kind) => [...all(`${kind}-announce`), ...all(kind), ...(["hammer", "sweep"] as const).filter((after) => after === kind).flatMap((after) => all("recover", { after }))]);
  const opened = (["hammer", "sweep"] as const).filter((after) => kinds.includes(after)).flatMap((after) => all("open", { after }));
  return [...waking, ...all("stand"), ...all("walk"), ...strikes, ...opened, ...all("kneel"), ...all("rest")];
}
