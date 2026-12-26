import { describe, expect, it } from "vitest";
import { TILE_VARIANTS } from "../contracts";
import { loadContent } from "../engine/content";
import { drawBundle } from "./bundle";
import { art } from "./index";

const DECK = { id: "harbor-deck", solid: true, climbable: false };
const ids = new Map([DECK, ...loadContent().tiles].map((tile) => [tile.id, tile]));

/** Magenta steht für eine Kachel, die noch niemand gemalt hat. Auch abgedunkelt bleibt Grün dabei 0. */
function hasUnpainted({ data }: { readonly data: Uint8ClampedArray }): boolean {
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] && data[i] === data[i + 2] && data[i] && !data[i + 1]) return true;
  return false;
}

describe("Kacheln", () => {
  it.each([...ids.values()])("$id ist nass und trocken gemalt", (tile) => {
    for (const wet of [true, false]) {
      for (let variant = 0; variant < TILE_VARIANTS; variant++) expect(hasUnpainted(art.drawTile(tile, wet, variant))).toBe(false);
    }
  });

  it("erkennt eine Kachel ohne Farbe", () => {
    expect(hasUnpainted(art.drawTile({ ...DECK, id: "gibt-es-nicht" }, true, 0))).toBe(true);
  });

  it("das Hafendeck ist rundum Holz und wechselt mit der Variante", () => {
    const [first, second] = [art.drawTile(DECK, false, 0), art.drawTile(DECK, false, 1)];
    expect(first.data.every((value, index) => index % 4 !== 3 || value === 255)).toBe(true);
    expect(second.data).not.toEqual(first.data);
  });
});

describe("Das Bündel", () => {
  it("steht unten auf, hat ganze Pixel und leuchtet bernsteinfarben", () => {
    const { width, height, data } = drawBundle();
    const alphas = Array.from({ length: width * height }, (_, index) => data[index * 4 + 3]);
    expect(new Set(alphas)).toEqual(new Set([0, 255]));
    expect(alphas.slice(-width).some((alpha) => alpha === 255)).toBe(true);
    const amber = alphas.filter((_, index) => data[index * 4] === 0xff && data[index * 4 + 1] === 0xb3 && data[index * 4 + 2] === 0x47);
    expect(amber.length).toBeGreaterThan(3);
  });
});
