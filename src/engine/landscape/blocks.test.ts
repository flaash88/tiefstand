import { describe, expect, it } from "vitest";
import type { TerrainPatch } from "../../contracts";
import { createBlocks } from "./blocks";

const patch = (tile: string): TerrainPatch => ({
  column: 0,
  row: 0,
  startSurfaceY: 0,
  tiles: [tile],
  waterAbove: new Float32Array(1),
  sun: new Float32Array(1),
  ambient: new Float32Array(1),
});

/** Malt erst, wenn der Test es sagt. Bilder heißen wie ihre Kachel. */
function setup(parallel = 1) {
  const asked: { readonly tile: string; readonly finish: (picture: string | null) => Promise<void>; readonly fail: () => Promise<void> }[] = [];
  const dropped: string[] = [];
  const blocks = createBlocks<string>({
    parallel,
    paint: ({ tiles }) =>
      new Promise((resolve, reject) => {
        const tile = tiles[0] ?? "";
        const settled = () => new Promise<void>((done) => void setTimeout(done));
        asked.push({
          tile,
          finish: (picture) => (resolve(picture), settled()),
          fail: () => (reject(new Error("kaputt")), settled()),
        });
      }),
    drop: (picture) => dropped.push(picture),
  });
  return { blocks, asked, dropped, tiles: () => asked.map(({ tile }) => tile) };
}

describe("Vorrat an Geländeblöcken", () => {
  it("malt das Wichtigste zuerst und nie mehr gleichzeitig als erlaubt", async () => {
    const { blocks, asked, tiles } = setup(2);
    blocks.want(1, "now", patch("fern"));
    blocks.want(2, "now", patch("nah"));
    blocks.want(3, "now", patch("mittel"));
    blocks.work((block) => ({ 1: 9, 2: 1, 3: 5 })[block] ?? 0);
    expect(tiles()).toEqual(["nah", "mittel"]);
    await asked[0]?.finish("nah");
    blocks.work(() => 0);
    expect(tiles()).toEqual(["nah", "mittel", "fern"]);
  });

  it("vergibt den nächsten Block, sobald einer fertig ist, und wartet nicht auf das nächste Bild", async () => {
    const { blocks, asked, tiles } = setup();
    for (const [block, tile] of ["a", "b", "c"].entries()) blocks.want(block, "now", patch(tile));
    blocks.work((block) => -block);
    await asked[0]?.finish("c");
    await asked[1]?.fail();
    expect(tiles()).toEqual(["c", "b", "a"]);
  });

  it("zeigt das alte Bild, bis das neue fertig ist, und gibt es dann frei", async () => {
    const { blocks, asked, dropped } = setup();
    expect(blocks.shown(1, "now")).toBe(undefined);
    blocks.want(1, "now", patch("ganz"));
    blocks.work(() => 0);
    await asked[0]?.finish("ganz");
    expect(blocks.shown(1, "now")).toBe("ganz");
    blocks.want(1, "now", patch("abgebaut"));
    blocks.work(() => 0);
    expect(blocks.shown(1, "now")).toBe("ganz");
    expect(dropped).toEqual([]);
    await asked[1]?.finish("abgebaut");
    expect(blocks.shown(1, "now")).toBe("abgebaut");
    expect(dropped).toEqual(["ganz"]);
  });

  it("malt Gleiches nicht noch einmal", async () => {
    const { blocks, asked, tiles } = setup();
    blocks.want(1, "now", patch("a"));
    blocks.want(1, "now", patch("a"));
    blocks.work(() => 0);
    await asked[0]?.finish("a");
    blocks.want(1, "now", patch("a"));
    blocks.work(() => 0);
    expect(tiles()).toEqual(["a"]);
  });

  it("überspringt, was inzwischen überholt ist, und wirft zu spät Fertiges weg", async () => {
    const { blocks, asked, dropped, tiles } = setup();
    blocks.want(1, "now", patch("a"));
    blocks.work(() => 0);
    blocks.want(1, "now", patch("b"));
    blocks.want(1, "now", patch("c"));
    await asked[0]?.finish("a");
    expect(blocks.shown(1, "now")).toBe(undefined);
    expect(dropped).toEqual(["a"]);
    blocks.work(() => 0);
    expect(tiles()).toEqual(["a", "c"]);
  });

  it("übernimmt nach dem Absenken das trockene Bild, ohne es neu zu malen", async () => {
    const { blocks, asked, dropped, tiles } = setup(2);
    blocks.want(1, "now", patch("nass"));
    blocks.want(1, "after", patch("trocken"));
    blocks.work(() => 0);
    await asked[0]?.finish("nass");
    await asked[1]?.finish("trocken");
    expect([blocks.shown(1, "now"), blocks.shown(1, "after")]).toEqual(["nass", "trocken"]);
    const { changes } = blocks;
    blocks.want(1, "now", patch("trocken"));
    // Gemalt wird nichts, zu sehen ist trotzdem etwas anderes.
    expect(blocks.changes).toBeGreaterThan(changes);
    blocks.forget("after");
    expect([blocks.shown(1, "now"), blocks.shown(1, "after")]).toEqual(["trocken", undefined]);
    expect(dropped).toEqual(["nass"]);
    blocks.work(() => 0);
    expect(tiles()).toHaveLength(2);
  });

  it("merkt sich, wofür es kein Bild gibt, auch nach einem Fehler beim Malen", async () => {
    const { blocks, asked, tiles } = setup();
    blocks.want(1, "now", patch("a"));
    blocks.want(2, "now", patch("b"));
    blocks.work((block) => block);
    await asked[0]?.finish(null);
    blocks.work(() => 0);
    await asked[1]?.fail();
    blocks.work(() => 0);
    expect([blocks.shown(1, "now"), blocks.shown(2, "now")]).toEqual([null, null]);
    expect(tiles()).toEqual(["a", "b"]);
  });

  it("gibt frei, was weit weg ist, und malt es bei der Rückkehr neu", async () => {
    const { blocks, asked, dropped, tiles } = setup(2);
    blocks.want(1, "now", patch("nah"));
    blocks.want(2, "now", patch("fern"));
    blocks.work((block) => block);
    await asked[0]?.finish("nah");
    await asked[1]?.finish("fern");
    const { changes } = blocks;
    blocks.keep((block) => block === 1);
    expect(dropped).toEqual(["fern"]);
    expect([blocks.shown(1, "now"), blocks.shown(2, "now")]).toEqual(["nah", undefined]);
    expect(blocks.changes).toBeGreaterThan(changes);
    blocks.want(2, "now", patch("fern"));
    blocks.work((block) => block);
    expect(tiles()).toEqual(["nah", "fern", "fern"]);
  });

  it("wirft auch weg, was erst fertig wird, wenn man schon weit weg ist", async () => {
    const { blocks, asked, dropped } = setup();
    blocks.want(1, "after", patch("a"));
    blocks.work(() => 0);
    blocks.keep(() => false);
    await asked[0]?.finish("a");
    expect(dropped).toEqual(["a"]);
    expect(blocks.shown(1, "after")).toBe(undefined);
  });
});
