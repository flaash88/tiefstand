import * as Phaser from "phaser";
import { type Mapping, mappingOf, rowsOf, type SmallPicture } from "./enlarge";

const UNIFORMS = `
uniform sampler2D uVeil;
uniform vec4 uVeilMap;
uniform float uVeiled;
uniform float uVeilOwn;`;
const PROCESS = `
    if (uVeiled > 0.5 && fragColor.a > 0.0) {
      vec4 veil = texture2D(uVeil, gl_FragCoord.xy * uVeilMap.xy + uVeilMap.zw);
      fragColor.rgb = fragColor.rgb * (1.0 - veil.a) + veil.rgb * fragColor.a * uVeilOwn;
    }`;

/**
 * Alles, was vor der Welt liegt, in kleinen Bildern: der Hauch Wasser, dann Nacht, Abendlicht und Nebel. Es kommt schon auf
 * die kleine Welt, statt nach dem Vergrößern mehrmals das ganze Bild zu überdecken.
 *
 * Figuren, Tiere und Wasserkante stehen dazwischen und kommen erst nach dem Vergrößern. Darum legt sich der Schleier auf
 * jedes von ihnen einzeln: `Bild * (1 - Schleier.a) + Schleier * Bild.a`. Über die schon verschleierte Welt gemischt, ergibt
 * das genau dasselbe wie ein Schleier zum Schluss über alles.
 */
export class Veil {
  private readonly layers;
  private readonly water;
  /** Schneiden Löcher in alles, was sonst im Schleier liegt. */
  private readonly lights;
  /** Vor Figuren, Tieren und Objekten: erst das Wasser, darüber die Ebenen. */
  private readonly front: Sheet;
  /** Vor der Wasserkante liegen nur die Ebenen. */
  private readonly frontOfSurface: Sheet;
  private readonly surfaces = new Set<Phaser.GameObjects.TileSprite>();
  private readonly things: Phaser.Renderer.WebGL.RenderNodes.BatchHandlerQuad;
  private readonly surface: Phaser.Renderer.WebGL.RenderNodes.BatchHandlerTileSprite;

  constructor(scene: Phaser.Scene, renderer: Phaser.Renderer.WebGL.WebGLRenderer) {
    const hidden = () => {
      const layer = scene.add.layer();
      layer.removeFromDisplayList();
      return layer;
    };
    this.layers = hidden();
    this.water = hidden();
    this.lights = hidden();
    this.front = new Sheet(scene, "small-veil");
    this.frontOfSurface = new Sheet(scene, "small-veil-surface");
    const { renderNodes: manager } = renderer;
    // Der Schleier bekommt die letzte Einheit, dort kommt er keinem anderen Bild in die Quere.
    const unit = renderer.maxTextures - 1;
    const { BatchHandlerQuad, BatchHandlerTileSprite } = Phaser.Renderer.WebGL.RenderNodes;
    this.things = cover(new BatchHandlerQuad(manager, { name: "VeiledQuad" }), this.front, unit);
    this.surface = cover(new BatchHandlerTileSprite(manager, { name: "VeiledTileSprite" }), this.frontOfSurface, unit);
  }

  addLayer(sprite: Phaser.GameObjects.GameObject): void {
    this.layers.add(sprite);
  }

  addWater(strip: Phaser.GameObjects.GameObject): void {
    this.water.add(strip);
  }

  addLight(light: Phaser.GameObjects.Image): void {
    this.lights.add(light.setBlendMode(Phaser.BlendModes.ERASE));
  }

  coverThing(image: Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.RenderNodes): void {
    image.setRenderNodeRole("BatchHandler", this.things);
  }

  /** Die Kante entsteht einmal und bleibt, darum muss sich hier niemand abmelden. */
  coverSurface(sprite: Phaser.GameObjects.TileSprite): void {
    this.surfaces.add(sprite);
    sprite.setRenderNodeRole("BatchHandler", this.surface);
  }

