import { describe, expect, it, vi } from "vitest";
import { BLOCK_TILES, TILE_SIZE, type PixelImage, type StrandedLook } from "../../contracts";
import { loadContent } from "../../engine/content";
import { BOAT_HOOK } from "../combat/boatHook";
import { drawStranded } from "../combat/stranded";
import { art } from "../index";
import { FOSSILS } from "../stilprobe/strata";
import { drawDummyShot } from "./dummies";
import { mapEdges } from "./edges";
import { landscape } from "./index";
import { contrast, luminance, Scene, share, type Tide } from "./testScene";

/**
 * Misst an Bildern, ob man bei jedem Licht sieht, was sich bewegt und worauf man steht: mindestens 3 zu 1 zum Hintergrund.
 * Gemessen wird im ganzen Riff, denn an ausgesuchten Stellen sieht alles gut aus.
 */
vi.setConfig({ testTimeout: 60_000 });

const { map } = loadContent();
const [DAWN, DAY, DUSK, NIGHT] = [6 * 60, 12 * 60, 18 * 60 + 40, 23 * 60];
const look = { slot: 0, local: true };
const first = (images: readonly PixelImage[]): PixelImage => images[0] ?? raise("Bild fehlt");
const raise = (what: string): never => {
  throw new Error(what);
};
const middle = (values: readonly number[]) => values.toSorted((a, b) => a - b)[values.length >> 1] ?? 0;
const mean = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);

/** Die längste Strecke am Stück, auf der etwas gilt, in Bildpunkten. */
function longest(treads: ReturnType<Scene["treads"]>, holds: (contrast: number) => boolean): number {
  let [most, run, x, row] = [0, 0, 0, 0];
  for (const tread of treads) {
    if (tread.x !== x + 1 || tread.row !== row) run = 0;
    [x, row] = [tread.x, tread.row];
    run = holds(tread.contrast) ? run + 1 : 0;
    most = Math.max(most, run);
  }
  return most;
}

/** Der Schal hat eigene Farben, und die Sohlen stehen auf der Kante. Beides zählt nicht zum Umriss. */
const isScarf = ([red, green, blue]: readonly [number, number, number]) => red > 150 && red > green * 1.1 && green > blue * 1.2;
const isSole = (_: unknown, up: number) => up < 2;

const [COLUMNS, ROWS] = [map.rows[0]?.length ?? 0, Math.floor(map.rows.length / BLOCK_TILES) * BLOCK_TILES];
const whole = { x: 0, y: 0, width: COLUMNS * TILE_SIZE, height: ROWS * TILE_SIZE };
const at = (column: number, row: number) => map.rows[row]?.[column];
const isFree = (column: number, row: number) => at(column, row) === "." && at(column, row - 1) === ".";
const spots = Array.from({ length: COLUMNS * ROWS }, (_, i) => [i % COLUMNS, Math.floor(i / COLUMNS)] as const).filter(([column, row]) => row > 1 && column > 0 && column < COLUMNS - 1);

const CALM = { phase: "idle", moving: false, crust: "whole", wet: false, clinging: false, hurt: false, rescued: false } as const satisfies StrandedLook;
const drawCrab = (state: StrandedLook) => drawStranded({ behavior: "scuttle" }, state);
const CRABS = (["idle", "announce", "attack", "open", "down"] as const).flatMap((phase) =>
  (["whole", "cracked", "fading", "none", "wet", "hurt"] as const).map((skin) => {
    const isBare = skin === "wet" || skin === "hurt";
    return [`${phase} ${skin}`, drawCrab({ ...CALM, phase, crust: isBare ? "none" : skin, wet: skin === "wet", hurt: skin === "hurt" })] as const;
  }),
);

