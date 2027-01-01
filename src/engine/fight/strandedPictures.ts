import { TILE_SIZE, type ArtProvider, type PixelImage, type SpeciesDef, type StrandedLook } from "../../contracts";

/** Übergangsbilder, bis src/art die Art malt (M13): schlichte Körper, an denen man Haltung, Kruste, Nässe und Gefahr erkennt. */

type Color = readonly [number, number, number];
const INK: Color = [24, 26, 34];
const DANGER: Color = [0xf2, 0xfa, 0xff];
/** Weiß bleibt der Gefahr vorbehalten, darum glüht ein Treffer warm. */
const HURT: Color = [255, 128, 96];
const HURT_RIM: Color = [255, 217, 204];
const SALT: readonly Color[] = [[207, 194, 170], [176, 163, 146], [230, 216, 192]];
const SKIN: Readonly<Record<SpeciesDef["behavior"], readonly [Color, Color]>> = {
  scuttle: [[176, 84, 62], [122, 50, 46]],
  cling: [[134, 176, 98], [79, 122, 76]],
  roll: [[112, 92, 134], [72, 58, 96]],
};
/** Platz ringsum für Scheren, Stacheln und den Rand. */
const MARGIN = 7;
const FRAMES = 4;

class Sketch {
  readonly data: Uint8ClampedArray<ArrayBuffer>;
  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    this.data = new Uint8ClampedArray(width * height * 4);
  }
  /** Als Feld ließe sich das Bild nicht aus dem Worker zurückschicken. */
  isSet(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.width && y < this.height && (this.data[(y * this.width + x) * 4 + 3] ?? 0) > 0;
  }
  set(x: number, y: number, color: Color, alpha = 255): void {
    const [column, row] = [Math.round(x), Math.round(y)];
    if (column >= 0 && row >= 0 && column < this.width && row < this.height) this.data.set([...color, alpha], (row * this.width + column) * 4);
  }
  oval(cx: number, cy: number, rx: number, ry: number, colorOf: (x: number, y: number) => Color): void {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) this.set(x, y, colorOf(x, y));
      }
    }
  }
  line(x0: number, y0: number, x1: number, y1: number, color: Color): void {
    const steps = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1));
    for (let i = 0; i <= steps; i++) this.set(x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps, color);
  }
  /** Zeichnet den Rand dieser Form in ein anderes Bild. */
  rim(into: Sketch, color: Color, alpha: number, thickness: number): void {
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        if (this.isSet(x, y)) continue;
        const isNear = [...Array(thickness * 2 + 1).keys()].some((i) => {
          const d = i - thickness;
          return this.isSet(x + d, y) || this.isSet(x, y + d);
        });
        if (isNear) into.set(x, y, color, alpha);
      }
    }
  }
}

export interface Outline {
  readonly picture: PixelImage;
  /** Heller Rand vor Nacht und Nebel, solange Gefahr droht. */
  readonly danger: PixelImage | null;
}

/** So viele Spitzen stehen um den Igel. */
const SPIKES = 17;
const SPIKE_LENGTH = 11;
/** Aufgestellt steht er auf den Spitzen. So hoch sitzt dann seine Mitte, als Anteil seiner Höhe. */
const RAISED = 0.95;
export const STING_FRAMES = 5;

/** Die Spitzen beim Zustechen im Stehen, vom Körper bis dorthin, wo sie noch treffen. Der Boden ist die Unterkante. */
export function drawSting({ width, height }: Pick<SpeciesDef, "width" | "height">, reach: number): readonly PixelImage[] {
  const from = (width / 2) * TILE_SIZE;
  const to = (width / 2 + reach) * TILE_SIZE;
  const middle = Math.round(height * RAISED * TILE_SIZE);
  return Array.from({ length: STING_FRAMES }, (_, i) => {
    const sketch = new Sketch(Math.ceil(to) * 2 + 1, Math.ceil(to + middle));
    const tip = from + ((to - from) * (i + 1)) / STING_FRAMES;
    const root = Math.max(from - 2, tip - SPIKE_LENGTH);
    for (let spike = 0; spike < SPIKES; spike++) {
      // Vom Boden rechts über den Rücken bis zum Boden links.
      const angle = Math.PI * (-0.14 + (1.28 * spike) / (SPIKES - 1));
      const at = (distance: number) => [Math.ceil(to) + Math.cos(angle) * distance, sketch.height - 1 - middle - Math.sin(angle) * distance] as const;
      sketch.line(...at(root), ...at(tip), DANGER);
      // Am Ansatz dicker, vorn spitz.
      const [x, y] = at(root);
      const [bx, by] = at((root + tip) / 2);
      sketch.line(x, y + 1, bx, by + 1, DANGER);
    }
    return sketch;
  });
}

