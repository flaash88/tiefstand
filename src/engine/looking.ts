import type { PlayerState, Vec2 } from "../contracts";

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

type Walker = Pick<PlayerState, "pose" | "facing" | "velocity"> & { readonly control: { readonly lastInput: Pick<PlayerState["control"]["lastInput"], "moveX"> } };

/** Schaut die Figur in die andere Richtung, als sie gehen will und geht? */
export function isWalkingBackward({ pose, facing, velocity, control }: Walker): boolean {
  const forward = facing === "right" ? 1 : -1;
  return pose === "run" && velocity.x * forward < 0 && control.lastInput.moveX * forward < 0;
}
