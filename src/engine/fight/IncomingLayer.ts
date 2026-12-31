import type * as Phaser from "phaser";
import { TILE_SIZE, type IncomingArt, type ViewRect } from "../../contracts";
import type { GameSession } from "../../core/soloSession";
import { DEPTH } from "../depth";
import type { Stage } from "../Stage";
import { addTexture } from "../textures";
import { flightsOf, signFor } from "./incoming";

const textureOf = (image: number) => `incoming-${image}`;
/** So lange leuchtet der Rand nach, wenn das Geschoss schon im Bild ist. */
const FADE_SECONDS = 0.15;

/** Fliegt etwas von außen herein, leuchtet vorher der Rand in dieser Richtung. Bild und Platz kommen aus src/art. */
export class IncomingLayer {
  private readonly shown = new Map<string, Phaser.GameObjects.Image>();

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly stage: Stage,
    private readonly session: GameSession,
    private readonly art: IncomingArt | undefined,
  ) {
    for (const [i, image] of (art?.draw() ?? []).entries()) addTexture(scene.textures, textureOf(i), image);
  }

  /** `coverOf`: was ein offenes Fenster verdeckt. Es zu messen kostet Zeit, darum nur, wenn wirklich etwas kommt. */
  update(seconds: number, view: ViewRect, coverOf: () => ViewRect | null): void {
    if (!this.art) return;
    for (const [id, image] of this.shown) {
      image.setAlpha(image.alpha - seconds / FADE_SECONDS);
      if (image.alpha > 0) continue;
      image.destroy();
      this.shown.delete(id);
    }
    const { content, state, world } = this.session;
    let cover: ViewRect | null | undefined;
    for (const { id, flight } of flightsOf(content, state, world)) {
      cover = cover === undefined ? coverOf() : cover;
      const place = signFor(this.art, flight, view, cover);
      if (!place) continue;
      const image = this.shown.get(id) ?? this.stage.put(this.scene.add.image(0, 0, textureOf(0)).setOrigin(0, 0.5), DEPTH.danger + 0.2);
      this.shown.set(id, image);
      image.setTexture(textureOf(place.image)).setPosition(place.x * TILE_SIZE, place.y * TILE_SIZE).setAngle(place.quarter * 90).setAlpha(1);
    }
  }
}
