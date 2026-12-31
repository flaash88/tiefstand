import { STEP_SECONDS, type GameContent, type PlayerState, type SpitState, type Vec2 } from "../contracts";
import { isSafe } from "./fighter";
import { hurtPlayer } from "./fighting";
import { clamp } from "./geometry";
import { emit, type Step } from "./step";
import type { World } from "./world";

/** Spucke ist leicht: So stark zieht es sie hinunter, in Feldern pro Sekunde im Quadrat. */
export const SPIT_GRAVITY = 8;
/** Halbe Größe des Tropfens. */
const RADIUS = 0.2;

/** Anfangstempo, damit sie im flachen Bogen dort ankommt. Ist es zu weit, fliegt sie so weit wie möglich. */
export function spitAt(from: Vec2, to: Vec2, speed: number): Vec2 {
  const side = to.x < from.x ? -1 : 1;
  const dx = Math.max(0.01, Math.abs(to.x - from.x));
  const up = from.y - to.y;
  const root = speed ** 4 - SPIT_GRAVITY * (SPIT_GRAVITY * dx * dx + 2 * up * speed * speed);
  const slope = root < 0 ? 1 : (speed * speed - Math.sqrt(root)) / (SPIT_GRAVITY * dx);
  const length = Math.hypot(1, slope);
  return { x: (side * speed) / length, y: (-slope * speed) / length };
}

/** Lässt sie einen Schritt fliegen. `null`: Sie ist zerplatzt. */
export function advanceSpit(step: Step, shot: SpitState): SpitState | null {
  const world = step.worldOf(step.state);
  const velocity = { x: shot.velocity.x, y: shot.velocity.y + SPIT_GRAVITY * STEP_SECONDS };
  const position = { x: shot.position.x + velocity.x * STEP_SECONDS, y: shot.position.y + velocity.y * STEP_SECONDS };
  const land = (on: "ground" | "water" | "player") => {
    emit(step, "projectileLanded", { projectile: "spit", at: position, on });
    return null;
  };
  const target = step.state.players.find((player) => !isSafe(player) && touches(step.content, player, position));
  if (target) {
    const attack = step.content.species?.find(({ id }) => id === shot.species)?.attack;
    if (attack) {
      const { damage, knockback, breaksGuard } = attack;
      hurtPlayer(step, target.id, { by: shot.species, attacker: shot.actor, damage, from: shot.position, knockback, breaksGuard });
    }
    return land("player");
  }
  if (isSolidAt(world, position)) return land("ground");
  if (world.isUnderWater(position.x, position.y)) return land("water");
  return { ...shot, position, velocity, flown: shot.flown + Math.hypot(velocity.x, velocity.y) * STEP_SECONDS };
}

const isSolidAt = (world: World, { x, y }: Vec2) => world.isSolid(Math.floor(x), Math.floor(y));

function touches({ tuning }: GameContent, { position }: PlayerState, at: Vec2): boolean {
  const { width, height } = tuning.player;
  const dx = at.x - clamp(at.x, position.x - width / 2, position.x + width / 2);
  const dy = at.y - clamp(at.y, position.y - height, position.y);
  return Math.hypot(dx, dy) <= RADIUS;
}
