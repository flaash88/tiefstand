import type { InputFrame, PlayerPose, PlayerState, TuningFile, WorldView } from "../contracts";

/** Gleicht Rundungsfehler aus, damit bloßes Berühren nicht als Überlappen zählt. */
const EPSILON = 1e-6;
/** So nah am Boden gilt die Figur als stehend. Muss größer als EPSILON sein. */
const CONTACT = 2 * EPSILON;

const firstTile = (edge: number) => Math.floor(edge + EPSILON);
const lastTile = (edge: number) => Math.ceil(edge - EPSILON) - 1;

export interface MovementResult {
  readonly player: PlayerState;
  readonly jumped: boolean;
  /** Tempo beim Aufkommen, sonst null. */
  readonly landingSpeed: number | null;
}

/** Bewegt die Figur an Land um einen Schritt. Klettern und Tauchen kommen mit F2. */
export function movePlayer(
  player: PlayerState,
  input: InputFrame,
  world: WorldView,
  tuning: TuningFile["player"],
  dt: number,
): MovementResult {
  const halfWidth = tuning.width / 2;
  const blocked = (x: number, y: number) => {
    for (let ty = firstTile(y - tuning.height); ty <= lastTile(y); ty++) {
      for (let tx = firstTile(x - halfWidth); tx <= lastTile(x + halfWidth); tx++) {
        if (world.isSolid(tx, ty)) return true;
      }
    }
    return false;
  };

  const jumpPressed = input.jump && !player.control.lastInput.jump;
  const stick = Math.max(-1, Math.min(1, input.moveX));
  let { x, y } = player.position;
  let vx = stick * tuning.runSpeed;
  let vy = player.velocity.y;

  x += vx * dt;
  if (blocked(x, y)) {
    x = vx > 0 ? lastTile(x + halfWidth) - halfWidth : firstTile(x - halfWidth) + 1 + halfWidth;
    vx = 0;
  }

  const wasGrounded = vy >= 0 && blocked(x, y + CONTACT);
  const jumped = wasGrounded && jumpPressed;
  let grounded = wasGrounded && !jumped;
  let landingSpeed: number | null = null;

  if (jumped) vy = -Math.sqrt(2 * tuning.gravity * tuning.jumpHeight);
  if (grounded) {
    vy = 0;
  } else {
    y += Math.min(vy * dt + (tuning.gravity * dt * dt) / 2, tuning.maxFallSpeed * dt);
    vy = Math.min(vy + tuning.gravity * dt, tuning.maxFallSpeed);
    if (y > player.position.y) {
      if (blocked(x, y + CONTACT)) {
        y = lastTile(y + CONTACT);
        grounded = true;
        landingSpeed = vy;
        vy = 0;
      }
    } else if (blocked(x, y)) {
      y = firstTile(y - tuning.height) + 1 + tuning.height;
      vy = 0;
    }
  }

  let pose: PlayerPose;
  if (grounded) pose = stick === 0 ? "idle" : "run";
  else pose = vy < 0 ? "jump" : "fall";

  let facing = player.facing;
  if (stick !== 0) facing = stick > 0 ? "right" : "left";

  return {
    player: {
      ...player,
      position: { x, y },
      velocity: { x: vx, y: vy },
      facing,
      pose,
      control: { ...player.control, lastInput: input },
    },
    jumped,
    landingSpeed,
  };
}
