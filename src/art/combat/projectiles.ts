import type { PixelImage, ProjectileKind } from "../../contracts";
import { RIM } from "../landscape/figure";
import { ALGAE, INK } from "../stilprobe/palette";
import { Canvas, mix, pick } from "../stilprobe/pixels";
import { SLIME } from "./beast";
import { SHAFT, STEEL } from "./gear";

export function drawProjectile(kind: ProjectileKind): PixelImage {
  if (kind === "harpoon") {
    // Dieselbe wie in der Hand, aber rundum hell. Dort liegt der Schaft unten im Schatten und verschwände nachts im Flug.
    const canvas = new Canvas(44, 11, -22, -5);
    canvas.line(-19, 0, 7, 0, mix(SHAFT.light, RIM, 0.45));
    canvas.line(-19, 1, 7, 1, mix(SHAFT.light, RIM, 0.2));
    for (const x of [-1, 2, 5]) canvas.line(x, 0, x, 1, ALGAE[5] ?? 0);
    canvas.line(7, 0, 19, 0, STEEL.light);
    canvas.line(7, 1, 17, 1, STEEL.light);
    for (const side of [-1, 1]) canvas.line(17, side * 0.5 + 0.5, 12, side * 3 + 0.5, STEEL.light);
    canvas.outline(INK, true);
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
