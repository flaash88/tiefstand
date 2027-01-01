import { TILE_SIZE, type Vec2 } from "../../contracts";
import { AMBER, FOAM, FOG, GLOW, INK, LIGHT, SUN, WATER } from "./palette";
import { SUN_AT } from "./backdrop";
import { type Canvas, clouds, hash, mix, noise, smooth } from "./pixels";
import type { Relief } from "./relief";

/** Umriss einer Figur aus runden Strichen. Danach bekommt er eine Lichtkante. */
/** Stoff im Licht, im Halblicht und im Schatten. */
export interface Fabric {
  readonly light: number;
  readonly main: number;
  readonly dark: number;
}

export class Silhouette {
  /** Was gefüllt ist und womit. Ohne Stoff ist es die dunkle Gestalt selbst. */
  private readonly filled = new Map<number, Fabric | undefined>();

  limb(from: Vec2, to: Vec2, start: number, end: number, fabric?: Fabric): void {
    const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) * 2) + 1;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const [cx, cy, radius] = [from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t, start + (end - start) * t];
      for (let y = Math.floor(cy - radius); y <= cy + radius; y++) {
        for (let x = Math.floor(cx - radius); x <= cx + radius; x++) if (Math.hypot(x - cx, y - cy) <= radius) this.filled.set(this.key(x, y), fabric);
      }
    }
  }

  private readonly key = (x: number, y: number) => (y + 512) * 4096 + x + 512;

  /** Von Hand gezeichneter Umriss: Jedes `i` ist gefüllt. */
  stamp(left: number, top: number, rows: readonly string[], fabric?: Fabric): void {
    for (const [y, row] of rows.entries()) for (const [x, sign] of [...row].entries()) if (sign === "i") this.filled.set(this.key(left + x, top + y), fabric);
  }

  /** Der äußerste Punkt links und rechts in jeder Zeile. Beine sind zu schmal für Kanten auf beiden Seiten, sie bekommen nur diese. */
  private outline(): ReadonlyMap<number, { readonly left: number; readonly right: number }> {
    const outer = new Map<number, { left: number; right: number }>();
    for (const key of this.filled.keys()) {
      const [x, y] = [key % 4096, Math.floor(key / 4096)];
      const span = outer.get(y) ?? { left: x, right: x };
      outer.set(y, { left: Math.min(span.left, x), right: Math.max(span.right, x) });
    }
    return outer;
  }

  /** `light` liegt auf jeder Kante zum Licht, `bounce` schwach auf der Seite im Schatten. So geht die Figur nirgends verloren. */
  drawLit(canvas: Canvas, body: number, light: number, bounce: number, hip: number): void {
    const outer = this.outline();
    for (const key of this.filled.keys()) {
      const x = (key % 4096) - 512;
      const y = Math.floor(key / 4096) - 512;
      const isFree = (dx: number, dy: number) => !this.filled.has(this.key(x + dx, y + dy));
      const span = outer.get(y + 512);
      if (y >= hip) {
        canvas.set(x, y, x + 512 === span?.left ? light : x + 512 === span?.right ? bounce : body);
        continue;
      }
      canvas.set(x, y, isFree(-1, 0) || (isFree(0, -1) && !isFree(1, 0)) ? light : isFree(1, 0) ? bounce : body);
    }
  }

  /** Nur ein Hauch der Gestalt, um `shift` versetzt. */
  drawGhost(canvas: Canvas, color: number, amount: number, shift: number): void {
    for (const key of this.filled.keys()) canvas.wash((key % 4096) - 512 + shift, Math.floor(key / 4096) - 512, color, amount, 8);
  }

  /** Licht von oben, nur auf den Kanten, die dorthin zeigen. */
  draw(canvas: Canvas, body: number, edge: number): void {
    for (const key of this.filled.keys()) {
      const x = (key % 4096) - 512;
      const y = Math.floor(key / 4096) - 512;
      const isFree = (dx: number, dy: number) => !this.filled.has(this.key(x + dx, y + dy));
      canvas.set(x, y, isFree(0, -1) ? edge : isFree(-1, 0) && isFree(-1, -1) ? mix(body, edge, 0.4) : body);
    }
  }

  /**
   * Ein feiner Umriss ohne Lücke, einen Bildpunkt breit: oben voll im Licht, an den Seiten fast, unten vom Boden
   * zurückgeworfen. Nachts färbt ihn der Schleier davor, bei der Laterne bleibt er warm. Wo ein Glied so dünn ist, dass
   * nur noch Kante übrig wäre, bleibt innen ein dunkler Kern, der es vor hellem Himmel trägt.
   */
  drawRimmed(canvas: Canvas, body: number, edge: number): void {
    const outer = this.outline();
    for (const [key, fabric] of this.filled) {
      const x = (key % 4096) - 512;
      const y = Math.floor(key / 4096) - 512;
      const isFree = (dx: number, dy: number) => !this.filled.has(this.key(x + dx, y + dy));
      const span = outer.get(y + 512);
      const isOuter = x + 512 === span?.left || x + 512 === span?.right;
      const isSide = isFree(-1, 0) || isFree(1, 0);
      const isThin = isFree(-1, 0) && isFree(1, 0);
      const light = isFree(0, -1) ? 1 : isSide ? (isOuter || isThin ? 0.94 : 0.45) : isFree(0, 1) ? 0.88 : 0;
      // Stoff bekommt innen noch eine helle und eine dunkle Seite. Für mehr ist er zu klein.
      const color = fabric ? (light > 0 || isFree(-2, 0) ? fabric.light : isFree(2, 0) ? fabric.dark : fabric.main) : body;
      // Er ist selbst heller als die Gestalt, darum genügt an den Seiten weniger Licht, und man sieht mehr von seiner Farbe.
      canvas.set(x, y, mix(color, edge, fabric && light < 1 ? light * 0.72 : light));
    }
  }
}

