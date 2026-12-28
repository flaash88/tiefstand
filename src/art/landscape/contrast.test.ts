import { describe, expect, it, vi } from "vitest";
import { BLOCK_TILES, TILE_SIZE, type PixelImage } from "../../contracts";
import { loadContent } from "../../engine/content";
import { art } from "../index";
import { FOSSILS } from "../stilprobe/strata";
import { drawDummyCrab, drawDummyShot } from "./dummies";
import { landscape } from "./index";
import { luminance, Scene, share, type Tide } from "./testScene";

/** Misst an Bildern, ob man bei jedem Licht sieht, was sich bewegt und worauf man steht: mindestens 3 zu 1 zum Hintergrund. */
vi.setConfig({ testTimeout: 30_000 });

const { map } = loadContent();
const [DAY, DUSK, NIGHT] = [12 * 60, 18 * 60 + 40, 23 * 60];
const look = { slot: 0, local: true };
const first = (images: readonly PixelImage[]): PixelImage => {
  if (!images[0]) throw new Error("Bild fehlt");
  return images[0];
};
const middle = (values: readonly number[]) => values.toSorted((a, b) => a - b)[values.length >> 1] ?? 0;
/** `null`: gut zu sehen. Einzelne Punkte dürfen einmal vor etwas Gleichhellem liegen, der Umriss als Ganzes nicht. */
const complaint = (what: string, values: readonly number[], least = 0.75): string | null =>
  values.length > 8 && middle(values) >= 3 && share(values) >= least ? null : `${what}: Mitte ${middle(values).toFixed(1)}, ${Math.round(share(values) * 100)} % von ${values.length} Punkten`;

/** Der Schal hat eigene Farben, und die Sohlen stehen auf der Kante. Beides zählt nicht zum Umriss. */
const isScarf = ([red, green, blue]: readonly [number, number, number]) => red > 150 && red > green * 1.1 && green > blue * 1.2;

/** Spalte und Reihe des Feldes, in dem die Füße stehen. */
const PLACES: readonly (readonly [string, Tide, number, number, number, "stand" | "swim"])[] = [
  ["Tag, nass, offenes Wasser", "nass", DAY, 33, 15, "swim"],
  ["Tag, nass, Höhle", "nass", DAY, 45, 22, "swim"],
  ["Tag, trocken, Riff", "trocken", DAY, 33, 19, "stand"],
  ["Tag, trocken, Höhle", "trocken", DAY, 52, 22, "stand"],
  ["Tag, Hafen", "nass", DAY, 60, 7, "stand"],
  ["Abend, nass, offenes Wasser", "nass", DUSK, 33, 15, "swim"],
  ["Abend, trocken, Riff", "trocken", DUSK, 33, 19, "stand"],
  ["Nacht, nass, offenes Wasser", "nass", NIGHT, 33, 15, "swim"],
  ["Nacht, nass, tief", "nass", NIGHT, 86, 25, "swim"],
  ["Nacht, nass, Höhle", "nass", NIGHT, 43, 22, "swim"],
  ["Nacht, nass, neben einer Qualle", "nass", NIGHT, 51, 22, "swim"],
  ["Nacht, nass, Lampe der Schleuse", "nass", NIGHT, 25, 20, "swim"],
  ["Nacht, trocken, Riff", "trocken", NIGHT, 33, 19, "stand"],
  ["Nacht, trocken, Höhle", "trocken", NIGHT, 56, 22, "stand"],
  ["Nacht, Lampe im Haus", "nass", NIGHT, 56, 7, "stand"],
  ["Nacht, Laterne am Hafen", "nass", NIGHT, 47, 9, "stand"],
];
const viewAt = (x: number, y: number) => ({ x: Math.max(0, x - 80), y: Math.max(0, y - 80), width: 160, height: 100 });

describe("Man sieht bei jedem Licht, was sich bewegt", () => {
  it.each(PLACES)("die Figur: %s", (name, tide, minute, column, row, pose) => {
    const [x, y] = [column * TILE_SIZE + 8, (row + 1) * TILE_SIZE];
    const image = first(pose === "swim" ? landscape.drawSwimmer("level", look) : art.drawPlayer("idle", look));
    const [left, top] = pose === "swim" ? [x - image.width / 2, y - 14 - image.height / 2] : [x - image.width / 2, y - image.height];
    const values = new Scene(tide, minute, viewAt(x, y)).outlineOf(image, left, top, (color, up) => isScarf(color) || (pose === "stand" && up < 2));
    expect(complaint(name, values)).toBeNull();
  });

  const animals = landscape.scenery(map).filter(({ id }) => /^(krebs|schwarm|moewe-|qualle-\d$|riffbecken-direktor)/.test(id));
  const lights = [["nass", DAY], ["nass", NIGHT], ["trocken", DAY], ["trocken", NIGHT]] as const;
  it.each(lights)("die Tiere: %s um %i Minuten", (tide, minute) => {
    const seen = animals.filter(({ only, when }) => (only === undefined || only === (tide === "nass" ? "wet" : "dry")) && !(tide === "nass" && JSON.stringify(when ?? []).startsWith('[{"is":"sluiceOpened"')));
    expect(seen.length).toBeGreaterThan(5);
    // Bei einer Möwe sind Schnabel und Schwanz schon ein Viertel aller Punkte am Umriss.
    for (const { id, x, y } of seen) {
      const image = first(landscape.drawScenery(id));
      const [left, top] = [Math.round(x * TILE_SIZE - image.width / 2), Math.round(y * TILE_SIZE - image.height)];
      const view = { x: Math.max(0, left - 4), y: Math.max(0, top - 4), width: image.width + 8, height: image.height + 8 };
      expect(complaint(id, new Scene(tide, minute, view, {}, [id]).outlineOf(image, left, top, (_, up) => up < 2), image.width < 12 ? 0.5 : 0.6)).toBeNull();
    }
  });

  it.each(PLACES)("Gegner und Geschosse, an einer Attrappe: %s", (name, tide, minute, column, row) => {
    const [x, y] = [column * TILE_SIZE + 8, (row + 1) * TILE_SIZE];
    const scene = new Scene(tide, minute, viewAt(x, y));
    expect(complaint(name, scene.outlineOf(drawDummyShot(), x + 24, y - 20), 0.5)).toBeNull();
    const [crab, floor] = [drawDummyCrab(), [0, 1, 2].map((down) => row + 1 + down).find((at) => scene.isFloor(column, at))];
    expect(floor === undefined ? null : complaint(name, scene.outlineOf(crab, x - 10, floor * TILE_SIZE - crab.height, (_, up) => up < 2), 0.6)).toBeNull();
  });
});

describe("Man sieht bei jedem Licht, worauf man steht", () => {
  const whole = { x: 0, y: 0, width: (map.rows[0]?.length ?? 0) * TILE_SIZE, height: map.rows.length * TILE_SIZE };
  it.each([["nass", DAY, 0.68], ["nass", NIGHT, 0.8], ["trocken", DAY, 0.75], ["trocken", NIGHT, 0.8]] as const)("im ganzen Riff: %s um %i Minuten", (tide, minute, least) => {
    const values = new Scene(tide, minute, { ...whole, height: Math.floor(whole.height / (BLOCK_TILES * TILE_SIZE)) * BLOCK_TILES * TILE_SIZE }).treads();
    expect(middle(values)).toBeGreaterThanOrEqual(3.5);
    expect(share(values)).toBeGreaterThanOrEqual(least);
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
