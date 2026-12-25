import type { ParticleDef, PixelImage, SurfaceArt } from "../../contracts";
import { FOAM, LIGHT, WATER } from "../stilprobe/palette";
import { Canvas, hash } from "../stilprobe/pixels";
import { loopNoise } from "./loops";

const WIDTH = 256;
const HEIGHT = 24;
const LINE = 6;
const FRAMES = 12;
const TURN = 2 * Math.PI;

/** Die Grenze zwischen beiden Welten: eine Schaumkante, darunter tanzt Licht. */
export function drawSurface(): SurfaceArt {
  const frames = Array.from({ length: FRAMES }, (_, frame) => {
    const canvas = new Canvas(WIDTH, HEIGHT, 0, -LINE);
    const time = frame / FRAMES;
    for (let x = 0; x < WIDTH; x++) {
      const along = (x / WIDTH) * TURN;
      const y = Math.round(Math.sin(along * 3 + time * TURN) * 0.8 + Math.sin(along * 5 - time * TURN) * 0.7);
      for (let below = 0; below < y; below++) canvas.wash(x, below, WATER[8] ?? 0, 0.4);
      canvas.set(x, y, loopNoise(x / 4, time * 2, 332, 64) * 0.6 + hash(x >> 2, 0, 332) * 0.4 > 0.2 ? FOAM : (WATER[8] ?? 0));
      canvas.set(x, y + 1, WATER[8] ?? 0);
      for (let down = 2; down < 15; down++) {
        // Zwei Muster, zwischen denen es hin und her geht. So schließt sich die Bewegung zum Kreis.
        const cells = [32, 28, 24, 24, 20, 20, 18, 16, 16, 14, 14, 12, 12][down - 2] ?? 12;
        const swing = (1 - Math.cos(time * TURN)) / 2;
        const at = (seed: number) => loopNoise((x / WIDTH) * cells, down * 0.9, seed, cells);
        const streak = at(333) * (1 - swing) + at(334) * swing;
        if (streak > 0.52 + down * 0.018) canvas.wash(x, y + down, down < 5 ? 0xd2efd2 : (WATER[8] ?? 0), 0.75 - down * 0.04);
      }
    }
    return canvas.toImage();
  });
  return { frames, framesPerSecond: 6, line: LINE };
}

export const PARTICLES: readonly ParticleDef[] = [
  { id: "plankton", source: "water", amount: 5, velocityX: 1.5, velocityY: 1, spread: 3, lifeSeconds: 9 },
  { id: "salt", source: "air", amount: 1.2, velocityX: 5, velocityY: 1.5, spread: 3, lifeSeconds: 7 },
  { id: "bubble", source: "breath", amount: 2.2, velocityX: 0, velocityY: -30, spread: 6, lifeSeconds: 5 },
];

const SHAPES: Readonly<Record<string, readonly (readonly string[])[]>> = {
  plankton: [["p"], ["q"], ["p"], ["gp"], ["g", "g"]],
  salt: [["s"], ["t"]],
  bubble: [[".ll.", "l..m", "l..m", ".mm."], ["lm", "mm"], ["l"], ["l"]],
};
const COLORS = { p: LIGHT, q: 0x82c9b5, g: 0x6fe0c4, s: 0xf6efda, t: 0xd9cbb0, l: FOAM, m: 0x82c9b5 };

export function drawParticle(id: string): readonly PixelImage[] {
  return (SHAPES[id] ?? []).map((rows) => {
    const canvas = new Canvas(rows[0]?.length ?? 1, rows.length);
    canvas.sprite(0, 0, rows, COLORS);
    return canvas.toImage();
  });
}
