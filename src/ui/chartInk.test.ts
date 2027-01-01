import { describe, expect, it } from "vitest";
import { loadContent } from "../engine/content";
import { inkBlock, INK_BLOCK } from "./chartInk";

const { tiles } = loadContent();
const SCALE = 6;

/** Rechts vom Papier und darunter ist alles offen. `?` hat niemand gesehen, `o` ist ungesehen und offen, `X` ungesehen und Fels, `~` ein Restsee. */
function inked(rows: readonly string[], surfaceY = 99, column = 0, row = 0) {
  const at = (x: number, y: number) => rows[y]?.[x] ?? "?";
  const world = {
    tileAt: (x: number, y: number) => ({ "#": "rock", X: "rock", H: "ladder", "=": "harbor-deck" })[at(x, y)] ?? null,
    isSolid: (x: number, y: number) => "#X=".includes(at(x, y)),
    isWet: (x: number, y: number) => at(x, y) === "~" || (y >= surfaceY && !"#X=".includes(at(x, y))),
    isSeen: (x: number, y: number) => !"?oX".includes(at(x, y)),
  };
  const block = inkBlock({ world, tiles, surfaceY }, column, row, SCALE);
  /** Bildpunkte eines Felds. */
  const pixels = (x: number, y: number) =>
    Array.from({ length: SCALE * SCALE }, (_, i) => {
      const from = ((y * SCALE + Math.floor(i / SCALE)) * block.size + x * SCALE + (i % SCALE)) * 4;
      return [...block.data.subarray(from, from + 4)] as [number, number, number, number];
    });
  return { block, pixels };
}
const isInk = ([r, g, b, a]: readonly [number, number, number, number]) => a > 200 && r < 70 && g < 80 && b < 90;
const share = <T>(list: readonly T[], test: (entry: T) => boolean) => list.filter(test).length / list.length;

