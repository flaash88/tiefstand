import type { ItemDef, ItemId, PlayerId } from "../../contracts";

/** So lange hält ein gewöhnlicher Treffer das Bild an. Siehe SPIELBUCH.md, Abschnitt 11. */
export const HIT_STOP_SECONDS = 0.05;
/** Und so lange einer mit Wucht. */
const WEIGHTY_SECONDS = 0.125;
const LAST_SECONDS = 0.17;
const WEIGHTY_LAST_SECONDS = 0.2;
/** Was einen Gegner so schnell wegstößt, hat Wucht, in Feldern pro Sekunde. */
const WEIGHTY_KNOCKBACK = 8;

export interface Hit {
  readonly player: PlayerId;
  readonly weapon: ItemId;
  readonly heavy: boolean;
  readonly isLast: boolean;
  /** Er prallt an Panzer oder Rumpf ab. */
  readonly glanced?: boolean;
}

export interface HitStops {
  /** Diese Figur schlägt oder schießt neu. */
  swung(player: PlayerId, weapon: ItemId): void;
  /** So lange hält dieser Treffer das Bild an, in Sekunden. 0: Der Schlag hat es schon angehalten, oder es ist der eines anderen. */
  of(hit: Hit, tick: number): number;
}

/**
 * Je schwerer der Schlag, desto länger steht das Bild. Jeder Schlag hält es nur einmal an, und nur bei dem, der schlägt. Trifft er
 * in einem späteren Schritt noch jemanden schwerer, kommt nur dazu, was fehlt. Im selben Schritt gilt die ganze Dauer: Dort zählt
 * die längste.
 */
export function createHitStops(items: readonly ItemDef[], localPlayer: PlayerId): HitStops {
  /** Je Waffe, denn die Harpune kann noch fliegen, wenn der nächste Schlag schon sitzt. */
  const given = new Map<ItemId, { readonly tick: number; readonly seconds: number }>();
  const secondsOf = ({ weapon, heavy, isLast, glanced = false }: Hit) => {
    const def = items.find(({ id }) => id === weapon);
    const isWeighty = !glanced && def?.kind === "weapon" && def[heavy ? "heavy" : "light"].knockback >= WEIGHTY_KNOCKBACK;
    if (isLast) return isWeighty ? WEIGHTY_LAST_SECONDS : LAST_SECONDS;
    return isWeighty ? WEIGHTY_SECONDS : HIT_STOP_SECONDS;
  };
  return {
    swung(player, weapon) {
      if (player === localPlayer) given.delete(weapon);
    },
    of(hit, tick) {
      if (hit.player !== localPlayer) return 0;
      const seconds = secondsOf(hit);
      const before = given.get(hit.weapon);
      if (before && seconds <= before.seconds) return 0;
      given.set(hit.weapon, { tick: before?.tick ?? tick, seconds });
      return before && before.tick !== tick ? seconds - before.seconds : seconds;
    },
  };
}
