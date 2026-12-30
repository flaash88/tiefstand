import type { Vec2 } from "../contracts";
import type { World } from "../core/world";

interface Screen {
  readonly columns: number;
  readonly rows: number;
}

export interface CaveCamera {
  /**
   * Obere Bildkante in Feldern. `middle` ist die Mitte der Figur, `halfHeight` ihre halbe Höhe, `screen` die Größe des Bilds, alles
   * in Feldern. `seconds` ist die Zeit der Simulation: Steht sie, steht auch das Bild. Solange `isWorking` gilt, sucht es keinen
   * neuen Ausschnitt, sonst rutscht beim Abbauen das Feld unter der Maus weg.
   */
  look(middle: Vec2, halfHeight: number, screen: Screen, world: World, seconds: number, isWorking?: boolean): number;
}

/** So hoch oder tief dürfen die Füße im Bild stehen, als Anteil von oben. Miras Vorgabe aus M10. */
const FEET_WITHIN = [0.3, 0.78] as const;
/** Über Reihe 0 ist leerer Himmel. Er kommt erst ins Bild, wenn die Füße dem oberen Rand so nahe sind. */
const FEET_UNDER_SKY = 0.16;
/** So viele offene Spalten muss jede Reihe bringen, um die sich das Bild verschiebt, als Anteil der Breite. Sonst bleibt es ruhig. */
const WORTH = 0.05;
/** In dieser Zeit ist das Bild etwa am Ziel. */
const SMOOTH_SECONDS = 0.7;
const MAX_SPEED = 5.5;
/** Je Sekunde: So schnell kommt das Bild zur Ruhe, wenn jemand zu arbeiten beginnt. Hart anhalten sähe aus wie ein Ruckler. */
const BRAKE = 25;
/** Weiter bewegt sich niemand in einem Bild. Dann wurde die Figur versetzt. */
const TELEPORT = 2;

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

/**
 * Wählt den Ausschnitt so, dass möglichst viele offene Felder im Bild sind. In einer Höhle rückt die Figur damit nach unten, wo
 * unter ihr nur Fels wäre, und nach oben, wenn sich unter ihr ein Raum auftut. Im Freien bleibt sie in der Mitte.
 */
export function createCaveCamera(): CaveCamera {
  /** Abstand der oberen Bildkante von den Füßen, und wie schnell er sich gerade ändert. */
  let offset = 0;
  let speed = 0;
  let last: { readonly middle: Vec2; readonly seconds: number } | null = null;

  return {
    look(middle, halfHeight, screen, world, seconds, isWorking = false) {
      const feet = middle.y + halfHeight;
      const lowest = Math.min(0, feet - FEET_UNDER_SKY * screen.rows);
      const limits = [Math.max(world.top, lowest), Math.max(world.top, world.height - screen.rows)] as const;
      const inWorld = (top: number) => Math.max(limits[0], Math.min(limits[1], top));
      const isNew = !last || Math.hypot(middle.x - last.middle.x, middle.y - last.middle.y) > TELEPORT;
      const passed = last ? clamp(seconds - last.seconds, 0, 0.1) : 0;
      if (isWorking && !isNew) {
        speed *= Math.exp(-BRAKE * passed);
        offset += speed * passed;
      } else {
        const wanted = bestTop(middle, feet, screen, world, inWorld) - feet;
        if (isNew) [offset, speed] = [wanted, 0];
        else if (passed > 0) [offset, speed] = glide(offset, wanted, speed, passed);
      }
      last = { middle, seconds };
      return inWorld(feet + offset);
    },
  };
}

function bestTop(middle: Vec2, feet: number, { columns, rows }: Screen, world: World, inWorld: (top: number) => number): number {
  const [high, low] = FEET_WITHIN;
  const [first, last] = [inWorld(feet - low * rows), inWorld(feet - high * rows)];
  const usual = clamp(inWorld(middle.y - rows / 2), first, last);
  const left = Math.round(Math.max(world.left, Math.min(world.width - columns, middle.x - columns / 2)));
  const open = openPerRow(world, left, Math.min(world.width, left + Math.round(columns)), Math.floor(first), Math.ceil(last + rows));
  const seen = (top: number) => {
    let sum = 0;
    // Leerer Himmel ist nichts wert, dort gibt es nichts zu sehen.
    for (let y = Math.max(0, Math.floor(top)); y < top + rows; y++) sum += (open[y - Math.floor(first)] ?? 0) * (Math.min(y + 1, top + rows) - Math.max(y, top));
    return sum - WORTH * columns * Math.abs(top - usual);
  };
  let best = usual;
  let most = seen(usual);
  const consider = (top: number) => {
    if (top < first || top > last) return;
    const sum = seen(top);
    if (sum > most + 1e-6) [best, most] = [top, sum];
  };
  consider(first);
  consider(last);
  // Dazwischen ändert sich nur etwas, wo oben oder unten eine neue Reihe beginnt.
  for (let y = Math.ceil(first); y <= last; y++) consider(y);
  for (let y = Math.ceil(first + rows); y <= last + rows; y++) consider(y - rows);
  return best;
}

function openPerRow(world: World, left: number, right: number, top: number, bottom: number): number[] {
  const solids = world.solids();
  return Array.from({ length: bottom - top }, (_, i) => {
    let open = 0;
    if (top + i >= world.top && top + i < world.height) for (let x = left; x < right; x++) if (solids[world.indexOf(x, top + i)] !== 1) open++;
    return open;
  });
}

/** Läuft weich an und weich aus, egal wie sich das Ziel unterwegs verschiebt: eine Feder, die nie überschwingt. */
export function glide(from: number, to: number, speed: number, seconds: number): readonly [value: number, speed: number] {
  const stiffness = 2 / SMOOTH_SECONDS;
  const decay = Math.exp(-stiffness * seconds);
  const reach = MAX_SPEED * SMOOTH_SECONDS;
  const gap = clamp(from - to, -reach, reach);
  const pull = (speed + stiffness * gap) * seconds;
  return [from - gap + (gap + pull) * decay, (speed - stiffness * pull) * decay];
}
