import { BLOCK_BORDER, BLOCK_TILES, TILE_SIZE, type TerrainPatch, type Vec2 } from "../../contracts";
import { clamp, noise } from "../stilprobe/pixels";
import type { Frame, Ground, PlacedTile } from "../stilprobe/relief";
import { isPlank, isWood } from "../stilprobe/terrain";
import { clearOfFlotsam } from "../things/flotsam";
import { Cave, CAVE_STONE, isCaveStone, VEIN } from "./cave";

const SPAN = BLOCK_TILES + 2 * BLOCK_BORDER;
export const BLOCK_SIZE = BLOCK_TILES * TILE_SIZE;
/** So weit rundet und wölbt sich Fels über seine Feldgrenze, wie in der Stilprobe. */
const ROUNDING = 5;
/** Ab hier ist es tief im Fels. Genauer muss es niemand wissen, und so weit kennt jeder Block seine Umgebung. */
export const DEEPEST = 32;
/** Bildpunkte rund um den Block, für die der Umriss bekannt ist. */
const MARGIN = 56;
const STRIDE = BLOCK_SIZE + 2 * MARGIN;

const STONE: ReadonlySet<string | null> = new Set(["rock", "limestone", CAVE_STONE, VEIN]);
const PASSABLE: ReadonlySet<string | null> = new Set([null, "ladder", "algae", "dry-algae"]);

/** Gewachsenes Gelände für einen Block. Alles hängt nur an der näheren Umgebung, darum passen Nachbarblöcke zusammen. */
export class PatchGround implements Ground {
  readonly frame: Frame;
  readonly shoreLine: number;
  readonly reach = 16;
  private readonly rock: Uint8Array;
  private readonly solid: Uint8Array;
  private readonly depths: Float32Array;
  /** Das Meer steht schon tiefer als am Anfang. */
  private readonly isSunk: boolean;
  /** Gibt es im oder am Block Wasser, das vom Meer abgeschnitten ist? */
  readonly hasPool: boolean;
  /** `null`: Hier sind keine Kalkhöhlen in der Nähe. */
  readonly cave: Cave | null;

  private readonly patch: TerrainPatch;

  constructor(given: TerrainPatch) {
    const patch = { ...given, tiles: given.tiles.map(clearOfFlotsam) };
    this.patch = patch;
    this.frame = { width: BLOCK_SIZE, height: BLOCK_SIZE, left: patch.column * TILE_SIZE, top: patch.row * TILE_SIZE };
    this.shoreLine = patch.startSurfaceY * TILE_SIZE - this.frame.top;
    this.rock = Uint8Array.from(patch.tiles, (id) => (PASSABLE.has(id) ? 0 : 1));
    // Solange das Meer da ist, gilt jeder Fels unter der Wasserlinie als nass.
    this.isSunk = this.rock.some((rock, i) => rock === 1 && patch.waterAbove[i] === -1 && this.rowOf(i) >= patch.startSurfaceY);
    // Nur offene Felder zählen: Unter der Karte wiederholt sich ihre letzte Reihe Fels samt Wasserstand.
    this.hasPool = patch.waterAbove.some((above, i) => this.rock[i] === 0 && this.isCutOff(above, this.rowOf(i)));
    this.solid = this.shape();
    if (patch.tiles.some(isWood)) this.trimAtWood();
    this.depths = this.measureDepth();
    this.cave = patch.tiles.some(isCaveStone) ? new Cave(this) : null;
  }

  private indexOf(column: number, row: number): number {
    const x = clamp(column - this.patch.column + BLOCK_BORDER, 0, SPAN - 1);
    const y = clamp(row - this.patch.row + BLOCK_BORDER, 0, SPAN - 1);
    return y * SPAN + x;
  }

  tile(column: number, row: number): string | null {
    return this.patch.tiles[this.indexOf(column, row)] ?? null;
  }

  isRock(column: number, row: number): boolean {
    return this.rock[this.indexOf(column, row)] === 1;
  }

  /** Gibt es unter der alten Wasserlinie etwas anderes als Fels? */
  hasOpenBelow(): boolean {
    const { column, row, startSurfaceY } = this.patch;
    for (let y = Math.max(row, startSurfaceY) - 1; y <= row + BLOCK_TILES; y++) {
      for (let x = column - 1; x <= column + BLOCK_TILES; x++) if (!this.isRock(x, y)) return true;
    }
    return false;
  }

  /** Gewachsener Boden, kein Bauwerk. Nur er trägt den Hang dahinter und wölbt sich als Höhlendecke. */
  isGrown(column: number, row: number): boolean {
    if (!this.isRock(column, row)) return false;
    const id = this.tile(column, row);
    if (id === "planks") return false;
    // Riffblöcke sind tote Koralle. Natürliche sitzt immer an Gestein.
    return id !== "dead-coral" || [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([dx = 0, dy = 0]) => STONE.has(this.tile(column + dx, row + dy)));
  }

