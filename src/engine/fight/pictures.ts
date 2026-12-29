import type { PixelImage } from "../../contracts";

/** Farbe der Gefahr, dieselbe wie bei den Gestrandeten: kaltes, helles Weiß. */
const DANGER = [0xf2, 0xfa, 0xff] as const;
const GLOW_RADIUS = 11;

/** Schein um etwas Gefährliches, nach außen in groben Stufen dünner. */
export function drawGlow(): PixelImage {
  const size = GLOW_RADIUS * 2 + 1;
  const data = new Uint8ClampedArray(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const distance = Math.hypot((i % size) - GLOW_RADIUS, Math.floor(i / size) - GLOW_RADIUS);
    const alpha = distance <= 4.6 ? 0.95 : distance <= 7 ? 0.42 : distance <= 9 ? 0.22 : distance <= GLOW_RADIUS ? 0.1 : 0;
    data.set([...DANGER, alpha * 255], i * 4);
  }
  return { width: size, height: size, data };
}
