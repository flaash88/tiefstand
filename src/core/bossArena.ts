import type { BossObject, GameContent, ItemStack, PlayerId, RemnantPool, TileChange, TilePos } from "../contracts";
import { arenaAt, isInArea } from "./bossState";
import { emit, findPlayer, updatePlayer, type Step } from "./step";
import { addItems } from "./inventory";
import { changeTiles } from "./water";

/** Nur in Boss-Arenen merkt sich die Welt, wer etwas gebaut hat. Dort bekommt er es zurück. */
export const builderOf = (step: Step, at: TilePos, player: PlayerId): Pick<TileChange, "by"> => (arenaAt(step.content, step.state, at) ? { by: player } : {});

export const buildingsIn = (step: Step, object: BossObject): readonly TileChange[] =>
  step.state.tileChanges.filter((change) => change.by !== undefined && change.tile !== null && isInArea(object.arena, change));

const itemFor = ({ items }: GameContent, tile: string) => items.find((item) => item.kind === "placeable" && item.places === tile)?.id;

/** Holt diese Bauten zurück in die Taschen derer, die sie gebaut haben. */
export function returnBuildings(step: Step, buildings: readonly TileChange[]): void {
  if (buildings.length === 0) return;
  changeTiles(step, buildings.map(({ x, y }) => ({ x, y, tile: step.worldOf(step.state).originalAt(x, y) })));
  for (const player of new Set(buildings.flatMap(({ by }) => by ?? []))) {
    const own = buildings.filter(({ by }) => by === player);
    const counts = new Map<string, number>();
    for (const { tile } of own) {
      const item = tile === null ? undefined : itemFor(step.content, tile);
      if (item !== undefined) counts.set(item, (counts.get(item) ?? 0) + 1);
    }
    const items: ItemStack[] = [...counts].map(([item, count]) => ({ item, count }));
    const inventory = findPlayer(step.state, player)?.inventory;
    if (!inventory) continue;
    updatePlayer(step, player, { inventory: items.reduce(addItems, inventory) });
    emit(step, "buildingsReturned", { player, items, cells: own.map(({ x, y }) => ({ x, y })) });
  }
}

/**
 * Stellt die Arena wieder so her, wie sie auf der Karte steht: Stein, Boden und Becken. Ohne `keepsBuildings` liegt danach auch alles
 * Gebaute wieder in den Taschen.
 */
export function restoreArena(step: Step, object: BossObject, keepsBuildings = false): void {
  if (!keepsBuildings) returnBuildings(step, buildingsIn(step, object));
  const { arena } = object;
  const touches = ({ cells }: Pick<RemnantPool, "cells">) => cells.some((cell) => isInArea(arena, cell));
  const { tileChanges, water } = step.state;
  step.state = {
    ...step.state,
    tileChanges: tileChanges.filter((change) => !isInArea(arena, change) || (keepsBuildings && change.by !== undefined)),
    water: {
      ...water,
      ...(object.basin && { pools: water.pools.filter((pool) => !touches(pool)) }),
      ...(water.spills && { spills: water.spills.filter((spill) => !touches(spill)) }),
      ...(object.basin && water.drained && { drained: water.drained.filter((pool) => !touches(pool)) }),
    },
  };
  fillBasin(step, object);
}

function fillBasin(step: Step, { basin }: BossObject): void {
  if (!basin) return;
  const world = step.worldOf(step.state);
  const cells: TilePos[] = [];
  for (let y = basin.y; y < basin.y + basin.height; y++) {
    for (let x = basin.x; x < basin.x + basin.width; x++) if (!world.holdsWater(x, y) && !world.isWet(x, y)) cells.push({ x, y });
  }
  if (cells.length === 0) return;
  const { water } = step.state;
  step.state = { ...step.state, water: { ...water, pools: [...water.pools, { surfaceY: basin.y, cells }] } };
}
