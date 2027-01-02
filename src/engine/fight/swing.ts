import type { GameContent, GameState, PlayerState, TilePos, Vec2 } from "../../contracts";
import { workAt } from "../../core/digging";
import type { World } from "../../core/world";

/** So lange vor dem Bruch hebt sie die Spitzhacke. Die Kalkrippe bricht noch schneller, dort sieht man nur das Ende davon. */
const LIFT_SECONDS = 0.1;
/** So lange dauert der Hieb ab dem Bruch. */
export const SWING_SECONDS = 0.28;
/** So lange steckt die Spitze im Feld, als Anteil davon. */
const STUCK = 0.3;
/** Gehoben steht sie so weit über dem Ziel, im Bogenmaß. */
const RAISED = 1.9;
const PULLED_BACK = 1.1;
/** So weit geht die Figur mit, in Bildpunkten der Welt. */
const LUNGE = 3;

/** So lange nach dem Treffer sieht man noch, woher sie kam. */
const TRAIL_SECONDS = 0.1;
export const TRAIL = 6;

export interface Swing {
  /** Richtung des Stiels von der Hand aus. */
  readonly angle: number;
  /** Nach links geschlagen: Gespiegelt bleibt oben, was am Werkzeug oben ist. */
  readonly isLeft: boolean;
  /** So weit rückt die Figur zum Feld hin, in Bildpunkten der Welt. */
  readonly lunge: number;
  /** Nachbilder auf dem Weg hinunter, die blassesten zuerst. */
  readonly trail: readonly { readonly angle: number; readonly alpha: number }[];
}

/** `age`: Zeit seit dem Bruch, davor negativ. `toward`: von der Hand zum Feld. Schon das erste Bild ab dem Bruch ist der Treffer. */
export function swingAt(age: number, toward: Vec2): Swing | null {
  if (age < -LIFT_SECONDS || age >= SWING_SECONDS) return null;
  const aim = Math.atan2(toward.y, toward.x);
  const side = toward.x < 0 ? -1 : 1;
  const pull = Math.max(0, (age / SWING_SECONDS - STUCK) / (1 - STUCK));
  const lift = age < 0 ? RAISED * (-age / LIFT_SECONDS) : PULLED_BACK * pull;
  const reach = (toward.x / Math.max(Math.hypot(toward.x, toward.y), 1e-6)) * LUNGE;
  const fresh = age < 0 ? 0 : Math.max(0, 1 - age / TRAIL_SECONDS);
  const trail = fresh === 0 ? [] : Array.from({ length: TRAIL }, (_, i) => ({ angle: aim - side * RAISED * (1 - i / TRAIL), alpha: 0.55 * fresh * ((i + 1) / TRAIL) }));
  return { angle: aim - side * lift, isLeft: side < 0, lunge: age < 0 ? 0 : reach * (1 - pull), trail };
}

/** Holt sie gerade aus? Nur bei dem, was ohne Spitzhacke nicht bricht. */
export function liftOf(content: GameContent, state: GameState, world: World, player: PlayerState): { readonly age: number; readonly tile: TilePos } | null {
  const { mining } = player.control;
  const needed = mining && workAt(content, state, world, player, mining.tile);
  if (!mining || !needed || needed.power === 0) return null;
  const age = mining.seconds - needed.seconds;
  return age >= -LIFT_SECONDS ? { age, tile: mining.tile } : null;
}
