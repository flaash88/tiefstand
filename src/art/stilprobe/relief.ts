import { TILE_SIZE, type MapFile, type Vec2 } from "../../contracts";
import { clearOfFlotsam } from "../things/flotsam";
import { clamp, noise } from "./pixels";

/** Ausschnitt der Karte, wie ihn das Spiel zeigen würde. */
export interface Frame {
  readonly width: number;
  readonly height: number;
  /** Linke obere Ecke in Bildpunkten der Welt. */
  readonly left: number;
  readonly top: number;
}

/** Was sich mit dem Pegel ändert. */
export interface Tide {
  /** Reihe, ab der das Meer steht. */
  readonly surfaceY: number;
  /** Wie flach das Sonnenlicht einfällt: Schritte nach rechts je Schritt nach unten. */
  readonly sunSlope: number;
}

/** Feld der Karte, dazu die linke obere Ecke im Bild. */
export interface PlacedTile extends Vec2 {
  readonly id: string;
  readonly column: number;
  readonly row: number;
}

/** Etwas, worin Felder der Karte eine Stelle im Bild haben. */
export interface Site {
  /** Linke Kante und Boden eines Felds im Bild. */
  place(column: number, row: number): Vec2;
}

/**
 * Gewachsenes Gelände mit Licht, so wie es alle Malroutinen brauchen. Die Stilprobe legt es über einen festen Ausschnitt
 * der Karte, das Spiel über einen Geländeblock. Koordinaten sind Bildpunkte im Bild.
 */
export interface Ground {
  readonly frame: Frame;
  /** Wo das Meer am Anfang stand. Diese Linie bleibt am Fels zu sehen. */
  readonly shoreLine: number;
  /** So weit neben dem Bild kann etwas wurzeln, das hineinragt. */
  readonly reach: number;
  /** Bildpunkte unter der Wasseroberfläche, 0 direkt an ihr, negativ im Trockenen. */
  submerged(x: number, y: number): number;
  tileAt(x: number, y: number): string | null;
  tile(column: number, row: number): string | null;
  tiles(): Iterable<PlacedTile>;
  isSolid(x: number, y: number): boolean;
  /** Abstand zum nächsten offenen Bildpunkt, 0 im Freien. */
  depth(x: number, y: number): number;
  /** Zeigt vom Fels ins Freie, Länge 1, oder 0 tief im Inneren. */
  normal(x: number, y: number): Vec2;
  /** Direktes Sonnenlicht, 0 bis 1. */
  sunAt(x: number, y: number): number;
  /** Umgebungslicht, 0 bis 1. Fällt in Höhlen, im Fels und mit der Wassertiefe ab. */
  lightAt(x: number, y: number): number;
}

/** So weit rundet und wölbt sich Fels über seine Feldgrenze, in Bildpunkten. */
const ROUNDING = 5;
/** Rand um den Ausschnitt, damit Licht auch von außerhalb hereinfällt. */
const MARGIN = 96;
const CELL = 4;

/**
 * Macht aus den Feldern der Karte gewachsenen Fels und verteilt das Licht darin.
 * Trittflächen bleiben fast eben, damit man weiterhin sieht, wo man steht.
 */
export class Relief implements Ground, Site {
  readonly reach = 0;
  readonly seaLevel: number;
  /** Wo das Meer am Anfang stand. Diese Linie bleibt am Fels zu sehen. */
  readonly shoreLine: number;
  private readonly solid: Uint8Array;
  private readonly depths: Float32Array;
  private readonly sun: Float32Array;
  private readonly ambient: Float32Array;
  private readonly stride: number;
  private readonly rows: number;

  constructor(
    private readonly map: MapFile,
    readonly frame: Frame,
    private readonly tide: Tide = { surfaceY: map.startSurfaceY, sunSlope: 0.5 },
  ) {
    this.shoreLine = map.startSurfaceY * TILE_SIZE - frame.top;
    this.seaLevel = tide.surfaceY * TILE_SIZE - frame.top;
    this.stride = frame.width + 2 * MARGIN;
    this.rows = frame.height + 2 * MARGIN;
    this.solid = this.shape();
    this.depths = this.measureDepth();
    this.sun = this.castSun();
    this.ambient = this.spreadLight();
  }

