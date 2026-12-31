/** Was der große Balken vom Boss zeigt. Ohne Browser, damit es sich testen lässt. */
import type { BossFocus, BossId, GameContent, GameState, ObjectId } from "../contracts";
import { findBoss, sectionOf, setupOf } from "../core/bossState";
import { CRUST_SECONDS, trailOf, type CrustChange, type WoundView } from "./wounds";

/** So lange steht er nach dem Kampf noch da. */
export const LEAVE_SECONDS = 1.4;

export interface BossView {
  readonly boss: BossId;
  readonly sections: number;
  /** Der laufende Abschnitt, ab 0. */
  readonly section: number;
  /** Leben im laufenden Abschnitt, von 0 bis 1. */
  readonly share: number;
  /** So viel war es vor dem letzten Treffer. */
  readonly before: number;
  readonly crust: WoundView["crust"];
  readonly secondsSinceHit: number;
  /** So lange ist es her, dass zuletzt ein Abschnitt zu Ende ging. */
  readonly secondsSinceEnd: number;
  readonly secondsShown: number;
  readonly isLeaving: boolean;
}

interface Memory {
  readonly id: ObjectId;
  readonly boss: BossId;
  readonly sections: number;
  readonly section: number;
  readonly share: number;
  readonly before: number;
  readonly crust: { readonly left: number; readonly total: number } | null;
  readonly change: { readonly kind: CrustChange["kind"]; readonly at: number } | null;
  readonly hitAt: number;
  readonly endedAt: number;
  readonly shownAt: number;
  readonly seenAt: number;
  readonly leftAt: number | null;
}

export type BossWatch = (focus: BossFocus | null | undefined, state: GameState, seconds: number) => BossView | null;

/** Vergleicht nur, was im Zustand steht. So stimmt der Balken auch nach dem Laden und im Koop. */
export function createBossWatch(content: GameContent): BossWatch {
  let last: Memory | null = null;

  const crustOf = ({ id, isCrusted }: BossFocus, state: GameState): Memory["crust"] => {
    const [boss, setup] = [findBoss(state, id), setupOf(content, id)];
    const total = boss && setup && sectionOf(setup.def, boss).crustHits;
    return boss?.crust && total ? { left: isCrusted ? Math.max(1, total - boss.crust.hits) : 0, total } : null;
  };

  const remember = (focus: BossFocus, state: GameState, seconds: number): Memory => {
    const { id, boss, section, maxHealth, health } = focus;
    const share = health / (maxHealth[section] ?? health);
    const crust = crustOf(focus, state);
    const known = last?.id === id && last.section <= section ? last : null;
    const base = { id, boss, sections: maxHealth.length, section, share, crust, seenAt: seconds, leftAt: null, endedAt: known?.endedAt ?? -Infinity, shownAt: known?.shownAt ?? seconds };
    if (!known || known.section !== section) return { ...base, before: share, hitAt: -Infinity, change: crust?.left ? { kind: "returned", at: seconds } : null };

    const isHit = share < known.share;
    const isEmptied = isHit && share === 0;
    const [had, has] = [(known.crust?.left ?? 0) > 0, (crust?.left ?? 0) > 0];
    const lost = findBoss(state, id)?.wetSeconds ? "dissolved" : "broken";
    // Endet der Abschnitt unter der Kruste, meldet niemand, dass sie bricht. Zu sehen sein soll es trotzdem.
    const kind = isEmptied && had ? "broken" : had && !has ? lost : has && !had ? "returned" : null;
    return {
      ...base,
      before: isHit ? trailOf({ health: known.share, before: known.before, secondsSinceHit: seconds - known.hitAt }) : Math.max(share, known.before),
      hitAt: isHit ? seconds : known.hitAt,
      endedAt: isEmptied ? seconds : known.endedAt,
      crust: crust && share === 0 ? { ...crust, left: 0 } : crust,
      change: kind ? { kind, at: seconds } : known.change,
    };
  };

  const viewOf = ({ boss, sections, section, share, before, crust, change, hitAt, endedAt, shownAt, leftAt }: Memory, seconds: number): BossView => {
    const since = change ? seconds - change.at : CRUST_SECONDS;
    return {
      boss,
      sections,
      section,
      share,
      before,
      crust: crust && { ...crust, change: change && since < CRUST_SECONDS ? { kind: change.kind, seconds: since } : null },
      secondsSinceHit: seconds - hitAt,
      secondsSinceEnd: seconds - endedAt,
      secondsShown: seconds - shownAt,
      isLeaving: leftAt !== null,
    };
  };

  return (focus, state, seconds) => {
    // Ein früherer Spielstand.
    if (last && seconds < last.seenAt) last = null;
    if (focus?.mode === "fighting" || focus?.mode === "resting") last = remember(focus, state, seconds);
    else if (last) {
      // Der letzte Treffer beendet den Kampf, bevor man ihn hier gesehen hat.
      const seen = focus?.mode === "yielded" && focus.id === last.id ? remember(focus, state, seconds) : last;
      last = { ...seen, seenAt: seconds, leftAt: last.leftAt ?? seconds };
      if (seconds - (last.leftAt ?? seconds) >= LEAVE_SECONDS) last = null;
    }
    return last && viewOf(last, seconds);
  };
}
