import hollows from "../../../content/karten/kalkhoehlen.json";
import { BLOCK_TILES, TILE_SIZE, type GameState, type MapFile, type MapObject, type PixelImage, type TerrainBlock } from "../../contracts";
import { allHold } from "../../core/conditions";
import { joinSections } from "../../core/sections";
import { testGame } from "../../core/testGame";
import { createWorld } from "../../core/world";
import { loadContent } from "../../engine/content";
import { placeLayer, type Rect } from "../../engine/landscape/backdrop";
import { createPhases } from "../../engine/landscape/phases";
import { isSceneryShown, looksThatWay, placeScenery } from "../../engine/landscape/scenery";
import { patchAt, readTerrain } from "../../engine/landscape/terrain";
import { art } from "../index";
import { mapEdges } from "./edges";
import { landscape } from "./index";
import { caves, isOpen } from "./map";

/**
 * Setzt für Tests ein Bild so zusammen, wie es die Engine tut: Ferne, Rückwand, Kulissen, Gelände, dann der Schleier aus
 * Wasser, Nacht und Abendlicht. So lässt sich messen, was man wirklich sieht. Gehört nicht ins Spiel.
 */

const SIZE = BLOCK_TILES * TILE_SIZE;
const riff = loadContent();
/** Mit den Kalkhöhlen darunter: Ohne sie fehlt dem Riff der Abfluss. */
export const map = joinSections([riff.map, hollows as MapFile], 0);
const content = { ...riff, map };
const START = map.startSurfaceY * TILE_SIZE;

export type Tide = "nass" | "trocken";

const read = (() => {
  const worldOf = createWorld(map, content.tiles);
  const g = testGame(content);
  const wet = g.state();
  g.patch({ progress: { ...wet.progress, openedSluices: ["riffschleuse"] } });
  g.run(0.1);
  const { after } = createPhases(content, worldOf)(g.state());
  if (!after) throw new Error("Das Absenken hat nicht begonnen");
  const dry: GameState = { ...g.state(), water: after.water, tileChanges: after.tileChanges };
  const of = (state: GameState) => ({ state, world: worldOf(state), terrain: readTerrain(worldOf(state), state.water, map.startSurfaceY, undefined, art.isPiece) });
  return { nass: of(wet), trocken: of(dry) };
})();

const remember = <T>(make: (key: string) => T) => {
  const known = new Map<string, T>();
  return (key: string): T => {
    const found = known.get(key) ?? make(key);
    known.set(key, found);
    return found;
  };
};
const layerImage = remember((id) => landscape.drawLayer(id));
const sceneryImage = remember((id) => landscape.drawScenery(id)[0]);
const blockAt = remember((key) => {
  const [tide = "nass", column = "0", row = "0"] = key.split(" ");
  return landscape.drawBlock({ ...patchAt(read[tide as Tide].terrain, Number(column), Number(row)), takesShade: true });
});

type Rgb = readonly [number, number, number];
const rgb = (color: number): Rgb => [(color >> 16) & 255, (color >> 8) & 255, color & 255];

const linear = (value: number) => (value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4);
/** Leuchtdichte nach WCAG, 0 bis 1. */
export function luminance([red, green, blue]: Rgb): number {
  return 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);
}
export const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/** Eine Spalte der Kante, auf der man steht. */
interface Tread {
  readonly x: number;
  readonly column: number;
  readonly row: number;
  readonly contrast: number;
  /** Wie nah eine Stufe oder Absprungkante ist, 0 bis 1. */
  readonly brink: number;
}
/** Die Kante liegt bis zu drei Bildpunkte neben ihrer Feldgrenze. */
const BRINKS = (() => {
  let known: ReadonlyMap<string, number> | null = null;
  return () => (known ??= new Map(mapEdges().filter(({ side }) => side === "top").map(({ x, y, brink }) => [`${x},${Math.round(y / TILE_SIZE)}`, brink])));
})();

const cave = caves();
/** In den Gängen der Kalkhöhlen stößt ein erhobener Hammer an die Decke. Was in den Fels ragt, verschluckt dort das Dunkel, und das soll so sein. */
const isInCaveRock = (x: number, y: number) => cave(x, y) > 0.5 && !isOpen(Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE));

/** Ein Ausschnitt der Welt, alles in Bildpunkten. */
export class Scene {
  readonly pixels: Float32Array;
  /** Was vor den Figuren liegt, mit eingerechneter Deckkraft. */
  private readonly veil: Float32Array;

