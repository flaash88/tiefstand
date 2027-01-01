/** Was lose in der Welt liegt, Bündel und Einzelnes: Es fällt, treibt auf dem Meer und lässt sich berühren. */
import { STEP_SECONDS, type GameContent, type GameState, type PlayerState, type TilePos, type Vec2 } from "../contracts";
import { arenaAt } from "./bossState";
import { firstTile, lastTile } from "./geometry";
import { spawnPoint } from "./objects";
import type { World } from "./world";

/** Kantenlänge in Feldern. */
const SIZE = 0.6;
/** So tief hängt es im Wasser, wenn es an der Oberfläche treibt. */
const DRAFT = SIZE / 2;
/** Felder pro Sekunde. Langsam genug, dass man es fallen sieht. */
const FALL_SPEED = 6;
/** So schnell trägt die Salzschicht es wieder hinauf. */
const RISE_SPEED = 1.5;
/** So nah muss die Figur seiner Mitte kommen. Etwas mehr als ein halbes Feld, so reicht sie auch in eine Nische, und durch keine Wand. */
const TOUCH = 0.55;

interface Loose {
  /** Mitte der Unterkante. */
  readonly position: Vec2;
}

/** Lässt es einen Schritt lang fallen oder treiben. Liegt es still, bleibt es dasselbe Objekt. */
export function sink<T extends Loose>(thing: T, world: World, surfaceY: number): T {
  const { x, y } = thing.position;
  if (world.isUnderWater(x, y - DRAFT)) {
    const depth = y - DRAFT - world.saltY;
    const isUnderRoof = world.isSolid(Math.floor(x), firstTile(y - SIZE) - 1);
    return depth <= 0 || isUnderRoof ? thing : { ...thing, position: { x, y: y - Math.min(depth, RISE_SPEED * STEP_SECONDS) } };
  }
  const edge = lastTile(y) + 1;
  let next = y + FALL_SPEED * STEP_SECONDS;
  if (world.isSolid(Math.floor(x), edge)) next = Math.min(next, edge);
  // Auf dem Meer treibt es, statt bei jedem Schritt ein Stück einzutauchen.
  if (y - DRAFT <= surfaceY && next - DRAFT > surfaceY && world.isUnderWater(x, next - DRAFT)) next = surfaceY + DRAFT;
  return next === y ? thing : { ...thing, position: { x, y: next } };
}

export function touches({ tuning }: GameContent, { position }: PlayerState, thing: Loose): boolean {
  const { width, height } = tuning.player;
  const middle = { x: thing.position.x, y: thing.position.y - SIZE / 2 };
  const dx = Math.max(0, Math.abs(middle.x - position.x) - width / 2);
  const dy = Math.max(0, middle.y - position.y, position.y - height - middle.y);
  return Math.hypot(dx, dy) <= TOUCH;
}

/** Kann diese Figur gerade etwas aufheben? */
export const canPickUp = ({ presence, blackout }: PlayerState): boolean => presence === "here" && !blackout;

/**
 * Hier landet, was jemand verliert oder ablegt: mitten im Feld, damit es nirgends in einer Wand steckt. In einer Boss-Arena soll niemand
 * für seine Sachen noch einmal hineinmüssen, dort liegt es vor dem Eingang.
 */
export function landingSpot(content: GameContent, state: GameState, at: Vec2): Vec2 {
  const arena = arenaAt(content, state, { x: at.x, y: at.y - 0.01 });
  const { x, y } = arena ? { x: arena.outside.x, y: arena.outside.y + 1 } : at;
  return { x: Math.floor(x) + 0.5, y };
}

/** Hier liegt etwas, also darf nichts Festes hin. */
export const holdsLoose = ({ bundles = [], drops = [] }: GameState, { x, y }: TilePos): boolean =>
  [...bundles, ...drops].some(({ position }) => Math.floor(position.x) === x && y >= firstTile(position.y - SIZE) && y <= lastTile(position.y));

/** Passt den Platz an die heutige Karte an. Wo jetzt Fels ist, kommt niemand mehr hin, dann liegt es am Hafen. */
export function fitPosition({ x, y }: Vec2, world: World, { map }: GameContent): Vec2 {
  const isOpen = world.isInside(Math.floor(x), lastTile(y)) && !world.isSolid(Math.floor(x), lastTile(y));
  return isOpen ? { x, y } : spawnPoint(map);
}
