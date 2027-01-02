import { TILE_SIZE, type Condition } from "../../contracts";
import { FOAM, FOG, LIGHT, SUN, WATER } from "../stilprobe/palette";
import { Canvas, clamp, clouds, hash, mix, noise, smooth } from "../stilprobe/pixels";
import { caves, COLUMNS, ground, isOpen, LOOSE, ROWS, skylight } from "./map";
import { LOW_SHORE, type Prop, type Props, SHORE } from "./props";

/**
 * Was das Meer beim Absenken zurücklässt: nassen, glänzenden Fels, Dunst mit Licht darin und Wasser, das überall
 * hinunterwill. Der Dunst hängt an `dryness`, ist also nur während des Absenkens da und kostet davor und danach nichts.
 */

const WIDTH = COLUMNS * TILE_SIZE;
/** Mitte jedes Streifens in Feldern. Jeder reicht halb in seine Nachbarn, zusammen ergeben sie eine Fläche ohne Naht. */
const BANDS = [13, 17, 21, 25, 29] as const;
const REACH = 4;
const HEIGHT = 2 * REACH * TILE_SIZE;
const [HIGH, LOW] = [SHORE / TILE_SIZE, LOW_SHORE / TILE_SIZE];

export const DRAINING = BANDS.map((middle) => ({ id: `draining-${middle}`, middle, offsetY: (middle - REACH) * TILE_SIZE - SHORE }));

/** Ein Streifen erscheint, sobald ihn das Meer freigibt, und trocknet dann ab. */
export function drainingAlpha(id: string, dryness: number): number | null {
  const band = DRAINING.find((candidate) => candidate.id === id);
  if (!band) return null;
  const passed = HIGH + (LOW - HIGH) * dryness - band.middle;
  // Bei 0 und 1 ist nichts davon zu sehen, dazwischen kommt und geht es ohne Sprung.
  // Jeder Streifen kostet Rechenzeit, darum sind höchstens vier auf einmal da.
  return smooth(0, 0.1, dryness) * smooth(-REACH, 0, passed) * (1 - smooth(4, 9, passed)) * (1 - smooth(0.9, 1, dryness));
}

/** Felder, aus denen das Meer abläuft. In den Restseen bleibt es stehen, dort gibt es nichts Nasses zu zeigen. */
export function drained(): ReadonlySet<number> {
  const found = new Set<number>();
  // Ein Feld läuft leer, wenn ein Weg zum Kartenrand führt, der nirgends höher liegt als es selbst. Darum von unten nach oben:
  // Jede Reihe öffnet neue Wege, die alten bleiben.
  const reached = new Set<number>();
  for (let level = ROWS - 1; level >= 0; level--) {
    const next: number[] = [];
    const visit = (column: number, row: number) => {
      const at = row * COLUMNS + column;
      if (column < 0 || column >= COLUMNS || row < level || row >= ROWS || reached.has(at) || !isOpen(column, row)) return;
      reached.add(at);
      next.push(at);
    };
    for (const column of [0, COLUMNS - 1]) visit(column, level);
    for (let column = 0; column < COLUMNS; column++) if (reached.has((level + 1) * COLUMNS + column)) visit(column, level);
    for (let at = next.pop(); at !== undefined; at = next.pop()) {
      const [column, row] = [at % COLUMNS, Math.floor(at / COLUMNS)];
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) visit(column + dx, row + dy);
    }
    for (let column = 0; column < COLUMNS; column++) if (reached.has(level * COLUMNS + column)) found.add(level * COLUMNS + column);
  }
  return found;
}

