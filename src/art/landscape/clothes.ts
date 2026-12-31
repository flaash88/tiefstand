import type { ItemId, PlayerLook, SwimGaze, Vec2 } from "../../contracts";
import type { Fabric, Silhouette } from "../stilprobe/life";
import { INK } from "../stilprobe/palette";
import { type Canvas, mix } from "../stilprobe/pixels";
import { gazeOf } from "./gaze";

/**
 * Was die Figur anhat. Umriss, Lichtkante und Schal bleiben, der Stoff füllt nur, was sonst dunkel ist. Damit man jedes Teil auch in
 * Spielgröße erkennt, hat jedes seinen eigenen Ton und seine eigene Form: Schirm, Schoß, Flicken, Schaft.
 */
export interface Garment extends Fabric {
  /** Nähte, Knöpfe und der umgeschlagene Rand. */
  readonly trim: number;
}

/** Segeltuch, von Sonne und Salz verschieden weit ausgeblichen. Die Stiefel sind geteert, sonst hielten sie kein Wasser ab. */
const SAILCLOTH = {
  cap: { light: 0xc9bb97, main: 0xa3946f, dark: 0x726548, trim: 0xe9dfc2 },
  jacket: { light: 0xa39878, main: 0x7f7558, dark: 0x57503c, trim: 0xd8ccaa },
  trousers: { light: 0x7e8f92, main: 0x5b6d72, dark: 0x3c4b51, trim: 0xb3a27a },
  boots: { light: 0x7f5646, main: 0x59392f, dark: 0x36221f, trim: 0xcdbd9c },
} as const satisfies Readonly<Record<string, Garment>>;

const WARDROBE: Readonly<Record<ItemId, Garment>> = {
  "sailcloth-cap": SAILCLOTH.cap,
  "sailcloth-jacket": SAILCLOTH.jacket,
  "sailcloth-trousers": SAILCLOTH.trousers,
  "sailcloth-boots": SAILCLOTH.boots,
};

const SEA = 0x0e2c36;
/** Nass ist Segeltuch dunkler und satter. Die Nähte bleiben heller, sonst verschwänden die Teile ineinander. */
const soaked = ({ light, main, dark, trim }: Garment): Garment => ({ light: mix(light, SEA, 0.36), main: mix(main, SEA, 0.42), dark: mix(dark, SEA, 0.48), trim: mix(trim, SEA, 0.22) });
/** Das Bein weiter hinten liegt im Schatten des vorderen. */
export const shaded = (garment: Garment | undefined): Garment | undefined => garment && { light: mix(garment.light, INK, 0.38), main: mix(garment.main, INK, 0.38), dark: mix(garment.dark, INK, 0.38), trim: mix(garment.trim, INK, 0.38) };

export interface Outfit {
  readonly head?: Garment;
  readonly chest?: Garment;
  readonly legs?: Garment;
  readonly feet?: Garment;
}

/** Wofür es noch kein Bild gibt, sieht man nicht. */
export function outfitOf({ wears, soaked: isSoaked }: PlayerLook, isInWater = false): Outfit {
  if (!wears) return {};
  const of = (item: ItemId | undefined) => {
    const garment = item === undefined ? undefined : WARDROBE[item];
    return garment && (isSoaked || isInWater) ? soaked(garment) : garment;
  };
  const [head, chest, legs, feet] = [of(wears.head), of(wears.chest), of(wears.legs), of(wears.feet)];
  return { ...(head && { head }), ...(chest && { chest }), ...(legs && { legs }), ...(feet && { feet }) };
}

const between = (from: Vec2, to: Vec2, t: number): Vec2 => ({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t });

/** Ein Bein vom Bild aus. `toes`: dorthin zeigt der Fuß, vom Knöchel aus. */
export interface Limb {
  readonly hip: Vec2;
  readonly knee: Vec2;
  readonly foot: Vec2;
  readonly toes: Vec2;
}
/** So weit unten am Schienbein beginnt der Schaft. */
const SHAFT = 0.48;

/** Hose und Stiefel über dem nackten Bein. Beide sind etwas weiter als dieses, darum ändert sich auch der Umriss. */
export function dressLeg(figure: Silhouette, { hip, knee, foot, toes }: Limb, { legs, feet }: Outfit, isFar: boolean): void {
  const [cloth, boot] = isFar ? [shaded(legs), shaded(feet)] : [legs, feet];
  if (cloth) {
    figure.limb(hip, knee, 2.5, 2.2, cloth);
    figure.limb(knee, between(knee, foot, 0.78), 2.1, 1.9, cloth);
  }
  if (boot) {
    figure.limb(between(knee, foot, SHAFT), foot, 2.1, 1.7, boot);
    figure.limb(foot, { x: foot.x + toes.x, y: foot.y + toes.y }, 1.5, 1.3, boot);
  }
}

/** Was erst über der Lichtkante liegt: der Umschlag am Schaft und der Flicken auf dem Knie. */
export function trimLeg(canvas: Canvas, { knee, foot }: Limb, { legs, feet }: Outfit, isFar: boolean): void {
  const [cloth, boot] = isFar ? [shaded(legs), shaded(feet)] : [legs, feet];
  const [dx, dy] = [foot.x - knee.x, foot.y - knee.y];
  const length = Math.hypot(dx, dy) || 1;
  if (boot && !isFar) {
    const top = between(knee, foot, SHAFT);
    const [ax, ay] = [(-dy / length) * 1.4, (dx / length) * 1.4];
    canvas.line(top.x - ax, top.y - ay, top.x + ax, top.y + ay, boot.trim);
  }
  if (cloth && !isFar) canvas.rect(Math.round(knee.x), Math.round(knee.y) - 1, 2, 2, cloth.trim);
}

