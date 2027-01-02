import * as Phaser from "phaser";
import { TILE_SIZE, type GameState, type PixelImage, type Vec2 } from "../contracts";
import type { World } from "../core/world";
import { DEPTH } from "./depth";
import type { LampLayer } from "./LampLayer";
import { createCarriedLamp } from "./landscape/carriedLamp";
import { brightnessAt, carriedShare, drawLampLight, FARTHEST, lampAlpha, shinesInto, type LampLight } from "./landscape/lamps";
import type { Stage } from "./Stage";
import { LiveTexture } from "./textures";
import type { TileArea } from "./TileLayer";

/** Wer gerade leuchtet: `at` ist die Mitte der Figur in Bildpunkten der Welt, `reach` in Feldern. */
export interface Bearer {
  readonly id: string;
  readonly at: Vec2;
  readonly reach: number;
}

interface Carried {
  readonly reach: number;
  readonly lamp: ReturnType<typeof createCarriedLamp>;
  readonly picture: PixelImage;
  readonly live: LiveTexture;
  readonly glow: Phaser.GameObjects.Image;
  /** Fehlt ohne Schleier. Dann bleibt nur der Schein. */
  readonly hole: Phaser.GameObjects.Image | null;
  light: LampLight;
  gloom: number;
  /** Stelle, für die das Bild gemalt ist, in ganzen Bildpunkten, und die Felder, die da galten. */
  drawnAt: Vec2 | null;
  drawnChanges: GameState["tileChanges"] | null;
}

/** Licht, das Figuren am Körper tragen, im Wasser wie an Land. Es wandert mit und wird nur neu gemalt, wenn sich die Figur bewegt. */
export class CarriedLampLayer {
  private readonly shown = new Map<string, Carried>();
  private pictures = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly stage: Stage,
    private readonly standing: LampLayer,
    private readonly isCalm: () => boolean,
  ) {}

  /** `night` von 0 am Tag bis 1. Läuft nach den festen Lampen, denn neben ihnen nimmt es sich zurück. */
  update(area: TileArea, world: World, { tileChanges }: Pick<GameState, "tileChanges">, seconds: number, night: number, bearers: readonly Bearer[]): void {
    const wanted = bearers.flatMap(({ id, at, reach: far }) => {
      const reach = Math.min(far, FARTHEST);
      const spot = { x: Math.round(at.x), y: Math.round(at.y) };
      const isSeen = reach > 0 && shinesInto({ x: spot.x / TILE_SIZE, y: spot.y / TILE_SIZE, reach: reach + 1 }, area);
      return isSeen ? [{ id, spot, reach }] : [];
    });
    for (const [id, carried] of this.shown) {
      if (!wanted.some((one) => one.id === id && one.reach === carried.reach)) this.remove(id, carried);
    }
    const lit = wanted.map(({ id, spot, reach }) => {
      const carried = this.shown.get(id) ?? this.add(id, world, tileChanges, spot, reach);
      this.move(carried, world, tileChanges, spot);
      return { carried, x: spot.x / TILE_SIZE, y: spot.y / TILE_SIZE };
    });
    lit.forEach(({ carried, x, y }, index) => {
      const others = lit.reduce((sum, other) => (other.carried === carried ? sum : sum + brightnessAt(other.carried.light, x, y)), 0);
      const dark = Math.max(night, carried.gloom);
      const alpha = lampAlpha(dark, carriedShare(this.standing.brightnessAt(x, y), others), seconds, index * 0.37, this.isCalm());
      carried.glow.setAlpha(alpha.glow);
      carried.hole?.setAlpha(alpha.hole).setVisible(dark > 0);
    });
  }

  private add(id: string, world: World, tileChanges: GameState["tileChanges"], spot: Vec2, reach: number): Carried {
    const lamp = createCarriedLamp();
    const { light, gloom } = lamp.shine(world, tileChanges, { x: spot.x / TILE_SIZE, y: spot.y / TILE_SIZE }, reach);
    const picture = drawLampLight(light);
    const live = new LiveTexture(this.scene.textures, `carried-lamp-${this.pictures++}`, picture);
    const image = () => this.scene.add.image(0, 0, live.key).setOrigin(0, 0);
    const glow = this.stage.put(image().setBlendMode(Phaser.BlendModes.SCREEN), DEPTH.lamps);
    const hole = this.stage.hasVeil ? this.stage.openVeil(image()) : null;
    const carried: Carried = { reach, lamp, picture, live, glow, hole, light, gloom, drawnAt: null, drawnChanges: null };
    this.shown.set(id, carried);
    return carried;
  }

  private move(carried: Carried, world: World, tileChanges: GameState["tileChanges"], spot: Vec2): void {
    const { drawnAt, reach, lamp, picture, live, glow, hole } = carried;
    if (drawnAt?.x === spot.x && drawnAt.y === spot.y && carried.drawnChanges === tileChanges) return;
    const { light, gloom } = lamp.shine(world, tileChanges, { x: spot.x / TILE_SIZE, y: spot.y / TILE_SIZE }, reach);
    live.paint(drawLampLight(light, picture));
    for (const image of [glow, hole]) image?.setPosition(light.left * TILE_SIZE, light.top * TILE_SIZE);
    Object.assign(carried, { light, gloom, drawnAt: spot, drawnChanges: tileChanges });
  }

  private remove(id: string, { live, glow, hole }: Carried): void {
    glow.destroy();
    hole?.destroy();
    this.scene.textures.remove(live.key);
    this.shown.delete(id);
  }
}