  /** Wie sehr eine Stelle unter einer Felsdecke liegt, 0 bis 1. Läuft seitlich über ein Feld aus. */
  roofAt(x: number, y: number): number {
    const u = (x + this.frame.left) / TILE_SIZE - 0.5;
    const column = Math.floor(u);
    const row = Math.floor((y + this.frame.top) / TILE_SIZE);
    const roof = (at: number) => ([1, 2, 3, 4].some((up) => this.isGrown(at, row - up)) ? 1 : 0);
    return roof(column) * (1 - u + column) + roof(column + 1) * (u - column);
  }

  /** Liegt die Stelle in einem engen Schacht? Links und rechts Fels, höchstens drei Felder dazwischen. Gebaute Riffblöcke zählen nicht. */
  isShaft(x: number, y: number): boolean {
    const column = Math.floor((x + this.frame.left) / TILE_SIZE);
    const row = Math.floor((y + this.frame.top) / TILE_SIZE);
    const isNarrow = (at: number) => {
      const isWall = (side: number) => this.isGrown(side, row) && this.tile(side, row) !== "dead-coral";
      const wall = (side: number) => [1, 2, 3].find((step) => isWall(at + side * step)) ?? 9;
      return !this.isGrown(at, row) && wall(-1) + wall(1) <= 4;
    };
    // Runder Fels lässt an seinem Rand etwas Rückwand frei. Dort zählt der Schacht daneben.
    return isNarrow(column) || (this.isGrown(column, row) && (isNarrow(column - 1) || isNarrow(column + 1)));
  }

  /** Steht hier Wasser, das vom Meer abgeschnitten ist? */
  isPool(x: number, y: number): boolean {
    return this.isCutOff(this.patch.waterAbove[this.indexAt(x, y)] ?? -1, Math.floor((y + this.frame.top) / TILE_SIZE));
  }

  /** Seine Oberfläche liegt nicht dort, wo das Meer stand, oder das Meer ist dort gar nicht mehr. */
  private isCutOff(above: number, row: number): boolean {
    return above >= 0 && (this.isSunk || row - above !== this.patch.startSurfaceY);
  }

  private rowOf(index: number): number {
    return this.patch.row - BLOCK_BORDER + Math.floor(index / SPAN);
  }

  /** Neben Brettern steht kein Fels über, siehe `stoneSurface`. Dort ist also Platz, sonst bliebe ein Loch im Bild. */
  private trimAtWood(): void {
    for (let i = 0; i < this.solid.length; i++) {
      const [x, y] = [(i % STRIDE) - MARGIN, Math.floor(i / STRIDE) - MARGIN];
      if (this.solid[i] === 1 && this.tileAt(x, y) === null && isPlank(this, x, y)) this.solid[i] = 0;
    }
  }

  private indexAt(x: number, y: number): number {
    return this.indexOf(Math.floor((x + this.frame.left) / TILE_SIZE), Math.floor((y + this.frame.top) / TILE_SIZE));
  }

  tileAt(x: number, y: number): string | null {
    return this.patch.tiles[this.indexAt(x, y)] ?? null;
  }

  *tiles(): Generator<PlacedTile> {
    const { column: left, row: top } = this.patch;
    for (let row = top - 3; row < top + BLOCK_TILES + 3; row++) {
      for (let column = left - 3; column < left + BLOCK_TILES + 3; column++) {
        const id = this.tile(column, row);
        if (id !== null) yield { id, column, row, x: (column - left) * TILE_SIZE, y: (row - top) * TILE_SIZE };
      }
    }
  }

  submerged(x: number, y: number): number {
    const above = this.patch.waterAbove[this.indexAt(x, y)] ?? -1;
    return above < 0 ? -1 : above * TILE_SIZE + ((((Math.floor(y) + this.frame.top) % TILE_SIZE) + TILE_SIZE) % TILE_SIZE);
  }

  isSolid(x: number, y: number): boolean {
    return this.solid[this.pixelAt(x, y)] === 1;
  }

  depth(x: number, y: number): number {
    return this.depths[this.pixelAt(x, y)] ?? 0;
  }

  normal(x: number, y: number): Vec2 {
    const reach = 3;
    const dx = this.depth(x - reach, y) - this.depth(x + reach, y);
    const dy = this.depth(x, y - reach) - this.depth(x, y + reach);
    const length = Math.sqrt(dx * dx + dy * dy);
    return length < 0.01 ? { x: 0, y: 0 } : { x: dx / length, y: dy / length };
  }

  sunAt(x: number, y: number): number {
    return this.blend(this.patch.sun, x, y);
  }

  lightAt(x: number, y: number): number {
    return this.blend(this.patch.ambient, x, y) * Math.exp(-Math.max(0, this.submerged(x, y)) / 260);
  }

