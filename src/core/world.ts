import type { GameState, MapFile, RemnantPool, TileChange, TileDef, TileId, TilePos, WorldView } from "../contracts";
import { isSeenIn } from "./chart";
import { rampTop, tiltStepsOf } from "./ramps";
import { saltLevel } from "./salt";

/** So viel vom Zustand bestimmt, wie die Welt aussieht. Ohne `progress` gelten alle Schleusen als geschlossen. */
type Ground = Pick<GameState, "water" | "tileChanges"> & Partial<Pick<GameState, "progress" | "chart" | "placed">>;

/** Der Blick der Spiellogik: wie `WorldView`, dazu die Eigenschaften der Kacheln. */
export interface World extends WorldView {
  readonly left: number;
  readonly top: number;
  isClimbable(x: number, y: number): boolean;
  /** Trägt es die Figur nur von oben? Siehe `TileDef.oneWay`. */
  isOneWay(x: number, y: number): boolean;
  /**
   * Oberkante eines Stegs an der Wand, der hier zwischen den Höhen `high` und `low` liegt, die höchste zuerst. Er trägt nur von oben und
   * hält sonst nichts auf. `null`: keiner da.
   */
  rampTop(x: number, high: number, low: number): number | null;
  /** Eigenschaften der Kachel, undefined für offenen Raum. */
  defAt(x: number, y: number): TileDef | undefined;
  /** Hält das Feld Wasser auf? Meist dasselbe wie `isSolid`, siehe `TileDef.holdsWater`. */
  holdsWater(x: number, y: number): boolean;
  isInside(x: number, y: number): boolean;
  isSeen(x: number, y: number): boolean;
  /** Kachel aus content/, bevor jemand etwas verändert hat. */
  originalAt(x: number, y: number): TileId | null;
  originalDefAt(x: number, y: number): TileDef | undefined;
  /** Oberkante der Salzschicht, unendlich, wenn es keine gibt. */
  readonly saltY: number;
  /** Liegt dieser Punkt im Wasser? Genauer als `isWet`, das beim Absenken nur ganze Felder kennt. */
  isUnderWater(x: number, y: number): boolean;
  /** Wie `isUnderWater`, sieht aber durch alles hindurch, was jemand gebaut hat. Dort zählt das Wasser ringsum. */
  isWetBehind(x: number, y: number): boolean;
  /** Oberkante des Wassers in diesem Feld eines Restsees. Läuft ein Becken gerade leer oder voll, liegt sie mitten im Feld. */
  poolTop(x: number, y: number): number;
  /** Gehört das Feld zu einem Restsee oder, wenn es fest ist, zu dessen Ufer? */
  isInPool(x: number, y: number): boolean;
  /** Laufende Nummer eines Felds, zeilenweise ab der linken oberen Ecke. */
  indexOf(x: number, y: number): number;
  tileOf(index: number): TilePos;
  /** 1 für jedes Feld, das kein Wasser aufhält und ab der Reihe der Meeresoberfläche mit dem Kartenrand verbunden ist, nach `indexOf`. */
  sea(): Uint8Array;
  /** 1 für jedes feste Feld, nach `indexOf`. Für alle, die viele Felder auf einmal brauchen. */
  solids(): Uint8Array;
  /** 1 für jedes Feld, das Wasser aufhält, nach `indexOf`. */
  tight(): Uint8Array;
}

/** Zeichen, die in jeder Karte offenen Raum bedeuten. */
const OPEN = new Set([" ", "."]);

const isTight = (def: TileDef | undefined) => def?.holdsWater ?? def?.solid ?? false;

