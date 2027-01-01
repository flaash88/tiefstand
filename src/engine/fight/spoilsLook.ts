import type { Vec2 } from "../../contracts";

/** Welches Bild Kipptritt und Wanderstein gerade zeigen. Ohne Phaser, damit es sich prüfen lässt. */

/** So lange steht ein Bild beim Kippen und Zurückstellen, in Sekunden. */
export const TILT_FRAME = 0.045;
/** Eine Umdrehung bei einem halben Feld Halbmesser, in Feldern. */
const TURN = Math.PI;
const BOB_SECONDS = 2.4;

/** `age`: Sekunden seither. */
export interface TiltMotion {
  readonly kind: "tip" | "raise";
  readonly age: number;
}

/** Einmal durch, danach bleibt das letzte Bild. */
export const tiltFrame = ({ kind, age }: TiltMotion, frames: Readonly<Record<TiltMotion["kind"], number>>): number => Math.min(frames[kind] - 1, Math.floor(age / TILT_FRAME + 1e-6));

/** Ursprung im Bild, damit die Stelle `hinge` an der Wand liegt. Gespiegelt bleibt das Bild an seinem Platz, also wandert die Stelle. */
export const hingeOrigin = ({ width, height }: { readonly width: number; readonly height: number }, hinge: Vec2, side: -1 | 1): Vec2 => ({
  x: side > 0 ? hinge.x / width : 1 - hinge.x / width,
  y: hinge.y / height,
});

/** `x`: Wo er gerade ist, in Feldern. So rollt er und rutscht nicht. */
export function rollFrame(x: number, frames: number): number {
  const turns = x / TURN;
  return Math.min(frames - 1, Math.floor((turns - Math.floor(turns)) * frames));
}

/** Im Wasser geht er auf und ab, in Bildpunkten der Welt. */
export const bobAt = (seconds: number): number => Math.sin((seconds / BOB_SECONDS) * 2 * Math.PI);
