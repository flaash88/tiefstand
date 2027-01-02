import caves from "../../../content/karten/kalkhoehlen.json";
import { joinSections } from "../../core/sections";
import { loadWorld } from "../../engine/content";
import { describe, expect, it, vi } from "vitest";
import { BLOCK_TILES, TILE_SIZE, type GameState, type PixelImage, type PlayerPose, type SwimHeading, type TerrainPatch } from "../../contracts";
import { allHold } from "../../core/conditions";
import { testGame } from "../../core/testGame";
import { createWorld } from "../../core/world";
import { loadContent } from "../../engine/content";
import { createPhases } from "../../engine/landscape/phases";
import { isSceneryShown } from "../../engine/landscape/scenery";
import { patchAt, readTerrain, type Terrain } from "../../engine/landscape/terrain";
import { art } from "../index";
import { isPiece } from "../pieces";
import { HOUSE, LEVER_COLUMN } from "../stilprobe/harbor";
import { SUN } from "../stilprobe/palette";
import funk from "../../../content/texte/funk.json";
import { basinScenery } from "./basin";
import { isPouring } from "./draining";
import { FAR_FOLLOW, FAR_WIDTH } from "./layers";
import { loopClouds } from "./loops";
import { landscape } from "./index";

// Hier wird das ganze Riff gemalt. Auf einem langsamen Rechner reichen fünf Sekunden je Test dafür nicht.
vi.setConfig({ testTimeout: 30_000 });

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
/** Das ganze Riff, in Blöcken gezählt. */
const COLUMNS = Array.from({ length: Math.ceil((map.rows[0]?.length ?? 0) / BLOCK_TILES) }, (_, column) => column);
const ROWS = Array.from({ length: Math.ceil(map.rows.length / BLOCK_TILES) }, (_, row) => row);

function paint(patch: TerrainPatch): { readonly back: PixelImage; readonly front: PixelImage } {
  const block = landscape.drawBlock(patch);
  if (!block?.back || !block.front) throw new Error("Block fehlt");
  return { back: block.back, front: block.front };
}
const alphaAt = ({ data, width }: PixelImage, x: number, y: number) => data[(y * width + x) * 4 + 3] ?? 0;
const area = ({ data, width }: PixelImage, left: number, top: number, columns: number, rows: number) =>
  Array.from({ length: rows }, (_, y) => data.slice(((top + y) * width + left) * 4, ((top + y) * width + left + columns) * 4));

