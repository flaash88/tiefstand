import type * as Phaser from "phaser";
import { TILE_SIZE, type PlayerFocus, type TileId } from "../contracts";
import { TILE_TEXTURE, tileFrame } from "./textures";

/** Messing beim Abbauen, wie alles, was zum Spieler gehört. Beim Bauen hell wie die Schrift. */
const MINING = 0xffb347;
const BUILDING = 0xf3ead4;
/** So lang sind die Winkel in den Ecken, in Bildpunkten. */
const CORNER = 4;

type Shape = Phaser.GameObjects.Rectangle | Phaser.GameObjects.Image;
interface Part {
  readonly shape: Shape;
  readonly dx: number;
  readonly dy: number;
}

/**
 * Zeigt das Feld, das Abbauen oder Bauen treffen würde. Abbauen: vier Winkel um das, was da ist, und es füllt sich.
 * Bauen: ein ganzer Rahmen, darin durchscheinend das Bauteil, wie es dann dort steht.
 * Bewusst aus Rechtecken: Für `Graphics` lädt Phaser beim ersten Anzeigen einen eigenen Shader, und das Spiel stockt.
 */
export class TargetMarker {
  private readonly fill: Phaser.GameObjects.Rectangle;
  private readonly ghost: Phaser.GameObjects.Image;
  private readonly mining: readonly Part[];
  private readonly building: readonly Part[];

  constructor(scene: Phaser.Scene, depth: number) {
    const put = <T extends Shape>(shape: T): T => {
      shape.setOrigin(0, 0).setDepth(depth).setVisible(false);
      return shape;
    };
    const bar = (color: number, alpha: number, dx: number, dy: number, width: number, height: number) => ({
      shape: put(scene.add.rectangle(0, 0, width, height, color, alpha)),
      dx,
      dy,
    });
    const last = TILE_SIZE - 1;
    const far = TILE_SIZE - CORNER;

    const fill = bar(MINING, 0.35, 0, 0, TILE_SIZE, TILE_SIZE);
    this.fill = fill.shape;
    this.mining = [
      fill,
      ...[0, last].flatMap((dy) => [0, far].map((dx) => bar(MINING, 0.9, dx, dy, CORNER, 1))),
      ...[0, last].flatMap((dx) => [1, far].map((dy) => bar(MINING, 0.9, dx, dy, 1, CORNER - 1))),
    ];

    this.ghost = put(scene.add.image(0, 0, TILE_TEXTURE).setAlpha(0.55));
    this.building = [
      { shape: this.ghost, dx: 0, dy: 0 },
      bar(BUILDING, 0.7, 0, 0, TILE_SIZE, 1),
      bar(BUILDING, 0.7, 0, last, TILE_SIZE, 1),
      bar(BUILDING, 0.7, 0, 1, 1, TILE_SIZE - 2),
      bar(BUILDING, 0.7, last, 1, 1, TILE_SIZE - 2),
    ];
  }

  /** Bis zum nächsten `update`. */
  hide(): void {
    for (const { shape } of [...this.mining, ...this.building]) shape.setVisible(false);
  }

  /** `building` ist die Kachel, die dort entstünde. `null`: Es wird abgebaut. */
  update({ targetTile, miningProgress, aimedObject }: PlayerFocus, building: { readonly tile: TileId; readonly isWet: boolean } | null): void {
    // Trifft die Hand ein Objekt, benutzt ein Klick dieses und baut nichts.
    const target = aimedObject ? null : targetTile;
    const show = (parts: readonly Part[], isShown: boolean) => {
      for (const { shape, dx, dy } of parts) {
        shape.setVisible(isShown);
        if (target) shape.setPosition(target.x * TILE_SIZE + dx, target.y * TILE_SIZE + dy);
      }
    };
    show(this.mining, target !== null && !building);
    show(this.building, target !== null && building !== null);
    if (building) this.ghost.setFrame(tileFrame(building.tile, building.isWet, 0));
    const filled = Math.round(TILE_SIZE * miningProgress);
    this.fill.setScale(1, filled / TILE_SIZE);
    this.fill.y += TILE_SIZE - filled;
  }
}
