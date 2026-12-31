import * as Phaser from "phaser";
import { TILE_SIZE, type ArtProvider, type ObjectId } from "../../contracts";
import { giftsOf } from "../../core/gifts";
import type { GameSession } from "../../core/soloSession";
import { drawGlow } from "../bundlePicture";
import { DEPTH } from "../depth";
import type { Stage } from "../Stage";
import { addTexture } from "../textures";

const GLOW = "gift-glow";
const PULSE_SECONDS = 3.4;

type Shown = readonly [image: Phaser.GameObjects.Image, glow: Phaser.GameObjects.Image, item: string];

/** Zeigt, was Gerettete abgelegt haben. Es schimmert nur, laut soll es nicht sein. Den Flug zur Figur zeigt `LootLayer`. */
export class GiftLayer {
  private readonly shown = new Map<ObjectId, Shown>();
  private seconds = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly stage: Stage,
    private readonly session: GameSession,
    private readonly snap: (value: number) => number,
    private readonly art: Pick<ArtProvider, "drawLoot">,
  ) {}

  update(seconds: number): void {
    this.seconds += seconds;
    const { content, state, world } = this.session;
    const gifts = giftsOf(content, state, world);
    for (const { spawn, item, position } of gifts) {
      const [image, glow] = this.shown.get(spawn) ?? this.add(spawn, item) ?? [];
      const [x, y] = [this.snap(position.x * TILE_SIZE), this.snap(position.y * TILE_SIZE)];
      image?.setPosition(x, y);
      glow?.setPosition(x, y - 3).setAlpha(0.45 + 0.2 * Math.sin((this.seconds / PULSE_SECONDS) * 2 * Math.PI));
    }
    for (const [spawn, [image, glow, item]] of this.shown) {
      if (gifts.some((gift) => gift.spawn === spawn && gift.item === item)) continue;
      image.destroy();
      glow.destroy();
      this.shown.delete(spawn);
    }
  }

  private add(spawn: ObjectId, id: string): Shown | null {
    const item = this.session.content.items.find((candidate) => candidate.id === id);
    const picture = item && this.art.drawLoot?.(item);
    if (!picture) return null;
    const { textures } = this.scene;
    const key = `gift-${id}`;
    if (!textures.exists(key)) addTexture(textures, key, picture);
    if (!textures.exists(GLOW)) addTexture(textures, GLOW, drawGlow());
    const glow = this.stage.put(this.scene.add.image(0, 0, GLOW).setBlendMode(Phaser.BlendModes.ADD), DEPTH.bundles);
    const image = this.stage.put(this.scene.add.image(0, 0, key).setOrigin(0.5, 1), DEPTH.bundles);
    const shown: Shown = [image, glow, id];
    this.shown.set(spawn, shown);
    return shown;
  }
}
