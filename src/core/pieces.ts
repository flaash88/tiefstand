/** Was verbesserte und gut gelungene Stücke mehr können, siehe SPIELBUCH.md, Abschnitt 9 und 11. */
import type { AttackDef, GameContent, InventoryState, ItemId, PieceBonus, PieceState, SlotStack, WeaponDef } from "../contracts";
import { bestPiece, countOf } from "./inventory";

/** Alles zusammengezählt. `null`: ein gewöhnliches Stück. */
export function bonusOf({ items, upgrades = [] }: GameContent, item: ItemId, piece: PieceState | undefined): Required<PieceBonus> | null {
  const { upgrades: steps = 0, isFine = false } = piece ?? {};
  const given = [
    ...(steps > 0 ? upgrades.filter((upgrade) => upgrade.item === item && upgrade.step <= steps).map(({ gives }) => gives) : []),
    ...(isFine ? items.flatMap(({ id, fine }) => (id === item && fine ? [fine.gives] : [])) : []),
  ];
  if (given.length === 0) return null;
  const product = (read: (bonus: PieceBonus) => number | undefined) => given.reduce((all, bonus) => all * (read(bonus) ?? 1), 1);
  const sum = (read: (bonus: PieceBonus) => number | undefined) => given.reduce((all, bonus) => all + (read(bonus) ?? 0), 0);
  return {
    damageFactor: product(({ damageFactor }) => damageFactor),
    reach: sum(({ reach }) => reach),
    heavySoonerSeconds: sum(({ heavySoonerSeconds }) => heavySoonerSeconds),
    shotSpeedFactor: product(({ shotSpeedFactor }) => shotSpeedFactor),
    miningSpeedFactor: product(({ miningSpeedFactor }) => miningSpeedFactor),
  };
}

/** Diese Waffe mit den Werten dieses Stücks. */
export function withPiece(content: GameContent, weapon: WeaponDef, piece: PieceState | undefined): WeaponDef {
  const bonus = bonusOf(content, weapon.id, piece);
  if (!bonus) return weapon;
  const better = <T extends AttackDef>(attack: T): T => ({ ...attack, damage: attack.damage * bonus.damageFactor, reach: attack.reach + bonus.reach, ...(attack.kind === "shot" && { speed: attack.speed * bonus.shotSpeedFactor }) });
  // Der leichte kommt trotzdem immer zuerst, sonst ginge er nicht mehr.
  const windupSeconds = Math.max(Math.min(weapon.light.windupSeconds, weapon.heavy.windupSeconds), weapon.heavy.windupSeconds - bonus.heavySoonerSeconds);
  return { ...weapon, light: better(weapon.light), heavy: { ...better(weapon.heavy), windupSeconds } };
}

/** Die Waffe, wie sie diese Figur führt: Es zählt das beste Stück, das sie davon hat. */
export function weaponOf(content: GameContent, inventory: InventoryState, id: ItemId): WeaponDef | null {
  const weapon = content.items.find((item) => item.id === id);
  return weapon?.kind === "weapon" ? withPiece(content, weapon, bestPiece(inventory, id)) : null;
}

/** Damit arbeitet sie: das härteste Werkzeug, und davon das beste Stück. `null`: mit bloßen Händen. */
export function toolOf({ items }: GameContent, inventory: InventoryState): Pick<SlotStack, "item" | "piece"> | null {
  let best: { readonly id: ItemId; readonly power: number } | null = null;
  for (const item of items) {
    const power = item.kind === "tool" ? (item.miningPower ?? 0) : 0;
    if (power > (best?.power ?? 0) && countOf(inventory, item.id) > 0) best = { id: item.id, power };
  }
  if (!best) return null;
  const piece = bestPiece(inventory, best.id);
  return { item: best.id, ...(piece && { piece }) };
}

/** So viel schneller baut man ab: mit dem besten Stück des Werkzeugs, das dafür hart genug ist. */
export function miningSpeedOf(content: GameContent, inventory: InventoryState, power: number): number {
  let best = 1;
  for (const item of content.items) {
    if (item.kind !== "tool" || !item.miningPower || item.miningPower < power || countOf(inventory, item.id) === 0) continue;
    best = Math.max(best, bonusOf(content, item.id, bestPiece(inventory, item.id))?.miningSpeedFactor ?? 1);
  }
  return best;
}
