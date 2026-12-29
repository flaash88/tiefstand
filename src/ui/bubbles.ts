import type { PixelImage, Vec2 } from "../contracts";
import { Canvas, hash, mix, type Color } from "../art/stilprobe/pixels";

/** Immer gleich viele, egal wie groß der Vorrat ist. Jede steht für ein Zehntel. */
export const BUBBLES = 10;
/** Seitenlänge des Bilds in Bildpunkten der Welt. Die Mitte liegt auf der Mitte der Figur. */
export const BUBBLES_SIZE = 128;
export const POP_SECONDS = 0.45;

/** Haut, Tang, Kupfer, Messing: Bessere Ausrüstung macht die Blasen größer und langsamer, nicht mehr. */
export type Shell = "skin" | "kelp" | "copper" | "brass";

interface Look {
  /** Ab so vielen Sekunden Luft aus Ausrüstung. */
  readonly from: number;
  readonly radius: number;
  /** Sekunden für einmal Auf und Ab. */
  readonly sway: number;
  readonly rim: Color;
  readonly glass: Color;
}

const SHELLS: Readonly<Record<Shell, Look>> = {
  skin: { from: 0, radius: 3.2, sway: 1.9, rim: 0xe9fbfb, glass: 0x7fd0d8 },
  kelp: { from: 1, radius: 3.7, sway: 2.6, rim: 0xaed58a, glass: 0x3f9a78 },
  copper: { from: 65, radius: 4.2, sway: 3.4, rim: 0xf0a878, glass: 0x5fa8a4 },
  brass: { from: 90, radius: 4.8, sway: 4.3, rim: 0xf2d98a, glass: 0x6fb4b8 },
};
const NAMES = Object.keys(SHELLS) as Shell[];
/** Rost statt der Hüllenfarbe, sobald die Luft knapp wird. */
const RUST: Look = { ...SHELLS.skin, rim: 0xffc2a6, glass: 0xd9502f };
const DARK = 0x08131b;
const SHINE = 0xffffff;

export const shellOf = (bonusSeconds: number): Shell => NAMES.findLast((name) => bonusSeconds >= SHELLS[name].from) ?? "skin";

/** So viel Platz braucht die Figur samt Flossen, dann beginnen die Blasen. */
const FIGURE = 23;
const GAP = 1.5;
/** Weiter reicht der Bogen nie herum, lieber rückt er nach außen. */
const LONGEST_ARC = 2.9;
/** Die erste Blase steht ein wenig vor dem Scheitel, die letzte unten hinter dem Rücken. */
const START = -0.16;

export interface BubblesView {
  /** Füllung jeder Blase von 0 bis 1, siehe `airView`. */
  readonly fills: readonly number[];
  readonly shell: Shell;
  /** Am Handy größer. */
  readonly scale: number;
  /** 1: Figur schaut nach rechts, der Bogen liegt links hinter ihr. -1 umgekehrt, dazwischen schwingt er hinüber. */
  readonly facing: number;
  readonly low: boolean;
  /** Herzschlag, siehe `pulseAt`. */
  readonly pulse: number;
  readonly seconds: number;
  /** Gerade zerplatzte Blasen und wie lange das her ist, in Sekunden. */
  readonly pops: readonly { readonly index: number; readonly age: number }[];
}

function arcOf({ shell, scale }: Pick<BubblesView, "shell" | "scale">) {
  const radius = SHELLS[shell].radius * scale;
  const pitch = 2 * radius + GAP * scale;
  return { radius, pitch, ring: Math.max(FIGURE + radius + GAP, ((BUBBLES - 1) * pitch) / LONGEST_ARC) };
}

/** So weit reicht der Bogen von der Mitte der Figur weg, samt Wippen und Saum. */
export function reachOf(view: Pick<BubblesView, "shell" | "scale">): number {
  const { radius, ring } = arcOf(view);
  return ring + radius + 2;
}

/** Mitte einer Blase, von der Mitte der Figur aus. */
export function bubbleAt(index: number, { shell, scale, facing }: Pick<BubblesView, "shell" | "scale" | "facing">): Vec2 {
  const { pitch, ring } = arcOf({ shell, scale });
  const angle = facing * (START + (index * pitch) / ring);
  return { x: -Math.sin(angle) * ring, y: -Math.cos(angle) * ring };
}

