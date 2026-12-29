import type { Vec2 } from "../../contracts";
import { INK, IRON, WOOD } from "../stilprobe/palette";
import { type Canvas, mix } from "../stilprobe/pixels";

/** Kennung, unter der ihn content/gegenstaende.json mit K7 bekommt. */
export const BOAT_HOOK = "boat-hook";
/** Von Ende zu Spitze. Mit gestrecktem Arm reicht sie so 3 Felder weit, wie es der Kampf rechnet. */
export const HOOK_LENGTH = 46;
/** Hell genug, dass man die Stange auch nachts sieht, aber Holz und nicht Bernstein. */
const SHAFT = { light: mix(WOOD[5] ?? 0, 0xfaf0d6, 0.35), dark: WOOD[2] ?? 0 };
const HEAD = { light: 0xd5e2da, middle: IRON[4] ?? 0, dark: IRON[2] ?? 0 };

/** `grip`: Hier hält ihn die Hand, `behind` Bildpunkte vor dem hinteren Ende. */
export function paintBoatHook(canvas: Canvas, grip: Vec2, angle: number, behind: number): void {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  /** Längs der Stange ab der Hand und quer dazu, nach unten positiv. */
  const at = (along: number, across: number): Vec2 => ({ x: grip.x + along * cos - across * sin, y: grip.y + along * sin + across * cos });
  const stroke = (from: Vec2, to: Vec2, color: number, dx = 0, dy = 0) => canvas.line(from.x + dx, from.y + dy, to.x + dx, to.y + dy, color);
  // Flach liegt der Schatten darunter, steil daneben.
  const [dx, dy] = Math.abs(cos) > Math.abs(sin) ? [0, 1] : [1, 0];
  const [butt, socket, tip] = [at(-behind, 0), at(HOOK_LENGTH - behind - 9, 0), at(HOOK_LENGTH - behind, 0)];
  stroke(butt, socket, INK, dx * 2, dy * 2);
  stroke(butt, socket, SHAFT.dark, dx, dy);
  stroke(butt, socket, SHAFT.light);
  // Vorn die Spitze und darunter der Haken, der zurück zur Hand zeigt. Erst alles dunkel und breiter, damit er auch vor hellem Fels steht.
  const end = HOOK_LENGTH - behind;
  const iron = [
    [at(end - 11, 0), tip],
    [at(end - 6, 1), at(end - 3, 3)],
    [at(end - 3, 3), at(end - 4, 6)],
    [at(end - 4, 6), at(end - 9, 7)],
  ] as const;
  for (const [from, to] of iron) canvas.line(from.x, from.y, to.x, to.y, INK, 3);
  for (const [from, to] of iron) stroke(from, to, HEAD.middle, dx, dy);
  for (const [from, to] of iron) stroke(from, to, HEAD.light);
  stroke(at(end - 12, -1), at(end - 12, 1), HEAD.dark);
}
