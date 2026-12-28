import type { TerrainBlock, TerrainPatch } from "../../contracts";
import { dryCaveWallAt, insideDryCave, paintStraw, saltBelow, stubbleAt } from "../stilprobe/dry";
import { eachEdge, grassAt, paintAlgae, paintCorals, turfAt } from "../stilprobe/growth";
import { paintLadders, paintPlanks } from "../stilprobe/harbor";
import { CORAL, DEAD_CORAL, DRY_LIME, DRY_ROCK, LIME, ROCK, WATER } from "../stilprobe/palette";
import { Canvas, type Color, mix, noise, pick, type Ramp, smooth } from "../stilprobe/pixels";
import { caveWallAt, saltAbove, type Stones, stoneSurface, underWater, WET_STONES } from "../stilprobe/terrain";
import { BLOCK_SIZE, PatchGround } from "./patchGround";
import { Slope } from "./slope";

const between = (wet: Ramp, dry: Ramp): Ramp => wet.map((color, i) => mix(color, dry[i] ?? color, 0.5));
/** Über dem alten Meer ändert sich beim Absenken nichts, darum gibt es dort nur eine Farbe für beide Zustände. */
const LAND_STONES: Stones = { rock: between(ROCK, DRY_ROCK), limestone: between(LIME, DRY_LIME), coral: DEAD_CORAL };
const DRY_STONES: Stones = { rock: DRY_ROCK, limestone: DRY_LIME, coral: DEAD_CORAL };
/** Tief im Fels fallen einzelne Kalkflecken zu sehr auf, dort bleibt alles dunkel. Nur die mürbe Rippe muss man immer erkennen. */
const DEEP_STONES: Stones = { rock: DRY_ROCK, limestone: DRY_ROCK, coral: DRY_ROCK, brittle: DRY_LIME };
const HAZE = 0x6f685d;

export function paintBlock(patch: TerrainPatch): TerrainBlock {
  const ground = new PatchGround(patch);
  const back = new Canvas(BLOCK_SIZE, BLOCK_SIZE);
  const front = new Canvas(BLOCK_SIZE, BLOCK_SIZE);
  paintBehind(back, ground);
  paintStone(front, ground);
  paintPlanks(front, ground);
  paintLadders(front, ground);
  paintGrowth(front, ground);
  return { back: back.toImage(), front: front.toImage() };
}

function paintBehind(canvas: Canvas, ground: PatchGround): void {
  if (!ground.hasOpenBelow()) return;
  const slope = new Slope(ground, canvas);
  canvas.each((x, y) => {
    if (y < ground.shoreLine || ground.isSolid(x, y)) return;
    const down = ground.submerged(x, y);
    if (down >= 0 && ground.isPool(x, y)) {
      // Hinter einem Restsee liegt kein Meer. Seine Farbe muss er selbst mitbringen.
      const light = smooth(0.1, 0.55, ground.lightAt(x, y));
      canvas.set(x, y, pick(WATER, (0.76 - down / 90) * (0.25 + 0.75 * light), x, y, 0.6));
      caveWallAt(canvas, ground, x, y);
      return;
    }
    const isShaft = ground.isShaft(x, y);
    const isSlope = !isShaft && slope.paintAt(x, y);
    if (down >= 0) {
      caveWallAt(canvas, ground, x, y);
      return;
    }
    if (isShaft) {
      dryCaveWallAt(canvas, ground, x, y, smooth(0, 44, y - ground.shoreLine));
      return;
    }
    // Dunst am Höhleneingang. Ohne ihn scheinen ferne Türme durch die Rückwand wie durch Glas.
    const roof = smooth(0.2, 0.8, ground.roofAt(x, y));
    canvas.wash(x, y, HAZE, isSlope ? roof : Math.max(smooth(0, 0.22, insideDryCave(ground, x, y)), roof));
    dryCaveWallAt(canvas, ground, x, y);
  });
}

function paintStone(canvas: Canvas, ground: PatchGround): void {
  const { frame, shoreLine } = ground;
  canvas.each((x, y) => {
    if (!ground.isSolid(x, y)) return;
    const color = stoneAt(ground, x, y, x + frame.left, y + frame.top, y < shoreLine);
    if (color !== null) canvas.set(x, y, color);
  });
}

function stoneAt(ground: PatchGround, x: number, y: number, wx: number, wy: number, isLand: boolean): Color | null {
  if (isLand) {
    const surface = stoneSurface(ground, x, y, LAND_STONES);
    return surface && saltBelow(ground, x, y, { ...surface, color: saltAbove(surface.color, surface, wx, wy, ground.shoreLine - y) });
  }
  const color = sunkenStoneAt(ground, x, y, wx, wy);
  if (color === null) return null;
  // Tief im Fels läuft die Farbe von oben unregelmäßig aus. Eine gerade Linie erklärt nur am Rand die Salzkante.
  const down = (y - ground.shoreLine) * (0.55 + 0.9 * noise(wx / 14, wy / 7, 503));
  const land = (1 - smooth(0, 34, down)) * smooth(3, 12, ground.depth(x, y));
  return land > 0 ? mix(color, stoneSurface(ground, x, y, LAND_STONES)?.color ?? color, land) : color;
}

function sunkenStoneAt(ground: PatchGround, x: number, y: number, wx: number, wy: number): Color | null {
  const down = soakAt(ground, x, y, wx, wy);
  if (down >= 0) {
    const surface = stoneSurface(ground, x, y, WET_STONES);
    return surface && underWater(ground, x, y, surface, down);
  }
  const surface = stoneSurface(ground, x, y, ground.depth(x, y) > 15 ? DEEP_STONES : DRY_STONES);
  return surface && saltBelow(ground, x, y, surface);
}

/** Wie tief der Fels hier unter Wasser liegt, -1: trocken. Franst aus, sonst sähe man am Ufer die Felder. */
function soakAt(ground: PatchGround, x: number, y: number, wx: number, wy: number): number {
  const px = x + (noise(wx / 5, wy / 5, 501) - 0.5) * 10;
  const sea = ground.submerged(px, y);
  if (sea >= 0 ? !ground.isPool(px, y) : !ground.hasPool) return sea;
  const py = y - noise(wx / 5, wy / 5, 504) * 9;
  // Nach dem Absenken färbt Wasser nur noch das Ufer. Tief im Fels liefe die Oberfläche sonst als gerade Linie weiter.
  const isNearShore = ground.depth(x, y) < 8 + noise(wx / 6, wy / 6, 502) * 7;
  for (const dx of [0, -7, 7]) {
    const down = ground.submerged(px + dx, py);
    if (down >= 0 && isNearShore) return down;
  }
  return -1;
}

/** Was wo wächst, entscheidet jedes Feld für sich: Im Restsee lebt es, daneben ist es Stroh. */
function paintGrowth(canvas: Canvas, ground: PatchGround): void {
  eachEdge(canvas, ground, (x, y) => {
    if (y < ground.shoreLine) grassAt(canvas, ground, x, y, LAND_STONES.limestone);
    else if (ground.submerged(x, y) > 0) turfAt(canvas, ground, x, y);
    else if (y >= ground.shoreLine + 6) stubbleAt(canvas, ground, x, y);
  });
  paintCorals(canvas, ground, (column, row) => (ground.tile(column, row) === "coral" ? CORAL : DEAD_CORAL));
  paintAlgae(canvas, ground);
  paintStraw(canvas, ground);
}
