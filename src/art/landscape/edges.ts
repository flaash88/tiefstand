import riff from "../../../content/karten/riff.json";
import { BLOCK_BORDER, BLOCK_TILES, TILE_SIZE, type TerrainPatch } from "../../contracts";
import { brinkAt, isWood } from "../stilprobe/terrain";
import { CAVE_STONE } from "./cave";
import { COLUMNS, isOpen, ROWS } from "./map";
import { BLOCK_SIZE, PatchGround } from "./patchGround";

const SPAN = BLOCK_TILES + 2 * BLOCK_BORDER;
const LEGEND: Readonly<Record<string, string>> = riff.legend;

/** Ein Bildpunkt auf der Kante des Geländes, in Bildpunkten der Welt. */
export interface Edge {
  readonly x: number;
  readonly y: number;
  /** Oben steht man, an den Seiten streift nur das Mondlicht vorbei, unten tropft es. */
  readonly side: "top" | "left" | "right" | "bottom";
  /** Lässt sich dieser Boden abbauen? Dann darf hier nichts hingemalt werden, was danach in der Luft hinge. */
  readonly isLoose: boolean;
  /** Wie nah eine Stufe oder Absprungkante ist, 0 bis 1. Zählt nur oben. */
  readonly brink: number;
}

/** Ein Block der Karte, wie sie am Anfang ist. Für den Umriss zählen nur die Felder. */
function patchOf(column: number, row: number): TerrainPatch {
  const tiles = Array.from({ length: SPAN * SPAN }, (_, i) => {
    const x = Math.min(COLUMNS - 1, Math.max(0, column - BLOCK_BORDER + (i % SPAN)));
    const y = Math.min(ROWS - 1, row - BLOCK_BORDER + Math.floor(i / SPAN));
    return y < 0 ? null : (LEGEND[riff.rows[y]?.[x] ?? "."] ?? null);
  });
  const none = new Float32Array(SPAN * SPAN);
  return { column, row, tiles, startSurfaceY: riff.startSurfaceY, waterAbove: none.map(() => -1), sun: none, ambient: none };
}

/** Alle Kanten genau dort, wo das Gelände sie malt, nicht dort, wo die Felder enden. */
export function mapEdges(): readonly Edge[] {
  known ??= [...readEdges()];
  return known;
}
let known: readonly Edge[] | null = null;

function* readEdges(): Generator<Edge> {
  // Holz ist gerade. Nur gewachsener Fels rundet sich.
  for (const [row, tiles] of riff.rows.entries()) {
    for (let x = 0; x < COLUMNS * TILE_SIZE; x++) {
      const column = Math.floor(x / TILE_SIZE);
      if (tiles[column] === "=" && isOpen(column, row - 1)) yield { x, y: row * TILE_SIZE, side: "top", isLoose: false, brink: 1 };
    }
  }
  for (let row = 0; row < ROWS; row += BLOCK_TILES) {
    for (let column = 0; column < COLUMNS; column += BLOCK_TILES) {
      const ground = new PatchGround(patchOf(column, row));
      for (let y = 0; y < BLOCK_SIZE; y++) {
        for (let x = 0; x < BLOCK_SIZE; x++) {
          if (!ground.isSolid(x, y) || isWood(ground.tileAt(x, y))) continue;
          const side = !ground.isSolid(x, y - 1) ? "top" : !ground.isSolid(x - 1, y) ? "left" : !ground.isSolid(x + 1, y) ? "right" : !ground.isSolid(x, y + 1) ? "bottom" : null;
          if (!side) continue;
          const isKept = [-5, 0, 5].every((dx) => ["rock", CAVE_STONE, null, "ladder"].includes(ground.tileAt(x + dx, y + (side === "bottom" ? -5 : 5))));
          yield { x: x + column * TILE_SIZE, y: y + row * TILE_SIZE, side, isLoose: !isKept, brink: side === "top" ? brinkAt(ground, x, y) : 0 };
        }
      }
    }
  }
}