/** Die eigene Figur beim Abtauchen. `feet` wie im Spiel: mittig auf der Unterkante. */
export function paintDiver(canvas: Canvas, feet: Vec2): void {
  const at = (x: number, y: number): Vec2 => ({ x: feet.x + x, y: feet.y - 14 + y });
  const figure = new Silhouette();
  figure.limb(at(6, -4), at(14, -8), 2.4, 1.7);
  figure.limb(at(14, -8), at(21, -7), 1.6, 1.1);
  figure.limb(at(21, -7), at(27, -10), 1.3, 0.8);
  figure.limb(at(6, -2), at(14, 0), 2.4, 1.7);
  figure.limb(at(14, 0), at(20, 5), 1.6, 1.1);
  figure.limb(at(20, 5), at(26, 6), 1.3, 0.8);
  figure.limb(at(-5, 2), at(6, -3), 3.7, 3);
  figure.limb(at(-3, -2), at(4, -6), 2, 1.8);
  figure.limb(at(-6, 4), at(-13, 11), 1.6, 1.1);
  figure.limb(at(-13, 11), at(-18, 10), 1.1, 0.9);
  figure.limb(at(-11, 3), at(-11.5, 3.5), 3.7, 3.7);

  // Der Schal ist der Farbfleck, an dem man sich selbst immer findet.
  const scarf: Vec2[] = [];
  for (let i = 0; i < 32; i++) scarf.push(at(-7 + i * 0.8, -3 - i * 0.42 + Math.sin(i / 4.6 + 0.4) * (1 + i * 0.11)));
  figure.draw(canvas, INK, 0x7fc4b4);
  for (const [i, { x, y }] of scarf.entries()) {
    const width = i > 29 ? 2 + (i % 2) * 2 : 3 + (i > 12 ? 1 : 0);
    for (let w = 0; w < width; w++) canvas.set(x, y + w, w === 0 ? GLOW : w === width - 1 ? 0xc9722f : AMBER);
  }
  canvas.line(feet.x - 8, feet.y - 17, feet.x - 6, feet.y - 9, AMBER, 2);
  canvas.sprite(feet.x - 16, feet.y - 12, ["iiii", "ighi", "iggi", "iiii"], { g: 0x82c9b5, h: 0xe8fbe4, i: 0x16303a });
}

