/** Die Sonne wird feiner gerechnet als ein Feld, sonst sind Schattenkanten zu grob. */
const FINE = 4;
/** So weit nach rechts wandert das Licht, während es ein Feld tiefer sinkt. */
const SUN_SLOPE = 0.5;
/** So viel vom Umgebungslicht bleibt nach einem Feld übrig: gerade, schräg. */
const KEPT_IN_OPEN = [0.86, 0.86 ** Math.SQRT2] as const;
const KEPT_IN_ROCK = [0.3, 0.3 ** Math.SQRT2] as const;
/** Feine Abstufung. Sonst müsste nach jedem Abbauen auch neu gemalt werden, wo man den Unterschied nie sieht. */
const LEVELS = 32;

const rounded = (value: number) => Math.round(value * LEVELS) / LEVELS;

/** Verteilt Sonne und Umgebungslicht über die Karte, je Feld ein Wert von 0 bis 1. */
export function spreadLight(solid: Uint8Array, width: number, height: number): { readonly sun: Float32Array; readonly ambient: Float32Array } {
  const sun = castSun(solid, width, height);
  return { sun: sun.map(rounded), ambient: scatter(sun, solid, width, height).map(rounded) };
}

/** Schräg von links oben. Links neben der Karte scheint sie überall. */
function castSun(solid: Uint8Array, width: number, height: number): Float32Array {
  const columns = width * FINE;
  const sun = new Float32Array(width * height);
  let above = new Float32Array(columns).fill(1);
  for (let row = 0; row < height * FINE; row++) {
    const y = Math.floor(row / FINE);
    const line = new Float32Array(columns);
    for (let column = 0; column < columns; column++) {
      const index = y * width + Math.floor(column / FINE);
      if (solid[index] === 1) continue;
      const straight = above[column] ?? 0;
      const light = straight * (1 - SUN_SLOPE) + (column === 0 ? 1 : (above[column - 1] ?? 0)) * SUN_SLOPE;
      line[column] = light;
      sun[index] = (sun[index] ?? 0) + light / (FINE * FINE);
    }
    above = line;
  }
  return sun;
}

const PASSES = [
  [1, [[-1, 0, 0], [0, -1, 0], [-1, -1, 1], [1, -1, 1]]],
  [-1, [[1, 0, 0], [0, 1, 0], [1, 1, 1], [-1, 1, 1]]],
] as const;

/** Jedes Feld bekommt das hellste Licht, das zu ihm findet, abgeschwächt nach Weg und Hindernissen. */
function scatter(sun: Float32Array, solid: Uint8Array, width: number, height: number): Float32Array {
  const light = sun.slice();
  // Um Ecken braucht es mehrere Durchgänge.
  for (let round = 0; round < 3; round++) {
    for (const [direction, sources] of PASSES) {
      for (let i = 0; i < light.length; i++) {
        const index = direction > 0 ? i : light.length - 1 - i;
        const x = index % width;
        const y = Math.floor(index / width);
        const kept = solid[index] === 1 ? KEPT_IN_ROCK : KEPT_IN_OPEN;
        for (const [dx, dy, way] of sources) {
          if (x + dx < 0 || x + dx >= width || y + dy < 0 || y + dy >= height) continue;
          light[index] = Math.max(light[index] ?? 0, (light[index + dy * width + dx] ?? 0) * kept[way]);
        }
      }
    }
  }
  return light;
}
