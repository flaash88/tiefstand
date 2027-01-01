import type { Vec2 } from "../../contracts";
import { INK } from "../stilprobe/palette";
import { type Canvas, type Color, mix } from "../stilprobe/pixels";

/** Ein Bildpunkt auf einem Körperteil. */
export interface Spot {
  readonly x: number;
  readonly y: number;
  /** Wie viel Licht er fängt, 0 bis 1. */
  readonly level: number;
  /** Wo er auf dem Teil liegt, längs und quer. Daran hängt das Muster, darum wandert es mit, wenn sich das Teil dreht. */
  readonly along: number;
  readonly across: number;
}

/** Das Licht kommt von links oben und ein wenig von vorn, wie in der Welt. */
const LIGHT = { x: -0.42, y: -0.76, z: 0.5 };

/**
 * Ein Körperteil aus Kugeln und Walzen. Es bekommt sein Licht aus der Form statt aus einer gemalten Vorlage, darum stimmt es in
 * jeder Haltung.
 */
export class Body {
  private readonly spots = new Map<number, Spot & { readonly z: number }>();

  private readonly key = (x: number, y: number) => (y + 512) * 4096 + x + 512;
  private readonly isCovered = (x: number, y: number, height: number) => (this.spots.get(this.key(x, y))?.z ?? -1) >= height;

  private add(x: number, y: number, normalX: number, normalY: number, z: number, height: number, along: number, across: number): void {
    const level = 0.42 + 0.58 * (normalX * LIGHT.x + normalY * LIGHT.y + z * LIGHT.z);
    this.spots.set(this.key(x, y), { x, y, z: height, level: Math.max(0, Math.min(1, level)), along, across });
  }

  /** Walze von einem Punkt zum anderen, die sich verjüngt. `offset`: Hier beginnt das Muster, für Teile aus mehreren Stücken. */
  limb(from: Vec2, to: Vec2, start: number, end: number, offset = 0): this {
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    const steps = Math.ceil(length * 2) + 1;
    const [dx, dy] = length > 0 ? [(to.x - from.x) / length, (to.y - from.y) / length] : [1, 0];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const [cx, cy, radius] = [from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t, start + (end - start) * t];
      for (let y = Math.floor(cy - radius); y <= cy + radius; y++) {
        for (let x = Math.floor(cx - radius); x <= cx + radius; x++) {
          const [ox, oy] = [x - cx, y - cy];
          const square = radius * radius - ox * ox - oy * oy;
          if (square < 0) continue;
          const z = Math.sqrt(square);
          if (!this.isCovered(x, y, z)) this.add(x, y, ox / radius, oy / radius, z / radius, z, offset + t * length + ox * dx + oy * dy, ox * -dy + oy * dx);
        }
      }
    }
    return this;
  }

  /** Wie `limb`, für dicke Glieder: Ein Durchgang je Bildpunkt statt je Stützstelle, das ist bei Großen ein Vielfaches schneller. */
  bone(from: Vec2, to: Vec2, start: number, end: number, offset = 0): this {
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    const [dx, dy] = length > 0 ? [(to.x - from.x) / length, (to.y - from.y) / length] : [1, 0];
    const [left, right] = [Math.min(from.x - start, to.x - end), Math.max(from.x + start, to.x + end)];
    const [top, bottom] = [Math.min(from.y - start, to.y - end), Math.max(from.y + start, to.y + end)];
    for (let y = Math.floor(top); y <= bottom; y++) {
      for (let x = Math.floor(left); x <= right; x++) {
        const [px, py] = [x - from.x, y - from.y];
        const along = px * dx + py * dy;
        const t = length > 0 ? Math.max(0, Math.min(1, along / length)) : 0;
        const radius = start + (end - start) * t;
        const [ox, oy] = [px - dx * t * length, py - dy * t * length];
        const square = radius * radius - ox * ox - oy * oy;
        if (square < 0) continue;
        const z = Math.sqrt(square);
        if (!this.isCovered(x, y, z)) this.add(x, y, ox / radius, oy / radius, z / radius, z, offset + along, py * dx - px * dy);
      }
    }
    return this;
  }

  /** Gewölbte Schale. Unter `flat` ist sie abgeschnitten: Ein Panzer hat einen Bauch. */
  dome(center: Vec2, width: number, height: number, angle: number, flat = height): this {
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const reach = Math.max(width, height) + 1;
    for (let y = Math.floor(center.y - reach); y <= center.y + reach; y++) {
      for (let x = Math.floor(center.x - reach); x <= center.x + reach; x++) {
        const [ox, oy] = [x - center.x, y - center.y];
        const [along, across] = [ox * cos + oy * sin, oy * cos - ox * sin];
        const [u, v] = [along / width, across / height];
        const square = u * u + v * v;
        if (square > 1 || across > flat) continue;
        const z = Math.sqrt(1 - square);
        if (!this.isCovered(x, y, z * height)) this.add(x, y, u * cos - v * sin, u * sin + v * cos, z, z * height, along, across);
      }
    }
    return this;
  }

  /** Nimmt ein Stück heraus. Der Umriss des Tiers läuft danach um die Lücke herum. */
  without(isGone: (spot: Spot) => boolean): this {
    for (const [key, spot] of this.spots) if (isGone(spot)) this.spots.delete(key);
    return this;
  }

  /** Malt es und trennt es unten von dem, was dahinter liegt. Ohne diese Kante verschwimmen Teile derselben Farbe. */
  paint(canvas: Canvas, colorOf: (spot: Spot) => Color, seam = 0.7): void {
    for (const spot of this.spots.values()) {
      const isOpen = (dx: number, dy: number) => !this.spots.has(this.key(spot.x + dx, spot.y + dy));
      const shade = isOpen(0, 1) ? seam : isOpen(1, 0) ? seam * 0.6 : 0;
      canvas.set(spot.x, spot.y, mix(colorOf(spot), INK, shade));
    }
  }
}
