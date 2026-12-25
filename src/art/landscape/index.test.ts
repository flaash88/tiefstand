import { describe, expect, it } from "vitest";
import { BLOCK_TILES, TILE_SIZE, type GameState, type PixelImage, type PlayerPose, type TerrainPatch } from "../../contracts";
import { testGame } from "../../core/testGame";
import { createWorld } from "../../core/world";
import { loadContent } from "../../engine/content";
import { createPhases } from "../../engine/landscape/phases";
import { isSceneryShown } from "../../engine/landscape/scenery";
import { patchAt, readTerrain, type Terrain } from "../../engine/landscape/terrain";
import { art } from "../index";
import { SUN } from "../stilprobe/palette";
import { FAR_FOLLOW, FAR_WIDTH } from "./layers";
import { loopClouds } from "./loops";
import { landscape } from "./index";

const SIZE = BLOCK_TILES * TILE_SIZE;
const content = loadContent();
const { map } = content;

function terrains(): Readonly<Record<"nass" | "trocken", Terrain>> {
  const g = testGame(content);
  const worldOf = createWorld(map, content.tiles);
  const read = (ground: Pick<GameState, "water" | "tileChanges">) => readTerrain(worldOf(ground), ground.water, map.startSurfaceY);
  const wet = read(g.state());
  g.patch({ progress: { ...g.state().progress, openedSluices: ["riffschleuse"] } });
  g.run(0.1);
  const { after } = createPhases(content, worldOf)(g.state());
  if (!after) throw new Error("Das Absenken hat nicht begonnen");
  return { nass: wet, trocken: read(after) };
}

const terrain = terrains();
/** Blöcke im Ausschnitt am Hafen, in Blöcken gezählt. */
const COLUMNS = [4, 5, 6, 7, 8, 9];
const ROWS = [0, 1, 2, 3];

function paint(patch: TerrainPatch): { readonly back: PixelImage; readonly front: PixelImage } {
  const block = landscape.drawBlock(patch);
  if (!block?.back || !block.front) throw new Error("Block fehlt");
  return { back: block.back, front: block.front };
}
const alphaAt = ({ data, width }: PixelImage, x: number, y: number) => data[(y * width + x) * 4 + 3] ?? 0;
const area = ({ data, width }: PixelImage, left: number, top: number, columns: number, rows: number) =>
  Array.from({ length: rows }, (_, y) => data.slice(((top + y) * width + left) * 4, ((top + y) * width + left + columns) * 4));

describe.each(["nass", "trocken"] as const)("Gelände am Hafen, %s", (state) => {
  const patch = (column: number, row: number) => patchAt(terrain[state], column, row);

  it.each(ROWS)("Blockreihe %i passt ohne Naht zusammen", (row) => {
    const half = SIZE / 2;
    for (const column of COLUMNS) {
      const block = paint(patch(column, row));
      for (const [dx, dy] of [[0.5, 0], [0, 0.5]] as const) {
        // Außerhalb des Ausschnitts gibt es kein Bild zum Vergleichen.
        if (column + dx > 9) continue;
        const moved = paint(patch(column + dx, row + dy));
        for (const side of ["back", "front"] as const) {
          const [columns, rows] = [dx > 0 ? half : SIZE, dy > 0 ? half : SIZE];
          expect(area(block[side], SIZE - columns, SIZE - rows, columns, rows)).toEqual(area(moved[side], 0, 0, columns, rows));
        }
      }
    }
  });

  it("jedes feste Feld ist zu sehen, jede Leiter auch", () => {
    const missing: string[] = [];
    for (const column of COLUMNS) {
      const ground = patch(column, 1);
      const { front } = paint(ground);
      for (let y = 0; y < BLOCK_TILES; y++) {
        for (let x = 0; x < BLOCK_TILES; x++) {
          const id = ground.tiles[(y + 6) * 20 + x + 6];
          if (id === null || id === undefined) continue;
          const isSolid = content.tiles.find((tile) => tile.id === id)?.solid;
          const [px, py] = [x * TILE_SIZE, y * TILE_SIZE];
          const isDrawn = area(front, px, py, TILE_SIZE, TILE_SIZE).some((line) => line.some((value, i) => i % 4 === 3 && value > 0));
          if (isSolid ? alphaAt(front, px + 8, py + 9) !== 255 : !isDrawn) missing.push(`${id} bei ${ground.column + x},${ground.row + y}`);
        }
      }
    }
    expect(missing).toEqual([]);
  });
});

