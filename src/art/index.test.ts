import { describe, expect, it } from "vitest";
import { BLOCK_BORDER, BLOCK_TILES, TILE_SIZE, TILE_VARIANTS } from "../contracts";
import { loadContent } from "../engine/content";
import { drawBundle } from "./bundle";
import { art } from "./index";
import { landscape } from "./landscape";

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

  it.each(["planks", "ladder", "dead-coral"])("%s zeigt in der Bauvorschau das echte Stück, so wie es das Gelände malt", (id) => {
    const tile = ids.get(id)!;
    const span = BLOCK_TILES + 2 * BLOCK_BORDER;
    const place = (tiles: readonly (string | null)[]) => {
      const lit = new Float32Array(span * span).fill(1);
      return landscape.drawBlock({ column: 0, row: 0, tiles, startSurfaceY: -8, waterAbove: new Float32Array(span * span).fill(-1), sun: lit, ambient: lit })!.front!;
    };
    const tiles = Array.from({ length: span * span }, (): string | null => null);
    // Dasselbe Feld wie in der Vorlage, aber allein: Seine Nachbarn dort dürfen nichts daran ändern.
    const row = ["planks", "ladder", "dead-coral"].indexOf(id) * 3;
    tiles[(row + BLOCK_BORDER) * span + 2 + BLOCK_BORDER] = id;
    const alone = place(tiles);
    const shown = art.drawTile(tile, false, 1);
    const same = Array.from({ length: TILE_SIZE * TILE_SIZE }, (_, i) => {
      const from = ((row * TILE_SIZE + Math.floor(i / TILE_SIZE)) * alone.width + 2 * TILE_SIZE + (i % TILE_SIZE)) * 4;
      return [0, 1, 2, 3].every((k) => alone.data[from + k] === shown.data[i * 4 + k]);
    });
    expect(same.filter(Boolean).length / same.length).toBeGreaterThan(0.95);
    const drawn = shown.data.filter((alpha, i) => i % 4 === 3 && alpha === 255).length;
    expect(drawn).toBeGreaterThan(60);
    // Keine einfarbige Fläche: Man erkennt es an Kanten und Licht.
    expect(new Set(Array.from({ length: TILE_SIZE * TILE_SIZE }, (_, i) => shown.data.slice(i * 4, i * 4 + 4).join())).size).toBeGreaterThan(4);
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
