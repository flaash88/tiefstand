import { describe, expect, it } from "vitest";
import { STORAGE_COLORS, TILE_VARIANTS, type GameState, type PixelImage } from "../../contracts";
import { drawChest, type Lid } from "../chest";
import { drawItem, drawStation } from "../icons";
import { drawPiece, drawPieceTurn, isPiece } from "../pieces";
import { drawSelf, SELF_FRAMES, SELF_SIZE } from "../self";
import { createLids } from "./lids";

const TILES = ["limestone-wall", "wood-wall", "door", "door-top", "door-open", "door-open-top", "railing", "lantern", "waymark-right", "waymark-down", "waymark-left", "waymark-up"];
const text = ({ data }: PixelImage) => data.join();
const filled = ({ data }: PixelImage) => data.filter((value, i) => i % 4 === 3 && value === 255).length;
const lightness = ({ data }: PixelImage) => {
  let [sum, count] = [0, 0];
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] !== 255) continue;
    sum += 0.3 * (data[i] ?? 0) + 0.59 * (data[i + 1] ?? 0) + 0.11 * (data[i + 2] ?? 0);
    count++;
  }
  return sum / count;
};
const alphaAt = ({ width, data }: PixelImage, x: number, y: number) => data[(y * width + x) * 4 + 3];

describe("Bauteile", () => {
  it.each(TILES)("%s hat ein Bild in Kachelgröße, nass ein anderes, und ist immer gleich", (tile) => {
    expect(isPiece(tile)).toBe(true);
    const [dry, wet] = [drawPiece(tile, false), drawPiece(tile, true)];
    expect([dry.width, dry.height, wet.width, wet.height]).toEqual([16, 16, 16, 16]);
    expect(text(dry)).not.toBe(text(wet));
    expect(text(dry)).toBe(text(drawPiece(tile, false)));
  });

  it.each(["limestone-wall", "wood-wall"])("%s ist überall zu und in jeder Fassung anders", (tile) => {
    const all = Array.from({ length: TILE_VARIANTS }, (_, variant) => drawPiece(tile, false, variant));
    for (const image of all) expect(filled(image)).toBe(256);
    expect(new Set(all.map(text)).size).toBe(TILE_VARIANTS);
  });

  it("Lagen und Handlauf laufen am Rand in jeder Fassung weiter", () => {
    const solidRows = (tile: string, variant: number, x: number) => Array.from({ length: 16 }, (_, y) => alphaAt(drawPiece(tile, false, variant), x, y) === 255).join();
    for (let variant = 0; variant < TILE_VARIANTS; variant++) {
      expect(solidRows("railing", variant, 15)).toBe(solidRows("railing", 0, 0));
    }
  });

  it("durch die offene Tür sieht man hindurch, durch die geschlossene nicht", () => {
    expect(filled(drawPiece("door", false)) + filled(drawPiece("door-top", false))).toBe(512);
    for (const tile of ["door-open", "door-open-top"]) for (const y of [4, 8, 12]) expect(alphaAt(drawPiece(tile, false), 10, y)).toBe(0);
  });

  it("Pfeile zeigen in vier verschiedene Richtungen", () => {
    expect(new Set(["right", "down", "left", "up"].map((way) => text(drawPiece(`waymark-${way}`, false)))).size).toBe(4);
  });

  it("die Flamme leuchtet unter Wasser so hell wie darüber", () => {
    const brightest = (image: PixelImage) => Math.max(...image.data.filter((_, i) => i % 4 === 0));
    expect(brightest(drawPiece("lantern", true))).toBe(brightest(drawPiece("lantern", false)));
  });
});

describe("Die Tür schwingt", () => {
  it("in beide Richtungen, zwei Felder hoch, und zu federt sie nach", () => {
    const [opening, closing] = [drawPieceTurn("door", "door-open", false), drawPieceTurn("door-open", "door", false)];
    for (const image of [...opening, ...closing]) expect([image.width, image.height]).toEqual([16, 32]);
    const open = opening.map(filled);
    expect(open).toEqual(open.toSorted((a, b) => b - a));
    const shut = closing.map(filled);
    expect(shut.indexOf(Math.max(...shut))).toBeLessThan(shut.length - 1);
    expect(text(drawPieceTurn("door", "door-open", true)[0] ?? drawPiece("door", true))).not.toBe(text(opening[0] ?? drawPiece("door", false)));
  });

  it("sonst dreht sich nichts mit eigenen Bildern", () => {
    expect(drawPieceTurn("waymark-right", "waymark-down", false)).toEqual([]);
    expect(drawPieceTurn("rock", "door", false)).toEqual([]);
    expect(drawPieceTurn("door-top", "door-open-top", false)).toEqual([]);
  });
});