/** Hosenbund und darüber die Jacke. Sie endet an der Hüfte und steht unten ab, damit man die Hose noch sieht. `down`: vom Kopf weg, einen Bildpunkt lang. */
export function dressHips(figure: Silhouette, waist: Vec2, down: Vec2, { chest, legs }: Outfit): void {
  if (legs) figure.limb({ x: waist.x - down.x * 2, y: waist.y - down.y * 2 }, waist, 3, 2.9, legs);
  if (chest) figure.limb({ x: waist.x - down.x * 6, y: waist.y - down.y * 6 }, { x: waist.x - down.x * 3.2, y: waist.y - down.y * 3.2 }, 3.4, 3.9, chest);
}

/** Knopfleiste vom Hals bis zum Saum, vorn. */
export function trimChest(canvas: Canvas, neck: Vec2, hem: Vec2, { chest }: Outfit): void {
  if (!chest) return;
  canvas.line(neck.x, neck.y, hem.x, hem.y, chest.dark);
  for (const t of [0.2, 0.55, 0.9]) {
    const button = between(neck, hem, t);
    canvas.set(button.x, button.y, chest.trim);
  }
}

/** Ein Ärmel. Die Hand bleibt frei. */
export function dressArm(arm: Silhouette, shoulder: Vec2, elbow: Vec2, hand: Vec2, { chest }: Outfit): void {
  if (!chest) return;
  arm.limb(shoulder, elbow, 1.8, 1.6, chest);
  arm.limb(elbow, between(elbow, hand, 0.68), 1.6, 1.5, chest);
}

/**
 * Die Mütze: ein flacher Deckel mit Schirm, der weit über die Maske steht. `ahead`: Dorthin schaut das Gesicht, `crown`: Dort ist oben
 * am Kopf. Schaut sie im Wasser woandershin, dreht sich die Mütze mit.
 */
export function paintCap(canvas: Canvas, head: Vec2, ahead: Vec2, crown: Vec2, { head: cap }: Outfit, rim: number, gaze?: SwimGaze): void {
  if (!cap) return;
  const [face, up] = gaze ? turnedTo(gazeOf(gaze), ahead, crown) : [ahead, crown];
  const [cx, cy] = [Math.round(head.x), Math.round(head.y)];
  const partAt = (x: number, y: number): "crown" | "band" | "peak" | null => {
    const [dx, dy] = [x - cx, y - cy];
    const [along, high] = [dx * face.x + dy * face.y, dx * up.x + dy * up.y];
    if (high > 1.4 && high <= 2.5 && along > 1.5 && along < 6.6) return "peak";
    if (high <= 1.4 || Math.abs(along + 0.3) > 4.6) return null;
    if (high <= 2.5) return "band";
    return high < 5.7 - (along + 0.3) ** 2 / 14 ? "crown" : null;
  };
  for (let y = cy - 8; y <= cy + 8; y++) {
    for (let x = cx - 8; x <= cx + 8; x++) {
      const part = partAt(x, y);
      if (!part) continue;
      const isOpen = (sx: number, sy: number) => partAt(x + sx, y + sy) === null;
      const [ox, oy] = [Math.round(up.x), Math.round(up.y)];
      const lit = isOpen(ox, oy) ? 0.85 : 0;
      const base = part === "band" ? cap.dark : part === "peak" ? cap.light : isOpen(-1, 0) || isOpen(1, 0) ? cap.light : cap.main;
      canvas.set(x, y, mix(base, rim, lit));
    }
  }
}

/** Dreht Gesicht und Scheitel zum Blick. Über die Schulter ist der Kopf gespiegelt, nicht verdreht: Die Mütze fällt nie nach unten. */
function turnedTo(look: Vec2, ahead: Vec2, crown: Vec2): readonly [Vec2, Vec2] {
  // Knapp hinter die Senkrechte legt sie nur den Kopf in den Nacken.
  const isBehind = look.x * ahead.x + look.y * ahead.y < -0.35;
  const from = isBehind ? { x: -ahead.x, y: -ahead.y } : ahead;
  const [cos, sin] = [from.x * look.x + from.y * look.y, from.x * look.y - from.y * look.x];
  return [look, { x: crown.x * cos - crown.y * sin, y: crown.x * sin + crown.y * cos }];
}

/** Aus nassem Stoff tropft es, unten am Saum und an den Ellbogen. `phase` läuft im Kreis. */
export function paintDrips(canvas: Canvas, { wears, soaked: isSoaked }: PlayerLook, from: readonly Vec2[], phase: number): void {
  if (!isSoaked || !wears?.chest) return;
  for (const [i, { x, y }] of from.entries()) {
    const fall = (((phase + i / from.length) % 1) + 1) % 1;
    if (fall < 0.6 && y + fall * 9 < -1) canvas.line(x, y + fall * 9, x, y + 1 + fall * 9, 0x9fdccd);
  }
}