const HOOKED = { ...look, holds: BOAT_HOOK };
const ARMED_LOOKS = [
  ...(["idle", "run", "jump", "fall"] as const).map((pose) => [pose, art.drawPlayer(pose, HOOKED)] as const),
  ...(["windup", "strike", "recover"] as const).map((phase) => [phase, art.drawPlayer("idle", { ...HOOKED, action: { kind: "attack", weapon: BOAT_HOOK, heavy: phase === "recover", phase, aim: "level" } })] as const),
  ...(["dodge", "hurt"] as const).map((kind) => [kind, art.drawPlayer("idle", { ...HOOKED, action: { kind } })] as const),
];

/** Sammelt Messungen an vielen Stellen. Einzelne Punkte dürfen vor etwas Gleichhellem liegen, der Umriss als Ganzes nirgends. */
class Tally {
  private readonly shares: number[] = [];
  private readonly weak: string[] = [];
  add(what: string, values: readonly number[]): void {
    if (values.length < 8) return;
    this.shares.push(share(values));
    if (middle(values) < 3) this.weak.push(`${what} ${middle(values).toFixed(1)}`);
  }
  /** Was daran nicht stimmt. An einer Handvoll Stellen steht man genau vor Korallen, einer Lampe oder jemand anderem, dort darf es etwas weniger sein. */
  complaints(leastSpots: number, leastAverage: number): readonly string[] {
    const average = mean(this.shares);
    return [
      ...(this.shares.length < leastSpots ? [`nur ${this.shares.length} Stellen`] : []),
      ...(average < leastAverage ? [`im Schnitt nur ${Math.round(average * 100)} % der Punkte`] : []),
      ...(this.weak.length > 4 || this.weak.some((what) => Number(what.split(" ").at(-1)) < 2.2) ? this.weak : []),
    ];
  }
}

const LIGHTS: readonly (readonly [string, Tide, number])[] = (["nass", "trocken"] as const).flatMap((tide) =>
  ([["Morgen", DAWN], ["Tag", DAY], ["Abend", DUSK], ["Nacht", NIGHT]] as const).map(([name, minute]) => [`${name}, ${tide}`, tide, minute] as const),
);