describe("Truhe", () => {
  it("zeigt jede Farbe, jeden Stand des Deckels und das Wasser", () => {
    const all = STORAGE_COLORS.flatMap((color) => ([0, 1, 2] as readonly Lid[]).flatMap((lid) => [drawChest(color, lid), drawChest(color, lid, true)]));
    expect(new Set(all.map(text)).size).toBe(STORAGE_COLORS.length * 6);
    expect(new Set(all.map(({ width, height }) => `${width},${height}`)).size).toBe(1);
  });

  const stateWith = (x: number, placed = ["t"]) => ({ players: [{ id: "a", position: { x, y: 3 } }, { id: "b", position: { x: 9, y: 3 } }], placed: placed.map((id) => ({ id })) }) as unknown as GameState;

  it("bleibt offen, bis der Letzte weggeht", () => {
    const lids = createLids();
    expect(lids.open("t", "a", stateWith(3))).toBe(true);
    expect(lids.open("t", "b", stateWith(3))).toBe(false);
    expect(lids.settle(stateWith(3.4))).toEqual([]);
    expect(lids.settle(stateWith(5))).toEqual([]);
    expect(lids.isOpen("t")).toBe(true);
    const gone = { ...stateWith(5), players: [] };
    expect(lids.settle(gone)).toEqual(["t"]);
    expect(lids.isOpen("t")).toBe(false);
    expect(lids.settle(gone)).toEqual([]);
  });

  it("fällt nicht zu, wenn sie jemand abgebaut hat", () => {
    const lids = createLids();
    lids.open("t", "a", stateWith(3));
    expect(lids.settle(stateWith(3, []))).toEqual([]);
    expect(lids.isOpen("t")).toBe(false);
  });
});

describe("Symbole", () => {
  it("jedes neue Ding hat eines, und keines gleicht dem anderen", () => {
    const items = ["limestone-wall", "wood-wall", "door", "railing", "lantern", "waymark", "chest"].map((id) => drawItem({ id, kind: "placeable", places: id }));
    const stations = ["hand", "workbench", "sewing-table", "kitchen"].map((id) => drawStation(id));
    expect(stations).not.toContain(null);
    const all = [...items, ...stations.filter((image) => image !== null)];
    expect(new Set(all.map(text)).size).toBe(11);
    for (const { width, height } of all) expect([width, height]).toEqual([12, 12]);
    expect(drawStation("anvil")).toBeNull();
    expect(drawStation("toString")).toBeNull();
  });
});

describe("Die eigene Figur, groß", () => {
  const look = { slot: 0, local: true };
  const SETS = [{}, { hand: "boat-hook" }, { hand: "salt-hammer" }, { hand: "harpoon" }, { hand: "oar-blade" }, { hand: "bucket" }, { back: ["harpoon"] }, { belt: "bucket" }, { pouch: true }] as const;

  it("atmet in zwölf Bildern und steht dabei still", () => {
    const frames = drawSelf(look);
    expect(frames).toHaveLength(SELF_FRAMES);
    for (const { width, height } of frames) expect({ width, height }).toEqual(SELF_SIZE);
    const soles = frames.map(({ width, height, data }) => data.slice((height - 3) * width * 4).join());
    expect(new Set(soles).size).toBe(1);
    expect(new Set(frames.map(text)).size).toBeGreaterThan(6);
  });

  it("zeigt alles, was sie trägt", () => {
    expect(new Set(SETS.map((worn) => text(drawSelf(look, worn)[0] ?? drawChest()))).size).toBe(SETS.length);
  });

  /** Mitte der Brille, solange sie nicht einatmet. */
  const EYE = ((SELF_SIZE.height - 51) * SELF_SIZE.width + 43) * 4;
  it.each(SETS)("mit %o bleibt die Brille frei", (worn) => {
    const eye = (image: PixelImage | undefined) => image && Array.from(image.data).slice(EYE, EYE + 4);
    expect(eye(drawSelf(look, worn)[0])).toEqual(eye(drawSelf(look)[0]));
  });

  it("trägt den Schal des Spielers", () => {
    expect(text(drawSelf(look)[0] ?? drawChest())).not.toBe(text(drawSelf({ slot: 1, local: true })[0] ?? drawChest()));
  });

  it("nichts reicht über den Rand hinaus", () => {
    for (const worn of SETS) {
      for (const image of drawSelf(look, worn)) for (let x = 0; x < image.width; x++) expect(alphaAt(image, x, 0)).toBe(0);
    }
  });
});

it("Nasses ist gedämpfter als Trockenes", () => {
  for (const tile of ["limestone-wall", "wood-wall", "railing"]) expect(lightness(drawPiece(tile, true))).toBeLessThan(lightness(drawPiece(tile, false)));
});