export function paintDraining(id: string): Canvas {
  const band = DRAINING.find((candidate) => candidate.id === id);
  if (!band) throw new Error(`Unbekannte Ebene: ${id}`);
  const canvas = new Canvas(WIDTH, HEIGHT, 0, (band.middle - REACH) * TILE_SIZE);
  const [sky, solid, dry, cave] = [skylight(), ground(LOOSE), drained(), caves()];
  const isDry = (x: number, y: number) => dry.has(Math.floor(y / TILE_SIZE) * COLUMNS + Math.floor(x / TILE_SIZE));
  canvas.each((x, y) => {
    // In die Kalkhöhlen fällt keine Sonne, darum glänzt und dunstet dort nichts.
    const share = (1 - Math.abs(y + 0.5 - band.middle * TILE_SIZE) / (REACH * TILE_SIZE)) * (1 - cave(x, y));
    const rock = solid(x, y);
    if (isDry(x, y) && rock < 0.45) {
      // Dunst, durch den die Sonne schräg von links fällt.
      const open = smooth(0.15, 0.85, sky(x, y));
      const banks = smooth(0.34, 0.74, clouds(x / 74, y / 13, 951));
      const beam = smooth(0.52, 0.8, noise((x - y * 0.5) / 19, 0, 953)) * open;
      canvas.wash(x, y, mix(mix(LIGHT, FOG, 0.6), SUN, beam), share * (1 - rock * 2) * (0.1 + 0.42 * banks + 0.26 * beam) * (0.35 + 0.65 * open), 24);
      return;
    }
    // Was nie unter Wasser stand, ist auch jetzt nicht nass, und in den Restseen steht das Wasser noch.
    if (y < SHORE || (isOpen(Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE)) && !isDry(x, y))) return;
    // Nass ist nur die Haut: Fels gleich neben Luft, aus der das Wasser abgelaufen ist.
    const near = [[0, -1], [-1, 0], [1, 0], [0, 1]].map(([dx = 0, dy = 0]) => isDry(x + dx * 14, y + dy * 14) && isDry(x + dx * 18, y + dy * 18));
    if (!near.includes(true) && !(isDry(x, y) && rock > 0.45)) return;
    const firm = clamp(rock * 1.4);
    canvas.wash(x, y, WATER[1] ?? 0, share * 0.5 * firm, 24);
    // Rinnsale suchen sich ihren Weg nach unten und fangen das Licht.
    const way = Math.round(noise(y / 11, x >> 4, 957) * 3);
    const isRunning = hash(x + way, 0, 958) > 0.86 && hash((x + way) >> 1, y >> 3, 959) > 0.25;
    if (isRunning) canvas.wash(x, y, hash(x + way, y >> 2, 960) > 0.7 ? FOAM : (WATER[8] ?? 0), share * 0.72 * firm);
    else if (solid(x, y - 6) < 0.45 && hash(x >> 1, y, 961) > 0.9) canvas.wash(x, y, FOAM, share * 0.8);
  });
  return canvas;
}

const received = (message: string): Condition => ({ is: "messageReceived", message });
const not = (condition: Condition): Condition => ({ is: "not", condition });
/**
 * Solange das Meer sinkt, stürzt es herunter. Es versiegt, kurz bevor die Stimme sagt, wie still es ist. An ihr hängt es,
 * weil Kulissen nur solche Bedingungen kennen. Ein Spielstand von früher, in dem sie nichts gesagt hat, zeigt gleich das Ende.
 */
export const isPouring: readonly Condition[] = [received("veit-meer-sinkt"), not(received("veit-weg"))];
const hasPoured: readonly Condition[] = [
  { is: "sluiceOpened", sluice: "riffschleuse" },
  { is: "any", conditions: [not(received("veit-meer-sinkt")), received("veit-weg")] },
];

/** `x` ist die Kante, über die es fällt, `side` die Seite, auf der es fällt. `from` und `to` in Feldern. */
interface Fall {
  readonly x: number;
  readonly side: -1 | 1;
  readonly from: number;
  readonly to: number;
  /** Unten liegt ein Feld, das man abbauen kann. Dahinter geht es ein Feld weiter, bis auf den Fels. */
  readonly isLoose?: boolean;
}

const POUR_FRAMES = 8;
/** So weit fällt das Muster in einem Durchlauf, in Bildpunkten. Teilt die Musterlänge, damit es sich schließt. */
const PATTERN = 32;

/** Stürzendes Wasser an einer Stelle des Falls. `out`: Bildpunkte von der Kante weg, `down`: von oben. */
function pourAt(canvas: Canvas, x: number, y: number, out: number, down: number, height: number, phase: number, width: number): void {
  // Es schießt über die Kante hinaus und wird unten breiter.
  const [inner, outer] = [Math.min(3, down / 7), width * (0.75 + 0.45 * (down / height))];
  if (out < inner - 1 || out > outer) return;
  const strand = ((out * 7 + Math.floor(out / 3) * 5) % PATTERN + PATTERN) % PATTERN;
  const along = (((down - phase * PATTERN + strand) % PATTERN) + PATTERN) % PATTERN;
  const body = noise(out / 1.7, along / 9, 971) * (1 - along / PATTERN) + noise(out / 1.7, along / 9 - PATTERN / 9, 971) * (along / PATTERN);
  const edge = Math.min(1, (outer - out) / 3);
  if (body < 0.24 || body * edge < 0.12) return;
  canvas.wash(x, y, body > 0.6 ? FOAM : (WATER[body > 0.4 ? 8 : 7] ?? 0), 0.5 + 0.5 * edge);
}

function spray(canvas: Canvas, x: number, floor: number, side: number, phase: number, width: number): void {
  for (let i = 0; i < 16; i++) {
    const t = (phase + hash(i, x, 975)) % 1;
    const throwX = (hash(i, x, 976) * 2 - 0.8) * 13;
    const up = (5 + hash(i, x, 977) * 9) * 4 * t * (1 - t);
    canvas.wash(x + side * (width * 0.5 + throwX * t), floor - 1 - up, i % 3 === 0 ? FOAM : (WATER[8] ?? 0), 1 - t * 0.6);
  }
}