const STANDING = [
  ".....iiii.....",
  "...iiiiiii....",
  "..iiiiiiiii...",
  "..iiiiiiiii...",
  "..iiiiiiiii...",
  "..iiiiiiiii...",
  "...iiiiiii....",
  "....iiiii.....",
  "....iiiii.....",
  "...iiiiiii....",
  "..iiiiiiiii...",
  "..iiiiiiiiii..",
  "..iiiiiiiiiii.",
  "..iiiiiiiiiii.",
  "..iiiiiii.iii.",
  "..iiiiiii..iii",
  "...iiiiii..iii",
  "...iiiiii..iii",
  "...iiiiiii.ii.",
  "..iiiiiiii....",
  "..iiiiiiiii...",
  ".iiiii.iiii...",
  ".iiii..iiii...",
  ".iiii...iiii..",
  ".iiii...iiii..",
  "..iii...iiii..",
  "..iii....iii..",
  "iiiii..iiiii..",
];

/** Die eigene Figur im Stehen, Blick nach links über das trockene Riff. Maske auf der Stirn, der Schal weht mit dem Wind. */
export function paintWalker(canvas: Canvas, feet: Vec2): void {
  const [left, top] = [feet.x - 6, feet.y - STANDING.length];
  const figure = new Silhouette();
  figure.stamp(left, top, STANDING);
  figure.drawLit(canvas, INK, 0xfbe9c0, 0x55666c, top + 19);

  for (let i = 0; i < 26; i++) {
    const x = Math.round(feet.x + 1 + i * 0.9);
    const y = Math.round(feet.y - 21 - i * 0.12 + Math.sin(i / 3.6) * (1.2 + i * 0.1));
    const width = i > 23 ? 2 + (i % 2) * 2 : 3 + (i > 7 ? 1 : 0);
    for (let w = 0; w < width; w++) canvas.set(x, y + w, w === 0 ? GLOW : w === width - 1 ? 0xc9722f : AMBER);
  }
  canvas.sprite(left + 2, top + 7, [".hhhhhh.", "aaaaaaaa", "aaaaaaar", ".rrrrrr."], { h: GLOW, a: AMBER, r: 0xc9722f });
  canvas.sprite(left + 1, top + 1, ["..ss.", ".ghss", ".ggs."], { g: 0x82c9b5, h: 0xe8fbe4, s: 0x2f4c55 });
}

export function paintBubbles(canvas: Canvas, mouth: Vec2, seaLevel: number): void {
  let y = mouth.y - 6;
  for (let i = 0; y > seaLevel + 4; i++) {
    const x = mouth.x + Math.sin(i * 1.7) * (2 + i * 0.35) + i * 0.4;
    if (i % 3 === 0) canvas.sprite(x - 2, y - 2, [".ll.", "l..m", "l..m", ".mm."], { l: FOAM, m: 0x82c9b5 });
    else canvas.set(x, y, FOAM);
    y -= 3 + hash(i, 0, 301) * 6;
  }
}

/** Ein Schwarm, der als Ganzes eine Kurve schwimmt. */
export function paintFish(canvas: Canvas, relief: Relief): void {
  const taken: Vec2[] = [];
  for (let i = 0; i < 60; i++) {
    const along = hash(i, 0, 311);
    const spread = (hash(i, 1, 311) - 0.5) * 26 * (1.15 - Math.abs(along - 0.45));
    const x = 104 + along * 92 + spread * 0.3;
    const y = 206 - Math.sin(along * 2.6) * 26 + spread;
    if (relief.isSolid(x, y) || taken.some((other) => Math.abs(other.x - x) < 9 && Math.abs(other.y - y) < 5)) continue;
    taken.push({ x, y });
    const isNear = i % 4 === 0;
    const body = isNear ? 0xd6ecd0 : 0x82c9b5;
    // Links schwimmt der Schwarm abwärts, rechts aufwärts.
    const isRising = Math.cos(along * 2.6) < 0;
    const near = isRising ? ["..bbb...", "bbbbbb.b", "..dddbb.", ".......b"] : [".......b", "..bbbbb.", "bbbbbb.b", ".ddd...."];
    const far = isRising ? [".bb..", "bbbbb", ".dd.b"] : [".bb.b", "bbbb.", ".dd.b"];
    canvas.sprite(x, y, isNear ? near : far, { b: body, d: 0x28767b });
  }
}

