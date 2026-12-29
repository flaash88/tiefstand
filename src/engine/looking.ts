import type { Facing, PlayerId, PlayerState, SwimGaze, Vec2 } from "../contracts";

/** Merkt sich, ob sich die Maus auf dem Bildschirm bewegt hat. In der Welt wandert ihr Zielpunkt auch, wenn nur die Kamera mitläuft. */
export interface PointerWatch {
  /** Einmal pro Bild. `null`: Gerade zielt niemand mit der Maus. */
  see(pointer: Vec2 | null): void;
  /** Für jeden Rechenschritt: Hat sie sich seit dem letzten bewegt? */
  take(): boolean;
}

export function createPointerWatch(): PointerWatch {
  let last: Vec2 | null = null;
  let hasMoved = false;
  return {
    see(pointer) {
      if (!pointer) return;
      if (last?.x !== pointer.x || last.y !== pointer.y) hasMoved = true;
      last = pointer;
    },
    take() {
      const moved = hasMoved;
      hasMoved = false;
      return moved;
    },
  };
}

type Walker = Pick<PlayerState, "pose" | "facing" | "velocity"> & {
  readonly control: { readonly lastInput: Pick<PlayerState["control"]["lastInput"], "moveX"> };
};
/** Langsamer treibt sie in der Luft nur, in Feldern pro Sekunde. */
const DRIFTING = 0.5;

/**
 * Bewegt sich die Figur entgegen ihrem Blick? Es zählt, wohin sie gehen will, auch vor einer Wand, solange sie nicht in die andere
 * Richtung rutscht. In der Luft genügt es, dass sie rückwärts fliegt.
 */
export function isMovingBackward({ pose, facing, velocity, control }: Walker): boolean {
  const forward = facing === "right" ? 1 : -1;
  if (pose !== "run" && pose !== "jump" && pose !== "fall") return false;
  if (control.lastInput.moveX * forward < 0 && velocity.x * forward <= 0) return true;
  return pose !== "run" && velocity.x * forward < -DRIFTING;
}

const TURN = 2 * Math.PI;
/** Im Uhrzeigersinn ab vorn, je ein Achtel. */
const GAZES: readonly SwimGaze[] = ["front", "front-down", "down", "back-down", "back", "back-up", "up", "front-up"];
const EIGHTH = TURN / GAZES.length;
/** So weit muss die Maus über die Grenze zur nächsten Richtung, sonst zappelt der Kopf. */
const SLACK = Math.PI / 18;
/** Näher am Kopf sagt die Maus nichts über die Richtung, in Feldern. */
const TOO_CLOSE = 0.6;

export interface Gazes {
  /** Wohin der Kopf schaut, im Bild vor dem Spiegeln. `aim`: Ziel der Maus, `null`, wenn sie gerade nicht zählt. */
  of(id: PlayerId, head: Vec2, aim: Vec2 | null, facing: Facing): SwimGaze | undefined;
}

export function createGazes(): Gazes {
  /** Achtel in der Welt, ab rechts. So bleibt der Blick stehen, wenn sich die Figur umdreht. */
  const seen = new Map<PlayerId, number>();
  return {
    of(id, head, aim, facing) {
      if (!aim) {
        seen.delete(id);
        return undefined;
      }
      const [dx, dy] = [aim.x - head.x, aim.y - head.y];
      const before = seen.get(id);
      let eighth = before;
      if (Math.hypot(dx, dy) >= TOO_CLOSE) {
        const angle = Math.atan2(dy, dx);
        const off = before === undefined ? Infinity : Math.abs(Math.atan2(Math.sin(angle - before * EIGHTH), Math.cos(angle - before * EIGHTH)));
        if (off > EIGHTH / 2 + SLACK) eighth = (Math.round(angle / EIGHTH) + GAZES.length) % GAZES.length;
      }
      if (eighth === undefined) return undefined;
      seen.set(id, eighth);
      return GAZES[facing === "right" ? eighth : (GAZES.length * 1.5 - eighth) % GAZES.length];
    },
  };
}