/** Ein Feld hohe Stücke, jedes erst da, wenn sein Feld trocken liegt: So wächst der Fall mit dem sinkenden Meer. */
const pouring = (name: string, { x, side, from, to, isLoose = false }: Fall, width: number): Props =>
  Array.from({ length: to - from + (isLoose ? 1 : 0) }, (_, step): readonly [string, Prop] => {
    const [edge, top] = [x * TILE_SIZE, (from + step) * TILE_SIZE];
    const reach = Math.ceil(width * 1.2) + 14 + (isLoose ? 2 * TILE_SIZE : 0);
    return [
      `sturz-${name}-${step}`,
      {
        def: { place: from + step < to ? "beforeFigures" : "behindTerrain", only: "dry", when: isPouring, framesPerSecond: 12 },
        left: side < 0 ? edge - reach : edge - 14,
        right: side < 0 ? edge + 14 : edge + reach,
        top,
        bottom: top + TILE_SIZE,
        frames: POUR_FRAMES,
        paint: (canvas, phase) => {
          canvas.each((px, py) => pourAt(canvas, px, py, side < 0 ? edge - 1 - px : px - edge, py - from * TILE_SIZE, (to - from) * TILE_SIZE, phase, width));
          if (step === to - from - 1) spray(canvas, edge, to * TILE_SIZE, side, phase, width);
        },
      },
    ];
  });

/** Was davon bleibt: ein Rinnsal am Fels. */
const running = (name: string, { x, side, from, to, isLoose = false }: Fall): readonly [string, Prop] => {
  const [edge, top, bottom] = [x * TILE_SIZE, from * TILE_SIZE, (to + (isLoose ? 1 : 0)) * TILE_SIZE];
  // Die Mitte liegt neben der Kante und neben dem losen Feld: Im Fels gölte es immer als trocken.
  const reach = 10 + (isLoose ? 2 * TILE_SIZE : 0);
  return [
    `rinnsal-${name}`,
    {
      def: { place: isLoose ? "behindTerrain" : "behindFigures", only: "dry", when: hasPoured, framesPerSecond: 10 },
      left: edge - (side < 0 ? reach : 6),
      right: edge + (side < 0 ? 6 : reach),
      top,
      bottom,
      frames: 12,
      paint: (canvas, phase) => {
        for (let y = top; y < bottom; y++) {
          const px = edge + (side < 0 ? -2 : 1) + side * Math.round(noise(y / 13, x, 981) * 2);
          const drop = ((y - top) / 24 - phase + 4) % 1;
          if (drop < 0.55 || hash(y >> 2, x, 982) > 0.6) canvas.wash(px, y, drop < 0.16 ? FOAM : (WATER[7] ?? 0), 0.85);
        }
        const ring = Math.round(phase * 6);
        for (const way of [-1, 1]) if (ring < 5) canvas.wash(edge + side * 2 + way * ring, bottom - 1, FOAM, 0.8 - ring * 0.13);
      },
    },
  ];
};

/** Von der Decke regnet es, als hätte jemand oben den Boden gewischt. `y` ist die Decke, `floor` der Boden. */
const raining = (name: string, left: number, right: number, y: number, floor: number): readonly [string, Prop] => {
  const height = (floor - y) * TILE_SIZE;
  return [
    `regen-${name}`,
    {
      def: { place: "behindFigures", only: "dry", when: isPouring, framesPerSecond: 14 },
      left: left * TILE_SIZE,
      right: right * TILE_SIZE,
      top: y * TILE_SIZE,
      bottom: floor * TILE_SIZE,
      frames: 14,
      paint: (canvas, phase) => {
        for (let i = 0; i < (right - left) * 2.2; i++) {
          const x = left * TILE_SIZE + hash(i, y, 991) * (right - left) * TILE_SIZE;
          const fall = (phase + hash(i, y, 992)) % 1;
          const down = (fall / 0.8) ** 2 * height;
          const color = hash(i, y, 993) > 0.6 ? FOAM : (WATER[8] ?? 0);
          if (fall < 0.8) for (let s = 0; s < 2 + fall * 7; s++) canvas.wash(x, y * TILE_SIZE + down - s, color, 0.85 - s * 0.08);
          else for (const way of [-1, 1]) canvas.set(x + way * (fall - 0.8) * 22, floor * TILE_SIZE - 1 - Math.sin((fall - 0.8) * 5 * Math.PI) * 3, color);
        }
      },
    },
  ];
};

/** Nur an Kanten aus Fels, den man nicht abbauen kann. Sonst stürzte es aus der Luft oder endete darin. */
const FALLS: readonly (readonly [string, Fall, number])[] = [
  ["damm", { x: 10, side: -1, from: 23, to: 29 }, 13],
  ["stufe", { x: 31, side: -1, from: 20, to: 23 }, 9],
  ["osthang", { x: 92, side: 1, from: 20, to: 28, isLoose: true }, 13],
];

export const RUNOFF: Props = [
  ...FALLS.flatMap(([name, fall, width]) => [...pouring(name, fall, width), running(name, fall)]),
  raining("gang", 38, 47, 20, 23),
  raining("schacht", 51, 60, 20, 23),
];