  constructor(
    private readonly tide: Tide,
    minuteOfDay: number,
    readonly view: Rect,
    /** Ändert Felder der Karte, zum Ausprobieren. */
    progress: Partial<GameState["progress"]> = {},
    /** Diese Kulissen fehlen, damit man sie vor ihrem Hintergrund messen kann. */
    without: readonly string[] = [],
  ) {
    const { width, height } = view;
    const { state: before, world } = read[tide];
    const state = { ...before, progress: { ...before.progress, ...progress } };
    this.pixels = new Float32Array(width * height * 3);
    this.veil = new Float32Array(width * height * 4);
    const moment = { dryness: tide === "nass" ? 0 : 1, minuteOfDay };
    const { sky, water, waterAlpha } = art.atmosphere(moment);
    const seaY = state.water.surfaceY * TILE_SIZE;
    this.each((x, y) => this.put(x, y, rgb(y >= seaY ? water : sky), 1));

    const layers = (inFront: boolean, put: (x: number, y: number, color: Rgb, alpha: number) => void) => {
      for (const def of landscape.layers.filter((layer) => layer.inFront === inFront)) {
        const alpha = landscape.layerAlpha(def.id, moment);
        if (alpha <= 0) continue;
        const image = layerImage(def.id);
        const place = placeLayer(def, image.height, view, seaY, START, 0);
        if (!place) continue;
        const [first, shift] = [Math.ceil(place.y), place.tileY - place.y];
        for (let y = first; y < place.y + place.height; y++) {
          for (let x = view.x; x < view.x + width; x++) {
            const column = (((Math.floor(place.tileX + x - view.x) % image.width) + image.width) % image.width) + Math.floor(y + shift) * image.width;
            put(x, y, [image.data[column * 4] ?? 0, image.data[column * 4 + 1] ?? 0, image.data[column * 4 + 2] ?? 0], (alpha * (image.data[column * 4 + 3] ?? 0)) / 255);
          }
        }
      }
    };
    layers(false, (x, y, color, alpha) => this.put(x, y, color, alpha));

    const blocks = (side: keyof TerrainBlock, put: (image: PixelImage, left: number, top: number) => void = (image, left, top) => this.stamp(image, left, top)) => {
      for (let row = Math.floor(view.y / SIZE); row * SIZE < view.y + height; row++) {
        for (let column = Math.floor(view.x / SIZE); column * SIZE < view.x + width; column++) {
          const image = blockAt(`${tide} ${column} ${row}`)?.[side];
          if (image) put(image, column * SIZE, row * SIZE);
        }
      }
    };
    const scenery = (place: string) => {
      for (const def of landscape.scenery(map)) {
        if (def.place !== place || without.includes(def.id) || !allHold(state, def.when, null) || !looksThatWay(def, state, map.objects) || !isSceneryShown(def, state.water.surfaceY, world)) continue;
        const image = sceneryImage(def.id);
        const { x, y } = placeScenery(def, state.water.surfaceY, 0);
        if (image) this.stamp(image, Math.round(x * TILE_SIZE - image.width / 2), Math.round(y * TILE_SIZE - image.height));
      }
    };
    blocks("back");
    scenery("behindTerrain");
    blocks("front");
    scenery("behindFigures");
    for (const object of map.objects.filter((item: MapObject) => allHold(state, item.when, null))) {
      const image = art.drawObject(object, "default");
      if (image) this.stamp(image, Math.round((object.x + 0.5) * TILE_SIZE - image.width / 2), (object.y + 1) * TILE_SIZE - image.height);
    }

    const cover = (x: number, y: number, color: Rgb, alpha: number) => {
      const at = this.at(x, y) * 4;
      for (let i = 0; i < 3; i++) this.veil[at + i] = (this.veil[at + i] ?? 0) * (1 - alpha) + (color[i] ?? 0) * alpha;
      this.veil[at + 3] = (this.veil[at + 3] ?? 0) * (1 - alpha) + alpha;
    };
    const sea = world.sea();
    this.each((x, y) => {
      const [column, row] = [Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE)];
      const isWet = world.isSolid(column, row) ? y >= seaY : sea[world.indexOf(column, row)] === 1 || world.isInPool(column, row);
      if (isWet && y >= Math.min(seaY, row * TILE_SIZE)) cover(x, y, rgb(water), waterAlpha);
    });
    blocks("shade", ({ width: columns, data }, left, top) => {
      for (let i = 0; i < data.length / 4; i++) {
        const [x, y, alpha] = [left + (i % columns), top + Math.floor(i / columns), data[i * 4 + 3] ?? 0];
        if (alpha > 0 && this.isInside(x, y)) cover(x, y, [data[i * 4] ?? 0, data[i * 4 + 1] ?? 0, data[i * 4 + 2] ?? 0], alpha / 255);
      }
    });
    layers(true, cover);
    this.each((x, y) => this.set(x, y, this.veiled(x, y, this.colorAt(x, y))));
  }

  private at = (x: number, y: number) => (Math.round(y) - this.view.y) * this.view.width + Math.round(x) - this.view.x;
  private isInside = (x: number, y: number) => x >= this.view.x && y >= this.view.y && x < this.view.x + this.view.width && y < this.view.y + this.view.height;

  private each(visit: (x: number, y: number) => void): void {
    const { x: left, y: top, width, height } = this.view;
    for (let y = top; y < top + height; y++) for (let x = left; x < left + width; x++) visit(x, y);
  }

  colorAt(x: number, y: number): Rgb {
    const at = this.at(x, y) * 3;
    return [this.pixels[at] ?? 0, this.pixels[at + 1] ?? 0, this.pixels[at + 2] ?? 0];
  }

  private set(x: number, y: number, color: Rgb): void {
    this.pixels.set(color, this.at(x, y) * 3);
  }

  private put(x: number, y: number, color: Rgb, alpha: number): void {
    const under = this.colorAt(x, y);
    this.set(x, y, [0, 1, 2].map((i) => (under[i] ?? 0) * (1 - alpha) + (color[i] ?? 0) * alpha) as unknown as Rgb);
  }

  private stamp({ width, height, data }: PixelImage, left: number, top: number): void {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const at = (y * width + x) * 4;
        const alpha = data[at + 3] ?? 0;
        if (alpha > 0 && this.isInside(left + x, top + y)) this.put(left + x, top + y, [data[at] ?? 0, data[at + 1] ?? 0, data[at + 2] ?? 0], alpha / 255);
      }
    }
  }

  /** So sieht eine Farbe an dieser Stelle hinter dem Schleier aus, wie in `engine/Veil.ts`. */
  veiled(x: number, y: number, color: Rgb): Rgb {
    const at = this.at(x, y) * 4;
    const alpha = this.veil[at + 3] ?? 0;
    return [0, 1, 2].map((i) => (color[i] ?? 0) * (1 - alpha) + (this.veil[at + i] ?? 0)) as unknown as Rgb;
  }

  /**
   * Wie gut sich ein Bild an dieser Stelle abhebt: je Punkt am Umriss das Verhältnis zum Hintergrund gleich daneben. Vor
   * Hellem trägt der dunkle Körper den Umriss, vor Dunklem die Lichtkante, darum zählt der bessere der beiden äußersten Punkte.
   * `depth`: so viele Punkte tief. Eine Stange mit dunkler Haut ist erst im zweiten hell.
   */
  outlineOf({ width, height, data }: PixelImage, left: number, top: number, isLeftOut: (color: Rgb, up: number) => boolean = () => false, failed?: (x: number, y: number) => void, depth = 1): readonly number[] {
    const isFilled = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height && (data[(y * width + x) * 4 + 3] ?? 0) > 200;
    const shown = (x: number, y: number) => {
      const at = (y * width + x) * 4;
      return luminance(this.veiled(left + x, top + y, [data[at] ?? 0, data[at + 1] ?? 0, data[at + 2] ?? 0]));
    };
    /** Der Hintergrund, samt dem eigenen Schein: Eine Qualle leuchtet auch sich selbst weg. */
    const around = (x: number, y: number): Rgb => {
      const under = this.colorAt(left + x, top + y);
      const at = (y * width + x) * 4;
      const alpha = x >= 0 && y >= 0 && x < width && y < height ? (data[at + 3] ?? 0) / 255 : 0;
      if (alpha === 0) return under;
      const glow = this.veiled(left + x, top + y, [data[at] ?? 0, data[at + 1] ?? 0, data[at + 2] ?? 0]);
      return [0, 1, 2].map((i) => (under[i] ?? 0) * (1 - alpha) + (glow[i] ?? 0) * alpha) as unknown as Rgb;
    };
    const found: number[] = [];
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
        if (!isFilled(x, y) || !this.isInside(left + x, top + y) || isInCaveRock(left + x, top + y)) continue;
        // Umriss ist, was in seiner Zeile oder Spalte ganz außen liegt. Der Spalt zwischen zwei Beinen gehört nicht dazu.
        const isOutermost = sides.some(([dx, dy]) => {
          for (let step = 1; step < Math.max(width, height); step++) if (isFilled(x + dx * step, y + dy * step)) return false;
          return true;
        });
        if (!isOutermost) continue;
        let [sum, count] = [0, 0];
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            if (isFilled(x + dx, y + dy) || !this.isInside(left + x + dx, top + y + dy)) continue;
            sum += luminance(around(x + dx, y + dy));
            count++;
          }
        }
        const at = (y * width + x) * 4;
        if (count === 0 || isLeftOut([data[at] ?? 0, data[at + 1] ?? 0, data[at + 2] ?? 0], height - 1 - y)) continue;
        const inner = Array.from({ length: depth }, (_, i) => sides.map(([dx, dy]) => [x + dx * (i + 1), y + dy * (i + 1)] as const)).flat();
        const own = [shown(x, y), ...inner.filter(([ix, iy]) => isFilled(ix, iy)).map(([ix, iy]) => shown(ix, iy))];
        const best = Math.max(...own.map((value) => contrast(value, sum / count)));
        found.push(best);
        if (best < 3) failed?.(left + x, top + y);
      }
    }
    return found;
  }

  /**
   * Dasselbe für jede Kante im Ausschnitt, auf der man stehen kann: das hellste oder dunkelste der obersten drei Bildpunkte
   * gegen das, was dicht darüber ist. Wo Algen und Korallen wachsen, sieht man die.
   */
  treads(): readonly Tread[] {
    const { world } = read[this.tide];
    const { x: left, y: top, width, height } = this.view;
    const found: Tread[] = [];
    const isOpaque = (x: number, y: number) => {
      const [column, row] = [Math.floor(x / SIZE), Math.floor(y / SIZE)];
      const front = blockAt(`${this.tide} ${column} ${row}`)?.front;
      return front ? (front.data[((y - row * SIZE) * SIZE + x - column * SIZE) * 4 + 3] ?? 0) === 255 : false;
    };
    for (let row = Math.ceil(top / TILE_SIZE) + 1; (row + 1) * TILE_SIZE <= top + height; row++) {
      for (let x = left; x < left + width; x++) {
        const column = Math.floor(x / TILE_SIZE);
        const isFree = [1, 2].every((up) => map.rows[row - up]?.[column] === ".");
        if (!world.isSolid(column, row) || !isFree || map.rows[row]?.[column] === "C") continue;
        const edge = [-3, -2, -1, 0, 1, 2, 3, 4].map((dy) => row * TILE_SIZE + dy).find((y) => [0, 1, 2].every((dy) => isOpaque(x, y + dy)));
        if (edge === undefined) continue;
        // Der mittlere von mehreren Punkten darüber, sonst entschiede ein einzelner Halm.
        const above = [3, 4, 5, 6, 7].map((up) => luminance(this.colorAt(x, edge - up))).toSorted((a, b) => a - b)[2] ?? 0;
        const best = Math.max(...[0, 1, 2].map((dy) => contrast(luminance(this.colorAt(x, edge + dy)), above)));
        found.push({ x, column, row, contrast: best, brink: BRINKS().get(`${x},${row}`) ?? 0 });
      }
    }
    return found;
  }

  /** Steht in diesem offenen Feld Wasser? */
  isWet(column: number, row: number): boolean {
    const { world } = read[this.tide];
    return world.sea()[world.indexOf(column, row)] === 1 || world.isInPool(column, row);
  }

  /** Kann man auf diesem Feld stehen, und ist darüber Platz? */
  isFloor(column: number, row: number): boolean {
    const { world } = read[this.tide];
    return world.isSolid(column, row) && !world.isSolid(column, row - 1);
  }

  /** Stempelt ein Bild hinter den Schleier, damit man das Gemessene auch ansehen kann. */
  show(image: PixelImage, left: number, top: number): void {
    const { width, height, data } = image;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const at = (y * width + x) * 4;
        const alpha = (data[at + 3] ?? 0) / 255;
        if (alpha > 0 && this.isInside(left + x, top + y)) this.put(left + x, top + y, this.veiled(left + x, top + y, [data[at] ?? 0, data[at + 1] ?? 0, data[at + 2] ?? 0]), alpha);
      }
    }
  }
}

/** Anteil der Punkte, die mindestens 3 zu 1 schaffen. */
export const share = (values: readonly number[], least = 3) => values.filter((value) => value >= least).length / Math.max(1, values.length);
