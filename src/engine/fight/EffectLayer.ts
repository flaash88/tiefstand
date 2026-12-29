import type * as Phaser from "phaser";
import { TILE_SIZE, type ArtProvider, type EffectKind, type Vec2 } from "../../contracts";
import { DEPTH } from "../depth";
import type { Stage } from "../Stage";
import { addTexture } from "../textures";

const FRAME_SECONDS = 0.06;

interface Playing {
  readonly image: Phaser.GameObjects.Image;
  readonly frames: readonly string[];
  age: number;
}

/** Spielt gemalte Effekte aus src/art einmal ab. */
export class EffectLayer {
  private readonly frames = new Map<EffectKind, readonly string[]>();
  private playing: Playing[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly stage: Stage,
    private readonly art: Pick<ArtProvider, "drawEffect">,
    private readonly snap: (value: number) => number,
  ) {}

  /** `false`: Dafür gibt es noch kein Bild. */
  play(kind: EffectKind, { x, y }: Vec2, side: number): boolean {
    const frames = this.framesOf(kind);
    const [first] = frames;
    if (first === undefined) return false;
    const image = this.stage.put(this.scene.add.image(this.snap(x * TILE_SIZE), this.snap(y * TILE_SIZE), first), DEPTH.particles);
    this.playing.push({ image: image.setFlipX(side < 0), frames, age: 0 });
    return true;
  }

  update(seconds: number): void {
    this.playing = this.playing.filter((effect) => {
      effect.age += seconds;
      const frame = effect.frames[Math.floor(effect.age / FRAME_SECONDS)];
      if (frame === undefined) effect.image.destroy();
      else effect.image.setTexture(frame);
      return frame !== undefined;
    });
  }

  private framesOf(kind: EffectKind): readonly string[] {
    const known = this.frames.get(kind);
    if (known) return known;
    const keys = (this.art.drawEffect?.(kind) ?? []).map((image, i) => {
      const key = `effect-${kind}-${i}`;
      addTexture(this.scene.textures, key, image);
      return key;
    });
    this.frames.set(kind, keys);
    return keys;
  }
}
