import type * as Phaser from "phaser";
import { TILE_SIZE, type PlayerFocus } from "../contracts";

const COLOR = 0xffffff;

/**
 * Rahmen um das Feld, das Abbauen oder Bauen treffen würde. Beim Abbauen füllt er sich.
 * Bewusst aus Rechtecken: Für `Graphics` lädt Phaser beim ersten Anzeigen einen eigenen Shader, und das Spiel stockt.
 */
export class TargetMarker {
  private readonly fill: Phaser.GameObjects.Rectangle;
  private readonly parts: readonly { readonly shape: Phaser.GameObjects.Rectangle; readonly dx: number; readonly dy: number }[];

  constructor(scene: Phaser.Scene, depth: number) {
    const part = (dx: number, dy: number, width: number, height: number, alpha: number) => ({
      shape: scene.add.rectangle(0, 0, width, height, COLOR, alpha).setOrigin(0, 0).setDepth(depth).setVisible(false),
      dx,
      dy,
    });
    const fill = part(0, 0, TILE_SIZE, TILE_SIZE, 0.35);
    this.fill = fill.shape;
    this.parts = [
      fill,
      part(0, 0, TILE_SIZE, 1, 0.6),
      part(0, TILE_SIZE - 1, TILE_SIZE, 1, 0.6),
      part(0, 1, 1, TILE_SIZE - 2, 0.6),
      part(TILE_SIZE - 1, 1, 1, TILE_SIZE - 2, 0.6),
    ];
  }

  update({ targetTile, miningProgress }: PlayerFocus): void {
    for (const { shape, dx, dy } of this.parts) {
      shape.setVisible(targetTile !== null);
      if (targetTile) shape.setPosition(targetTile.x * TILE_SIZE + dx, targetTile.y * TILE_SIZE + dy);
    }
    const filled = Math.round(TILE_SIZE * miningProgress);
    this.fill.setScale(1, filled / TILE_SIZE);
    this.fill.y += TILE_SIZE - filled;
  }
}
