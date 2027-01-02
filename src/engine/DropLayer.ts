import * as Phaser from "phaser";
import { TILE_SIZE, type ArtProvider, type DropId, type DropState, type PlayerId, type SlotStack } from "../contracts";
import type { GameSession } from "../core/soloSession";
import { drawGlow } from "./bundlePicture";
import { DEPTH } from "./depth";
import { pieceKey } from "./figureLook";
import type { Stage } from "./Stage";
import { addTexture } from "./textures";

const GLOW = "drop-glow";
/** Im Wasser wiegt es sich so weit auf und ab, in Bildpunkten der Welt. */
const SWAY = 1;
const SWAY_SECONDS = 3;
const PULSE_SECONDS = 3.4;
/** So lange fliegt es zur Figur, die es aufhebt. */
const FLIGHT_SECONDS = 0.28;
/** Liegt mehr davon da, sieht man es: hinten links, hinten rechts und vorn. In Bildpunkten der Welt. */
const PILE = [[0, 0], [-4, -1], [4, -2]] as const;
/** Ab so vielen kommt das nächste Stück dazu. */
const PILE_FROM = [1, 2, 6];

interface Shown {
  readonly images: readonly Phaser.GameObjects.Image[];
  readonly glow: Phaser.GameObjects.Image;
  readonly phase: number;
}

interface Flight {
  readonly image: Phaser.GameObjects.Image;
  readonly to: PlayerId;
  readonly from: { readonly x: number; readonly y: number };
  seconds: number;
}

/** So viele Stücke zeigt ein Haufen. */
export const pileSize = (count: number): number => PILE_FROM.filter((from) => count >= from).length;

/** Zeigt, was einzeln in der Welt liegt: weggeworfen, oder es passte nicht mehr in die Tasche. Es schimmert, damit es niemand übersieht. */
export class DropLayer {
  private readonly shown = new Map<DropId, Shown>();
  private flights: Flight[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly stage: Stage,
    private readonly session: GameSession,
    private readonly art: Pick<ArtProvider, "drawLoot">,
    private readonly snap: (value: number) => number,
  ) {
    const stop = session.events.on("dropCollected", ({ drop, player }) => {
      const [front] = this.shown.get(drop)?.images ?? [];
      if (!front) return;
      const image = this.stage.put(scene.add.image(front.x, front.y, front.texture.key).setOrigin(0.5, 1), DEPTH.particles);
      this.flights.push({ image, to: player, from: { x: front.x, y: front.y }, seconds: 0 });
    });
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, stop);
  }

  update(seconds: number, deltaSeconds: number): void {
    const { state, world } = this.session;
    const drops = state.drops ?? [];
    for (const drop of drops) {
      const shown = this.picture(drop);
      if (!shown) continue;
      const { position } = drop;
      const isAfloat = !world.isSolid(Math.floor(position.x), Math.floor(position.y));
      const sway = isAfloat ? Math.sin(((seconds + shown.phase) / SWAY_SECONDS) * 2 * Math.PI) * SWAY : 0;
      const x = position.x * TILE_SIZE;
      const y = position.y * TILE_SIZE + sway;
      for (const [index, image] of shown.images.entries()) {
        const [dx, dy] = PILE[index] ?? [0, 0];
        image.setPosition(this.snap(x + dx), this.snap(y + dy));
      }
      shown.glow.setPosition(this.snap(x), this.snap(y - 4)).setAlpha(0.45 + 0.2 * Math.sin(((seconds + shown.phase) / PULSE_SECONDS) * 2 * Math.PI));
    }
    if (this.shown.size > 0) {
      const lying = new Set(drops.map(({ id }) => id));
      for (const id of this.shown.keys()) if (!lying.has(id)) this.remove(id);
    }
    if (this.flights.length > 0) this.flights = this.flights.filter((flight) => this.fly(flight, deltaSeconds));
  }

  /** Meldet, ob es noch unterwegs ist. */
  private fly(flight: Flight, deltaSeconds: number): boolean {
    const { image, from, to } = flight;
    const finder = this.session.state.players.find(({ id }) => id === to);
    flight.seconds += deltaSeconds;
    const progress = flight.seconds / FLIGHT_SECONDS;
    if (!finder || progress >= 1) {
      image.destroy();
      return false;
    }
    const chest = (finder.position.y - this.session.content.tuning.player.height / 2) * TILE_SIZE;
    const eased = progress * progress;
    image.setPosition(this.snap(Phaser.Math.Linear(from.x, finder.position.x * TILE_SIZE, eased)), this.snap(Phaser.Math.Linear(from.y, chest, eased))).setAlpha(1 - eased);
    return true;
  }

  /** Ein Haufen, der wächst oder schrumpft, wird neu aufgestellt. */
  private picture({ id, stack }: DropState): Shown | null {
    const before = this.shown.get(id);
    const size = pileSize(stack.count);
    if (before?.images.length === size) return before;
    const texture = this.textureOf(stack);
    if (!texture) return null;
    this.remove(id);
    const { add } = this.scene;
    const glow = this.stage.put(add.image(0, 0, GLOW).setBlendMode(Phaser.BlendModes.ADD), DEPTH.bundles);
    // Das vordere Stück kommt zuletzt, damit es vor den anderen liegt.
    const images = Array.from({ length: size }, () => this.stage.put(add.image(0, 0, texture).setOrigin(0.5, 1), DEPTH.bundles));
    const shown: Shown = { images: images.toReversed(), glow, phase: before?.phase ?? this.shown.size * 0.7 };
    this.shown.set(id, shown);
    return shown;
  }

  private remove(id: DropId): void {
    const shown = this.shown.get(id);
    if (!shown) return;
    for (const image of shown.images) image.destroy();
    shown.glow.destroy();
    this.shown.delete(id);
  }

  private textureOf({ item: id, piece }: SlotStack): string | null {
    const { textures } = this.scene;
    const key = `drop-${id}-${pieceKey(piece)}`;
    if (textures.exists(key)) return key;
    const item = this.session.content.items.find((candidate) => candidate.id === id);
    const picture = item && this.art.drawLoot?.(item, piece);
    if (!picture) return null;
    addTexture(textures, key, picture);
    if (!textures.exists(GLOW)) addTexture(textures, GLOW, drawGlow());
    return key;
  }
}
