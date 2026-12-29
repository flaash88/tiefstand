import type { InputFrame, PlayerPose, PlayerState, TuningFile, Vec2 } from "../contracts";
import { approach, clamp, EPSILON, firstTile, lastTile, stickDirection } from "./geometry";
import type { World } from "./world";

/** So nah am Boden gilt die Figur als stehend. Muss größer als EPSILON sein. */
const CONTACT = 2 * EPSILON;

/** Höhe über den Füßen als Anteil der Körpergröße: Liegt dieser Punkt im Wasser, wird geschwommen. */
const SWIM_LINE = 0.4;
/** Liegt dieser Punkt im Wasser, geht die Luft aus. An der Oberfläche schauen Kopf und Schultern heraus. */
const BREATH_LINE = 0.65;
/** Dieser Punkt liegt knapp über dem Kopf. Ist dort schon Luft, trägt das Wasser einen das letzte Stück hinauf. */
const BUOYANCY_LINE = 1.2;
/** So viel stärker bremst das Wasser beim Hineinfallen. Sonst taucht man nach jedem Sprung tief ein. */
const DRAG = 3;
/** So viel Auftrieb gibt die Salzschicht je Feld Tiefe, als Vielfaches des Schwimmtempos. Mit aller Kraft kommt man ein halbes Feld hinein. */
const SALT_LIFT = 2;
/** Fehlt der Leiter oben nur eine Stufe, kommt man trotzdem hinauf. */
const LADDER_STEP = 1;
/** So weit über die Kante hebt es einen, der ans Ufer steigt. */
const CLEARANCE = 0.2;

type PlayerTuning = TuningFile["player"];

export interface MovementResult {
  readonly player: PlayerState;
  readonly jumped: boolean;
  /** Tempo beim Aufkommen, sonst null. */
  readonly landingSpeed: number | null;
}

const wetAt = (player: PlayerState, line: number, world: World, tuning: PlayerTuning) =>
  world.isUnderWater(player.position.x, player.position.y - tuning.height * line);

export const isSwimming = (player: PlayerState, world: World, tuning: PlayerTuning) =>
  wetAt(player, SWIM_LINE, world, tuning);
export const isHeadUnderWater = (player: PlayerState, world: World, tuning: PlayerTuning) =>
  wetAt(player, BREATH_LINE, world, tuning);

/** Steckt eine Figur mit den Füßen an diesem Punkt in etwas Festem? Bloßes Berühren zählt nicht. */
export function overlapsSolid({ x, y }: Vec2, world: World, { width, height }: Pick<PlayerTuning, "width" | "height">): boolean {
  for (let ty = firstTile(y - height); ty <= lastTile(y); ty++) {
    for (let tx = firstTile(x - width / 2); tx <= lastTile(x + width / 2); tx++) {
      if (world.isSolid(tx, ty)) return true;
    }
  }
  return false;
}

/** Etwas trägt die Figur zur Seite, statt dass sie läuft. */
export interface Drive {
  /** Felder pro Sekunde, nach rechts positiv. */
  readonly speed: number;
  /** Hält vor Kanten an, statt hinunterzufallen. */
  readonly staysOnGround: boolean;
}