describe.each(LIGHTS)("%s", (_, tide, minute) => {
  let known: Scene | null = null;
  const riff = () => (known ??= new Scene(tide, minute, whole));

  it("die Figur hebt sich überall ab, in jeder Haltung", () => {
    const tally = new Tally();
    const scene = riff();
    const headings = ["level", "up", "down"] as const;
    const swims = headings.flatMap((heading) => [[heading, landscape.drawSwimmer(heading, look)], [`Drehung ${heading}`, landscape.drawSwimTurn?.(heading, look).frames ?? []]] as const);
    const stands = (["idle", "run", "jump", "fall"] as const).map((pose) => [pose, art.drawPlayer(pose, look)] as const);
    const climbs = [["climb", art.drawPlayer("climb", look)]] as const;
    for (const [i, [column, row]] of spots.entries()) {
      const [x, y] = [column * TILE_SIZE + 8, (row + 1) * TILE_SIZE];
      const isDeep = tide === "nass" && row > map.startSurfaceY + 1;
      const isRoomy = [-1, 0, 1].every((dx) => [-1, 0, 1].every((dy) => at(column + dx, row + dy) === "."));
      const poses = isDeep ? (isRoomy && (column + row) % 3 === 0 ? swims : []) : at(column, row) === "H" ? climbs : isFree(column, row) && scene.isFloor(column, row + 1) ? stands : [];
      for (const [pose, frames] of poses) {
        // Reihum ein anderes Bild, so kommen alle dran.
        const image = frames[i % frames.length] ?? raise(pose);
        const top = isDeep ? y - 14 - image.height / 2 : y - image.height;
        tally.add(`${pose} ${column},${row}`, scene.outlineOf(image, x - image.width / 2, top, (color, up) => isScarf(color) || (!isDeep && up < 2)));
      }
    }
    expect(tally.complaints(80, 0.8)).toEqual([]);
  });

  it("die Figur mit dem Bootshaken, auch im Kampf", () => {
    const tally = new Tally();
    let count = 0;
    for (const [column, row] of spots) {
      if (!isFree(column, row) || at(column - 1, row) !== "." || at(column + 1, row) !== "." || !riff().isFloor(column, row + 1)) continue;
      const [name, frames] = ARMED_LOOKS[count % ARMED_LOOKS.length] ?? raise("Haltung fehlt");
      const image = frames[(Math.floor(count / ARMED_LOOKS.length) * 3 + count) % frames.length] ?? raise(name);
      count++;
      const [x, y] = [column * TILE_SIZE + 8 - image.width / 2, (row + 1) * TILE_SIZE - image.height];
      tally.add(`${name} ${column},${row}`, riff().outlineOf(image, x, y, (color, up) => isScarf(color) || up < 2, undefined, 2));
    }
    expect(tally.complaints(50, 0.8)).toEqual([]);
  });

  it("die Salzkrabbe in jedem Zustand, Geschosse an einer Attrappe", () => {
    const shot = drawDummyShot();
    const [crabs, shots] = [new Tally(), new Tally()];
    let count = 0;
    for (const [column, row] of spots) {
      if (!isFree(column, row) || at(column - 1, row) !== "." || at(column + 1, row) !== "." || !riff().isFloor(column, row + 1)) continue;
      const [x, y] = [column * TILE_SIZE, (row + 1) * TILE_SIZE];
      // Reihum ein anderer Zustand und ein anderes Bild, so kommen alle dran.
      const [name, frames] = CRABS[count % CRABS.length] ?? raise("Zustand fehlt");
      const crab = frames[(Math.floor(count / CRABS.length) * 3 + count) % frames.length] ?? raise(name);
      count++;
      crabs.add(`Krabbe ${name} ${column},${row}`, riff().outlineOf(crab, x + 8 - crab.width / 2, y - crab.height, isSole));
      shots.add(`Geschoss ${column},${row}`, riff().outlineOf(shot, x + 4, y - 18));
    }
    expect(crabs.complaints(50, 0.8)).toEqual([]);
    expect(shots.complaints(50, 0.95)).toEqual([]);
  });

  it("die Tiere und wer sonst noch da ist", () => {
    const seen = landscape
      .scenery(map)
      .filter(({ id }) => /^(krebs|schwarm|moewe-|qualle-\d$|riffbecken-direktor|veit(-links)?$)/.test(id))
      .filter(({ only, when }) => (only === undefined || only === (tide === "nass" ? "wet" : "dry")) && !(tide === "nass" && JSON.stringify(when ?? []).startsWith('[{"is":"sluiceOpened"')));
    const tally = new Tally();
    for (const { id, x, y } of seen) {
      const image = id.startsWith("veit") ? alone(first(landscape.drawScenery(id))) : first(landscape.drawScenery(id));
      const [left, top] = [Math.round(x * TILE_SIZE - image.width / 2), Math.round(y * TILE_SIZE - image.height)];
      const view = { x: Math.max(0, left - 4), y: Math.max(0, top - 4), width: image.width + 8, height: image.height + 8 };
      tally.add(id, new Scene(tide, minute, view, {}, [id]).outlineOf(image, left, top, isSole));
    }
    expect(tally.complaints(15, 0.8)).toEqual([]);
  });

  it("Stufen und Absprungkanten sind durchgehend hell", () => {
    const steps = riff().treads().filter(({ brink }) => brink === 1);
    const values = steps.map((tread) => tread.contrast);
    expect(values.length).toBeGreaterThan(800);
    expect(middle(values)).toBeGreaterThanOrEqual(3.5);
    // Der Rest liegt meist knapp darunter: Ritzen zwischen Steinen, Halme und Pfützen, ohne die jede Kante ein Strich wäre.
    expect(share(values)).toBeGreaterThanOrEqual(0.65);
    // Felder, die fast ganz darunter bleiben, etwa gleich über einer Lampe oder hinter dem Becken am Hafen.
    const weak = new Map<string, number>();
    for (const { column, row, contrast: value } of steps) if (value < 3) weak.set(`${column},${row}`, (weak.get(`${column},${row}`) ?? 0) + 1);
    expect([...weak].filter(([, columns]) => columns > 12).length).toBeLessThanOrEqual(8);
  });

  it("langer, flacher Boden ist kein Strich, verschwindet aber auch nicht", () => {
    const flat = riff().treads().filter(({ brink }) => brink < 0.1);
    expect(flat.length).toBeGreaterThan(500);
    const bright = share(flat.map((tread) => tread.contrast));
    expect(bright).toBeGreaterThan(0.12);
    expect(bright).toBeLessThan(0.5);
    // Nirgends mehr als zwei Felder am Stück hell und nirgends mehr als vier ohne einen Stein, an dem man den Boden erkennt.
    expect(longest(flat, (value) => value >= 3)).toBeLessThanOrEqual(2 * TILE_SIZE);
    expect(longest(flat, (value) => value < 2)).toBeLessThanOrEqual(4 * TILE_SIZE);
  });
});

