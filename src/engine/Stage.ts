import * as Phaser from "phaser";
import type { Atmosphere, LayerDef } from "../contracts";
import { DEPTH, isVeiled } from "./depth";
import { enlargeShader, fitsShader, layerWindow, mappingOf, smallPictureOf, sticksToWorld } from "./enlarge";
import type { LayerPlace, Rect } from "./landscape/backdrop";
import { Veil } from "./Veil";

const WORLD_TEXTURE = "small-world";

/** Ebene hinter dem Gelände, so wie sie in diesem Bild steht. `place` ist `null`, wenn sie gerade nicht zu sehen ist. */
export interface FarLayer {
  readonly key: string;
  readonly width: number;
  readonly height: number;
  readonly alpha: number;
  readonly place: LayerPlace | null;
}

/**
 * Was sich nicht selbst bewegt, also alles bis zum Gelände, wird in seiner eigenen kleinen Größe gezeichnet und erst
 * zum Schluss vergrößert. Bei dreifacher Vergrößerung ist das ein Neuntel der Arbeit. Figuren, Tiere und Wasserkante
 * kommen danach einzeln darüber, damit sie weiter in feinen Schritten gleiten. Was vor ihnen liegt, etwa Wasser und
 * Nacht, ist der Schleier und wird ebenfalls klein gezeichnet.
 */
export class Stage {
  private readonly small: ReturnType<typeof createSmall> | null;
  private readonly veil: Veil | null;
  /** Zeichnet WebGL? Sonst ist es der Canvas-Fallback. */
  readonly usesWebGL: boolean;

  /** `layers`: Ebenen hinter dem Gelände. `front`: Ebenen vor der Welt. */
  constructor(
    private readonly scene: Phaser.Scene,
    layers: readonly LayerDef[],
    front: readonly LayerDef[],
  ) {
    const { renderer } = scene.game;
    // Ohne WebGL gibt es keinen Shader, und zu viele Ebenen fasst er nicht. Dann entsteht alles gleich in voller Größe.
    const isWebGL = renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer;
    this.usesWebGL = isWebGL;
    const canEnlarge = isWebGL && fitsShader(layers);
    const hasVeil = canEnlarge && front.length > 0 && front.every(sticksToWorld);
    this.veil = hasVeil ? new Veil(scene, renderer) : null;
    this.small = canEnlarge ? createSmall(scene, renderer, layers) : null;
  }

  /** Mischt die Bühne die Ebenen selbst? Sonst muss sie jemand als Bilder hinter das Gelände stellen. */
  get blendsLayers(): boolean {
    return this.small !== null;
  }

  /** Liegt vor der Welt der Schleier? Dann gehören das Wasser und die vorderen Ebenen auf ganze Bildpunkte der Welt. */
  get hasVeil(): boolean {
    return this.veil !== null;
  }

  /** Stellt etwas auf seinen Platz von hinten nach vorn. */
  put<T extends Phaser.GameObjects.Image | Phaser.GameObjects.TileSprite | Phaser.GameObjects.Rectangle>(object: T, depth: number): T {
    object.setDepth(depth);
    if (depth < DEPTH.scenery) this.small?.things.add(object);
    else if (depth < DEPTH.water) this.veil?.coverThing(object);
    else if (depth < DEPTH.surface) this.veil?.addWater(object);
    else if (object instanceof Phaser.GameObjects.TileSprite && depth < DEPTH.layersInFront) this.veil?.coverSurface(object);
    else if (isVeiled(depth)) this.veil?.addLayer(object);
    return object;
  }

  /** Wo dieses Bild deckt, wird der Schleier dünner. Nur, wenn es einen gibt. */
  openVeil(light: Phaser.GameObjects.Image): Phaser.GameObjects.Image {
    this.veil?.addLight(light);
    return light;
  }

  draw(view: Rect, zoom: number, usualZoom: number, seaY: number, layers: readonly FarLayer[], { sky, water }: Atmosphere): void {
    if (!this.small) {
      this.scene.cameras.main.setBackgroundColor(sky);
      return;
    }
    const { texture, things, picture } = this.small;
    const { width, height } = this.scene.scale;
    const small = smallPictureOf({ width, height }, view, zoom, usualZoom);
    if (texture.width !== small.width || texture.height !== small.height) texture.setSize(small.width, small.height, false);
    texture.camera.setScroll(small.x, small.y);
    const veil = this.veil?.draw(small, height, zoom);
    texture.clear().draw(things);
    // Halb durchsichtig bleibt er es auch hier: Die Ebenen dahinter scheinen danach genauso stark durch.
    if (veil) texture.draw(veil);
    texture.render();

    picture
      .setPosition(view.x, view.y)
      .setScale(view.width, view.height)
      .setTextures([WORLD_TEXTURE, ...layers.map(({ key }) => key)])
      .setUniform("uWorldMap", mappingOf(small, small.shift, height, zoom))
      .setUniform("uSea", height - Math.round((seaY - view.y) * zoom))
      .setUniform("uSkyColor", channels(sky))
      .setUniform("uSeaColor", channels(water));
    layers.forEach(({ place, alpha, ...size }, i) => {
      const window = place && layerWindow(place, size, view, height, zoom);
      picture
        .setUniform(`uAlpha${i}`, alpha)
        .setUniform(`uMap${i}`, window?.mapping ?? [0, 0, 0, 0])
        .setUniform(`uRows${i}`, window?.rows ?? [0, 0]);
    });
  }
}

function createSmall(scene: Phaser.Scene, renderer: Phaser.Renderer.WebGL.WebGLRenderer, layers: readonly LayerDef[]) {
  const texture = scene.textures.addDynamicTexture(WORLD_TEXTURE, 1, 1, false);
  if (!texture) throw new Error("Das kleine Bild der Welt gibt es schon");
  const things = scene.add.layer();
  things.removeFromDisplayList();
  const units = Object.fromEntries(layers.map((_, i) => [`uLayer${i}`, i + 1]));
  const picture = scene.add
    .shader({ name: "enlarge", fragmentSource: enlargeShader(layers.map(({ visible }) => visible)), initialUniforms: { uWorld: 0, ...units } }, 0, 0, 1, 1)
    .setOrigin(0, 0)
    .setDepth(DEPTH.enlarged)
    // Deckt alles zu, was vorher da war. Mischen wäre vergebliche Arbeit.
    .setBlendMode(renderer.addBlendMode([renderer.gl.ONE, renderer.gl.ZERO], renderer.gl.FUNC_ADD));
  return { texture, things, picture };
}

const channels = (color: number) => [(color >> 16) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255];