/** Der ganze Bogen als Pixelbild. Gleiche Ansicht, gleiche Pixel. */
export function drawBubbles(view: BubblesView): PixelImage {
  const { fills, shell, scale, low, pulse, seconds, pops } = view;
  const canvas = new Canvas(BUBBLES_SIZE, BUBBLES_SIZE, -BUBBLES_SIZE / 2, -BUBBLES_SIZE / 2);
  const { radius: size, sway } = SHELLS[shell];
  const look = low ? RUST : SHELLS[shell];
  const last = fills.findLastIndex((fill) => fill > 0);

  for (const [index, fill] of fills.entries()) {
    const { x, y } = bubbleAt(index, view);
    if (fill === 0) {
      // Was schon verbraucht ist, bleibt als Ahnung stehen. So sieht man auf einen Blick, wie viel fehlt.
      disc(x, y, 0.9 * scale, (px, py) => canvas.wash(px, py, look.rim, 0.6));
      continue;
    }
    const bob = Math.sin((seconds / sway + index * 0.23) * 2 * Math.PI) * 0.9;
    const beat = low ? 1 + 0.16 * pulse : 1;
    const radius = size * scale * beat * (index === last ? 0.45 + 0.55 * fill : 1);
    paintBubble(canvas, { x, y: y + bob }, radius, look, low ? "skin" : shell);
  }
  for (const { index, age } of pops) paintPop(canvas, bubbleAt(index, view), size * scale, age / POP_SECONDS, look, index);
  return canvas.toImage();
}

/** Eine einzelne Blase, zum Beispiel beim Laden. */
export function drawBubble(radius: number): PixelImage {
  const reach = Math.ceil(radius) + 1;
  const canvas = new Canvas(2 * reach + 1, 2 * reach + 1, -reach, -reach);
  paintBubble(canvas, { x: 0, y: 0 }, radius, SHELLS.skin, "skin");
  return canvas.toImage();
}

function disc(x: number, y: number, radius: number, paint: (x: number, y: number, distance: number) => void): void {
  const [cx, cy] = [Math.round(x), Math.round(y)];
  const reach = Math.ceil(radius);
  for (let dy = -reach; dy <= reach; dy++) {
    for (let dx = -reach; dx <= reach; dx++) {
      const distance = Math.hypot(dx, dy);
      if (distance <= radius) paint(cx + dx, cy + dy, distance);
    }
  }
}

function paintBubble(canvas: Canvas, { x, y }: Vec2, radius: number, { rim, glass }: Look, shell: Shell): void {
  const [cx, cy] = [Math.round(x), Math.round(y)];
  // Ein dunkler Saum hält sie auch vor hellem Fels und Schaum lesbar.
  disc(cx, cy, radius + 1, (px, py, distance) => distance > radius && canvas.wash(px, py, DARK, 0.6));
  disc(cx, cy, radius, (px, py, distance) => {
    const isRim = distance > radius - 0.9;
    const shade = (py - cy) / (2 * radius) + 0.25;
    if (isRim) canvas.set(px, py, mix(rim, DARK, Math.max(0, shade) * 0.55));
    else {
      canvas.set(px, py, 0x0e3946);
      canvas.wash(px, py, glass, 0.55 + shade * 0.5);
    }
  });
  const mark = Math.round(radius * 0.36);
  canvas.set(cx - mark, cy - mark, SHINE);
  if (radius > 3.4) canvas.set(cx - mark + 1, cy - mark, SHINE);
  const edge = Math.round(radius - 0.5);
  if (shell === "kelp") {
    // Ein Blättchen, mit dem die Tasche zugebunden ist.
    canvas.set(cx + 1, cy - edge - 1, 0x67b072);
    canvas.set(cx + 2, cy - edge - 2, 0xaed58a);
  }
  if (shell === "copper") for (const side of [-1, 1]) canvas.set(cx + side * edge, cy, 0x67332a);
  if (shell === "brass") {
    for (const side of [-1, 1]) {
      canvas.set(cx + side * edge, cy, 0x7a5541);
      canvas.set(cx, cy + side * edge, 0x7a5541);
    }
  }
}

/** Zerplatzt: Der Rand reißt auf, und ein paar Perlen steigen davon. */
function paintPop(canvas: Canvas, { x, y }: Vec2, radius: number, progress: number, { rim }: Look, seed: number): void {
  if (progress >= 1) return;
  const pieces = 7;
  for (let piece = 0; piece < pieces; piece++) {
    const angle = ((piece + hash(piece, seed, 5) * 0.6) / pieces) * 2 * Math.PI;
    const reach = radius + progress * 4;
    canvas.wash(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach, rim, 1 - progress);
  }
  for (let pearl = 0; pearl < 3; pearl++) {
    const rise = progress * (9 + 6 * hash(pearl, seed, 6));
    canvas.wash(x + (hash(pearl, seed, 7) - 0.5) * radius * 2, y - rise, rim, 1.1 - progress);
  }
}
