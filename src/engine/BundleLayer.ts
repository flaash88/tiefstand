import * as Phaser from "phaser";
import { TILE_SIZE, type BundleId, type PixelImage, type PlayerId, type Vec2 } from "../contracts";
import type { GameSession } from "../core/soloSession";
import { drawGlow, drawPlainBundle } from "./bundlePicture";
import { DEPTH } from "./depth";
import type { Stage } from "./Stage";
import { addTexture } from "./textures";

const PICTURE = "bundle";
const GLOW = "bundle-glow";
/** Im Wasser wiegt es sich so weit auf und ab, in Bildpunkten der Welt. */
const SWAY = 1.2;
const SWAY_SECONDS = 3.2;
const PULSE_SECONDS = 2.6;
/** So lange fliegt es zur Figur, die es aufhebt. */
const FLIGHT_SECONDS = 0.28;

interface Shown {
  readonly image: Phaser.GameObjects.Image;
  readonly glow: Phaser.GameObjects.Image;
  /** Jedes schwingt für sich. */
  readonly phase: number;
  flight: { readonly to: PlayerId; readonly from: Vec2; seconds: number } | null;
}

/** Zeigt die Bündel: Sie leuchten, wiegen sich im Wasser und fliegen beim Aufheben zur Figur. */
export class BundleLayer {
  private readonly shown = new Map<BundleId, Shown>();

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly stage: Stage,
    private readonly session: GameSession,
    picture: PixelImage = drawPlainBundle(),
    private readonly snap: (value: number) => number,
  ) {
    addTexture(scene.textures, PICTURE, picture);
    addTexture(scene.textures, GLOW, drawGlow());
    session.events.on("bundleCollected", ({ bundle, player, left }) => {
      // Passte nicht alles hinein, bleibt es mit dem Rest liegen.
      if (left) return;
      const found = this.shown.get(bundle);
      if (found) found.flight = { to: player, from: { x: found.image.x, y: found.image.y }, seconds: 0 };
    });
  }

  update(seconds: number, deltaSeconds: number): void {
    const { state, world } = this.session;
    for (const { id, position } of state.bundles ?? []) {
      const { image, glow, phase } = this.shown.get(id) ?? this.add(id);
      const isAfloat = !world.isSolid(Math.floor(position.x), Math.floor(position.y));
      const sway = isAfloat ? Math.sin(((seconds + phase) / SWAY_SECONDS) * 2 * Math.PI) * SWAY : 0;
      const x = this.snap(position.x * TILE_SIZE);
      const y = this.snap(position.y * TILE_SIZE + sway);
      image.setPosition(x, y);
      glow.setPosition(x, y - image.height / 2).setAlpha(0.75 + 0.25 * Math.sin(((seconds + phase) / PULSE_SECONDS) * 2 * Math.PI));
    }
    for (const [id, bundle] of this.shown) {
      if (state.bundles?.some((other) => other.id === id)) continue;
      if (!bundle.flight || !this.fly(bundle, bundle.flight, deltaSeconds)) this.remove(id, bundle);
    }
  }

  /** Meldet, ob es noch unterwegs ist. */
  private fly({ image, glow }: Shown, flight: NonNullable<Shown["flight"]>, deltaSeconds: number): boolean {
    const finder = this.session.state.players.find(({ id }) => id === flight.to);
    flight.seconds += deltaSeconds;
    const progress = flight.seconds / FLIGHT_SECONDS;
    if (!finder || progress >= 1) return false;
    const chest = (finder.position.y - this.session.content.tuning.player.height / 2) * TILE_SIZE;
    const eased = progress * progress;
    const x = Phaser.Math.Linear(flight.from.x, finder.position.x * TILE_SIZE, eased);
    const y = Phaser.Math.Linear(flight.from.y, chest, eased);
    image.setPosition(this.snap(x), this.snap(y)).setAlpha(1 - eased);
    glow.setPosition(this.snap(x), this.snap(y)).setAlpha(1 - eased);
    return true;
  }

  private add(id: BundleId): Shown {
    const glow = this.stage.put(this.scene.add.image(0, 0, GLOW).setBlendMode(Phaser.BlendModes.ADD), DEPTH.bundles);
    const image = this.stage.put(this.scene.add.image(0, 0, PICTURE).setOrigin(0.5, 1), DEPTH.bundles);
    const bundle: Shown = { image, glow, phase: this.shown.size * 0.7, flight: null };
    this.shown.set(id, bundle);
    return bundle;
  }

  private remove(id: BundleId, { image, glow }: Shown): void {
    image.destroy();
    glow.destroy();
    this.shown.delete(id);
  }
}