  /** Kachel an einem Bildpunkt, null für offenen Raum. Neben und unter der Karte ist alles Fels. */
  tileAt(x: number, y: number): string | null {
    return this.tile(Math.floor((x + this.frame.left) / TILE_SIZE), Math.floor((y + this.frame.top) / TILE_SIZE));
  }

  tile(column: number, row: number): string | null {
    if (row < 0) return null;
    const sign = this.map.rows[row]?.[column];
    return sign === undefined ? "rock" : clearOfFlotsam(this.map.legend[sign] ?? null);
  }

  /** Alle Felder im Bild, dazu ein Rand, aus dem Pflanzen hereinragen dürfen. */
  *tiles(): Generator<PlacedTile> {
    const { left, top, width, height } = this.frame;
    for (let row = Math.floor(top / TILE_SIZE) - 1; row <= (top + height) / TILE_SIZE + 1; row++) {
      for (let column = Math.floor(left / TILE_SIZE) - 1; column <= (left + width) / TILE_SIZE + 1; column++) {
        const id = this.tile(column, row);
        if (id !== null) yield { id, x: column * TILE_SIZE - left, y: row * TILE_SIZE - top, column, row };
      }
    }
  }

  /** Linke Kante und Boden eines Felds im Bild. */
  place(column: number, row: number): Vec2 {
    return { x: column * TILE_SIZE - this.frame.left, y: (row + 1) * TILE_SIZE - this.frame.top };
  }

  /** Das Feld, auf dem ein Objekt der Karte steht. */
  placeOf(id: string): Vec2 {
    const object = this.map.objects.find((other) => other.id === id);
    if (!object) throw new Error(`Stilprobe: Objekt "${id}" fehlt auf der Karte ${this.map.id}`);
    return this.place(object.x, object.y);
  }

  submerged = (_x: number, y: number) => y - this.seaLevel;
  isSolid = (x: number, y: number) => this.at(this.solid, x, y) === 1;
  /** Abstand zum nächsten offenen Bildpunkt, 0 im Freien. */
  depth = (x: number, y: number) => this.at(this.depths, x, y);
  /** Direktes Sonnenlicht, 0 bis 1. */
  sunAt = (x: number, y: number) => this.at(this.sun, x, y);

  /** Umgebungslicht, 0 bis 1. Fällt in Höhlen und in den Fels hinein ab. */
  lightAt(x: number, y: number): number {
    const columns = Math.ceil(this.stride / CELL);
    const u = (Math.round(x) + MARGIN) / CELL - 0.5;
    const v = (Math.round(y) + MARGIN) / CELL - 0.5;
    const left = clamp(Math.floor(u), 0, columns - 2);
    const top = clamp(Math.floor(v), 0, Math.ceil(this.rows / CELL) - 2);
    const read = (dx: number, dy: number) => this.ambient[(top + dy) * columns + left + dx] ?? 0;
    const fx = clamp(u - left);
    const fy = clamp(v - top);
    return (read(0, 0) * (1 - fx) + read(1, 0) * fx) * (1 - fy) + (read(0, 1) * (1 - fx) + read(1, 1) * fx) * fy;
  }

  /** Zeigt vom Fels ins Freie, Länge 1, oder 0 tief im Inneren. */
  normal(x: number, y: number): Vec2 {
    const reach = 3;
    const dx = this.depth(x - reach, y) - this.depth(x + reach, y);
    const dy = this.depth(x, y - reach) - this.depth(x, y + reach);
    const length = Math.hypot(dx, dy);
    return length < 0.01 ? { x: 0, y: 0 } : { x: dx / length, y: dy / length };
  }

  private at(field: Uint8Array | Float32Array, x: number, y: number): number {
    const column = clamp(Math.round(x) + MARGIN, 0, this.stride - 1);
    const row = clamp(Math.round(y) + MARGIN, 0, this.rows - 1);
    return field[row * this.stride + column] ?? 0;
  }

