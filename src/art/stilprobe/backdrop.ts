/** Alles hinter dem Riff. Koordinaten gelten im Bild, im Spiel bewegen sich diese Ebenen langsamer als die Welt. */
import { FOG, LIGHT, SKY, SUN, WATER } from "./palette";
import { type Canvas, clamp, clouds, hash, mix, noise, pick, smooth } from "./pixels";
import type { Relief } from "./relief";

/** `seaLevel`: wo das Meer in der Ferne steht. `end`: bis dahin wird gemalt, im Spiel ein Stück weiter, weil die Kamera wandert. */
interface Horizon {
  readonly seaLevel: number;
  readonly end?: number;
  /** Im Spiel ist die Sonne eine eigene Ebene, damit sie mit dem Meer sinken kann. */
  readonly hasSun?: boolean;
}

/** Felsnadel in der Ferne. Über Wasser verschwindet sie im Nebel, darunter im Blau. */
export interface Needle {
  readonly x: number;
  readonly top: number;
  readonly width: number;
  /** 0 ganz nah, 1 kaum noch zu sehen. */
  readonly distance: number;
}

export const NEEDLES: readonly Needle[] = [
  { x: 262, top: 62, width: 26, distance: 0.86 },
  { x: 22, top: 74, width: 20, distance: 0.84 },
  { x: 196, top: 46, width: 22, distance: 0.72 },
  { x: 232, top: 84, width: 40, distance: 0.7 },
  { x: 60, top: 26, width: 30, distance: 0.5 },
  { x: 92, top: 78, width: 34, distance: 0.46 },
  { x: 8, top: 96, width: 60, distance: 0.42 },
];

export const SUN_AT = { x: 148, y: 78, radius: 15 };

export function halfWidth({ width, top }: Needle, y: number, side: number): number {
  const down = Math.max(0, y - top);
  const steps = noise(Math.floor(down / 11), side * 7 + top, 31) * 5 + noise(y / 5, side * 13 + top, 32) * 3;
  const shoulder = side ? 0.2 : 0.27;
  return clamp(down / 9) ** 0.5 * width * shoulder + down * 0.06 + down * down * 0.0003 + steps - 2;
}

export function paintSky(canvas: Canvas, { seaLevel, end = seaLevel, hasSun = true }: Horizon): void {
  canvas.each((x, y) => {
    if (y >= end) return;
    const toSun = Math.hypot((x - SUN_AT.x) / 1.7, y - SUN_AT.y);
    const banks = clouds(x / 95, y / 15, 11) - 0.5;
    const level = 0.06 + 0.6 * clamp(y / seaLevel) ** 1.1 + 0.46 * Math.exp(-toSun / 62) + banks * 0.34 - 0.14 * smooth(300, 600, x);
    canvas.set(x, y, pick(SKY, level, x, y, 0.2));
    if (hasSun && Math.hypot(x - SUN_AT.x, y - SUN_AT.y) < SUN_AT.radius) canvas.set(x, y, SUN);
  });
}

export function paintNeedles(canvas: Canvas, { seaLevel, end = seaLevel }: Horizon, needles: readonly Needle[] = NEEDLES): void {
  for (const needle of needles) {
    const { x: center, top, distance } = needle;
    for (let y = top; y < canvas.top + canvas.height; y++) {
      const isAbove = y < end;
      const [left, right] = [halfWidth(needle, y, 0), halfWidth(needle, y, 1)];
      for (let x = Math.round(center - left); x <= center + right; x++) {
        if (isAbove) {
          const facing = ((x - center) / (left + right + 1)) * (center < SUN_AT.x ? 1 : -1);
          const lit = facing > 0.24 ? 0.4 : facing > -0.12 ? 0.05 : -0.3;
          // Gegen eine ruhige Farbe je Zeile, sonst scheinen die Wolken durch den Stein.
          const back = pick(SKY, 0.14 + 0.72 * clamp(y / seaLevel), x, y, 0.3);
          const veil = distance * 0.8 + 0.42 * smooth(top, seaLevel, y) * (1 - distance);
          const stone = mix(0x3d606b, 0x8fa396, clamp(0.38 + lit + (hash(x >> 2, y >> 2, 8) - 0.5) * 0.22));
          canvas.wash(x, y, mix(stone, back, veil), 1);
          // Alte Wasserlinien: Das Meer hat hier schon gestanden.
          if ((y === seaLevel - 9 || y === seaLevel - 22) && hash(x, y, 4) > 0.25) canvas.wash(x, y, 0xe8ead4, 0.75 * (1 - distance));
        } else {
          const fade = 0.95 * (1 - distance) * smooth(seaLevel, seaLevel + 6, y) * (1 - smooth(seaLevel + 20, seaLevel + 215, y) * 0.75);
          const isSunny = center < SUN_AT.x ? x > center + right - 2 : x < center - left + 2;
          canvas.wash(x, y, WATER[isSunny ? 5 : 2] ?? 0, isSunny ? fade * 0.7 : fade);
        }
      }
    }
  }
}