/** Nur der Mann, ohne Helm, Dosen und Lampe links und rechts von ihm. */
function alone(image: PixelImage): PixelImage {
  const data = image.data.slice();
  for (let i = 0; i < image.width * image.height; i++) if (Math.abs((i % image.width) - 61) > 12) data[i * 4 + 3] = 0;
  return { ...image, data };
}

describe("Kanten bei Nacht", () => {
  it.each(["nass", "trocken"] as const)("scheinen kaum durch das, was jemand darauf baut, %s", (tide) => {
    // Die Nacht liegt vor allem und kennt nur die Karte vom Anfang. Ein grauer Block bekommt von ihr höchstens einen Hauch ab.
    const scene = new Scene(tide, NIGHT, whole);
    const shown = (x: number, y: number) => luminance(scene.veiled(x, y, [128, 118, 104]));
    const lines = mapEdges().filter(({ side, y }) => side === "top" && y > 4 && y < whole.height).map(({ x, y }) => contrast(shown(x, y), shown(x, y - 3)));
    expect(lines.length).toBeGreaterThan(1000);
    expect(middle(lines)).toBeLessThan(1.8);
  });
});

describe("Nacht unter Wasser", () => {
  const water = (minute: number) => {
    const scene = new Scene("nass", minute, { x: 5 * TILE_SIZE, y: 13 * TILE_SIZE, width: 160, height: 100 });
    return middle(Array.from({ length: 160 * 100 }, (_, i) => luminance(scene.colorAt(scene.view.x + (i % 160), scene.view.y + Math.floor(i / 160)))));
  };
  it("ist viel dunkler als jede Dämmerung", () => {
    expect(water(NIGHT)).toBeLessThan(water(DUSK) * 0.3);
  });
});

describe("Fels", () => {
  it("hat kein Fossil zweimal, und nie liegen zwei übereinander", () => {
    const drawn = FOSSILS.map(({ reach: [width, height], shape }) => {
      const dots: string[] = [];
      for (let y = -height; y <= height; y++) for (let x = -width; x <= width; x++) if (shape(x, y)) dots.push(`${x},${y}`);
      expect(dots.length).toBeGreaterThan(40);
      return dots.join(" ");
    });
    expect(new Set(drawn).size).toBe(FOSSILS.length);
    for (const [i, a] of FOSSILS.entries()) {
      for (const b of FOSSILS.slice(i + 1)) {
        const isApart = Math.abs(a.column - b.column) * TILE_SIZE > a.reach[0] + b.reach[0] || Math.abs(a.row - b.row) * TILE_SIZE > a.reach[1] + b.reach[1];
        expect(isApart).toBe(true);
      }
    }
  });
});