  /**
   * Malt den Schleier und liefert, was davon auf die kleine Welt gehört. `null`, wenn gerade nichts vor ihr liegt.
   */
  draw(small: SmallPicture, screenHeight: number, zoom: number): Phaser.GameObjects.Image | null {
    const layers = this.layers.list.some(isVisible) ? [this.layers] : [];
    const water = this.water.list.some(isVisible) ? [this.water] : [];
    const lights = this.lights.list.some(isVisible) ? [this.lights] : [];
    const edges = [...this.surfaces].filter(isVisible);
    const rows = { top: Math.min(...edges.map(({ y }) => y)), bottom: Math.max(...edges.map(({ y, height }) => y + height)) };
    this.frontOfSurface.draw(edges.length > 0 && layers.length > 0 ? [...layers, ...lights] : [], rowsOf(small, zoom, rows), screenHeight, zoom);
    const veils = [...water, ...layers];
    this.front.draw(veils.length > 0 ? [...veils, ...lights] : [], small, screenHeight, zoom);
    return this.front.isEmpty ? null : this.front.picture;
  }
}

const isVisible = (thing: Phaser.GameObjects.GameObject) => (thing as Phaser.GameObjects.Image).visible;

/** Ein kleines Bild, Bildpunkt auf Bildpunkt über dem der Welt. */
class Sheet {
  readonly picture: Phaser.GameObjects.Image;
  isEmpty = true;
  map: Mapping = [0, 0, 0, 0];
  private readonly texture: Phaser.Textures.DynamicTexture;

  constructor(
    scene: Phaser.Scene,
    private readonly key: string,
  ) {
    const texture = scene.textures.addDynamicTexture(key, 1, 1, false);
    if (!texture) throw new Error(`Das Bild ${key} gibt es schon`);
    this.texture = texture;
    this.picture = scene.make.image({ key }, false).setOrigin(0, 0);
  }

  get source(): Phaser.Renderer.WebGL.Wrappers.WebGLTextureWrapper | null {
    return this.texture.source[0]?.glTexture ?? null;
  }

  draw(things: readonly Phaser.GameObjects.Layer[], small: SmallPicture, screenHeight: number, zoom: number): void {
    this.isEmpty = things.length === 0 || small.height === 0;
    if (this.isEmpty) return;
    this.map = mappingOf(small, small.shift, screenHeight, zoom);
    const { texture, picture } = this;
    if (texture.width !== small.width || texture.height !== small.height) {
      texture.setSize(small.width, small.height, false);
      picture.setTexture(this.key).setOrigin(0, 0);
    }
    picture.setPosition(small.x, small.y);
    texture.camera.setScroll(small.x, small.y);
    texture.clear().draw([...things]).render();
  }
}

/** Legt den Schleier auf alles, was dieser Zeichner zeichnet. */
function cover<T extends Phaser.Renderer.WebGL.RenderNodes.BatchHandlerQuad>(node: T, sheet: Sheet, unit: number): T {
  node.programManager.addAddition({ name: "Veil", additions: { fragmentHeader: UNIFORMS, fragmentProcess: PROCESS } });
  // Sonst belegt Phaser in einem vollen Schwung auch die Einheit des Schleiers. Seine Einstellung `maxTexturesPerBatch` hilft
  // nicht, sie wird nicht ausgewertet.
  const limit = node.updateTextureCount.bind(node);
  node.updateTextureCount = (count = unit) => limit(Math.min(count, unit));
  node.updateTextureCount(node.maxTexturesPerBatch);
  const setup = node.setupUniforms.bind(node);
  node.setupUniforms = (context) => {
    setup(context);
    const { programManager } = node;
    programManager.setUniform("uVeiled", sheet.isEmpty ? 0 : 1);
    programManager.setUniform("uVeil", unit);
    programManager.setUniform("uVeilMap", sheet.map);
    // Ein Schein deckt nichts zu, er kommt nur dazu. Der Schleier dahinter ist dort schon im Bild.
    programManager.setUniform("uVeilOwn", context.blendMode === Phaser.BlendModes.ADD ? 0 : 1);
    if (!sheet.isEmpty) context.renderer.glTextureUnits.bind(sheet.source, unit);
  };
  return node;
}
