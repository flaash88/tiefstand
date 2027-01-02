import type * as Phaser from "phaser";
import {
  BLOCK_TILES,
  TILE_SIZE,
  type Atmosphere,
  type GameContent,
  type GameState,
  type LandscapeArt,
  type LayerDef,
  type MapObject,
  type Moment,
  type SceneryDef,
  type SurfaceArt,
  type TileDef,
  type Vec2,
} from "../../contracts";
import { allHold } from "../../core/conditions";
import type { World } from "../../core/world";
import { DEPTH, depthOf } from "../depth";
import type { FarLayer, Stage } from "../Stage";
import { addTexture } from "../textures";
import type { TileArea } from "../TileLayer";
import { type LayerPlace, placeLayer, type Rect, sizeOnScreen, surfaceRuns } from "./backdrop";
import { createBlocks, type Phase } from "./blocks";
import { distanceTo, isLayerInView } from "./decor";
import type { Painter, Urgency } from "./painter";
import { createParticles } from "./particles";
import { createPhases, type Phases } from "./phases";
import { basinOf, isSceneryShown, looksThatWay, placeScenery, sceneryOf, sinkWith } from "./scenery";
import { type BlockVersions, coversRow, dryLine, sliceBlock } from "./split";
import { areaOfBlocks, patchAt, readTerrain, type Terrain } from "./terrain";

const BLOCK_SIZE = BLOCK_TILES * TILE_SIZE;
/** So viele Blöcke um das Bild herum werden schon gemalt. */
const AHEAD = 1;
/** So viele Blöcke um das Bild herum bleiben im Speicher. Wer kurz umkehrt, soll nicht auf den Maler warten. */
const KEPT = 6;
/** Weiter weg als alles, was im Bild sein kann, in Feldern. */
const OUT_OF_VIEW = 1000;
const SIDES = ["back", "front", "shade"] as const;
const DEPTH_OF = { back: DEPTH.back, front: DEPTH.terrain, shade: DEPTH.shade } as const satisfies Record<Side, number>;
type Side = (typeof SIDES)[number];
/** Texturen eines Blocks und wo darin sie beginnen. */
type Picture = Readonly<Record<Side, { readonly key: string; readonly x: number; readonly y: number; readonly height: number } | null>>;

interface Layer {
  readonly def: LayerDef;
  readonly width: number;
  readonly height: number;
  /** `null`, wenn die Bühne sie mischt. */
  readonly sprite: Phaser.GameObjects.TileSprite | null;
}

/** Ebenen hinter dem Gelände, von hinten nach vorn. */
export const farLayers = ({ layers }: LandscapeArt) => layers.filter(({ inFront }) => !inFront);
/** Ebenen vor der Welt, von hinten nach vorn. */
export const frontLayers = ({ layers }: LandscapeArt) => layers.filter(({ inFront }) => inFront);

/** Was sich mit jedem Bild ändert. */
export interface LandscapeView {
  readonly area: TileArea;
  /** Bildausschnitt in Bildpunkten der Welt. */
  readonly rect: Rect;
  /** Zeit der Simulation. Steht das Spiel, steht auch das Meer. */
  readonly seconds: number;
  readonly world: World;
  readonly state: GameState;
  readonly moment: Moment;
  readonly colors: Atmosphere;
  /** Münder der Figuren unter Wasser, in Feldern. */
  readonly mouths: readonly Vec2[];
}