export function paintFog(canvas: Canvas, { seaLevel, end = seaLevel }: Horizon): void {
  canvas.each((x, y) => {
    if (y >= end) return;
    const low = smooth(seaLevel - 62, seaLevel - 2, y);
    const wisps = smooth(0.42, 0.78, clouds(x / 78 + 3, y / 9, 21));
    canvas.wash(x, y, FOG, low * 0.4 + wisps * (0.12 + low * 0.5));
  });
}

const GULLS = [[104, 34, 1], [118, 29, 0], [127, 38, 1], [286, 24, 0]] as const;

export function paintGulls(canvas: Canvas): void {
  for (const [x, y, up] of GULLS) {
    const rows = up ? ["i...i", ".i.i.", "..i.."] : [".i.i.", "i.i.i"];
    canvas.sprite(x, y, rows, { i: 0x3d5a63 });
  }
}

/** Das offene Meer: Farbe nach Tiefe. */
export function paintSea(canvas: Canvas, relief: Relief): void {
  const { seaLevel } = relief;
  canvas.each((x, y) => {
    if (y < seaLevel) return;
    const down = (y - seaLevel) / (canvas.height - seaLevel);
    const light = relief.lightAt(x, y);
    const swell = (clouds(x / 120, y / 34, 41) - 0.5) * 0.14;
    canvas.set(x, y, pick(WATER, 0.05 + light * (0.86 - 0.5 * down ** 0.75) + swell * light, x, y, 0.45));
  });
}

/** Riffkämme weit hinten, je ferner, desto näher an der Wasserfarbe. */
export function paintFarReef(canvas: Canvas, relief: Relief): void {
  const { seaLevel } = relief;
  for (const [layer, base, height, amount] of [[0, 246, 74, 0.26], [1, 262, 62, 0.42]] as const) {
    for (let x = 0; x < canvas.width; x++) {
      const ridge = noise(x / 46, layer * 9, 51) * 0.6 + noise(x / 15, layer * 9, 52) * 0.28 + noise(x / 4, layer, 53) * 0.12;
      const top = Math.round(base - ridge * height);
      for (let y = Math.max(top, seaLevel + 8); y < canvas.height; y++) {
        const rim = y - top < 2 ? -0.16 : 0;
        canvas.wash(x, y, WATER[1] ?? 0, (amount + rim) * smooth(0, 0.35, relief.lightAt(x, y)));
      }
    }
  }
}

export function paintShafts(canvas: Canvas, relief: Relief): void {
  const { seaLevel } = relief;
  canvas.each((x, y) => {
    const down = y - seaLevel;
    if (down < 0 || relief.isSolid(x, y)) return;
    const across = x - down * 0.5;
    const wide = smooth(0.5, 0.8, noise(across / 21, 0, 61)) * 0.75;
    const narrow = smooth(0.55, 0.85, noise(across / 7, 3, 62)) * 0.35;
    // Eine Bahn trifft die Figur.
    const beams = wide + narrow + 0.6 * Math.exp(-(((across - 301) / 9) ** 2));
    const fade = Math.exp(-down / 120) * smooth(0, 14, down);
    canvas.wash(x, y, mix(LIGHT, WATER[7] ?? 0, smooth(30, 150, down)), beams * fade * 0.5 * relief.sunAt(x, y), 8);
  });
}