describe("Tinte der Karte", () => {
  it("lässt weiß, was niemand gesehen hat", () => {
    const { block } = inked(Array.from({ length: 16 }, () => "o".repeat(8) + "X".repeat(8)));
    expect(block.data.every((value) => value === 0)).toBe(true);
    expect(block.open.every((value) => value === 0)).toBe(true);
  });

  it("zeichnet eine Kante, wo Fels an gesehene Luft grenzt", () => {
    const { pixels } = inked([...Array.from({ length: 8 }, () => ".".repeat(16)), ...Array.from({ length: 8 }, () => "#".repeat(16))]);
    expect(share(pixels(8, 8), isInk)).toBeGreaterThan(0.1);
    expect(pixels(8, 4).every(([, , , a]) => a === 0)).toBe(true);
  });

  it("verrät eine Kammer hinter gesehenem Fels nicht", () => {
    // Dieselbe Wand, einmal mit Kammer dahinter, einmal ohne. Gesehen ist nur die vorderste Reihe Fels.
    const wall = (behind: string) => Array.from({ length: 16 }, () => `......##${behind.repeat(8)}`);
    expect([...inked(wall("o")).block.data]).toEqual([...inked(wall("X")).block.data]);
  });

  it("malt Wasser erst ab der Oberfläche", () => {
    const { pixels } = inked(Array.from({ length: 16 }, () => ".".repeat(16)), 8);
    expect(pixels(5, 6).every(([, , , a]) => a === 0)).toBe(true);
    expect(pixels(5, 10).every(([r, , b, a]) => a > 100 && b > r)).toBe(true);
  });

  describe("Restseen", () => {
    const isBlue = ([r, , b, a]: readonly [number, number, number, number]) => a > 100 && b > r;
    const LAKE = [...Array.from({ length: 4 }, () => ".".repeat(16)), "####......######", "####~~~~~~######", "####~~~~~~######", ...Array.from({ length: 9 }, () => "#".repeat(16))];

    it("bleiben blau, auch wenn das Meer längst tiefer steht", () => {
      const { pixels } = inked(LAKE, 12);
      for (const y of [5, 6]) expect(share(pixels(6, y), isBlue)).toBe(1);
      expect(pixels(6, 3).every(([, , , a]) => a === 0)).toBe(true);
    });

    it("sehen gleich aus, egal wie tief das Meer darunter steht", () => {
      expect([...inked(LAKE, 12).block.data]).toEqual([...inked(LAKE, 99).block.data]);
    });

    it("haben oben eine Wasserlinie, das Meer bekommt seine woanders", () => {
      const isLine = ([r, g, b, a]: readonly [number, number, number, number]) => a > 200 && r < 70 && g > 80 && b > 90;
      expect(share(inked(LAKE, 12).pixels(6, 5), isLine)).toBeGreaterThan(0.2);
      expect(share(inked(LAKE, 12).pixels(6, 6), isLine)).toBe(0);
      const sea = inked(Array.from({ length: 16 }, () => ".".repeat(16)), 7.4);
      for (const y of [7, 8, 9]) expect(share(sea.pixels(5, y), isLine)).toBe(0);
    });

    it("haben ihre Linie bis ans Ufer und über die Blockgrenze hinweg", () => {
      const rows = [".".repeat(32), ...Array.from({ length: 3 }, () => `##${".".repeat(28)}##`), ...Array.from({ length: 2 }, () => `##${"~".repeat(28)}##`), ...Array.from({ length: 10 }, () => "#".repeat(32))];
      const gaps = [0, 1].map((column) => {
        const { block } = inked(rows, 12, column);
        return Array.from({ length: block.size }, (_, i) => i).filter((i) => {
          // Rund um den Pegel, mit Platz für die Welle.
          const near = [-1, 0, 1, 2].map((dy) => (4 * SCALE + dy) * block.size + i);
          return near.every((at) => block.open[at] === 1) && !near.some((at) => block.data[at * 4] === 30 && block.data[at * 4 + 3] === 255);
        });
      });
      expect(gaps).toEqual([[], []]);
    });

    it("verraten nicht, ob über ihnen noch Luft ist, solange das niemand gesehen hat", () => {
      const under = (above: string) => inked([...Array.from({ length: 4 }, () => above.repeat(16)), ...Array.from({ length: 12 }, () => "~".repeat(16))], 99).block.data;
      expect([...under("o")]).toEqual([...under("X")]);
    });
  });

  it("zeichnet Leitern und Stege", () => {
    const { pixels } = inked(["................", "...====.........", ".....H..........", ".....H..........", "................"]);
    expect(share(pixels(5, 2), isInk)).toBeGreaterThan(0.3);
    expect(share(pixels(3, 1), isInk)).toBeGreaterThan(0.2);
    // Unter dem Steg ist Luft, keine Schraffur.
    expect(share(pixels(4, 3), ([, , , a]) => a > 0)).toBe(0);
  });

  it("setzt Nachbarblöcke nahtlos aneinander", () => {
    const rows = Array.from({ length: 32 }, (_, y) => (y < 16 ? ".".repeat(32) : "#".repeat(32)));
    const [upper, lower] = [inked(rows, 99, 0, 0).block, inked(rows, 99, 0, 1).block];
    const edge = upper.open.subarray((INK_BLOCK * SCALE - 1) * upper.size);
    expect(edge).toHaveLength(upper.size);
    // Die Kante liegt genau auf der Grenze. Sie darf in keinem der beiden Blöcke fehlen und nicht doppelt sein.
    const inkIn = (block: typeof upper, from: number, to: number) => {
      let count = 0;
      for (let at = from * block.size * 4; at < to * block.size * 4; at += 4) if (isInk([block.data[at] ?? 0, block.data[at + 1] ?? 0, block.data[at + 2] ?? 0, block.data[at + 3] ?? 0])) count++;
      return count / block.size;
    };
    const total = inkIn(upper, INK_BLOCK * SCALE - 6, INK_BLOCK * SCALE) + inkIn(lower, 0, 6);
    expect(total).toBeGreaterThan(0.9);
    expect(total).toBeLessThan(4);
  });
});