describe.each(["nass", "trocken"] as const)("Gelände im ganzen Riff, %s", (state) => {
  const patch = (column: number, row: number) => patchAt(terrain[state], column, row);

  it.each(ROWS)("Blockreihe %i passt ohne Naht zusammen", (row) => {
    const half = SIZE / 2;
    for (const column of COLUMNS) {
      const block = paint(patch(column, row));
      for (const [dx, dy] of [[0.5, 0], [0, 0.5]] as const) {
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
    for (const ground of COLUMNS.flatMap((column) => ROWS.map((row) => patch(column, row)))) {
      const { front } = paint(ground);
      for (let y = 0; y < BLOCK_TILES; y++) {
        for (let x = 0; x < BLOCK_TILES; x++) {
          const id = ground.tiles[(y + 6) * 20 + x + 6];
          // Was als einzelnes Bild dasteht, malt das Spiel selbst.
          if (id === null || id === undefined || isPiece(id)) continue;
          const isSolid = content.tiles.find((tile) => tile.id === id)?.solid;
          const [px, py] = [x * TILE_SIZE, y * TILE_SIZE];
          const isDrawn = area(front, px, py, TILE_SIZE, TILE_SIZE).some((line) => line.some((value, i) => i % 4 === 3 && value > 0));
          if (isSolid ? alphaAt(front, px + 8, py + 9) !== 255 : !isDrawn) missing.push(`${id} bei ${ground.column + x},${ground.row + y}`);
        }
      }
    }
    expect(missing).toEqual([]);
  });

  it("ein Haufen Treibgut ist kein Fels: Das Gelände bleibt genau, wie es ohne ihn ist", () => {
    const ground = patch(COLUMNS.length >> 1, 1);
    const heaps = ["flotsam-wood", "flotsam-metal", "flotsam-cloth"];
    const tiles = ground.tiles.map((id, i) => (id === null && ground.tiles[i + 20] === "rock" ? (heaps[i % 3] ?? null) : id));
    expect(tiles.filter((id) => id?.startsWith("flotsam-")).length).toBeGreaterThan(3);
    const [bare, strewn] = [paint(ground), paint({ ...ground, tiles })];
    expect(strewn.front.data.join()).toBe(bare.front.data.join());
    expect(strewn.back.data.join()).toBe(bare.back.data.join());
  });
});

describe("Gelände", () => {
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

describe("Mürber Kalk", () => {
  it.each([["nass", 44], ["trocken", 44], ["nass", 60], ["trocken", 60]] as const)("ist hell wie Kalk, aber von dunklen Sprüngen durchzogen, %s, Spalte %i", (state, left) => {
    const patch = patchAt(terrain[state], left >> 3, 2);
    const dark = (id: string) => {
      // Eine Rippe quer durch den Höhlengang, zwei Felder breit.
      const tiles = patch.tiles.map((tile, i) => ([left, left + 1].includes(patch.column - 6 + (i % 20)) && [20, 21, 22].includes(patch.row - 6 + Math.floor(i / 20)) ? id : tile));
      const cell = area(paint({ ...patch, tiles }).front, (left - patch.column) * TILE_SIZE + 4, 5 * TILE_SIZE, 24, 32);
      const reds = cell.flatMap((line) => [...line].filter((_, i) => i % 4 === 0)).toSorted((a, b) => a - b);
      return { middle: reds[reds.length >> 1] ?? 0, cracks: reds.filter((red) => red < 50).length / reds.length };
    };
    const [brittle, lime] = [dark("brittle-limestone"), dark("limestone")];
    expect(brittle.middle).toBeGreaterThan(lime.middle * 1.1);
    expect(brittle.cracks).toBeGreaterThan(0.1);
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

  it("zwischen zwei gebauten Riffblöcken steht keine Rückwand vor dem Himmel", () => {
    const { back } = paint(built("trocken", 10, 2, [[80, 16], [84, 16]], "dead-coral"));
    let covered = 0;
    for (let y = 0; y < TILE_SIZE; y++) for (let x = 2 * TILE_SIZE; x < 3 * TILE_SIZE; x++) if (alphaAt(back, x, y) > 200) covered++;
    // Unten ragt der ferne Hang ein Stück ins Feld.
    expect(covered / TILE_SIZE ** 2).toBeLessThan(0.4);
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
    const [width, widest] = [(loadWorld().map.rows[0]?.length ?? 0) * TILE_SIZE, 54 * TILE_SIZE];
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

describe("Tag und Nacht", () => {
  const NOON = 12 * 60;
  const NIGHT = 23 * 60;
  const width = (map.rows[0]?.length ?? 0) * TILE_SIZE;
  const top = -map.startSurfaceY * TILE_SIZE;
  const isRock = (x: number, y: number) => map.rows[Math.floor(y / TILE_SIZE)]?.[Math.floor(x / TILE_SIZE)] === "#";
  const alphaIn = ({ data, width: columns }: PixelImage, x: number, y: number) => data[(Math.round(y) * columns + Math.round(x)) * 4 + 3] ?? 0;

  it("hinter dem Gelände liegen höchstens sieben Ebenen, sonst malt die Engine den langsamen Weg", () => {
    expect(landscape.layers.filter(({ inFront }) => !inFront).length).toBeLessThanOrEqual(7);
  });

  it("das Abendrot bleibt beim Absenken gleich stark", () => {
    for (const minuteOfDay of [6 * 60, 19 * 60]) {
      const glow = (dryness: number) => (1 - landscape.layerAlpha("far-dry", { dryness, minuteOfDay })) * (1 - landscape.layerAlpha("far-wet", { dryness, minuteOfDay }));
      for (const dryness of [0.01, 0.25, 0.5, 1]) expect(glow(dryness)).toBeCloseTo(glow(0), 5);
    }
  });

  it("die Sterne am tiefen Wasser verraten vorher nichts", () => {
    const alpha = (id: string, dryness: number) => landscape.layerAlpha(id, { dryness, minuteOfDay: NIGHT });
    expect([alpha("glints-dry", 0), alpha("glints", 1), alpha("jellies", 1)]).toEqual([0, 0, 0]);
    expect(Math.min(alpha("glints-dry", 1), alpha("glints", 0), alpha("jellies", 0))).toBeGreaterThan(0.4);
  });

  it("Morgennebel bleibt draußen über dem Meer, im Riffbecken ist keiner", () => {
    const mist = landscape.drawLayer("mist-dry");
    const offset = 31 * TILE_SIZE - mist.height;
    const inBasin = area(mist, 12 * TILE_SIZE, 26 * TILE_SIZE - offset, 7 * TILE_SIZE, 2 * TILE_SIZE);
    expect(inBasin.every((line) => line.every((value, i) => i % 4 !== 3 || value === 0))).toBe(true);
  });

  it("tagsüber liegt nichts vor der Welt", () => {
    for (const { id } of landscape.layers.filter(({ inFront }) => inFront)) {
      for (const dryness of id.startsWith("draining-") ? [0, 1] : [0, 0.5, 1]) expect([id, landscape.layerAlpha(id, { dryness, minuteOfDay: NOON })]).toEqual([id, 0]);
    }
  });

  it("nachts verdeckt der Nachthimmel den Tag vollständig, eine Sonne gibt es nicht", () => {
    const alpha = (id: string, dryness: number) => landscape.layerAlpha(id, { dryness, minuteOfDay: NIGHT });
    for (const dryness of [0, 0.5, 1]) expect([alpha("night-sky", dryness), alpha("sun", dryness)]).toEqual([1, 0]);
  });

  it("was vor der Welt liegt, ist so breit wie die Karte und hängt an ihr", () => {
    for (const layer of landscape.layers.filter(({ inFront }) => inFront)) {
      expect(landscape.drawLayer(layer.id).width).toBe(width);
      expect([layer.anchor, layer.followX, layer.followY]).toEqual(["start", 1, 1]);
    }
  });

  it("Lampen und Quallen halten die Nacht offen", () => {
    const night = landscape.drawLayer("night");
    const [rock, room, lamp, jelly] = [alphaIn(night, 85 * TILE_SIZE, 30 * TILE_SIZE), alphaIn(night, 55.5 * TILE_SIZE, 7 * TILE_SIZE), alphaIn(night, 49 * TILE_SIZE, 5.8 * TILE_SIZE), alphaIn(night, 51.6 * TILE_SIZE, 21.2 * TILE_SIZE)];
    expect(rock).toBeGreaterThan(130);
    for (const light of [room, lamp, jelly]) expect(light).toBeLessThan(rock * 0.7);
  });

  it("Sterne im Wasser und Morgennebel liegen nie auf dem Fels", () => {
    for (const { id, offsetY } of landscape.layers.filter((layer) => /^(glints|mist)/.test(layer.id))) {
      const image = landscape.drawLayer(id);
      const onRock: string[] = [];
      for (let y = 0; y < image.height; y++) {
        for (let x = 0; x < image.width; x++) {
          const world = y + offsetY - top;
          // Am Rand ist der gemalte Fels gerundet, dort darf Nebel ein Stück hineinreichen.
          const isDeep = [-8, 0, 8].every((step) => isRock(x + step, world) && isRock(x, world + step));
          if (isDeep && alphaIn(image, x, y) > 0) onRock.push(`${id} ${x},${world}`);
        }
      }
      expect(onRock.slice(0, 3)).toEqual([]);
    }
  });
});

describe("Was das sinkende Meer hinterlässt", () => {
  const isRock = (x: number, y: number) => map.rows[Math.floor(y / TILE_SIZE)]?.[Math.floor(x / TILE_SIZE)] === "#";
  const layers = landscape.layers.filter(({ id }) => id.startsWith("draining-"));
  const alphas = (dryness: number) => layers.map(({ id }) => landscape.layerAlpha(id, { dryness, minuteOfDay: 720 }));

  it("ist nur während des Absenkens da und kommt und geht ohne Sprung", () => {
    expect([...alphas(0), ...alphas(1)].every((alpha) => alpha === 0)).toBe(true);
    let before = alphas(0);
    for (let step = 1; step <= 400; step++) {
      const now = alphas(step / 400);
      now.forEach((alpha, i) => expect(Math.abs(alpha - (before[i] ?? 0))).toBeLessThan(0.05));
      expect(now.filter((alpha) => alpha > 0).length).toBeLessThanOrEqual(4);
      before = now;
    }
  });

  it("folgt dem Meer hinunter und liegt immer dort, wo es gerade war", () => {
    for (const dryness of [0.2, 0.4, 0.6, 0.8]) {
      const now = alphas(dryness);
      const strongest = now.indexOf(Math.max(...now));
      const surface = map.startSurfaceY + 20 * dryness;
      const middle = (layers[strongest]?.offsetY ?? 0) / TILE_SIZE + map.startSurfaceY + 4;
      expect(Math.max(...now)).toBeGreaterThan(0.5);
      expect(surface - middle).toBeGreaterThan(-2);
      expect(surface - middle).toBeLessThan(6);
    }
  });

  it("liegt nie auf Fels, der nicht nass war", () => {
    const start = map.startSurfaceY * TILE_SIZE;
    const wrong: string[] = [];
    let looked = 0;
    for (const { id, offsetY } of layers) {
      const image = landscape.drawLayer(id);
      for (let y = 0; y < image.height && y + offsetY < 0; y++) {
        for (let x = 0; x < image.width; x++) {
          const world = start + offsetY + y;
          if (![-8, 0, 8].every((step) => isRock(x + step, world) && isRock(x, world + step))) continue;
          looked++;
          if ((image.data[(y * image.width + x) * 4 + 3] ?? 0) > 0) wrong.push(`${id} ${x},${world}`);
        }
      }
    }
    expect(looked).toBeGreaterThan(1000);
    expect(wrong.slice(0, 3)).toEqual([]);
  });

  it("liegt nie über einem Restsee", () => {
    const after = createWorld(map, content.tiles)({ tileChanges: [], water: { surfaceY: map.startSurfaceY, lowering: null, pools: [] } });
    const wrong: string[] = [];
    // Das Riffbecken und die Schleusenmulde bleiben voll.
    for (const { id, offsetY } of layers) {
      const image = landscape.drawLayer(id);
      const first = offsetY / TILE_SIZE + map.startSurfaceY;
      for (let row = 0; row < image.height / TILE_SIZE; row++) {
        for (const column of [13, 15, 17, 24, 25]) {
          const y = first + row;
          if (y < 24 || y > 26 || after.isSolid(column, y)) continue;
          if (area(image, column * TILE_SIZE + 2, row * TILE_SIZE, 12, TILE_SIZE).some((line) => line.some((value, i) => i % 4 === 3 && value > 0))) wrong.push(`${id} ${column},${y}`);
        }
      }
    }
    expect(wrong).toEqual([]);
  });

  it("die Sprüche, an denen das stürzende Wasser hängt, gibt es wirklich und in dieser Reihenfolge", () => {
    const ids = isPouring.map((condition) => (condition.is === "not" ? condition.condition : condition)).map((condition) => (condition.is === "messageReceived" ? condition.message : ""));
    const starts = ids.map((id) => funk.messages.find((message) => message.id === id)?.start.on.on);
    expect(starts).toEqual(["waterLoweringStarted", "waterLoweringFinished"]);
  });

  it("Wasserfälle stehen nur an Kanten, die man nicht abbauen kann, und lösen sich mit ihrem Rinnsal ab", () => {
    const all = landscape.scenery(map);
    const falls = all.filter(({ id }) => id.startsWith("sturz-"));
    const names = new Set(falls.map(({ id }) => id.split("-")[1]));
    expect(names.size).toBe(3);
    for (const name of names) {
      const trickle = all.find(({ id }) => id === `rinnsal-${name}`);
      const top = Math.min(...falls.filter(({ id }) => id.startsWith(`sturz-${name}-`)).map(({ y }) => y)) - 1;
      const isHard = (x: number) => map.rows[top]?.[x] === "#";
      const near = Math.round(trickle?.x ?? 0);
      const edge = [near, near - 1, near + 1].find((x) => isHard(x) !== isHard(x - 1)) ?? Number.NaN;
      expect(edge).not.toBeNaN();
      // Es endet auf Fels, der bleibt. Liegt darauf etwas zum Abbauen, geht es dahinter weiter.
      const under = isHard(edge) ? edge - 1 : edge;
      const pieces = falls.filter(({ id }) => id.startsWith(`sturz-${name}-`));
      const floor = Math.max(...pieces.map(({ y }) => y));
      expect([name, map.rows[floor]?.[under], trickle?.y]).toEqual([name, "#", floor]);
      const covered = [...pieces, ...(trickle ? [trickle] : [])].filter(({ y }) => !".H".includes(map.rows[y - 1]?.[under] ?? ""));
      expect(covered.filter(({ place }) => place !== "behindTerrain").map(({ id }) => id)).toEqual([]);
      for (const messages of [[], ["veit-meer-sinkt"], ["veit-meer-sinkt", "veit-weg"]]) {
        const g = testGame(content);
        g.patch({ progress: { ...g.state().progress, openedSluices: ["riffschleuse"], receivedMessages: messages } });
        const shown = [falls.find(({ id }) => id === `sturz-${name}-0`), trickle].filter((def) => def && allHold(g.state(), def.when, null));
        expect(shown.length).toBe(1);
      }
    }
  });
});

describe("Kulissen", () => {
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
    // Umgekehrt steht am Anfang nichts Trockenes im Meer.
    const sunken = landscape.scenery(map).filter(({ only, y }) => only === "dry" && y > map.startSurfaceY);
    expect(hidden(map.startSurfaceY, "dry")).toEqual(sunken.map(({ id }) => id));
  });

  it("beim Absenken ist immer genau ein Boot zu sehen, und nie eines in der Höhle darunter", () => {
    const worldOf = createWorld(map, content.tiles);
    const boats = landscape.scenery(map).filter(({ id }) => id.startsWith("boot"));
    for (let step = 0; step < 400; step++) {
      const surfaceY = map.startSurfaceY + 0.02 + step / 20;
      const world = worldOf({ water: { surfaceY, lowering: null, pools: [] }, tileChanges: [] });
      const shown = boats.filter((def) => isSceneryShown(def, surfaceY, world)).map(({ id }) => id);
      expect(shown, `Pegel ${surfaceY}`).toEqual([surfaceY > 15 ? "boot-trocken" : "boot"]);
    }
  });

  it("Kulissen dieser Karte tauchen auf keiner anderen auf", () => {
    // Nur die Handräder der übergebenen Karte bringen ihre eigenen Kulissen mit.
    const other = { ...map, id: "woanders" };
    expect(landscape.scenery(other)).toEqual(basinScenery(other));
    expect(landscape.scenery({ ...other, objects: [] })).toEqual([]);
  });

  it("alles, was man benutzen oder aufheben kann, hat ein eigenes Bild oder eine Kulisse an seiner Stelle", () => {
    const sceneries = landscape.scenery(map);
    for (const object of map.objects) {
      if (object.kind === "stranded") continue; // Nur ein Startpunkt. Das Tier zeichnet die Kampfebene.
      const image = art.drawObject(object, "default");
      // Der Platzhalter misst 14 × 14.
      expect([object.id, image?.width]).not.toEqual([object.id, 14]);
      if (image) continue;
      const [x, y] = [object.x + 0.5, object.y + 0.5];
      const covering = sceneries.filter((def) => {
        const [frame] = landscape.drawScenery(def.id);
        return frame && Math.abs(def.x - x) < frame.width / 2 / TILE_SIZE && y < def.y && y > def.y - frame.height / TILE_SIZE;
      });
      expect([object.id, covering.length > 0]).toEqual([object.id, true]);
    }
  });

  it("der Hebel steht an seinem Feld und rückt mit der ersten Schleuse eine Kerbe weiter", () => {
    expect(map.objects.find(({ id }) => id === "pegelhaus-hebel")).toMatchObject({ x: LEVER_COLUMN, y: HOUSE.floorRow });
    const houses = landscape.scenery(map).filter(({ id }) => id.startsWith("pegelhaus")).map((def) => ({ def, image: landscape.drawScenery(def.id)[0] }));
    expect(houses).toHaveLength(2);
    const [before, after] = houses.map(({ image }) => image);
    if (!before || !after) throw new Error("Das Haus hat kein Bild");
    const changed = Array.from({ length: before.width * before.height }, (_, i) => i).filter((i) => [0, 1, 2].some((c) => before.data[i * 4 + c] !== after.data[i * 4 + c]));
    const left = (houses[0]?.def.x ?? 0) * TILE_SIZE - before.width / 2;
    expect(changed.length).toBeGreaterThan(0);
    for (const i of changed) expect(Math.abs((left + (i % before.width)) / TILE_SIZE - LEVER_COLUMN - 0.5)).toBeLessThan(1.1);
  });

  // Kulissen stehen auch in den Kalkhöhlen unter dem Riff.
  const connected = joinSections([map, caves], 0);
  const start = createWorld(connected, content.tiles)({ tileChanges: [], water: { surfaceY: map.startSurfaceY, lowering: null, pools: [] } });
  const isSolid = (x: number, y: number) => start.isSolid(Math.floor(x), Math.floor(y));

  it("Tang, Krebse, Blasen und Pfützen stehen auf festem Boden", () => {
    const standing = landscape.scenery(map).filter(({ id }) => /^(olm$|(tang|krebs|blasen|tropfen|pfuetze|federn)-)/.test(id));
    expect(standing.length).toBeGreaterThan(15);
    expect(standing.filter(({ x, y }) => !isSolid(x, y) || isSolid(x, y - 1)).map(({ id }) => id)).toEqual([]);
  });

  it("steht nichts auf Boden und hängt nichts an Decken, die man abbauen kann", () => {
    const isRock = (x: number, y: number) => ["rock", "cave-stone"].includes(start.tileAt(Math.floor(x), Math.floor(y)) ?? "");
    // In der Ostgrotte gibt es keinen anderen Boden. Blasen und Tropfen fallen dort über einem Loch kaum auf.
    const things = landscape.scenery(map).filter(({ id }) => /^(olm$|(tang|krebs|blasen|tropfen|pfuetze|faeden|federn)-)/.test(id) && !id.endsWith("-grotte"));
    const loose = things.filter(({ id, x, y }) => {
      const height = (landscape.drawScenery(id)[0]?.height ?? 0) / TILE_SIZE;
      return !(id.startsWith("faeden") ? isRock(x, y - height + 0.1) : isRock(x, y));
    });
    const gulls = landscape.scenery(map).filter(({ id, y }) => id.startsWith("moewe-") && Number.isInteger(y));
    expect([...loose, ...gulls.filter(({ x, y }) => !isRock(x, y))].map(({ id }) => id)).toEqual([]);
  });

  it("Fische und Blasen hängen nie über dem sinkenden Meer", () => {
    const wetOnly = landscape.scenery(map).filter(({ id, only }) => /^(schwarm|blasen|garnelen)-/.test(id) && only === "wet");
    expect(wetOnly.length).toBeGreaterThan(3);
    for (const { when } of wetOnly) expect(when).toEqual([{ is: "not", condition: { is: "sluiceOpened", sluice: "riffschleuse" } }]);
  });

  it("Fische, Garnelen, Federn und der Olm sind im Wasser, solange das Meer hoch steht", () => {
    const shoals = landscape.scenery(map).filter(({ id }) => /^(olm$|(schwarm|garnelen|federn)-)/.test(id));
    expect(shoals.length).toBeGreaterThan(12);
    const stranded = shoals.filter(({ id, x, y }) => {
      const [image] = landscape.drawScenery(id);
      if (!image) return true;
      let [inWater, all] = [0, 0];
      for (let i = 0; i < image.width * image.height; i++) {
        if (image.data[i * 4 + 3] !== 255) continue;
        const [column, row] = [Math.floor(x + ((i % image.width) - image.width / 2) / TILE_SIZE), Math.floor(y + (Math.floor(i / image.width) - image.height) / TILE_SIZE)];
        all++;
        if (start.isWet(column, row) && !start.isSolid(column, row)) inWater++;
      }
      // Am Rand darf einer hinter einem Stein verschwinden.
      return inWater < 0.8 * all;
    });
    expect(stranded.map(({ id }) => id)).toEqual([]);
  });

  it("was im unteren Bogen wohnt, hat auch nach dem Absenken noch Wasser über sich", () => {
    const dry = createWorld(connected, content.tiles)({ tileChanges: [], water: { surfaceY: 31, lowering: null, pools: [] } });
    const low = landscape.scenery(map).filter(({ y, only }) => y > map.rows.length && only !== "dry");
    expect(low.length).toBeGreaterThan(8);
    for (const { id, x, y } of low) {
      expect(dry.isWet(Math.floor(x), Math.floor(y - 0.5)), `${id} steht im Trockenen`).toBe(true);
      expect(y - (landscape.drawScenery(id)[0]?.height ?? 0) / TILE_SIZE, `${id} ragt heraus`).toBeGreaterThan(31);
    }
  });

  it("die Möwen am Schott warten, bis es unter ihren Füßen trocken ist", () => {
    const worldAt = (surfaceY: number) => createWorld(map, content.tiles)({ tileChanges: [], water: { surfaceY, lowering: null, pools: [] } });
    const pair = landscape.scenery(map).filter(({ id }) => id.startsWith("moewe-schott"));
    expect(pair.map((def) => [17.5, 18.1].map((level) => isSceneryShown(def, level, worldAt(level))))).toEqual([[false, true], [false, true]]);
  });

  it("Möwen sitzen nie unter Wasser, auch nicht, während es noch sinkt", () => {
    const gulls = landscape.scenery(map).filter(({ id }) => id.startsWith("moewe-"));
    expect(gulls.filter(({ only, y }) => only !== "dry" && y > map.startSurfaceY).map(({ id }) => id)).toEqual([]);
  });

  it.each([["nass", map.startSurfaceY], ["trocken", 31]] as const)("wohin man auch kommt, mindestens drei Dinge bewegen sich von selbst, %s", (_, surfaceY) => {
    const worldThen = createWorld(connected, content.tiles)({ tileChanges: [], water: { surfaceY, lowering: null, pools: [] } });
    const moving = landscape.scenery(map).filter((def) => (def.framesPerSecond || def.sway) && isSceneryShown(def, surfaceY, worldThen));
    const lonely: string[] = [];
    for (let y = 2; y < connected.rows.length; y++) {
      for (let x = 0; x < (connected.rows[0]?.length ?? 0); x++) {
        if (worldThen.isSolid(x, y) || !worldThen.isSolid(x, y + 1)) continue;
        // Halbes Bild am Laptop, in Feldern: 1366 × 768 bei dreifacher Vergrößerung.
        const seen = moving.filter((def) => Math.abs(def.x - x) < 14 && Math.abs(def.y - y) < 8);
        if (seen.length < 3) lonely.push(`${x},${y}: ${seen.map(({ id }) => id).join(" ")}`);
      }
    }
    expect(lonely).toEqual([]);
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

  describe("zwischen liegend und aufrecht", () => {
    const headings = ["level", "up", "down"] as const;
    const cases = headings.flatMap((heading) => [false, true].map((breathless) => [heading, breathless] as const));
    const turnOf = (heading: SwimHeading, breathless = false, slot = 0) => landscape.drawSwimTurn?.(heading, { slot, local: true, breathless }) ?? { frames: [], framesPerSecond: 1 };
    /** Alle gefüllten Bildpunkte, gemessen von der Mitte der Trefferfläche. */
    const dots = ({ width, height, data }: PixelImage, centerY = height / 2) =>
      Array.from({ length: width * height }, (_, i) => i)
        .filter((i) => (data[i * 4 + 3] ?? 0) > 0)
        .map((i) => ({ x: (i % width) - width / 2, y: Math.floor(i / width) - centerY }));
    type Dots = ReturnType<typeof dots>;
    /** So weit ist es höchstens von einem Bildpunkt des einen Bilds zum nächsten gefüllten des anderen. */
    const leap = (a: Dots, b: Dots) => {
      const farthest = (from: Dots, to: Dots) => Math.max(...from.map((p) => Math.min(...to.map((q) => Math.hypot(p.x - q.x, p.y - q.y)))));
      return Math.max(farthest(a, b), farthest(b, a));
    };
    const standing = (pose: PlayerPose, breathless: boolean) => {
      const [frame] = art.drawPlayer(pose, { ...look, breathless });
      return frame ? dots(frame, frame.height - 14) : [];
    };

    it("dauert es rund 0,15 Sekunden, in Bildern so groß wie die liegenden", () => {
      for (const [heading, breathless] of cases) {
        const { frames, framesPerSecond } = turnOf(heading, breathless);
        const [lying] = landscape.drawSwimmer(heading, { ...look, breathless });
        expect(frames.length / framesPerSecond).toBeCloseTo(0.15, 2);
        // So kann die Engine mittendrin die Reihe wechseln.
        expect([frames.length, framesPerSecond]).toEqual([turnOf("level").frames.length, turnOf("level").framesPerSecond]);
        for (const { width, height } of frames) expect([width, height]).toEqual([lying?.width, lying?.height]);
      }
    });

    it.each(cases)("springt nichts, auch nicht an den Enden: %s, knappe Luft %s", (heading, breathless) => {
      const turn = turnOf(heading, breathless).frames.map((frame) => dots(frame));
      const lying = landscape.drawSwimmer(heading, { ...look, breathless }).map((frame) => dots(frame));
      const [first = [], last = []] = [turn[0], turn.at(-1)];
      const steps = turn.slice(1).map((frame, i) => leap(turn[i] ?? [], frame));
      const ends = [...lying.map((frame) => leap(frame, first)), ...(["swim", "idle", "run"] as const).map((pose) => leap(last, standing(pose, breathless)))];
      const direct = Math.min(...(["swim", "idle"] as const).map((pose) => leap(lying[0] ?? [], standing(pose, breathless))));
      expect(Math.max(...steps)).toBeLessThanOrEqual(8);
      expect(Math.max(...ends)).toBeLessThan(direct);
    });

    it("stecken die Füße nie tiefer im Boden als an den Enden", () => {
      const FLOOR = 14;
      for (const [heading, breathless] of cases) {
        const bottom = (frame: PixelImage) => Math.max(...dots(frame).map(({ y }) => y)) + 1;
        const lying = Math.max(...landscape.drawSwimmer(heading, { ...look, breathless }).map(bottom));
        const turn = turnOf(heading, breathless).frames.map(bottom);
        expect(Math.max(...turn)).toBeLessThanOrEqual(Math.max(lying, FLOOR));
        expect(Math.max(...turn.slice(2))).toBeLessThanOrEqual(FLOOR);
        // Zum Schluss setzt sie auf, statt über dem Boden zu schweben.
        expect(turn.at(-1)).toBeGreaterThanOrEqual(FLOOR - 1);
      }
    });

    it("hängt der Schal in einem Stück am Nacken", () => {
      const isScarf = ({ width, data }: PixelImage, x: number, y: number) => {
        const [red = 0, green = 0, blue = 0, alpha = 0] = data.subarray((y * width + x) * 4, (y * width + x) * 4 + 4);
        return alpha > 0 && red > 150 && red > green * 1.1 && green > blue * 1.2;
      };
      for (const heading of headings) {
        for (const frame of turnOf(heading).frames) {
          const scarf = dots(frame).filter(({ x, y }) => isScarf(frame, x + frame.width / 2, y + frame.height / 2));
          const connected = scarf.slice(0, 1);
          for (const dot of connected) for (const other of scarf) if (!connected.includes(other) && Math.abs(other.x - dot.x) <= 1 && Math.abs(other.y - dot.y) <= 1) connected.push(other);
          expect(scarf.length).toBeGreaterThan(20);
          expect(connected).toHaveLength(scarf.length);
        }
      }
    });

    it("greift sie sich bei knapper Luft an den Hals", () => {
      for (const heading of headings) {
        const calm = turnOf(heading).frames;
        for (const [i, frame] of turnOf(heading, true).frames.entries()) {
          const before = calm[i];
          expect(dots(frame).some(({ x, y }) => before && alphaAt(before, x + frame.width / 2, y + frame.height / 2) === 0)).toBe(true);
        }
      }
    });

    it("bleibt jeder an der Schalfarbe zu erkennen", () => {
      for (const heading of headings) {
        const bySlot = [0, 1, 2, 3].map((slot) => turnOf(heading, false, slot).frames.map(({ data }) => String(data)));
        for (const i of bySlot[0]?.keys() ?? []) expect(new Set(bySlot.map((pictures) => pictures[i])).size).toBe(4);
      }
    });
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
