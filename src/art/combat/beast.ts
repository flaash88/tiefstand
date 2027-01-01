import type { StrandedLook, Vec2 } from "../../contracts";
import { ALGAE, INK } from "../stilprobe/palette";
import { Canvas, type Ramp, smooth } from "../stilprobe/pixels";

/** Was alle Gestrandeten gemeinsam haben: Salz, Nässe, Umriss und die Gefahr. */

/** Gefahr ist kaltes, helles Weiß. Es kommt nur vor, solange ein Angriff kommt oder trifft. */
export const DANGER = 0xf2faff;
/** Altes Salz ist stumpf und warm, damit es nie nach Gefahr aussieht. */
export const SALT: Ramp = [0x3f363c, 0x655a5b, 0x8d8079, 0xb0a392, 0xcfc2aa];
/** Alte Wunden und blasse Glieder. Heller als Salz und rosiger, aber nie so kalt wie Gefahr: Man soll sie auch unter der Kruste sehen. */
export const PALE: Ramp = [0x6e4a48, 0xa87c70, 0xd6ac96, 0xf0d3bb, 0xfbeadb];
export const GLOSS = 0xd8faec;
const DROP = 0x9fdccd;
const RIM = { salt: 0xe6d8c0, wet: 0xc4f0e2, hurt: 0xffd9cc };
/** Was der Seestern spuckt. */
export const SLIME: Ramp = [0x2b3a30, 0x4f7a4c, 0x86b062, 0xbedb84, 0xe9f4bd];
/** Was aus dem Eimer kommt und spritzt. */
export const WATER = { light: 0xc4f0e2, main: 0x6fc4b8, dark: 0x2f7f86 };
export const HURT = 0xff5a50;
export const TURN = 2 * Math.PI;

export const at = (x: number, y: number): Vec2 => ({ x, y });
export const lerp = (from: number, to: number, t: number) => from + (to - from) * t;
export const blendPoint = (a: Vec2, b: Vec2, t: number) => at(lerp(a.x, b.x, t), lerp(a.y, b.y, t));
export const point = (from: Vec2, angle: number, distance: number) => at(from.x + Math.cos(angle) * distance, from.y + Math.sin(angle) * distance);

/** Zwei gleich große Flächen: das Tier und darüber sein Leuchtbild, das Nacht und Nebel nicht abdunkeln. */
export class Beast {
  readonly canvas: Canvas;
  readonly danger: Canvas;

  constructor(width: number, height: number, top = -height) {
    this.canvas = new Canvas(width, height, -width / 2, top);
    this.danger = new Canvas(width, height, -width / 2, top);
  }

  /** `bare`: Umriss ohne Kruste. `amount`: So stark glüht die Gefahr. */
  outline({ wet, hurt, crust, rescued }: StrandedLook, bare: number, amount: number, under = false): void {
    if (amount > 0.2) this.canvas.outlineOnto(this.danger, DANGER, smooth(0.2, 0.6, amount), under, 3);
    this.canvas.outline(hurt ? RIM.hurt : wet || rescued ? RIM.wet : crust === "none" || crust === "fading" ? bare : RIM.salt, under, 3);
    // Vor hellem Himmel trägt eine dunkle Haut den Umriss, vor Dunklem die Lichtkante darunter.
    this.canvas.outline(INK, under, 3);
  }

  /** Vier Strahlen und ein Hof. Ohne Farbe und ohne Ton erkennbar, weil es die einzige solche Form im Bild ist. */
  glint(center: Vec2, amount: number): void {
    const { danger } = this;
    const [cx, cy] = [Math.round(center.x), Math.round(center.y)];
    danger.each((x, y) => {
      const near = 1 - Math.hypot(x - cx, y - cy) / (7 + amount * 6);
      if (near > 0) danger.wash(x, y, DANGER, near * 0.55 * amount, 6);
    });
    const reach = Math.round(3 + amount * 6);
    danger.line(cx - reach, cy, cx + reach, cy, DANGER);
    danger.line(cx, cy - reach, cx, cy + reach, DANGER);
    const core = Math.round(1 + amount * 2);
    danger.rect(cx - core, cy - 1, core * 2 + 1, 3, DANGER);
    danger.rect(cx - 1, cy - core, 3, core * 2 + 1, DANGER);
  }

  /** Es tropft, solange es nass ist. `from`: Hier lösen sich die Tropfen. */
  drip(from: readonly Vec2[], t: number): void {
    for (const [i, { x, y }] of from.entries()) {
      const fall = (t * 2 + i / from.length) % 1;
      if (fall < 0.75) this.canvas.line(x, y + fall * 8, x, y + 1 + fall * 8, DROP);
    }
  }
}

/** Wer gerettet ist, dem wächst etwas auf dem Rücken. So erkennt man ihn auch von weitem und lässt ihn in Ruhe. */
export function paintTuft(canvas: Canvas, roots: readonly Vec2[], t: number): void {
  for (const [i, root] of roots.entries()) {
    const height = [5, 8, 6][i % 3] ?? 6;
    for (let up = 0; up < height; up++) canvas.set(root.x + Math.sin(up / 2.4 - t * TURN + i) * (up / height) * 1.8 - (1 - i) * up * 0.2, root.y - up, ALGAE[up > height - 3 ? 5 : up > 1 ? 4 : 3] ?? 0);
  }
}

/** Zwei Augen, ruhig, zu oder aufgerissen. Dunkle mit einem Lichtpunkt: Helle gingen im Salz unter. Aufgerissen leuchten sie bei Gefahr. */
export type Eyes = "open" | "shut" | "wild";
export function paintEye(canvas: Canvas, { x, y }: Vec2, state: Eyes, lid: number, danger = 0, glow?: Canvas): void {
  const [left, top] = [Math.round(x) - 1, Math.round(y) - 1];
  if (state === "shut") canvas.sprite(left, top, ["...", "kkk"], { k: lid });
  else if (state === "wild") {
    canvas.sprite(left, top - 1, ["kkw", "wwk", "www"], { w: 0xe8d8bc, k: INK });
    if (danger > 0.4) glow?.sprite(left, top - 1, ["..w", "ww.", "www"], { w: DANGER });
  }
  else canvas.sprite(left, top - 1, ["wwk", "wkk", "kkk"], { w: 0xe8d8bc, k: INK });
}
