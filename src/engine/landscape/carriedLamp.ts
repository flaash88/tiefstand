import type { GameState, Vec2 } from "../../contracts";
import type { World } from "../../core/world";
import { spreadLamp, type LampLight } from "./lamps";
import { lightIn } from "./light";

interface CarriedLight {
  readonly light: LampLight;
  /** Wie wenig Tageslicht hierher findet, 0 bis 1. */
  readonly gloom: number;
}

/** So viele Felder merkt sie sich. Wer hin und her geht, braucht nichts davon neu. */
const KNOWN_FIELDS = 64;

/**
 * Licht, das mit der Figur wandert. Zwischen zwei Feldern mischt es, was die Felder ringsum beleuchten, je nachdem, wie nah sie ist.
 * So gleitet es mit und hält trotzdem an Wänden.
 */
export function createCarriedLamp() {
  const known = new Map<string, CarriedLight>();
  let changes: GameState["tileChanges"] | null = null;
  let knownReach = 0;

  const from = (world: World, x: number, y: number, reach: number): CarriedLight => {
    const name = `${x},${y}`;
    const before = known.get(name);
    if (before) return before;
    const ambient = world.isInside(x, y) ? lightIn({ left: x, top: y, right: x, bottom: y }, world).ambient[0] : 1;
    const found = { light: spreadLamp(world, { x, y, reach }), gloom: 1 - (ambient ?? 1) };
    if (known.size >= KNOWN_FIELDS) known.clear();
    known.set(name, found);
    return found;
  };

  return {
    /** `at`: Mitte der Figur in Feldern. `tileChanges` zeigt, ob sich an den Wänden etwas geändert hat. */
    shine(world: World, tileChanges: GameState["tileChanges"] | null, at: Vec2, reach: number): CarriedLight {
      if (tileChanges !== changes || reach !== knownReach) known.clear();
      changes = tileChanges;
      knownReach = reach;

      const [left, top] = [Math.floor(at.x - 0.5), Math.floor(at.y - 0.5)];
      const [right, down] = [at.x - 0.5 - left, at.y - 0.5 - top];
      const home = { x: Math.floor(at.x), y: Math.floor(at.y) };
      const isOpen = (x: number, y: number) => !world.isSolid(x, y);
      /** Von der Figur aus erreichbar, also nicht hinter einer Wand oder schräg durch eine Ecke. */
      const isReached = (x: number, y: number) =>
        (x === home.x && y === home.y) || (isOpen(x, y) && (x === home.x || y === home.y || isOpen(x, home.y) || isOpen(home.x, y)));
      const sources = [0, 1, 2, 3]
        .map((i) => ({ x: left + (i % 2), y: top + (i >> 1), weight: (i % 2 ? right : 1 - right) * (i >> 1 ? down : 1 - down) }))
        .filter(({ x, y, weight }) => weight > 0 && isReached(x, y));
      const total = sources.reduce((sum, { weight }) => sum + weight, 0);

      const middle = Math.ceil(reach) + 1;
      const size = 2 * middle + 2;
      const values = new Float32Array(size * size);
      let gloom = 0;
      for (const { x, y, weight } of sources) {
        const part = from(world, x, y, reach);
        const share = weight / total;
        gloom += part.gloom * share;
        for (let row = 0; row < part.light.size; row++) {
          const to = (row + y - top) * size + x - left;
          for (let column = 0; column < part.light.size; column++) {
            values[to + column] = (values[to + column] ?? 0) + (part.light.values[row * part.light.size + column] ?? 0) * share;
          }
        }
      }
      return { light: { left: left - middle, top: top - middle, size, values }, gloom };
    },
  };
}
