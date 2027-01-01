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
/** So viel höher oder tiefer darf eine Schräge beim Gehen sein, damit man auf ihr bleibt. Am Absatz ragt die Figur noch halb über sie. */
export const RAMP_SNAP = 0.45;
/** So viel fehlt einem höchstens noch bis zum Absatz, wenn er ihn auf einer Schräge berührt. Steiler als 45 Grad ist keine. */
export const ledgeSnap = ({ width }: { readonly width: number }) => Math.max(RAMP_SNAP, width / 2 + 0.05);

type PlayerTuning = TuningFile["player"];

export interface MovementResult {
  readonly player: PlayerState;
  readonly jumped: boolean;
  /** Tempo beim Aufkommen, sonst null. */
  readonly landingSpeed: number | null;
}

const wetAt = (player: PlayerState, line: number, world: World, tuning: PlayerTuning) =>
  isWetAt(world, player.position.x, player.position.y - tuning.height * line);

/** Ein Steg hält Wasser auf, aber die Figur schwimmt hindurch. In seiner oberen Hälfte zählt, was darüber ist, in der unteren, was darunter ist. */
function isWetAt(world: World, x: number, y: number): boolean {
  const column = Math.floor(x);
  let row = Math.floor(y);
  if (!world.isOneWay(column, row)) return world.isUnderWater(x, y);
  const side = y - row < 0.5 ? -1 : 1;
  while (world.isOneWay(column, row)) row += side;
  return world.isUnderWater(x, side < 0 ? row + 1 - EPSILON : row);
}

export const isSwimming = (player: PlayerState, world: World, tuning: PlayerTuning) =>
  wetAt(player, SWIM_LINE, world, tuning);
export const isHeadUnderWater = (player: PlayerState, world: World, tuning: PlayerTuning) =>
  wetAt(player, BREATH_LINE, world, tuning);

type Body = Pick<PlayerTuning, "width" | "height">;

/** Steckt jemand mit den Füßen an diesem Punkt in etwas Festem? Bloßes Berühren zählt nicht. */
export const overlapsSolid = (feet: Vec2, world: World, body: Body): boolean => touches(feet, body, (x, y) => world.isSolid(x, y));
/** Wie `overlapsSolid`, aber für Figuren: Ein Steg hält sie nicht auf. */
export const isStuckAt = (feet: Vec2, world: World, body: Body): boolean => touches(feet, body, (x, y) => world.isSolid(x, y) && !world.isOneWay(x, y));
/** Liegt genau unter den Füßen ein Steg? */
const isOnPlank = ({ x, y }: Vec2, world: World, { width }: Body): boolean =>
  Math.abs(y - firstTile(y)) <= CONTACT && touches({ x, y: firstTile(y) + 1 }, { width, height: 1 }, (column, row) => world.isOneWay(column, row));

