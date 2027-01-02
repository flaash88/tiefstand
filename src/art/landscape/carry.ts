import type { ItemId, PlayerLook, Vec2 } from "../../contracts";
import type { Fabric, Silhouette } from "../stilprobe/life";
import { AMBER, GLOW, HOT, INK } from "../stilprobe/palette";
import { type Canvas, mix } from "../stilprobe/pixels";

/** Was die Figur außer Kleidung und Waffe bei sich trägt: den Seesack auf dem Rücken und die Laterne am Gürtel. */
export const SEA_BAG: ItemId = "sea-bag";
export const BELT_LANTERN: ItemId = "belt-lantern";

export interface Cloth extends Fabric {
  readonly rope: number;
}
/** Heller als Jacke und Hose: Der Sack soll auch neben ihnen als eigenes Ding dastehen. */
const CLOTH: Cloth = { light: 0xd9ca9f, main: 0xb5a47a, dark: 0x7d6f50, rope: 0xf0e4c4 };
const SEA = 0x0e2c36;
const WET: Cloth = { light: mix(CLOTH.light, SEA, 0.34), main: mix(CLOTH.main, SEA, 0.4), dark: mix(CLOTH.dark, SEA, 0.46), rope: mix(CLOTH.rope, SEA, 0.24) };

export const hasSeaBag = ({ bag }: PlayerLook): boolean => bag === SEA_BAG;
export const clothOf = ({ soaked }: PlayerLook, isInWater: boolean): Cloth => (soaked || isInWater ? WET : CLOTH);

/** Zugezurrter Hals und runder Boden des Sacks. */
export interface Sack {
  readonly neck: Vec2;
  readonly foot: Vec2;
}
const between = (from: Vec2, to: Vec2, t: number): Vec2 => ({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t });

/** Der Sack selbst, als Teil des Umrisses. Kommt vor der Lichtkante. */
export function packSack(figure: Silhouette, { neck, foot }: Sack, look: PlayerLook, isInWater: boolean): void {
  const cloth = clothOf(look, isInWater);
  // Über der Schnur steht noch ein Zipfel Stoff.
  figure.limb(between(neck, foot, -0.22), neck, 1.8, 1, cloth);
  figure.limb(between(neck, foot, 0.14), foot, 2.9, 3.9, cloth);
}

/** Schnur, Naht und Flicken. Kommt nach der Lichtkante. */
export function trimSack(canvas: Canvas, { neck, foot }: Sack, look: PlayerLook, isInWater: boolean): void {
  const { rope, dark } = clothOf(look, isInWater);
  const length = Math.hypot(foot.x - neck.x, foot.y - neck.y) || 1;
  const side = { x: -(foot.y - neck.y) / length, y: (foot.x - neck.x) / length };
  canvas.line(neck.x - side.x * 1.6, neck.y - side.y * 1.6, neck.x + side.x * 1.6, neck.y + side.y * 1.6, rope);
  const seam = between(neck, foot, 0.72);
  canvas.line(seam.x - side.x * 2.4, seam.y - side.y * 2.4, seam.x + side.x * 2, seam.y + side.y * 2, dark);
  const patch = between(neck, foot, 1.05);
  canvas.rect(Math.round(patch.x) - 1, Math.round(patch.y), 2, 2, mix(dark, 0x7a4030, 0.5));
}

export const hasBeltLantern = ({ wears }: PlayerLook): boolean => wears?.light === BELT_LANTERN;

const LANTERN = [".kk.", "kmdk", "kGgk", "kHGk", "kGgk", "kmdk", ".kk."];
/** Sie brennt immer, auch unter Wasser. Hängt an ihrer Schlaufe und bleibt darum aufrecht, egal wie die Figur liegt. `hook`: hier am Gürtel. */
export function paintBeltLantern(canvas: Canvas, hook: Vec2, look: PlayerLook): void {
  if (!hasBeltLantern(look)) return;
  const [x, y] = [Math.round(hook.x), Math.round(hook.y)];
  // Der Schein liegt nur auf dem, was schon da ist, sonst schwebte ein Fleck neben ihr.
  canvas.tint(x + 0.5, y + 3, 5.5, GLOW, 0.5);
  canvas.sprite(x - 1, y, LANTERN, { k: INK, m: 0xc49a6c, d: 0x8d6a4c, g: AMBER, G: GLOW, H: HOT });
}
