import type { GameContent, PlayerState, PourDef, TilePos, Vec2 } from "../contracts";
import { bossesOf, boxesOf, boxOfTile, gapToBox, overlaps, setupOf } from "./bossState";
import { soakBoss } from "./bossWater";
import { handOf } from "./fighter";
import { clamp, firstTile, lastTile } from "./geometry";
import { canReachTo, isLineOpen } from "./sight";
import { emit, type Step } from "./step";
import { soak, strandedOf } from "./stranded";
import { gapToStranded } from "./striking";
import type { World } from "./world";

/** So schnell kommt das Wasser am Zielpunkt an, in Feldern pro Sekunde. Bestimmt, wie hoch der Bogen wird. */
const FLIGHT_SPEED = 8;
const MIN_FLIGHT_SECONDS = 0.12;
/** Nach diesem Teil der Weite ist der Bogen wieder auf Höhe der Hand. Den Rest braucht er, um hinunterzufallen. */
const CARRIES = 0.55;
/** In so kurzen Stücken wird der Bogen gerechnet. */
const STRIDE_SECONDS = 0.02;
/** Wer dem Bogen so nahe kommt, wird im Vorbeifliegen nass. */
const SPLASH = 0.3;
/** So tief läuft es am Rand noch eine Stufe hinunter. */
const RUNS_DOWN = 2;
/** So lange glänzt ein Guss am Boden, dann ist er versickert. */
const PUDDLE_SECONDS = 0.5;

/** Ab diesem Teil der Weite wird das Wasser zur Seite hin langsamer. So knickt es am Ende nicht ab. */
const SLOWS_AT = 0.7;
function fadeOut(way: number, reach: number): number {
  const beyond = way / reach - SLOWS_AT;
  const rest = 1 - SLOWS_AT;
  return beyond <= 0 ? way : reach * (SLOWS_AT + rest * (1 - Math.exp(-beyond / rest)));
}

/** Bogen des Wassers von der Hand durch den Zielpunkt und weiter bis zum Boden. Weiter als `reach` kommt es nie zur Seite. */
export function pourPath(world: World, { tuning }: Pick<GameContent, "tuning">, hand: Vec2, aim: Vec2, distance: number, reach: number): readonly Vec2[] {
  const { gravity } = tuning.player;
  const far = Math.min(distance, reach, (reach * CARRIES) / Math.max(CARRIES, Math.abs(aim.x)));
  const flight = Math.max(MIN_FLIGHT_SECONDS, far / FLIGHT_SPEED);
  const start = { x: (aim.x * far) / flight, y: (aim.y * far) / flight - (gravity * flight) / 2 };
  const path = [hand];
  let blockedX: number | null = null;
  for (let t = STRIDE_SECONDS; ; t += STRIDE_SECONDS) {
    const last = path.at(-1) ?? hand;
    const x = blockedX ?? hand.x + Math.sign(start.x) * fadeOut(Math.abs(start.x) * t, reach);
    let y = hand.y + start.y * t + (gravity * t * t) / 2;
    if (Math.floor(y) >= world.height) return path;
    if (blockedX === null && world.isSolid(Math.floor(x), Math.floor(last.y))) blockedX = last.x;
    const column = Math.floor(blockedX ?? x);
    // Unter einer Decke fließt es an ihr entlang weiter.
    if (y < last.y && world.isSolid(column, Math.floor(y))) y = last.y;
    for (let row = Math.floor(last.y); row <= Math.floor(y); row++) {
      if (world.isSolid(column, row)) return [...path, { x: blockedX ?? x, y: row - 0.01 }];
    }
    path.push({ x: blockedX ?? x, y });
  }
}