/** Zeigt alles aus `LandscapeArt`: gewachsenes Gelände, Hintergrund, Wasserkante, Kulissen und Teilchen. */
export class Landscape {
  private readonly blocks;
  private readonly phasesOf;
  private readonly particles;
  private readonly terrains: Record<Phase, { readonly from: unknown; readonly range: string; readonly terrain: Terrain } | null> = { now: null, after: null };
  private readonly blockImages = new Map<string, Phaser.GameObjects.Image>();
  private readonly far: readonly LayerDef[];
  private readonly layers = new Map<string, Layer>();
  private readonly sceneries: { readonly def: SceneryDef; readonly image: Phaser.GameObjects.Image; readonly frames: number }[] = [];
  private readonly particleImages: Phaser.GameObjects.Image[] = [];
  private readonly particleShapes = new Map<string, number>();
  private readonly surfaceSprites: Phaser.GameObjects.TileSprite[] = [];
  private surface: SurfaceArt | null = null;
  private readonly startSurfaceY: number;
  /** Wo die Abschnitte der Karte liegen, in Bildpunkten der Welt. */
  private readonly sections: ReadonlyMap<string, Pick<Rect, "x" | "width">>;
  private readonly deepSea: Phaser.GameObjects.Rectangle;
  private pictures = 0;
  /** So viele Ebenen und Kulissen fehlen noch, die schon im ersten Bild zu sehen sind. `null`: noch nichts bestellt. */
  private decorLeft: number | null = null;
  private lastSeconds = 0;
  /** Bis zu dieser Reihe zeigt das Gelände die trockene Fassung. */
  private dryY = 0;
  private isSinking = false;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly stage: Stage,
    private readonly art: LandscapeArt,
    private readonly painter: Painter,
    private readonly content: GameContent,
    private readonly worldOf: (ground: Pick<GameState, "water" | "tileChanges">) => World,
    private readonly snap: (value: number) => number,
    /** Steht vor dem Gelände statt darin. */
    private readonly isPiece: (tile: TileDef) => boolean = () => false,
  ) {
    this.far = stage.blendsLayers ? farLayers(art) : [];
    this.startSurfaceY = content.map.startSurfaceY;
    this.sections = new Map(
      (content.map.sections ?? [content.map]).map(({ id, x = 0, rows }) => [id, { x: x * TILE_SIZE, width: (rows[0]?.length ?? 0) * TILE_SIZE }]),
    );
    this.phasesOf = createPhases(content, worldOf);
    this.blocks = createBlocks<Picture>({
      // Bei jedem Maler liegt schon der nächste bereit, sonst rutscht Unwichtiges dazwischen.
      parallel: painter.parallel * 2,
      paint: async (patch) => {
        const block = await painter.block(patch);
        if (!block) return null;
        const name = `block-${this.pictures++}`;
        const add = (side: Side) => {
          const cut = block[side];
          if (!cut) return null;
          const key = `${name}-${side}`;
          addTexture(scene.textures, key, cut.image);
          return { key, x: cut.x, y: cut.y, height: cut.image.height };
        };
        return { back: add("back"), front: add("front"), shade: add("shade") };
      },
      drop: (picture) => {
        for (const side of SIDES) if (picture[side]) scene.textures.remove(picture[side].key);
      },
    });
    this.particles = createParticles(art.particles, Math.random);
    for (const { id } of art.particles) {
      const shapes = art.drawParticle(id);
      this.particleShapes.set(id, shapes.length);
      shapes.forEach((image, i) => addTexture(scene.textures, `particle-${id}-${i}`, image));
    }
    this.deepSea = scene.add.rectangle(0, 0, 1, 1).setOrigin(0, 0).setDepth(DEPTH.deepSea).setVisible(false);
  }

  /** Zählt hoch, sobald andere Felder als bisher ein Bild haben. */
  get changes(): number {
    return this.blocks.changes;
  }

  /** Hat dieses Feld ganz gewachsenes Gelände? Sonst müssen es einzelne Kacheln tun. Gilt ab dem letzten `update`. */
  covers(x: number, y: number, world: World): boolean {
    const def = world.defAt(x, y);
    if (def && this.isPiece(def)) return false;
    return coversRow(this.versionsOf(blockIndex(blockOf(x), blockOf(y), world)), y, this.dryY);
  }

  depthOf(object: MapObject): number {
    return depthOf(this.art.placeOf(object)).object;
  }

  /** Ist alles da, was man in diesem Ausschnitt sieht? */
  isReady(area: TileArea, world: World): boolean {
    return this.decorLeft === 0 && [...blocksIn(area, world, 0)].every(({ index }) => this.blocks.shown(index, "now") !== undefined);
  }

  /** Liefert die Ebenen, die die Bühne selbst hinter das Gelände mischt. */
  update(view: LandscapeView): readonly FarLayer[] {
    const { area, rect, seconds, world, state } = view;
    if (this.decorLeft === null) this.loadDecor(view);
    const phases = this.phasesOf(state);
    this.wantBlocks(area, world, phases);
    const seaY = this.snap(state.water.surfaceY * TILE_SIZE);
    this.dryY = dryLine(state.water, Math.max(state.water.lowering?.toY ?? 0, area.bottom + 1));
    this.isSinking = phases.after !== null;
    this.showBlocks(area, world, this.snap(this.dryY * TILE_SIZE));
    const far = this.far.map((def) => this.farLayer(def, view, seaY));
    this.showLayers(view, seaY);
    this.showSurface(view);
    this.showScenery(view);

    this.particles.update(Math.max(0, seconds - this.lastSeconds), {
      view: rect,
      mediumAt: (x, y) => {
        if (world.isUnderWater(x / TILE_SIZE, y / TILE_SIZE)) return "water";
        return world.isSolid(Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE)) ? null : "air";
      },
      mouths: view.mouths.map(({ x, y }) => ({ x: x * TILE_SIZE, y: y * TILE_SIZE })),
    });
    this.lastSeconds = seconds;
    this.showParticles();
    return far;
  }

  private wantBlocks(area: TileArea, world: World, { now, after }: Phases): void {
    const near = [...blocksIn(area, world, AHEAD)];
    const isNew = [this.readPhase("now", now, near), this.readPhase("after", after, near)].includes(true);
    if (isNew) {
      for (const phase of ["now", "after"] as const) {
        const terrain = this.terrains[phase]?.terrain;
        if (!terrain) this.blocks.forget(phase);
        else for (const { index, column, row } of near) this.blocks.want(index, phase, { ...patchAt(terrain, column, row), takesShade: this.stage.hasVeil });
      }
      const kept = new Set(Array.from(blocksIn(area, world, KEPT), ({ index }) => index));
      this.blocks.keep((index) => kept.has(index));
    }
    // Zuerst, was im Bild ist, von der Mitte nach außen: Dort steht die Figur, dort wird abgebaut.
    const inView = new Set(Array.from(blocksIn(area, world, 0), ({ index }) => index));
    const middle = { x: (area.left + area.right + 1) / 2, y: (area.top + area.bottom + 1) / 2 };
    this.blocks.work((index) => {
      const { column, row } = blockAt(index, world);
      const x = (column + 0.5) * BLOCK_TILES;
      const y = (row + 0.5) * BLOCK_TILES;
      return Math.hypot(x - middle.x, y - middle.y) + (inView.has(index) ? 0 : OUT_OF_VIEW);
    });
  }

  /** Liest das Gelände dieser Fassung unter diesen Blöcken. Liefert, ob es ein anderes ist als zuletzt. */
  private readPhase(phase: Phase, ground: Phases["after"], blocks: readonly BlockPlace[]): boolean {
    const known = this.terrains[phase];
    const [first, last] = [blocks[0], blocks.at(-1)];
    const range = `${first?.index}-${last?.index}`;
    if ((known?.from ?? null) === ground && (!known || known.range === range)) return false;
    this.terrains[phase] =
      ground && first && last ? { from: ground, range, terrain: readTerrain(this.worldOf(ground), ground.water, this.startSurfaceY, areaOfBlocks(first, last), this.isPiece) } : null;
    return true;
  }

  private versionsOf(index: number): BlockVersions<Picture> {
    return { now: this.blocks.shown(index, "now"), after: this.blocks.shown(index, "after"), isSinking: this.isSinking };
  }

  private showBlocks(area: TileArea, world: World, dryLineY: number): void {
    const visible = new Set<string>();
    for (const { index, column, row } of blocksIn(area, world, 0)) {
      const top = row * BLOCK_SIZE;
      for (const { phase, picture, from, to } of sliceBlock(this.versionsOf(index), dryLineY - top, BLOCK_SIZE)) {
        for (const side of SIDES) {
          const part = picture[side];
          if (!part) continue;
          const { key, x, y, height } = part;
          const [first, last] = [Math.max(from - y, 0), Math.min(to - y, height)];
          if (last <= first) continue;
          const name = `${index}-${phase}-${side}`;
          visible.add(name);
          let image = this.blockImages.get(name);
          if (!image) {
            image = this.stage.put(this.scene.add.image(0, 0, key).setOrigin(0, 0), DEPTH_OF[side]);
            this.blockImages.set(name, image);
          }
          if (image.texture.key !== key) image.setTexture(key);
          image.setPosition(column * BLOCK_SIZE + x, top + y).setCrop(0, first, image.width, last - first);
        }
      }
    }
    for (const [name, image] of this.blockImages) {
      if (visible.has(name)) continue;
      // Weg damit statt nur verstecken: Die Textur kann schon freigegeben sein.
      image.destroy();
      this.blockImages.delete(name);
    }
  }

  private placeOf({ def, height }: Layer, { rect, seconds }: Pick<LandscapeView, "rect" | "seconds">, seaY: number, alpha: number): LayerPlace | null {
    return alpha > 0 ? placeLayer(def, height, rect, seaY, this.startSurfaceY * TILE_SIZE, seconds, this.sectionOf(def)) : null;
  }

  private sectionOf({ section, inFront }: LayerDef) {
    return section !== undefined && inFront ? this.sections.get(section) : undefined;
  }

  private farLayer({ id }: LayerDef, view: LandscapeView, seaY: number): FarLayer {
    const layer = this.layers.get(id);
    if (!layer) return { key: "__DEFAULT", width: 1, height: 1, alpha: 0, place: null };
    const alpha = this.art.layerAlpha(id, view.moment);
    return { key: `layer-${id}`, width: layer.width, height: layer.height, alpha, place: this.placeOf(layer, view, seaY, alpha) };
  }

  /** Ebenen, die nicht die Bühne mischt: alles vor den Figuren, ohne WebGL auch der Hintergrund. */
  private showLayers(view: LandscapeView, seaY: number): void {
    const { rect, moment, colors, seconds } = view;
    // Im Schleier zählen nur ganze Bildpunkte der Welt, dort passt jede Ebene genau.
    const { hasVeil } = this.stage;
    const whole = { rect: wholePixels(rect), seconds };
    for (const layer of this.layers.values()) {
      const { def, sprite } = layer;
      if (!sprite) continue;
      const alpha = this.art.layerAlpha(def.id, moment);
      const isWhole = def.inFront && hasVeil;
      const snap = isWhole ? Math.round : this.snap;
      const place = isWhole ? this.placeOf(layer, whole, Math.round(seaY), alpha) : this.placeOf(layer, view, seaY, alpha);
      // Das Bild beginnt auf einem ganzen Bildpunkt, sonst flimmern die Pixel.
      const size = place && sizeOnScreen(place, snap, !this.stage.usesWebGL);
      sprite.setVisible(size !== null);
      if (!size) continue;
      sprite
        .setAlpha(alpha)
        .setPosition(place.x, size.y)
        .setSize(size.width, size.height)
        .setTilePosition(snap(place.tileX), snap(place.tileY));
    }
    if (this.stage.blendsLayers) return;
    const y = Math.max(seaY, rect.y);
    const height = rect.y + rect.height - y;
    this.deepSea.setVisible(height > 0).setFillStyle(colors.water).setPosition(rect.x, y).setDisplaySize(rect.width, Math.max(1, height));
  }

  private showSurface({ area, world, state, seconds }: LandscapeView): void {
    const runs = this.surface ? surfaceRuns(area, world, state.water) : [];
    runs.forEach(({ left, right, y }, i) => {
      if (!this.surface) return;
      const { frames, framesPerSecond, line } = this.surface;
      const key = `surface-${Math.floor(seconds * framesPerSecond) % frames.length}`;
      let sprite = this.surfaceSprites[i];
      if (!sprite) {
        sprite = this.stage.put(this.scene.add.tileSprite(0, 0, 1, frames[0]?.height ?? 1, key).setOrigin(0, 0), DEPTH.surface);
        this.surfaceSprites.push(sprite);
      }
      sprite
        .setVisible(true)
        .setTexture(key)
        .setPosition(left * TILE_SIZE, this.snap(y * TILE_SIZE) - line)
        .setSize((right - left) * TILE_SIZE, frames[0]?.height ?? 1)
        .setTilePosition(left * TILE_SIZE, 0);
    });
    for (const sprite of this.surfaceSprites.slice(runs.length)) sprite.setVisible(false);
  }

  private showScenery({ world, state, seconds, rect }: LandscapeView): void {
    for (const { def, image, frames } of this.sceneries) {
      const place = placeScenery(def, state.water.surfaceY, seconds);
      const [x, y] = [this.snap(place.x * TILE_SIZE), this.snap(place.y * TILE_SIZE)];
      const isNear =
        x + image.width / 2 > rect.x && x - image.width / 2 < rect.x + rect.width && y > rect.y && y - image.height < rect.y + rect.height;
      image.setVisible(
        isNear && allHold(state, def.when, null) && isSceneryShown(def, state.water.surfaceY, world) && looksThatWay(def, state, this.content.map.objects),
      );
      if (!image.visible) continue;
      const basin = basinOf(def, state, this.content.map.objects, world);
      const frame = def.basin?.shows === "turn" ? Math.round((basin?.share ?? 0) * (frames - 1)) : Math.floor(seconds * (def.framesPerSecond ?? 0)) % frames;
      const key = `scenery-${def.id}-${frame}`;
      if (image.texture.key !== key) image.setTexture(key);
      const { down, visible } = basin && def.basin?.shows === "surface" ? sinkWith(basin.drop, image.height, this.snap) : { down: 0, visible: image.height };
      image.setPosition(x, y + down).setCrop(0, 0, image.width, visible);
    }
  }

  private showParticles(): void {
    const shown = this.particles.shown();
    shown.forEach(({ def, shape, x, y, alpha }, i) => {
      const key = `particle-${def.id}-${Math.floor(shape * (this.particleShapes.get(def.id) ?? 1))}`;
      let image = this.particleImages[i];
      if (!image) {
        image = this.stage.put(this.scene.add.image(0, 0, key), DEPTH.particles);
        this.particleImages.push(image);
      }
      if (image.texture.key !== key) image.setTexture(key);
      image.setVisible(true).setPosition(this.snap(x), this.snap(y)).setAlpha(alpha);
    });
    for (let i = shown.length; i < this.particleImages.length; i++) this.particleImages[i]?.setVisible(false);
  }

  /** Bestellt alle Ebenen und Kulissen: zuerst, was im ersten Bild zu sehen ist, dann den Rest, Nahes vor Fernem. */
  private loadDecor({ area, rect, world, state, moment }: LandscapeView): void {
    const { surfaceY } = state.water;
    const jobs: { readonly distance: number; readonly load: (urgency: Urgency) => Promise<void> }[] = [
      { distance: 0, load: () => this.loadSurface() },
      ...this.art.layers.map((def, order) => ({
        distance: isLayerInView(def, this.art.layerAlpha(def.id, moment), rect, surfaceY * TILE_SIZE, this.sectionOf(def)) ? 0 : Infinity,
        load: (urgency: Urgency) => this.loadLayer(def, order, urgency),
      })),
      ...sceneryOf(this.content.map, this.art).map((def, order, all) => ({
        distance: Math.max(distanceTo(def, area, surfaceY), allHold(state, def.when, null) && isSceneryShown(def, surfaceY, world) ? 0 : 1),
        load: (urgency: Urgency) => this.loadScenery(def, order / all.length, urgency),
      })),
    ];
    const first = jobs.filter(({ distance }) => distance === 0);
    const rest = jobs.filter(({ distance }) => distance > 0).toSorted((a, b) => a.distance - b.distance);
    this.decorLeft = first.length;
    for (const { load } of first) void load("now").catch(reportMissing).finally(() => (this.decorLeft = (this.decorLeft ?? 0) - 1));
    for (const { load } of rest) void load("later").catch(reportMissing);
  }

  private async loadLayer(def: LayerDef, order: number, urgency: Urgency): Promise<void> {
    const cut = await this.painter.layer(def.id, urgency);
    if (!cut) return;
    const key = `layer-${def.id}`;
    addTexture(this.scene.textures, key, cut.image);
    const { width, height } = cut.image;
    const sprite = this.far.includes(def) ? null : this.scene.add.tileSprite(0, 0, 1, 1, key).setOrigin(0, 0).setVisible(false);
    if (sprite) this.stage.put(sprite, (def.inFront ? DEPTH.layersInFront : DEPTH.layers) + order / this.art.layers.length);
    this.layers.set(def.id, { def: { ...def, offsetY: def.offsetY + cut.y }, sprite, width, height });
  }

  private async loadScenery(def: SceneryDef, order: number, urgency: Urgency): Promise<void> {
    const frames = await this.painter.scenery(def.id, urgency);
    frames.forEach((image, i) => addTexture(this.scene.textures, `scenery-${def.id}-${i}`, image));
    const image = this.scene.add.image(0, 0, `scenery-${def.id}-0`).setOrigin(0.5, 1).setVisible(false);
    this.stage.put(image, depthOf(def.place).scenery + order);
    this.sceneries.push({ def, image, frames: frames.length });
  }

  private async loadSurface(): Promise<void> {
    const surface = await this.painter.surface();
    surface.frames.forEach((image, i) => addTexture(this.scene.textures, `surface-${i}`, image));
    this.surface = surface;
  }
}