/** Bewegt die Figur um einen Schritt: an Land, auf der Leiter oder im Wasser. Mit `drive` lenkt sie nicht selbst. */
export function movePlayer(
  player: PlayerState,
  input: InputFrame,
  world: World,
  tuning: PlayerTuning,
  dt: number,
  drive: Drive | null = null,
): MovementResult {
  const { control } = player;
  const halfWidth = tuning.width / 2;
  const blocked = (atX: number, atY: number) => overlapsSolid({ x: atX, y: atY }, world, tuning);

  let { x, y } = player.position;
  let { x: vx, y: vy } = player.velocity;
  const stickX = drive ? 0 : clamp(input.moveX, -1, 1);
  const stickY = drive ? 0 : clamp(input.moveY, -1, 1);
  const vertical = stickDirection(stickY);

  const climbable = (row: number) => world.isClimbable(Math.floor(x), row);
  /** Auf dem obersten Feld einer Leiter kann man stehen, solange man nicht hinunter will. */
  const isLadderTop = (row: number) => vertical !== 1 && climbable(row) && !climbable(row - 1);
  const isOnLadder = () => climbable(lastTile(y)) || climbable(Math.floor(y - tuning.height * SWIM_LINE));
  const isSupported = () => blocked(x, y + CONTACT) || (isLadderTop(firstTile(y)) && y - firstTile(y) < CONTACT);

  const swimming = isSwimming(player, world, tuning);
  const breathing = !isHeadUnderWater(player, world, tuning);
  /** Wie tief die Figur in der Salzschicht steckt. Darin hält sie sich an nichts fest und steht auf nichts. */
  const saltDepth = swimming ? clamp(y - tuning.height * SWIM_LINE - world.saltY, 0, 1) : 0;
  const floating = saltDepth > 0;

  const jumpPressed = input.jump && !control.lastInput.jump;
  let jumpBuffer = jumpPressed ? tuning.jumpBufferSeconds : Math.max(0, control.jumpBufferSeconds - dt);
  const wantsJump = jumpPressed || jumpBuffer > 0;
  let jumped = false;
  const jump = (height = tuning.jumpHeight) => {
    jumped = true;
    jumpBuffer = 0;
    vy = -Math.sqrt(2 * tuning.gravity * height);
  };

  // Wer gerade abgesprungen ist, greift mit gehaltenem Stick erst wieder zu, wenn es abwärts geht.
  const grabsUp = vertical === -1 && isOnLadder() && (vy >= 0 || swimming);
  const grabsDown = vertical === 1 && climbable(firstTile(y));
  let climbing = !floating && (grabsUp || grabsDown || (player.pose === "climb" && isOnLadder()));
  if (climbing && jumpPressed) {
    climbing = false;
    jump();
  }

  // Waagrecht
  if (climbing) {
    const sideways = Math.abs(stickX) > Math.abs(stickY);
    const toCenter = Math.floor(x) + 0.5 - x;
    vx = sideways ? stickX * tuning.climbSpeed : clamp(toCenter / dt, -tuning.climbSpeed, tuning.climbSpeed);
  } else if (swimming) {
    vx = approach(vx, stickX * tuning.swimSpeed, tuning.gravity * dt);
  } else {
    vx = drive ? drive.speed : stickX * tuning.runSpeed;
  }
  const fromX = x;
  x += vx * dt;
  if (drive?.staysOnGround && isSupported()) x = lastFooting(fromX, x);
  const pushesWall = blocked(x, y);
  if (pushesWall) {
    x = vx > 0 ? lastTile(x + halfWidth) - halfWidth : firstTile(x - halfWidth) + 1 + halfWidth;
    vx = 0;
  }

  // Senkrecht
  let grounded = !climbing && !floating && vy >= 0 && isSupported();
  const canJump = !drive && (swimming ? breathing : grounded || control.airborneSeconds <= tuning.jumpGraceSeconds);
  if (!climbing && !jumped && wantsJump && canJump) jump();
  if (!jumped && pushesWall && vertical !== 1 && vy >= 0) climbOut();
  if (jumped) grounded = false;

  const fromY = y;
  const ladderEnd = climbing && isOnLadder() ? Math.min(lastTile(y), Math.floor(y - tuning.height * SWIM_LINE) + 1) : null;
  let landingSpeed: number | null = null;
  if (climbing) {
    vy = stickY * tuning.climbSpeed;
    y += vy * dt;
  } else if (swimming) {
    const before = vy;
    const drag = vy > tuning.swimSpeed ? DRAG : 1;
    vy = approach(vy, swimTarget() - SALT_LIFT * tuning.swimSpeed * saltDepth, tuning.gravity * drag * dt);
    grounded = grounded && vy >= 0;
    y += grounded ? 0 : ((before + vy) / 2) * dt;
  } else if (grounded) {
    vy = 0;
  } else {
    y += Math.min(vy * dt + (tuning.gravity * dt * dt) / 2, tuning.maxFallSpeed * dt);
    vy = Math.min(vy + tuning.gravity * dt, tuning.maxFallSpeed);
  }

  if (y > fromY) {
    const nextEdge = lastTile(fromY) + 1;
    const ontoLadder = !climbing && isLadderTop(nextEdge) && y + CONTACT >= nextEdge;
    if (blocked(x, y + CONTACT) || ontoLadder) {
      y = blocked(x, y + CONTACT) ? lastTile(y + CONTACT) : nextEdge;
      if (!swimming && !climbing) landingSpeed = vy;
      grounded = true;
      climbing = false;
    }
  } else if (y < fromY && blocked(x, y)) {
    y = firstTile(y - tuning.height) + 1 + tuning.height;
    vy = 0;
  } else if (climbing && ladderEnd !== null && y < fromY && !isOnLadder()) {
    // Oben angekommen: auf der Leiter stehen statt darüber hinausschießen.
    y = ladderEnd;
    grounded = true;
    climbing = false;
  }
  if (grounded) vy = 0;

  return {
    player: {
      ...player,
      position: { x, y },
      velocity: { x: vx, y: vy },
      facing: stickX === 0 ? player.facing : stickX > 0 ? "right" : "left",
      pose: poseNow(),
      control: { ...control, lastInput: input, jumpBufferSeconds: jumpBuffer, airborneSeconds: airborneNow() },
    },
    jumped,
    landingSpeed,
  };

  /** So weit kommt man von `from` nach `to`, ohne dass die Mitte der Figur über eine Kante hinausragt. */
  function lastFooting(from: number, to: number): number {
    const side = Math.sign(to - from);
    const row = Math.floor(y + CONTACT);
    const holds = (column: number) => world.isSolid(column, row) || isLadderTop(row) || world.isClimbable(column, row);
    if (side === 0) return to;
    for (let column = Math.floor(from); ; column += side) {
      const edge = side > 0 ? column + 1 : column;
      if (!holds(column)) return from;
      if (side > 0 ? to < edge : to >= edge) return to;
      if (!holds(column + side)) return edge - side * CONTACT;
    }
  }

  /** Wer an der Oberfläche oder oben auf der Leiter gegen eine Kante drängt, will hinauf. */
  function climbOut(): void {
    const isOnLadderStep = climbing || (grounded && !blocked(x, y + CONTACT));
    const reach = swimming && breathing ? tuning.jumpHeight : isOnLadderStep ? LADDER_STEP : 0;
    const rise = riseToLedge(Math.sign(stickX), reach);
    if (rise === null) return;
    climbing = false;
    jump(rise + CLEARANCE);
  }

  /** Höhe bis zur nächsten Kante auf dieser Seite, auf der man stehen kann. */
  function riseToLedge(side: number, reach: number): number | null {
    const ahead = x + side * CLEARANCE;
    for (let top = lastTile(y); y - top <= reach + EPSILON; top--) {
      if (blocked(x, top)) return null;
      if (!blocked(ahead, top) && blocked(ahead, top + CONTACT)) return y - top;
    }
    return null;
  }

  function swimTarget(): number {
    if (vertical === 1) return stickY * tuning.swimSpeed;
    // Oben treibt man, statt zu hüpfen oder abzusinken.
    if (breathing) return 0;
    if (input.jump) return -tuning.swimSpeed;
    if (vertical === -1) return stickY * tuning.swimSpeed;
    const drift = tuning.swimSpeed * tuning.waterGravityFactor;
    return isJustBelowSurface() ? -drift : drift;
  }

  function isJustBelowSurface(): boolean {
    const above = y - tuning.height * BUOYANCY_LINE;
    return !world.isUnderWater(x, above) && !world.isSolid(Math.floor(x), Math.floor(above));
  }

  function poseNow(): PlayerPose {
    if (climbing) return "climb";
    if (grounded) return stickX === 0 ? "idle" : "run";
    if (swimming) return "swim";
    return vy < 0 ? "jump" : "fall";
  }

  function airborneNow(): number {
    if (grounded || climbing) return 0;
    // Nach einem Sprung ist die Frist für den späten Absprung verbraucht.
    return jumped ? tuning.jumpGraceSeconds + dt : control.airborneSeconds + dt;
  }
}
