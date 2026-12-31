import type { Vec2 } from "../../contracts";

/** Welches Bild Keil und Klemme gerade zeigen, und wie die Leine läuft. Ohne Phaser, damit es sich prüfen lässt. */

/** Ein Bild beim Umklappen und beim Zubeißen. */
const FOLD_FRAME = 0.045;
const BITE_FRAME = 0.045;
const SLIP_FRAME = 0.07;
/** So schnell steht er, wenn man ihn hinstellt. */
export const SET_SECONDS = 0.18;
/** Ist er aufgerichtet, fehlt nur noch das letzte Stück. */
export const RAISED_FROM = 0.7;
/** So lange vor dem Ende gibt die Klemme schon nach. */
const LAST_SECONDS = 1;

/** `fold`: Er klappt um oder liegt. `raise`: Er wird hingestellt oder steht. `age`: Sekunden seither. */
export interface WedgeMotion {
  readonly kind: "fold" | "raise";
  readonly age: number;
}

const frameAt = (share: number, frames: number) => Math.max(0, Math.min(frames - 1, Math.floor(share * frames + 1e-6)));

/** `raised`: So weit hat ihn jemand schon aufgerichtet, 0 bis 1. */
export function wedgeFrame({ kind, age }: WedgeMotion, raised: number, frames: { readonly fold: number; readonly raise: number }): { readonly list: "fold" | "raise"; readonly frame: number } {
  if (kind === "fold" && raised > 0) return { list: "raise", frame: frameAt(raised * RAISED_FROM, frames.raise) };
  return kind === "fold" ? { list: "fold", frame: Math.min(frames.fold - 1, Math.floor(age / FOLD_FRAME)) } : { list: "raise", frame: frameAt(age / SET_SECONDS, frames.raise) };
}

/** `secondsLeft`: So lange hält sie noch. */
export function clampFrame(age: number, secondsLeft: number, frames: { readonly bite: number; readonly slip: number }): { readonly list: "bite" | "slip"; readonly frame: number } {
  if (secondsLeft < LAST_SECONDS) return { list: "slip", frame: Math.floor(secondsLeft / SLIP_FRAME) % frames.slip };
  return { list: "bite", frame: Math.min(frames.bite - 1, Math.floor(age / BITE_FRAME)) };
}

/** Von der Öse zur Hand. Ist die Hand schon unter der Kante, läuft die Leine um sie herum. */
export const ropePath = (eye: Vec2, end: Vec2, corner: Vec2 | null): readonly Vec2[] => (corner && end.y > corner.y ? [eye, corner, end] : [eye, end]);