function touches({ x, y }: Vec2, { width, height }: Body, isHit: (x: number, y: number) => boolean): boolean {
  for (let ty = firstTile(y - height); ty <= lastTile(y); ty++) {
    for (let tx = firstTile(x - width / 2); tx <= lastTile(x + width / 2); tx++) {
      if (isHit(tx, ty)) return true;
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
  const blocked = (atX: number, atY: number) => isStuckAt({ x: atX, y: atY }, world, tuning);
  const isStacked = (column: number, row: number) => world.isOneWay(column, row) && (world.isOneWay(column, row - 1) || world.isOneWay(column, row + 1));
  /** Übereinander sind Stege eine Wand, außer in den Reihen, in denen die Figur gerade durch einen hindurchgeht. */
  const walled = (atX: number) => {
    const isInside = (row: number) => touches({ x: fromX, y: row + 1 }, { width: tuning.width, height: 1 }, (column) => world.isOneWay(column, row));
    return touches({ x: atX, y }, tuning, (column, row) => (isStacked(column, row) ? !isInside(row) : world.isSolid(column, row) && !world.isOneWay(column, row)));
  };

  let { x, y } = player.position;
  let { x: vx, y: vy } = player.velocity;
  const stickX = drive ? 0 : clamp(input.moveX, -1, 1);
  const stickY = drive ? 0 : clamp(input.moveY, -1, 1);
  const vertical = stickDirection(stickY);

  const climbable = (row: number) => world.isClimbable(Math.floor(x), row);
  /** Auf dem obersten Feld einer Leiter kann man stehen, solange man nicht hinunter will. */
  const isLadderTop = (row: number) => vertical !== 1 && climbable(row) && !climbable(row - 1);
  const isOnLadder = () => climbable(lastTile(y)) || climbable(Math.floor(y - tuning.height * SWIM_LINE));
  const isHeldFast = () => blocked(x, y + CONTACT) || (isLadderTop(firstTile(y)) && y - firstTile(y) < CONTACT);
  const isOnRamp = () => world.rampTop(x, y - CONTACT, y + CONTACT) !== null;
  const isOnThin = () => isOnPlank({ x, y }, world, tuning) || isOnRamp();
  const isSupported = () => isHeldFast() || (!dropping && isOnThin());

  const swimming = isSwimming(player, world, tuning);
  const breathing = !isHeadUnderWater(player, world, tuning);
  /** Wie tief die Figur in der Salzschicht steckt. Darin hält sie sich an nichts fest und steht auf nichts. */
  const saltDepth = swimming ? clamp(y - tuning.height * SWIM_LINE - world.saltY, 0, 1) : 0;
  const floating = saltDepth > 0;

  const jumpPressed = input.jump && !control.lastInput.jump;
  let jumpBuffer = jumpPressed ? tuning.jumpBufferSeconds : Math.max(0, control.jumpBufferSeconds - dt);
  const wantsJump = jumpPressed || jumpBuffer > 0;
  /** Mit S und Springen fällt man durch den Steg, auf dem man steht. */
  const dropping = !drive && wantsJump && vertical === 1 && vy >= 0 && player.pose !== "climb" && !isHeldFast() && isOnThin();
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
  const walks = !climbing && !floating && !jumped && !dropping && vy >= 0 && isSupported();
  x += vx * dt;
  if (drive?.staysOnGround && walks) x = lastFooting(fromX, x);
  if (walks) followRamp();
  const pushesWall = walled(x);
  if (pushesWall) {
    x = vx > 0 ? lastTile(x + halfWidth) - halfWidth : firstTile(x - halfWidth) + 1 + halfWidth;
    vx = 0;
  }

  // Senkrecht
  let grounded = !climbing && !floating && vy >= 0 && isSupported();
  const canJump = !drive && !dropping && (swimming ? breathing : grounded || control.airborneSeconds <= tuning.jumpGraceSeconds);
  if (!climbing && !jumped && wantsJump && canJump) jump();
  if (!jumped && pushesWall && vertical !== 1 && vy >= 0) climbOut();
  // Endet die Leiter unter einem Steg, geht es mit demselben Stick hinauf.
  if (!jumped && grounded && vertical === -1 && climbable(firstTile(y)) && world.isOneWay(Math.floor(x), firstTile(y) - 1)) jump(LADDER_STEP + CLEARANCE);
  if (dropping) jumpBuffer = 0;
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
    const ontoPlank = !dropping && y + CONTACT >= nextEdge && isOnPlank({ x, y: nextEdge }, world, tuning);
    // Eine Schräge fängt, wer eben noch über ihr war. Seitwärts kann sie ihm ein Stück entgegenkommen.
    const ramp = dropping || climbing ? null : world.rampTop(x, fromY - Math.abs(x - fromX) - CONTACT, y + CONTACT);
    const meetsEdge = blocked(x, y + CONTACT) || ontoLadder || ontoPlank;
    const ontoRamp = ramp !== null && !blocked(x, ramp) && (ramp <= nextEdge + CONTACT || !meetsEdge);
    if (ontoRamp || meetsEdge) {
      y = ontoRamp ? ramp : blocked(x, y + CONTACT) ? lastTile(y + CONTACT) : nextEdge;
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

  /** Wer geht, bleibt auf der Schräge, und an ihrem oberen Ende hebt es ihn auf den Absatz. Ist darüber kein Platz, geht es nicht weiter. */
  function followRamp(): void {
    const ramp = world.rampTop(x, y - RAMP_SNAP, y + RAMP_SNAP);
    const ledge = firstTile(y);
    const wasOnRamp = world.rampTop(fromX, y - CONTACT, y + CONTACT) !== null;
    if (ramp !== null && ramp < y && !blocked(x, ramp)) y = ramp;
    else if (wasOnRamp && walled(x) && y - ledge <= RAMP_SNAP && !blocked(x, ledge)) y = ledge;
    else if (ramp !== null && !blocked(x, y + CONTACT) && !isOnPlank({ x, y }, world, tuning)) {
      const floor = Math.floor(ramp);
      if (ramp < y) [x, vx] = [fromX, 0];
      else if (!blocked(x, ramp)) y = ramp;
      // Unter der Schräge liegt noch eine Stufe. Bis man an ihr vorbei ist, trägt sie.
      else if (!blocked(x, floor)) y = floor;
    }
    // Sein Ende liegt selten genau auf einer Feldkante. Das letzte Stück ist kein Sturz.
    else if (ramp === null && wasOnRamp && Math.ceil(y) - y <= RAMP_SNAP && !blocked(x, Math.ceil(y)) && blocked(x, Math.ceil(y) + CONTACT)) y = Math.ceil(y);
  }

  /** So weit kommt man von `from` nach `to`, ohne dass die Mitte der Figur über eine Kante hinausragt. */
  function lastFooting(from: number, to: number): number {
    const side = Math.sign(to - from);
    const row = Math.floor(y + CONTACT);
    const isSloped = isOnRamp();
    const holds = (column: number) =>
      world.isSolid(column, row) || isLadderTop(row) || world.isClimbable(column, row) || world.rampTop(column + 0.5, y - 1, y + 1) !== null || (isSloped && world.isSolid(column, row + 1));
    if (side === 0) return to;
    for (let column = Math.floor(from); ; column += side) {
      const edge = side > 0 ? column + 1 : column;
      if (!holds(column)) return from;
      if (side > 0 ? to < edge : to >= edge) return to;
      if (!holds(column + side)) return edge - side * CONTACT;
    }
  }

  /** Liegt hier etwas Festes unter den Füßen, Stege eingeschlossen? */
  function stands(atX: number, atY: number): boolean {
    return overlapsSolid({ x: atX, y: atY + CONTACT }, world, tuning);
  }

  /** Wer an der Oberfläche oder oben auf der Leiter gegen eine Kante drängt, will hinauf. */
  function climbOut(): void {
    const isOnLadderStep = climbing || (grounded && !stands(x, y));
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
      if (!overlapsSolid({ x: ahead, y: top }, world, tuning) && stands(ahead, top)) return y - top;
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
    // Nach einem Sprung oder einem Fall durch den Steg ist die Frist für den späten Absprung verbraucht.
    return jumped || dropping ? tuning.jumpGraceSeconds + dt : control.airborneSeconds + dt;
  }
}