/** Welche Felder ein Guss nass macht, der hier landet. An einer Wand hört er auf, eine Stufe läuft er hinunter. */
function puddleAt(world: World, at: Vec2, width: number): TilePos[] {
  const [column, row] = [Math.floor(at.x), Math.floor(at.y)];
  const cells = [{ x: column, y: row }];
  for (const side of [-1, 1]) {
    let y = row;
    for (let i = 1; i <= Math.floor(width / 2); i++) {
      const x = column + side * i;
      if (world.isSolid(x, y)) break;
      for (let deeper = 0; deeper < RUNS_DOWN && !world.isSolid(x, y + 1); deeper++) y++;
      cells.push({ x, y });
    }
  }
  return cells.filter(({ x, y }) => world.isInside(x, y) && !world.isSolid(x, y)).toSorted((a, b) => a.x - b.x);
}

/** Schüttet einen Guss aus. Nass wird, wer im Bogen steht und wer dort steht, wo er landet. */
export function pour(step: Step, player: PlayerState, gadget: string, { reach, width }: PourDef, path: readonly Vec2[]): void {
  const world = step.worldOf(step.state);
  const at = path.at(-1) ?? handOf(player, step.content);
  const cells = puddleAt(world, at, width);
  const isIn = (position: Vec2) => cells.some(({ x, y }) => x === Math.floor(position.x) && y === lastTile(position.y));
  for (const actor of strandedOf(step.state)) {
    const passes = path.some((point) => Math.abs(point.x - player.position.x) <= reach && gapToStranded(step.content, point, actor) <= SPLASH);
    if (!actor.isRescued && (passes || isIn(actor.position))) soak(step, actor);
  }
  for (const boss of bossesOf(step.state)) {
    const setup = setupOf(step.content, boss.id);
    if (!setup) continue;
    const { body } = boxesOf(setup.def, boss);
    if (cells.some((cell) => overlaps(boxOfTile(cell), body)) || path.some((point) => Math.abs(point.x - player.position.x) <= reach && gapToBox(body, point) <= SPLASH)) soakBoss(step, boss.id);
  }
  const dry = cells.filter(({ x, y }) => !world.isWet(x, y));
  const { water } = step.state;
  if (dry.length > 0) step.state = { ...step.state, water: { ...water, spills: [...(water.spills ?? []), { cells: dry, secondsLeft: PUDDLE_SECONDS }] } };
  emit(step, "waterPoured", { player: player.id, gadget, at, cells });
}

/** Zielt die Figur auf Wasser, an das sie herankommt? */
export function aimsAtWater(content: GameContent, world: World, player: PlayerState, reach: number): boolean {
  const { aim } = player.control.lastInput;
  if (!aim || !world.isUnderWater(aim.x, aim.y)) return false;
  const hand = handOf(player, content);
  return Math.hypot(aim.x - hand.x, aim.y - hand.y) <= reach && canScoop(world, hand, aim);
}

/** Geradeaus, oder über die Kante hinweg und dann hinunter. */
function canScoop(world: World, hand: Vec2, water: Vec2): boolean {
  const above = { x: water.x, y: hand.y };
  return isLineOpen(world, hand, water) || (isLineOpen(world, hand, above) && !world.isSolid(Math.floor(above.x), Math.floor(above.y)) && isLineOpen(world, above, water));
}

/** Ist irgendwo in Reichweite Wasser? */
export function hasWaterNear(content: GameContent, world: World, player: PlayerState, reach: number): boolean {
  const hand = handOf(player, content);
  for (let y = firstTile(hand.y - reach); y <= lastTile(hand.y + reach); y++) {
    for (let x = firstTile(hand.x - reach); x <= lastTile(hand.x + reach); x++) {
      const isNear = Math.hypot(clamp(hand.x, x, x + 1) - hand.x, clamp(hand.y, y, y + 1) - hand.y) <= reach;
      if (!isNear || !world.isWet(x, y)) continue;
      if (canReachTo(world, player, { x, y }, content.tuning.player) || canScoop(world, hand, { x: x + 0.5, y: y + 0.5 })) return true;
    }
  }
  return false;
}