export function paintPlankton(canvas: Canvas, relief: Relief): void {
  for (let i = 0; i < 420; i++) {
    const x = Math.floor(hash(i, 1, 321) * canvas.width);
    const y = Math.floor(relief.seaLevel + 6 + hash(i, 2, 321) * (canvas.height - relief.seaLevel));
    if (relief.isSolid(x, y)) continue;
    const light = relief.lightAt(x, y);
    if (light < 0.22) {
      // Im Dunkeln leuchtet das Meer selbst.
      canvas.set(x, y, [0x2f8f86, 0x46b3a2, 0x6fe0c4][i % 3] ?? 0);
      if (i % 5 > 0) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) canvas.wash(x + dx, y + dy, 0x3b918f, 0.5);
    } else canvas.wash(x, y, LIGHT, 0.25 + hash(i, 3, 321) * 0.5);
  }
}

/** Die Grenze zwischen beiden Welten. */
export function paintSurface(canvas: Canvas, relief: Relief): void {
  const { seaLevel, frame } = relief;
  for (let x = 0; x < canvas.width; x++) {
    const wx = x + frame.left;
    const wave = Math.round(Math.sin(wx / 11) * 0.7 + (noise(wx / 17, 0, 331) - 0.5) * 2.4);
    const y = seaLevel + wave;
    if (relief.isSolid(x, seaLevel) && relief.isSolid(x, seaLevel - 3)) continue;
    for (let above = Math.min(y, seaLevel); above < seaLevel; above++) canvas.set(x, above, WATER[7] ?? 0);
    for (let below = seaLevel; below < y; below++) canvas.set(x, below, mix(FOG, WATER[8] ?? 0, 0.4));
    canvas.set(x, y, hash(wx >> 2, 0, 332) > 0.16 ? FOAM : (WATER[8] ?? 0));
    canvas.set(x, y + 1, WATER[8] ?? 0);
    for (let down = 2; down < 15; down++) {
      const streak = noise(wx / (7 + down), down * 0.9, 333);
      if (streak > 0.5 + down * 0.022) canvas.wash(x, y + down, down < 5 ? 0xd2efd2 : (WATER[8] ?? 0), 0.75 - down * 0.04);
    }
    // Unter der Sonne glitzert es, nach unten immer seltener.
    const under = Math.exp(-(((x - SUN_AT.x) / 26) ** 2));
    for (let down = 1; down < 16; down += 2) if (noise(wx / 5, down * 7.3, 335) < under * (0.56 - down * 0.022)) canvas.wash(x, y + down, SUN, 0.85 - down * 0.04);
    const nearRock = [1, 2, 3, 4, 5].findIndex((d) => relief.isSolid(x + d, y) || relief.isSolid(x - d, y));
    if (nearRock >= 0) for (let up = 0; up < 4 - nearRock * 0.6; up++) if (hash(wx, up, 334) > 0.35) canvas.set(x, y - up, FOAM);
  }
}

/** Nebelfetzen vor allem anderen, knapp über dem Wasser. */
export function paintMist(canvas: Canvas, relief: Relief): void {
  const { seaLevel } = relief;
  canvas.each((x, y) => {
    if (y >= seaLevel - 1 || y < seaLevel - 44) return;
    const height = 1 - Math.abs(y - (seaLevel - 13)) / 31;
    const density = smooth(0.46, 0.8, clouds(x / 88 + 9, y / 10, 341)) * smooth(0, 0.6, height);
    if (relief.isSolid(x, y)) return;
    canvas.wash(x, y, FOG, density * 0.72 * (1 - smooth(300, 470, x) * 0.55));
  });
}

export const feetAt = (column: number, row: number, frame: Relief["frame"]): Vec2 => ({
  x: Math.round(column * TILE_SIZE - frame.left),
  y: Math.round(row * TILE_SIZE - frame.top),
});