export function drawOutline({ behavior, width, height }: Pick<SpeciesDef, "behavior" | "width" | "height">, look: StrandedLook): readonly Outline[] {
  return Array.from({ length: FRAMES }, (_, i) => {
    const t = i / FRAMES;
    const [w, h] = [Math.round(width * TILE_SIZE), Math.round(height * TILE_SIZE)];
    const sketch = new Sketch(w + MARGIN * 2, h + MARGIN);
    paint(sketch, behavior, look, t, w, h);
    const isDanger = look.phase === "announce" || look.phase === "attack";
    const danger = isDanger ? new Sketch(sketch.width, sketch.height) : null;
    if (danger) sketch.rim(danger, DANGER, look.phase === "announce" ? 120 + 135 * t : 255, 1);
    const outlined = new Sketch(sketch.width, sketch.height);
    sketch.rim(outlined, look.hurt ? HURT_RIM : INK, 255, 1);
    outlined.data.forEach((value, at) => (sketch.data[at + 3 - (at % 4)] ?? 0) > 0 || (sketch.data[at] = value));
    return { picture: sketch, danger };
  });
}

function paint(sketch: Sketch, behavior: SpeciesDef["behavior"], look: StrandedLook, t: number, w: number, h: number): void {
  const [light, dark] = SKIN[behavior];
  const wave = Math.sin(t * 2 * Math.PI);
  const middle = sketch.width / 2 - 0.5;
  const top = look.clinging ? 0 : MARGIN;
  const isUp = look.phase === "announce";
  const isFlat = look.phase === "open" || look.phase === "down";
  const center = top + h / 2 + (isUp ? -2 * t : isFlat ? 1 : 0);
  /** Salz sitzt oben, Nässe glänzt, Risse laufen quer. */
  const skinAt = (x: number, y: number): Color => {
    if (look.hurt) return HURT;
    const isUpper = look.phase === "down" ? y > center : y < center + 1;
    const grain = (x * 7 + y * 13 + x * y) % 5;
    if (look.crust === "cracked" && isUpper && (x + ((y * 3) % 5)) % 6 === 0) return INK;
    if ((look.crust === "whole" || look.crust === "cracked") && isUpper) return SALT[grain % 3] ?? light;
    if (look.crust === "fading" && isUpper && grain < 2) return SALT[1] ?? light;
    if (look.wet && isUpper && grain === 0) return [196, 240, 226];
    return isUpper ? light : dark;
  };
  if (behavior === "scuttle") {
    const step = look.moving ? wave * 2 : 0;
    const side = look.phase === "down" ? -1 : 1;
    const ground = side > 0 ? top + h - 1 : top + 1;
    for (const leg of [-9, -5, 5, 9]) sketch.line(middle + leg * 0.7, center + side * 2, middle + leg + (leg % 2 === 0 ? step : -step), ground, dark);
    const reach = look.phase === "attack" ? 6 : isUp ? -2 : 1;
    const lift = isUp ? -6 : look.phase === "attack" ? -1 : 0;
    for (const [x, y] of [[w / 2 - 3 + reach, lift], [w / 2 - 6 + reach / 2, lift - 2]] as const) sketch.oval(middle + x, center + y, 3, 2.4, () => (look.hurt ? HURT : light));
    sketch.oval(middle - 1, center, w / 2 - 4, h / 2 - 2, skinAt);
    eye(sketch, middle + 5, center - 4 * side);
    eye(sketch, middle + 1, center - 4 * side);
    return;
  }
  if (behavior === "cling") {
    const swell = isUp ? 1 + t * 2 : look.phase === "attack" ? -1 : wave * 0.6;
    for (let arm = 0; arm < 5; arm++) {
      const angle = (arm / 5) * 2 * Math.PI - Math.PI / 2;
      for (let d = 0; d < 7; d += 0.5) sketch.oval(middle + Math.cos(angle) * d, center + Math.sin(angle) * d * 0.65, 2.2 - d * 0.2, 2 - d * 0.18, skinAt);
    }
    sketch.oval(middle, center, 4 + swell, 3.4 + swell * 0.7, skinAt);
    eye(sketch, middle + 2, center - 1);
    return;
  }
  const spines = isUp ? 5 + t * 2 : isFlat ? 2 : 3;
  const turn = look.phase === "attack" ? t * 2 * Math.PI : 0.2 * wave;
  for (let i = 0; i < 12; i++) {
    const angle = turn + (i / 12) * 2 * Math.PI;
    const radius = w / 2 - 3;
    sketch.line(middle, center, middle + Math.cos(angle) * (radius + spines), center + Math.sin(angle) * (radius + spines), dark);
  }
  sketch.oval(middle, center, w / 2 - 2, h / 2 - (isFlat ? 3 : 2), skinAt);
  if (isFlat) sketch.oval(middle, center - 1, 4, 3, () => [214, 160, 150]);
  else eye(sketch, middle + Math.cos(turn) * 4, center + Math.sin(turn) * 4 - 1);
}

function eye(sketch: Sketch, x: number, y: number): void {
  sketch.set(x, y, [240, 236, 220]);
  sketch.set(x + 1, y, INK);
}

/** Alle Bilder eines Zustands. */
export interface StrandedImages {
  readonly frames: readonly PixelImage[];
  /** Leer: Hier droht gerade nichts. */
  readonly danger: readonly PixelImage[];
}

export function drawStranded(art: Pick<ArtProvider, "drawStranded" | "drawDanger">, def: SpeciesDef, look: StrandedLook): StrandedImages {
  const frames = art.drawStranded?.(def, look) ?? [];
  if (frames.length > 0) return { frames, danger: art.drawDanger?.(def, look) ?? [] };
  const outlines = drawOutline(def, look);
  return { frames: outlines.map(({ picture }) => picture), danger: outlines.flatMap(({ danger }) => danger ?? []) };
}