  private shape(): Uint8Array {
    const { left, top } = this.frame;
    const isRock = (column: number, row: number) => {
      const id = this.tile(column, row);
      return id !== null && id !== "ladder" && id !== "algae" ? 1 : 0;
    };
    const solid = new Uint8Array(this.stride * this.rows);
    const size = 2 * ROUNDING + 1;
    for (let y = 0; y < this.rows; y++) {
      const wy = y - MARGIN + top;
      const row = Math.floor((wy - ROUNDING) / TILE_SIZE);
      const upper = clamp(((row + 1) * TILE_SIZE - (wy - ROUNDING)) / size);
      for (let x = 0; x < this.stride; x++) {
        const wx = x - MARGIN + left;
        const column = Math.floor((wx - ROUNDING) / TILE_SIZE);
        const near = clamp(((column + 1) * TILE_SIZE - (wx - ROUNDING)) / size);
        const [a, b, c, d] = [isRock(column, row), isRock(column + 1, row), isRock(column, row + 1), isRock(column + 1, row + 1)];
        const cover = (a * near + b * (1 - near)) * upper + (c * near + d * (1 - near)) * (1 - upper);
        const across = Math.abs((b - a) * upper + (d - c) * (1 - upper));
        const along = Math.abs((c - a) * near + (d - b) * (1 - near));
        const sideways = across / (across + along + 0.001);
        const bumps = noise(wx / 7, wy / 7, 5) * 0.65 + noise(wx / 3, wy / 3, 6) * 0.35 - 0.5;
        solid[y * this.stride + x] = cover + bumps * (0.22 + 0.75 * sideways) > 0.5 ? 1 : 0;
      }
    }
    return solid;
  }

  private measureDepth(): Float32Array {
    const { stride, rows } = this;
    const depth = Float32Array.from(this.solid, (value) => (value ? 999 : 0));
    const relax = (index: number, x: number, y: number, dx: number, dy: number, cost: number) => {
      if (x + dx < 0 || x + dx >= stride || y + dy < 0 || y + dy >= rows) return;
      depth[index] = Math.min(depth[index] ?? 0, (depth[index + dy * stride + dx] ?? 0) + cost);
    };
    for (const direction of [-1, 1]) {
      for (let i = 0; i < depth.length; i++) {
        const index = direction < 0 ? i : depth.length - 1 - i;
        const x = index % stride;
        const y = Math.floor(index / stride);
        relax(index, x, y, direction, 0, 1);
        relax(index, x, y, 0, direction, 1);
        relax(index, x, y, 1, direction, 1.41);
        relax(index, x, y, -1, direction, 1.41);
      }
    }
    return depth;
  }

  /** Verfolgt das Licht von oben links abwärts. Fels wirft Schatten mit weichem Rand. */
  private castSun(): Float32Array {
    const { stride, rows } = this;
    const sun = new Float32Array(stride * rows);
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < stride; x++) {
        const index = y * stride + x;
        if (this.solid[index]) continue;
        if (y === 0) {
          sun[index] = 1;
          continue;
        }
        const from = Math.max(0, x - this.tide.sunSlope);
        const column = Math.floor(from);
        const part = from - column;
        const above = (y - 1) * stride + column;
        sun[index] = (sun[above] ?? 0) * (1 - part) + (sun[Math.min(above + 1, y * stride - 1)] ?? 0) * part;
      }
    }
    return sun;
  }

  private spreadLight(): Float32Array {
    const columns = Math.ceil(this.stride / CELL);
    const lines = Math.ceil(this.rows / CELL);
    const light = new Float32Array(columns * lines);
    const fade = new Float32Array(columns * lines);
    for (let y = 0; y < lines; y++) {
      for (let x = 0; x < columns; x++) {
        const px = x * CELL + CELL / 2 - MARGIN;
        const py = y * CELL + CELL / 2 - MARGIN;
        const below = Math.max(0, py - this.seaLevel);
        light[y * columns + x] = this.isSolid(px, py) ? 0 : this.sunAt(px, py) * Math.exp(-below / 260);
        fade[y * columns + x] = this.isSolid(px, py) ? 0.72 : 0.962;
      }
    }
    for (let round = 0; round < 3; round++) {
      for (const direction of [-1, 1]) {
        for (let i = 0; i < light.length; i++) {
          const index = direction < 0 ? i : light.length - 1 - i;
          const x = index % columns;
          const keep = fade[index] ?? 0;
          for (const [dx, dy, far] of [[direction, 0, 1], [0, direction, 1], [1, direction, 1.41], [-1, direction, 1.41]] as const) {
            if (x + dx < 0 || x + dx >= columns) continue;
            light[index] = Math.max(light[index] ?? 0, (light[index + dy * columns + dx] ?? 0) * keep ** far);
          }
        }
      }
    }
    return light;
  }
}
