import type { PixelImage, ProjectileKind } from "../../contracts";
import { RIM } from "../landscape/figure";
import { INK } from "../stilprobe/palette";
import { Canvas, mix, pick } from "../stilprobe/pixels";
import { SLIME } from "./beast";
import { HARPOON, paintHeld } from "./gear";

export function drawProjectile(kind: ProjectileKind): PixelImage {
  if (kind === "harpoon") {
    const canvas = new Canvas(46, 13, -23, -6);
    paintHeld(canvas, { item: HARPOON, angle: 0, behind: 19 }, { x: 0, y: 0 });
    // Wie die Figur bekommt es außen Licht auf die Kante, sonst verschwindet es nachts im Flug.
    canvas.outline(RIM, true);
    return canvas.toImage();
  }
  // Ein zäher Klumpen, vorn dick, hinten zieht er Fäden.
  const canvas = new Canvas(21, 13, -11, -6);
  canvas.each((x, y) => {
    const half = x > 0 ? Math.sqrt(Math.max(0, 1 - (x / 6) ** 2)) * 4 : 4 - (-x / 8) ** 0.8 * 3.4;
    if (x > -8 && Math.abs(y) < half) canvas.set(x, y, pick(SLIME, 0.75 - y * 0.12 - x * 0.02, x, y, 0.2));
  });
  canvas.rect(1, -2, 2, 1, mix(SLIME[4] ?? 0, RIM, 0.6));
  canvas.set(-9, 1, SLIME[2] ?? 0);
  canvas.outline(INK, true);
  canvas.outline(mix(SLIME[4] ?? 0, RIM, 0.5), true);
  return canvas.toImage();
}
