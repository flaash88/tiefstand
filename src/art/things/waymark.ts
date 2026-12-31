import { DRY_LIME, INK } from "../stilprobe/palette";
import { type Canvas, noise, pick } from "../stilprobe/pixels";

/** Wohin es zeigt: Spalten und Zeilen. */
export const WAYS = { right: [1, 0], down: [0, 1], left: [-1, 0], up: [0, -1] } as const;
export type Way = keyof typeof WAYS;
/** Die Farbe kommt aus demselben Topf wie der Rost am Dach, nur frischer. */
const PAINT = { light: 0xd96a4a, dark: 0x9c3a2c };

/**
 * Eine Kalkplatte mit eingeritztem, ausgemaltem Pfeil. Gedreht wird die Form, nicht das Licht: Oben ist sie immer hell.
 */
export function paintWaymark(canvas: Canvas, way: Way): void {
  const [dx, dy] = WAYS[way];
  const isPlate = (x: number, y: number) => {
    // Vorwärts in Zeigerichtung, quer dazu.
    const [ahead, across] = [(x - 7.5) * dx + (y - 7.5) * dy, Math.abs((x - 7.5) * dy + (y - 7.5) * dx)];
    if (across > 4.6 || ahead < -6.6) return false;
    // Hinten ist eine Ecke abgeschlagen, vorn läuft sie spitz zu.
    return ahead + across <= 8.1 && !(ahead < -5.4 && across > 3.6);
  };
  const isArrow = (x: number, y: number) => {
    const [ahead, across] = [(x - 7.5) * dx + (y - 7.5) * dy, Math.abs((x - 7.5) * dy + (y - 7.5) * dx)];
    return (ahead > -4.6 && ahead < 2 && across < 1.1) || (ahead > 0.4 && ahead < 4.6 && across < 4.6 - ahead);
  };
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      if (!isPlate(x, y)) {
        if (isPlate(x - 1, y) || isPlate(x + 1, y) || isPlate(x, y - 1) || isPlate(x, y + 1)) canvas.set(x, y, INK);
        continue;
      }
      if (isArrow(x, y)) {
        // Eingeritzt: Die obere Kante liegt im Schatten.
        canvas.set(x, y, isArrow(x, y - 1) ? PAINT.light : PAINT.dark);
        continue;
      }
      const isTop = !isPlate(x, y - 1);
      const isFoot = !isPlate(x, y + 1);
      const level = 0.72 + (noise(x / 3, y / 3, 1341) - 0.5) * 0.24 + (isTop ? 0.2 : 0) - (isFoot ? 0.26 : 0);
      canvas.set(x, y, pick(DRY_LIME, level, x, y, 0.35));
    }
  }
  // Ein Nagel hält sie.
  const [nx, ny] = [Math.round(7.5 - dx * 5 - (dx === 0 ? 0.5 : 0)), Math.round(7.5 - dy * 5 - (dy === 0 ? 3 : 0))];
  canvas.set(nx, ny, INK);
}