  private pixelAt(x: number, y: number): number {
    return clamp(Math.round(y) + MARGIN, 0, STRIDE - 1) * STRIDE + clamp(Math.round(x) + MARGIN, 0, STRIDE - 1);
  }

  /** Weicher Verlauf zwischen den Feldern. Im Freien zählen nur offene Felder, sonst säumt jeden Fels ein Schatten. */
  private blend(values: Float32Array, x: number, y: number): number {
    const u = x / TILE_SIZE - 0.5 + BLOCK_BORDER;
    const v = y / TILE_SIZE - 0.5 + BLOCK_BORDER;
    const left = clamp(Math.floor(u), 0, SPAN - 2);
    const top = clamp(Math.floor(v), 0, SPAN - 2);
    const fx = clamp(u - left);
    const fy = clamp(v - top);
    const index = top * SPAN + left;
    let [sum, weights, everything] = [0, 0, 0];
    for (let i = 0; i < 4; i++) {
      const at = index + (i & 1) + (i >> 1) * SPAN;
      const weight = ((i & 1) === 1 ? fx : 1 - fx) * (i > 1 ? fy : 1 - fy);
      const value = (values[at] ?? 0) * weight;
      everything += value;
      if (this.rock[at] === 1) continue;
      sum += value;
      weights += weight;
    }
    // Gerundet, damit derselbe Bildpunkt in zwei überlappenden Blöcken nicht um ein Haar auf verschiedene Farbstufen fällt.
    return Math.round((weights > 0.05 ? sum / weights : everything) * 4096) / 4096;
  }

  private shape(): Uint8Array {
    const { left, top } = this.frame;
    const solid = new Uint8Array(STRIDE * STRIDE);
    const size = 2 * ROUNDING + 1;
    for (let y = 0; y < STRIDE; y++) {
      const wy = y - MARGIN + top;
      const row = Math.floor((wy - ROUNDING) / TILE_SIZE);
      const upper = clamp(((row + 1) * TILE_SIZE - (wy - ROUNDING)) / size);
      for (let x = 0; x < STRIDE; x++) {
        const wx = x - MARGIN + left;
        const column = Math.floor((wx - ROUNDING) / TILE_SIZE);
        const near = clamp(((column + 1) * TILE_SIZE - (wx - ROUNDING)) / size);
        const a = this.rock[this.indexOf(column, row)] ?? 0;
        const b = this.rock[this.indexOf(column + 1, row)] ?? 0;
        const c = this.rock[this.indexOf(column, row + 1)] ?? 0;
        const d = this.rock[this.indexOf(column + 1, row + 1)] ?? 0;
        // Mitten im Fels und mitten im Freien gibt es nichts zu runden. Das ist der größte Teil.
        if (a === b && b === c && c === d) {
          solid[y * STRIDE + x] = a;
          continue;
        }
        const cover = (a * near + b * (1 - near)) * upper + (c * near + d * (1 - near)) * (1 - upper);
        const across = Math.abs((b - a) * upper + (d - c) * (1 - upper));
        const along = Math.abs((c - a) * near + (d - b) * (1 - near));
        const roughness = 0.22 + (0.75 * across) / (across + along + 0.001);
        if (Math.abs(cover - 0.5) > roughness / 2) {
          solid[y * STRIDE + x] = cover > 0.5 ? 1 : 0;
          continue;
        }
        const bumps = noise(wx / 7, wy / 7, 5) * 0.65 + noise(wx / 3, wy / 3, 6) * 0.35 - 0.5;
        solid[y * STRIDE + x] = cover + bumps * roughness > 0.5 ? 1 : 0;
      }
    }
    return solid;
  }

  private measureDepth(): Float32Array {
    // Der teuerste Schritt je Block, darum schlichte Schleifen.
    const depth = new Float32Array(this.solid.length);
    for (let i = 0; i < depth.length; i++) if (this.solid[i] === 1) depth[i] = DEEPEST;
    const last = STRIDE - 1;
    for (const step of [-1, 1]) {
      for (let row = 0; row < STRIDE; row++) {
        for (let column = 0; column < STRIDE; column++) {
          const x = step < 0 ? column : last - column;
          const index = (step < 0 ? row : last - row) * STRIDE + x;
          let nearest = depth[index] ?? 0;
          if (nearest === 0) continue;
          if (column > 0) nearest = Math.min(nearest, (depth[index + step] ?? 0) + 1);
          if (row > 0) {
            const line = index + step * STRIDE;
            nearest = Math.min(nearest, (depth[line] ?? 0) + 1);
            if (x < last) nearest = Math.min(nearest, (depth[line + 1] ?? 0) + 1.41);
            if (x > 0) nearest = Math.min(nearest, (depth[line - 1] ?? 0) + 1.41);
          }
          depth[index] = nearest;
        }
      }
    }
    return depth;
  }
}
