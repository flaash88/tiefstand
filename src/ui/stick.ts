import type { Vec2 } from "../contracts";

/** Weg des Daumens in CSS-Pixeln bis zum Rand des Sticks. */
export const STICK_RADIUS = 52;

/** Darunter zählt der Daumen als ruhend. Anteile von STICK_RADIUS. */
const DEAD_ZONE = 0.18;
/** Ab hier gilt voller Ausschlag, damit man für volles Tempo nicht bis zum Rand muss. */
const FULL_TILT = 0.8;
/** So schräg (Tangens, rund 22 Grad) darf ein Daumen sein und meint trotzdem genau waagrecht oder senkrecht. */
const AXIS_SNAP = 0.4;

/** Wohin der Stick zeigt, wenn der Daumen um `dx`/`dy` CSS-Pixel von der Mitte weg ist. Beide Werte -1 bis 1. */
export function stickDirection(dx: number, dy: number): Vec2 {
  const distance = Math.hypot(dx, dy) / STICK_RADIUS;
  if (distance < DEAD_ZONE) return { x: 0, y: 0 };
  const strength = Math.min(1, (distance - DEAD_ZONE) / (FULL_TILT - DEAD_ZONE));
  const flat = Math.abs(dy) < Math.abs(dx) * AXIS_SNAP ? 0 : dy;
  const straight = Math.abs(dx) < Math.abs(dy) * AXIS_SNAP ? 0 : dx;
  const length = Math.hypot(straight, flat);
  return { x: (straight / length) * strength, y: (flat / length) * strength };
}

/** Zieht der Daumen über den Rand hinaus, kommt die Mitte mit. So wirkt Umdrehen sofort, egal wie weit er gewandert ist. */
export function followThumb(center: Vec2, thumb: Vec2): Vec2 {
  const dx = thumb.x - center.x;
  const dy = thumb.y - center.y;
  const distance = Math.hypot(dx, dy);
  if (distance <= STICK_RADIUS) return center;
  const pull = 1 - STICK_RADIUS / distance;
  return { x: center.x + dx * pull, y: center.y + dy * pull };
}
