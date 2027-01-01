import type * as Phaser from "phaser";
import { TILE_SIZE, type ArtProvider, type EffectKind, type Vec2 } from "../../contracts";
import { DEPTH } from "../depth";
import type { Stage } from "../Stage";
import { addTexture } from "../textures";
import { isMuted, MUTED_ALPHA } from "./motion";

const FRAME_SECONDS = 0.06;

interface Layer {
  readonly image: Phaser.GameObjects.Image;
  readonly frames: readonly string[];
}

interface Playing {
  /** Der Effekt selbst und davor, was an ihm leuchtet. */
  readonly layers: readonly Layer[];
  age: number;
}

/** Spielt gemalte Effekte aus src/art einmal ab. */
export class EffectLayer {
  /** Je Effekt die Bilder in der Welt und die vor Nacht und Nebel. */
  private readonly frames = new Map<EffectKind, readonly (readonly string[])[]>();
  private playing: Playing[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly stage: Stage,
    private readonly art: Pick<ArtProvider, "drawEffect" | "drawEffectLight">,
    private readonly snap: (value: number) => number,
    private readonly isCalm: () => boolean,
  ) {}

  /** Malt sie, solange noch niemand zusieht. Beim ersten Schlag hielte das Malen sonst das Bild an. */
  prepare(kinds: readonly EffectKind[]): void {
    for (const kind of kinds) this.framesOf(kind);
  }

  /** `false`: Dafür gibt es noch kein Bild. */
  play(kind: EffectKind, { x, y }: Vec2, side: number): boolean {
    const all = this.framesOf(kind);
    // Was leuchtet, blitzt auch am Tag auf: Es steckt genauso im Bild darunter. Gedämpft fällt das Leuchten weg, der Rest ist blasser.
    const isPale = (all[1]?.length ?? 0) > 0 && isMuted(kind, this.isCalm());
    const layers = all.flatMap((frames, i) => {
      const [first] = frames;
      if (first === undefined || (i === 1 && isPale)) return [];
      const image = this.scene.add.image(this.snap(x * TILE_SIZE), this.snap(y * TILE_SIZE), first).setFlipX(side < 0).setAlpha(isPale ? MUTED_ALPHA : 1);
      return [{ image: this.stage.put(image, i === 0 ? DEPTH.particles : DEPTH.danger), frames }];
    });
    if (layers.length === 0) return false;
    this.playing.push({ layers, age: 0 });
    return true;
  }

  update(seconds: number): void {
    this.playing = this.playing.filter((effect) => {
      effect.age += seconds;
      const { layers } = effect;
      const frame = Math.floor(effect.age / FRAME_SECONDS);
      const isRunning = layers.some(({ frames }) => frame < frames.length);
      for (const { image, frames } of layers) {
        const texture = frames[frame];
        if (!isRunning) image.destroy();
        else if (texture === undefined) image.setVisible(false);
        else image.setTexture(texture);
      }
      return isRunning;
    });
  }

  private framesOf(kind: EffectKind): readonly (readonly string[])[] {
    const known = this.frames.get(kind);
    if (known) return known;
    const keys = [this.art.drawEffect?.(kind) ?? [], this.art.drawEffectLight?.(kind) ?? []].map((images, layer) =>
      images.map((image, i) => {
        const key = `effect-${kind}-${layer}-${i}`;
        addTexture(this.scene.textures, key, image);
        return key;
      }),
    );
    this.frames.set(kind, keys);
    return keys;
  }
}
