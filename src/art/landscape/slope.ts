import { TILE_SIZE } from "../../contracts";
import type { Canvas } from "../stilprobe/pixels";
import { clamp, mix, noise, pick, smooth } from "../stilprobe/pixels";
import { DRY_ROCK, WATER } from "../stilprobe/palette";
import type { Ground } from "../stilprobe/relief";
import { stoneAt } from "../stilprobe/terrain";
import type { PatchGround } from "./patchGround";

/** So weit über und unter einem Bildpunkt zählt, wo der Boden liegt. */
const SIGHT = 40;
/** Der Hang folgt den Stufen, die so weit rechts von ihm liegen. */
const [NEAR, FAR] = [22, 78];
/** So viele Felder tief zählt ein Überhang noch zum Berg. */
const ROOF = 3;

/** Der Hang hinter den Stufen. Er gehört zur Kulisse: Man läuft und schwimmt vor ihm. */
export class Slope {
  private readonly width: number;
  private readonly heights: Float32Array;

  /** Mittlere Höhe des Bodens rechts von jedem Bildpunkt, von ihm aus gezählt, nach unten positiv. */
  constructor(
    private readonly ground: PatchGround,
    private readonly canvas: Canvas,
  ) {
    const { left, top } = ground.frame;
    this.width = canvas.width;
    this.heights = new Float32Array(canvas.width * canvas.height);
    const sums = new Float32Array(canvas.width + FAR + 1);
    for (let y = 0; y < canvas.height; y++) {
      let floor = 0;
      for (let x = 0; x < canvas.width + FAR; x++) {
        if (x % TILE_SIZE === 0) floor = this.floorAt((left + x) / TILE_SIZE, y + top);
        sums[x + 1] = (sums[x] ?? 0) + floor;
      }
      for (let x = 0; x < canvas.width; x++) this.heights[y * canvas.width + x] = ((sums[x + FAR] ?? 0) - (sums[x + NEAR] ?? 0)) / (FAR - NEAR);
    }
  }

  private floorAt(column: number, wy: number): number {
    const row = Math.floor(wy / TILE_SIZE);
    const step = this.isHill(column, row) ? -1 : 1;
    for (let i = 1; i <= 3; i++) {
      if (this.isHill(column, row + step * i) === step < 0) continue;
      const edge = step < 0 ? (row - i + 1) * TILE_SIZE : (row + i) * TILE_SIZE;
      return clamp(edge - wy, -SIGHT, SIGHT);
    }
    return SIGHT * step;
  }

  /** Unter einem Überhang geht der Berg weiter. Sonst endete der Hang daneben in der Luft. */
  private isHill(column: number, row: number): boolean {
    for (let up = 0; up <= ROOF; up++) if (this.ground.isGrown(column, row - up)) return true;
    return false;
  }

  /** Bildpunkte unter dem Kamm des Hangs, 0 darüber. */
  private below(x: number, y: number): number {
    const { frame, shoreLine } = this.ground;
    const wx = x + frame.left;
    const crag = noise(wx / 17, 0, 421) * 17 + noise(wx / 5, 0, 422) * 6 + noise(wx / 2, 0, 423) * 2;
    // Über die alte Wasserlinie ragt nichts, was vorher nicht da war.
    return Math.max(0, Math.min(crag - 5 - (this.heights[y * this.width + x] ?? 0), y - shoreLine - 33 + crag));
  }

  /** Meldet, ob hier Hang ist. */
  paintAt(x: number, y: number): boolean {
    const down = this.below(x, y);
    if (down <= 0) return false;
    if (this.ground.submerged(x, y) >= 0) this.canvas.wash(x, y, WATER[1] ?? 0, (down < 2 ? 0.26 : 0.4) * smooth(0.1, 0.4, this.ground.lightAt(x, y)));
    else this.canvas.set(x, y, dryStone(this.ground, x, y, down));
    return true;
  }
}

function dryStone({ frame }: Ground, x: number, y: number, down: number): number {
  const [wx, wy] = [x + frame.left, y + frame.top];
  const stone = stoneAt(wx + noise(wx / 9, wy / 9, 424) * 6, wy, 23, 13, 425);
  const level = 0.31 + stone.tone * 0.16 - stone.slant * 0.05 - (stone.seam < 1.2 ? 0.03 : 0) - 0.1 * smooth(0, 70, down);
  // Ferne: Der Hang liegt ein Stück hinter der Welt und bekommt etwas Dunst ab.
  return mix(pick(DRY_ROCK, level, x, y, 0.25), 0x8f8a86, 0.46 * (1 - 0.6 * smooth(0, 110, down)));
}