/** Liest die Karte einmal ein und liefert danach billig den Blick auf die Welt zu einem Zustand. */
export function createWorld(
  map: MapFile,
  tiles: readonly TileDef[],
): (state: Ground) => World {
  const defs = new Map(tiles.map((tile) => [tile.id, tile]));
  for (const id of Object.values(map.legend)) {
    if (!defs.has(id)) throw new Error(`Karte ${map.id}: Legende nennt unbekannte Kachel "${id}"`);
  }

  const { x: left = 0, y: top = 0 } = map;
  const columns = map.rows[0]?.length ?? 0;
  const [width, height] = [left + columns, top + map.rows.length];
  const original: (TileId | null)[] = map.rows.flatMap((row, y) => {
    if (row.length !== columns) throw new Error(`Karte ${map.id}: Zeile ${y} ist ${row.length} statt ${columns} Zeichen lang`);
    return Array.from({ length: columns }, (_, x) => {
      const char = row.charAt(x);
      if (OPEN.has(char)) return null;
      const id = map.legend[char];
      if (id === undefined) throw new Error(`Karte ${map.id}: Zeichen "${char}" bei x=${x}, y=${y} fehlt in der Legende`);
      return id;
    });
  });

  const indexOf = (x: number, y: number) => (y - top) * columns + x - left;
  const tileOf = (index: number) => ({ x: left + (index % columns), y: top + Math.floor(index / columns) });

  // Nur ein Zwischenspeicher: Aus derselben Liste entsteht immer dasselbe Verzeichnis. Die Karte selbst wird nie kopiert,
  // damit ein abgebautes Feld in einer großen Welt nicht mehr kostet als in einer kleinen.
  const lookups = new WeakMap<readonly TileChange[], ReadonlyMap<number, TileId | null>>();
  const changedTiles = (changes: readonly TileChange[]) => {
    const known = lookups.get(changes);
    if (known) return known;
    const lookup = new Map(changes.map(({ x, y, tile }) => [indexOf(x, y), tile]));
    lookups.set(changes, lookup);
    return lookup;
  };

  const solidByDefault = Uint8Array.from(original, (id) => (id !== null && defs.get(id)?.solid ? 1 : 0));
  const solidMaps = new WeakMap<readonly TileChange[], Uint8Array>();
  const solidsWith = (changes: readonly TileChange[]) => {
    const known = solidMaps.get(changes);
    if (known) return known;
    const solids = solidByDefault.slice();
    for (const { x, y, tile } of changes) solids[indexOf(x, y)] = tile !== null && defs.get(tile)?.solid ? 1 : 0;
    solidMaps.set(changes, solids);
    return solids;
  };

  const tightByDefault = Uint8Array.from(original, (id) => (id !== null && isTight(defs.get(id)) ? 1 : 0));
  const tightMaps = new WeakMap<readonly TileChange[], Uint8Array>();
  const tightWith = (changes: readonly TileChange[]) => {
    const known = tightMaps.get(changes);
    if (known) return known;
    const tight = tightByDefault.slice();
    for (const { x, y, tile } of changes) tight[indexOf(x, y)] = tile !== null && isTight(defs.get(tile)) ? 1 : 0;
    tightMaps.set(changes, tight);
    return tight;
  };

  /** Je Änderungsliste das Meer für die zuletzt gefragte Oberfläche. */
  const seas = new WeakMap<readonly TileChange[], { readonly row: number; readonly sea: Uint8Array }>();
  const seaFrom = (changes: readonly TileChange[], surfaceRow: number) => {
    const known = seas.get(changes);
    if (known?.row === surfaceRow) return known.sea;
    const sea = floodFromEdges(tightWith(changes), columns, surfaceRow - top);
    seas.set(changes, { row: surfaceRow, sea });
    return sea;
  };

  const poolMaps = new WeakMap<readonly RemnantPool[], Uint8Array>();
  const poolCells = (pools: readonly RemnantPool[]) => {
    const known = poolMaps.get(pools);
    if (known) return known;
    const pooled = new Uint8Array(original.length);
    for (const { cells } of pools) for (const { x, y } of cells) pooled[indexOf(x, y)] = 1;
    poolMaps.set(pools, pooled);
    return pooled;
  };

  const basins = new Map(map.objects.flatMap((object) => (object.kind === "wheel" ? [[object.id, object.basin] as const] : [])));
  const isInside = (x: number, y: number) => x >= left && y >= top && x < width && y < height;

  return ({ water, tileChanges, progress, chart, placed }) => {
    const ramps = tiltStepsOf(placed);
    const changed = changedTiles(tileChanges);
    const originalAt = (x: number, y: number) => (isInside(x, y) ? (original[indexOf(x, y)] ?? null) : null);
    const tileAt = (x: number, y: number) => {
      const change = isInside(x, y) ? changed.get(indexOf(x, y)) : undefined;
      return change === undefined ? originalAt(x, y) : change;
    };
    const defAt = (x: number, y: number) => {
      const id = tileAt(x, y);
      return id === null ? undefined : defs.get(id);
    };
    const isSolid = (x: number, y: number) => !isInside(x, y) || defAt(x, y)?.solid === true;
    const holdsWater = (x: number, y: number) => !isInside(x, y) || isTight(defAt(x, y));
    const sea = () => seaFrom(tileChanges, Math.max(top, Math.floor(water.surfaceY)));
    const pooled = poolCells(water.pools);
    const hasPool = (x: number, y: number) => isInside(x, y) && pooled[indexOf(x, y)] === 1;
    const moving = (water.basins ?? []).flatMap(({ wheel, surfaceY }) => {
      const area = basins.get(wheel);
      return area && !Number.isInteger(surfaceY) ? { ...area, surfaceY } : [];
    });
    const poolTop = (x: number, y: number) => moving.find((basin) => Math.floor(basin.surfaceY) === y && x >= basin.x && x < basin.x + basin.width)?.surfaceY ?? y;
    const isWet = (x: number, y: number) =>
      hasPool(x, y) || (y >= water.surfaceY && isInside(x, y) && sea()[indexOf(x, y)] === 1);
    const isPassage = (x: number, y: number) => isInside(x, y) && holdsWater(x, y) && !isSolid(x, y);
    const isUnderWater = (x: number, y: number) => {
      let column = Math.floor(x);
      const row = Math.floor(y);
      // Eine offene Tür hält das Wasser auf, füllt aber nur einen Spalt: Links in ihr zählt, was links davon ist, rechts, was rechts ist.
      const side = x - column < 0.5 ? -1 : 1;
      while (isPassage(column, row)) column += side;
      return (hasPool(column, row) && y >= poolTop(column, row)) || (y >= water.surfaceY && isInside(column, row) && sea()[indexOf(column, row)] === 1);
    };
    const isBuilt = (x: number, y: number) => isInside(x, y) && changed.has(indexOf(x, y)) && isSolid(x, y);
    const levelAt = (x: number, y: number) =>
      hasPool(x, y) ? (water.pools.find(({ cells }) => cells.some((cell) => cell.x === x && cell.y === y))?.surfaceY ?? y) : water.surfaceY;
    const isWetBehind = (x: number, y: number) => {
      const start = { x: Math.floor(x), y: Math.floor(y) };
      if (!isBuilt(start.x, start.y)) return isUnderWater(x, y);
      const seen = new Set([indexOf(start.x, start.y)]);
      const built = [start];
      for (const at of built) {
        for (const next of [{ x: at.x - 1, y: at.y }, { x: at.x + 1, y: at.y }, { x: at.x, y: at.y - 1 }, { x: at.x, y: at.y + 1 }]) {
          const index = indexOf(next.x, next.y);
          if (!isInside(next.x, next.y) || seen.has(index)) continue;
          seen.add(index);
          if (isBuilt(next.x, next.y)) built.push(next);
          // Weiter unten kann Wasser stehen, das nicht mehr bis hierher reicht.
          else if (isWet(next.x, next.y) && levelAt(next.x, next.y) <= y) return true;
        }
      }
      return false;
    };
    return {
      mapId: map.id,
      left,
      top,
      width,
      height,
      tileAt,
      defAt,
      isInside,
      isSeen: (x, y) => isInside(x, y) && isSeenIn(chart?.seen ?? {}, x, y),
      isSolid,
      holdsWater,
      isClimbable: (x, y) => defAt(x, y)?.climbable === true,
      isOneWay: (x, y) => defAt(x, y)?.oneWay === true,
      rampTop: (x, high, low) => rampTop(ramps, x, high, low),
      isWet,
      isUnderWater,
      isWetBehind,
      poolTop,
      isInPool: (x, y) =>
        hasPool(x, y) || (isSolid(x, y) && (hasPool(x - 1, y) || hasPool(x + 1, y) || hasPool(x, y - 1) || hasPool(x, y + 1))),
      indexOf,
      tileOf,
      sea,
      solids: () => solidsWith(tileChanges),
      tight: () => tightWith(tileChanges),
      originalAt,
      originalDefAt: (x, y) => defs.get(originalAt(x, y) ?? ""),
      saltY: saltLevel(map, progress?.openedSluices ?? []),
    };
  };
}

/** Das Meer kommt vom linken und rechten Kartenrand und füllt ab der Reihe `top`, von oben gezählt, alles, was offen verbunden ist. */
function floodFromEdges(tight: Uint8Array, width: number, top: number): Uint8Array {
  const sea = new Uint8Array(tight.length);
  const queue: number[] = [];
  const visit = (index: number) => {
    if (tight[index] === 1 || sea[index] === 1) return;
    sea[index] = 1;
    queue.push(index);
  };
  for (let y = top; y * width < tight.length; y++) {
    visit(y * width);
    visit(y * width + width - 1);
  }
  for (let index = queue.pop(); index !== undefined; index = queue.pop()) {
    const x = index % width;
    if (x > 0) visit(index - 1);
    if (x < width - 1) visit(index + 1);
    if (index - width >= top * width) visit(index - width);
    if (index + width < tight.length) visit(index + width);
  }
  return sea;
}