describe("Gelände", () => {
  it("ist nur am Hafen gemalt", () => {
    for (const column of [0, 3, 10, 12]) expect(landscape.drawBlock(patchAt(terrain.nass, column, 2))).toBe(null);
  });

  it("sieht über dem alten Meer in beiden Fassungen gleich aus, damit beim Absenken nichts umspringt", () => {
    const top = (map.startSurfaceY - BLOCK_TILES) * TILE_SIZE;
    const [wet, dry] = [paint(patchAt(terrain.nass, 6, 1)), paint(patchAt(terrain.trocken, 6, 1))];
    expect(area(wet.front, 0, 0, SIZE, top)).toEqual(area(dry.front, 0, 0, SIZE, top));
  });

  it("zeigt ein abgebautes Feld sofort als offen", () => {
    const patch = patchAt(terrain.nass, 5, 1);
    const at = 11 * 20 + 13;
    expect(patch.tiles[at]).not.toBe(null);
    const { front } = paint({ ...patch, tiles: patch.tiles.with(at, null) });
    expect(alphaAt(front, 7 * TILE_SIZE + 8, 5 * TILE_SIZE + 8)).toBe(0);
  });
});

describe("Gebautes", () => {
  /** Karte mit geänderten Feldern, `at` in Weltfeldern. */
  const built = (state: "nass" | "trocken", column: number, row: number, at: readonly (readonly [number, number])[], id: string | null) => {
    const patch = patchAt(terrain[state], column, row);
    return { ...patch, tiles: patch.tiles.map((tile, i) => (at.some(([x, y]) => i === (y - patch.row + 6) * 20 + x - patch.column + 6) ? id : tile)) };
  };

  it.each(["nass", "trocken"] as const)("neben Planken in der Höhle bleibt kein Loch, %s", (state) => {
    const { back, front } = paint(built(state, 6, 2, [[48, 22], [49, 22], [49, 21], [53, 22]], "planks"));
    let holes = 0;
    // Mitten in der Höhle ist hinter allem die Rückwand.
    for (let y = 5 * TILE_SIZE; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (alphaAt(front, x, y) < 255 && alphaAt(back, x, y) < 200) holes++;
    expect(holes).toBe(0);
  });

  it.each(["planks", "dead-coral"])("ein Steg aus %s lässt den Hang dahinter in Ruhe", (id) => {
    const plain = patchAt(terrain.trocken, 4, 1);
    const steg = built("trocken", 4, 1, [[36, 13], [37, 13], [38, 13]], id);
    // Licht und Wasser bleiben hier gleich, es geht nur um die Form.
    expect(paint(steg).back.data.filter((value, i) => i % 4 === 3 && value > 0).length).toBeLessThanOrEqual(paint(plain).back.data.filter((value, i) => i % 4 === 3 && value > 0).length);
  });

  it("ein abgesperrter See auf der alten Pegelhöhe hat eigenes Wasser", () => {
    // Der Leiterschacht, Spalten 61 bis 63: Das Meer ist weg, das Wasser darin steht noch wie am Anfang.
    const patch = patchAt(terrain.trocken, 7, 1);
    const waterAbove = patch.waterAbove.map((above, i) => {
      const [x, y] = [patch.column - 6 + (i % 20), patch.row - 6 + Math.floor(i / 20)];
      return patch.tiles[i] !== "rock" && x >= 61 && x <= 63 && y >= map.startSurfaceY ? y - map.startSurfaceY : above;
    });
    const { back } = paint({ ...patch, waterAbove });
    for (const y of [11.5, 12.5, 14.5]) expect(alphaAt(back, (62 - patch.column) * TILE_SIZE + 8, (y - patch.row) * TILE_SIZE)).toBe(255);
  });

  it("Stroh verschwindet mit dem Boden darunter", () => {
    const straw = patchAt(terrain.trocken, 5, 1);
    expect(straw.tiles[(15 - straw.row + 6) * 20 + 40 - straw.column + 6]).toBe("dry-algae");
    const { front } = paint(built("trocken", 5, 1, [[39, 16], [40, 16], [41, 16]], null));
    const cell = area(front, 2, 7 * TILE_SIZE, 12, TILE_SIZE - 2);
    expect(cell.every((line) => line.every((value, i) => i % 4 !== 3 || value === 0))).toBe(true);
  });
});

describe("Ebenen", () => {
  it("sind alle gemalt", () => {
    for (const { id } of landscape.layers) {
      const { width, height, data } = landscape.drawLayer(id);
      expect(data.length).toBe(width * height * 4);
      expect(data.some((value, i) => i % 4 === 3 && value > 0)).toBe(true);
    }
  });

  it("die Ferne ist breit genug, dass ihre Naht nie ins Bild kommt", () => {
    const [width, widest] = [(map.rows[0]?.length ?? 0) * TILE_SIZE, 54 * TILE_SIZE];
    expect((width - widest) * FAR_FOLLOW + widest).toBeLessThanOrEqual(FAR_WIDTH);
  });

  it("am Himmel steht nur eine Sonne, auch während des Absenkens", () => {
    const isSun = ({ data }: PixelImage, i: number) => ((data[i] ?? 0) << 16) + ((data[i + 1] ?? 0) << 8) + (data[i + 2] ?? 0) === SUN;
    // Oberhalb der alten Wasserlinie. Weiter unten glitzert das ferne Meer in derselben Farbe.
    const count = (id: string) => {
      const image = landscape.drawLayer(id);
      return Array.from({ length: Math.min(image.width * 230, image.data.length / 4) }, (_, i) => i * 4).filter((i) => isSun(image, i)).length;
    };
    expect(count("sun")).toBeGreaterThan(600);
    expect(count("far-wet") + count("far-dry")).toBeLessThan(60);
  });

  it("Wolken und Wellen schließen sich nahtlos", () => {
    for (const x of [0, 0.3, 1.7, 5.9]) expect(loopClouds(x + 6, 2.4, 7, 6)).toBeCloseTo(loopClouds(x, 2.4, 7, 6), 10);
  });

  it("nass und trocken blenden ineinander, dazwischen klafft nie eine Lücke", () => {
    const alpha = (id: string, dryness: number) => landscape.layerAlpha(id, { dryness, minuteOfDay: 960 });
    expect([alpha("far-wet", 0), alpha("far-dry", 0)]).toEqual([1, 0]);
    expect([alpha("far-wet", 1), alpha("far-dry", 1)]).toEqual([0, 1]);
    for (const dryness of [0.01, 0.5, 0.99]) expect(alpha("far-dry", dryness)).toBe(1);
  });
});

describe("Hafen", () => {
  it("jede Kulisse ist gemalt, ihre Einzelbilder sind gleich groß", () => {
    const sceneries = landscape.scenery(map);
    expect(new Set(sceneries.map(({ id }) => id)).size).toBe(sceneries.length);
    for (const { id } of sceneries) {
      const frames = landscape.drawScenery(id);
      expect(new Set(frames.map(({ width, height }) => `${width}x${height}`)).size).toBe(1);
    }
  });

  it("jede nasse Kulisse ist am Anfang zu sehen, jede trockene nach dem Absenken", () => {
    const worldOf = createWorld(map, content.tiles);
    const hidden = (surfaceY: number, state: "wet" | "dry") => {
      const world = worldOf({ water: { surfaceY, lowering: null, pools: [] }, tileChanges: [] });
      return landscape.scenery(map).filter((def) => def.only === state && !isSceneryShown(def, surfaceY, world)).map(({ id }) => id);
    };
    expect([hidden(map.startSurfaceY, "wet"), hidden(31, "dry")]).toEqual([[], []]);
  });

  it("Kulissen dieser Karte tauchen auf keiner anderen auf", () => {
    expect(landscape.scenery({ ...map, id: "woanders" })).toEqual([]);
  });

  it("alles, was man am Hafen benutzen oder aufheben kann, hat ein eigenes Bild", () => {
    const objects = map.objects.filter(({ x }) => x >= 32 && x < 80);
    expect(objects.length).toBeGreaterThan(5);
    // Der Platzhalter misst 14 × 14.
    for (const object of objects) expect(art.drawObject(object, "default")?.width).not.toBe(14);
  });
});

describe("Figur", () => {
  const look = { slot: 0, local: true };
  const poses: readonly PlayerPose[] = ["idle", "run", "jump", "fall", "climb", "swim"];

  it("steht in jeder Haltung auf der Unterkante", () => {
    for (const pose of poses) {
      const frames = art.drawPlayer(pose, look);
      const reach = frames.map((frame) => {
        for (let y = frame.height - 1; y >= 0; y--) for (let x = 0; x < frame.width; x++) if (alphaAt(frame, x, y) > 0) return frame.height - 1 - y;
        return Infinity;
      });
      expect(Math.min(...reach)).toBeLessThanOrEqual(pose === "idle" || pose === "run" ? 1 : 3);
    }
  });

  it("hat links und rechts dieselbe Lichtkante, weil die Engine sie spiegelt", () => {
    const [frame] = art.drawPlayer("idle", look);
    if (!frame) throw new Error("Bild fehlt");
    const { width, height, data } = frame;
    // Unterschenkel: Dort deckt weder Schal noch Arm die Kante ab.
    const y = height - 6;
    const filled = Array.from({ length: width }, (_, x) => x).filter((x) => alphaAt(frame, x, y) > 0);
    const color = (x = 0) => Array.from(data.subarray((y * width + x) * 4, (y * width + x) * 4 + 3));
    expect(color(filled[0])).toEqual(color(filled.at(-1)));
    expect(Math.min(...color(filled[0]))).toBeGreaterThan(150);
  });

  it("greift sich in jeder Haltung an den Hals, wenn die Luft knapp wird, und bleibt gleich groß", () => {
    const pairs = [
      ...poses.map((pose) => [art.drawPlayer(pose, look), art.drawPlayer(pose, { ...look, breathless: true })] as const),
      ...(["level", "up", "down"] as const).map((heading) => [landscape.drawSwimmer(heading, look), landscape.drawSwimmer(heading, { ...look, breathless: true })] as const),
    ];
    for (const [calm, breathless] of pairs) {
      expect(breathless.map(({ width, height }) => [width, height])).toEqual(calm.map(({ width, height }) => [width, height]));
      for (const [i, frame] of breathless.entries()) expect(String(frame.data)).not.toBe(String(calm[i]?.data));
    }
  });

  it("ist für jeden Platz an der Schalfarbe zu erkennen", () => {
    const looks = [0, 1, 2, 3].map((slot) => String(art.drawPlayer("idle", { slot, local: false })[0]?.data));
    expect(new Set(looks).size).toBe(4);
  });

  it("schwimmt um die Bildmitte und passt durch einen zwei Felder hohen Gang", () => {
    for (const frame of landscape.drawSwimmer("level", look)) {
      const rows = Array.from({ length: frame.height }, (_, y) => y).filter((y) => area(frame, 0, y, frame.width, 1)[0]?.some((value, i) => i % 4 === 3 && value > 0));
      const [top, bottom] = [(rows[0] ?? 0) - frame.height / 2, (rows.at(-1) ?? 0) + 1 - frame.height / 2];
      expect(Math.max(-top, bottom)).toBeLessThanOrEqual(TILE_SIZE);
    }
  });
});