/** Fehlt eine Kulisse, ist das kein Grund, nicht zu spielen. */
const reportMissing = (error: unknown) => console.error("Ein Teil der Landschaft fehlt", error);

/** Der kleinste Ausschnitt in ganzen Bildpunkten, der diesen enthält. */
const wholePixels = ({ x, y, width, height }: Rect): Rect => ({
  x: Math.floor(x),
  y: Math.floor(y),
  width: Math.ceil(width) + 1,
  height: Math.ceil(height) + 1,
});

const blockOf = (tile: number) => Math.floor(tile / BLOCK_TILES);
/** Laufende Nummer eines Blocks, zeilenweise ab dem Block mit dem linken oberen Feld der Welt. */
const blockIndex = (column: number, row: number, world: World) => (row - blockOf(world.top)) * blockColumns(world) + column - blockOf(world.left);
const blockAt = (index: number, world: World) => ({
  column: blockOf(world.left) + (index % blockColumns(world)),
  row: blockOf(world.top) + Math.floor(index / blockColumns(world)),
});
const blockColumns = ({ left, width }: World) => blockOf(width - 1) - blockOf(left) + 1;

interface BlockPlace {
  readonly index: number;
  readonly column: number;
  readonly row: number;
}

/** Blöcke, die der Ausschnitt berührt, dazu `margin` Blöcke ringsum. */
function* blocksIn(area: TileArea, world: World, margin: number): Generator<BlockPlace, void> {
  for (let row = Math.max(blockOf(world.top), blockOf(area.top) - margin); row <= Math.min(blockOf(world.height - 1), blockOf(area.bottom) + margin); row++) {
    for (let column = Math.max(blockOf(world.left), blockOf(area.left) - margin); column <= Math.min(blockOf(world.width - 1), blockOf(area.right) + margin); column++) {
      yield { index: blockIndex(column, row, world), column, row };
    }
  }
}
