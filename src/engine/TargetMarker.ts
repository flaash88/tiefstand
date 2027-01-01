import type * as Phaser from "phaser";
import { TILE_SIZE, type BuiltTile, type PlayerFocus, type TilePos } from "../contracts";
import { TILE_TEXTURE, tileFrame } from "./textures";

/** Messing beim Abbauen, wie alles, was zum Spieler gehört. Beim Bauen hell wie die Schrift. */
const MINING = 0xffb347;
const BUILDING = 0xf3ead4;
/** Rostrot durchgestrichen: Hier geht es nicht. */
const REFUSED = 0xc4553a;
const REFUSED_WOOD = 0xe8a898;
/** So lang sind die Winkel in den Ecken, in Bildpunkten. */
const CORNER = 4;

type Shape = Phaser.GameObjects.Rectangle | Phaser.GameObjects.Image;
interface Part {
  readonly shape: Shape;
  readonly dx: number;
  readonly dy: number;
  /** Zählt von der Unterkante. Sonst von oben, und seitlich wächst es mit, wenn das Ziel zwei Felder hoch ist. */
  readonly isLow?: boolean;
  readonly grows?: boolean;
  /** Ist das Ziel mehrere Felder breit: bleibt am rechten Rand, oder zieht sich mit in die Breite. */
  readonly isRight?: boolean;
  readonly widens?: boolean;
}

/**
 * Zeigt das Feld, das Abbauen oder Bauen treffen würde. Abbauen: vier Winkel um das, was da ist, und es füllt sich.
 * Bauen: ein ganzer Rahmen, darin durchscheinend das Bauteil, wie es dann dort steht.
 * Bewusst aus Rechtecken: Für `Graphics` lädt Phaser beim ersten Anzeigen einen eigenen Shader, und das Spiel stockt.
 */
export class TargetMarker {
  private readonly fill: Phaser.GameObjects.Rectangle;
  /** Das Bauteil, das untere Feld zuerst. */
  private readonly ghosts: readonly Phaser.GameObjects.Image[];
  private readonly mining: readonly Part[];
  private readonly building: readonly Part[];
  private readonly refused: readonly Part[];

  constructor(scene: Phaser.Scene, depth: number) {
    const last = TILE_SIZE - 1;
    const far = TILE_SIZE - CORNER;
    const put = <T extends Shape>(shape: T): T => {
      shape.setOrigin(0, 0).setDepth(depth).setVisible(false);
      return shape;
    };
    const bar = (color: number, alpha: number, dx: number, dy: number, width: number, height: number): Part => ({
      shape: put(scene.add.rectangle(0, 0, width, height, color, alpha)),
      dx,
      dy,
      isLow: dy >= far,
      grows: height > CORNER && height >= TILE_SIZE - 2,
      isRight: dx >= far,
      widens: width === TILE_SIZE,
    });

    this.fill = put(scene.add.rectangle(0, 0, TILE_SIZE, TILE_SIZE, MINING, 0.35));
    this.mining = [
      ...[0, last].flatMap((dy) => [0, far].map((dx) => bar(MINING, 0.9, dx, dy, CORNER, 1))),
      ...[0, last].flatMap((dx) => [1, far].map((dy) => bar(MINING, 0.9, dx, dy, 1, CORNER - 1))),
    ];

    this.ghosts = [0, 1].map(() => put(scene.add.image(0, 0, TILE_TEXTURE).setAlpha(0.55)));
    this.building = [
      bar(BUILDING, 0.7, 0, 0, TILE_SIZE, 1),
      bar(BUILDING, 0.7, 0, last, TILE_SIZE, 1),
      bar(BUILDING, 0.7, 0, 1, 1, TILE_SIZE - 2),
      bar(BUILDING, 0.7, last, 1, 1, TILE_SIZE - 2),
    ];
    this.refused = [
      // Schräg von Ecke zu Ecke, aus kleinen Stücken, damit es im Raster der Pixel bleibt.
      ...Array.from({ length: TILE_SIZE / 2 }, (_, i) => ({ ...bar(REFUSED, 1, i * 2, TILE_SIZE - 2 - i * 2, 2, 2), isLow: true, isRight: false, widens: true })),
      bar(REFUSED, 0.9, 0, 0, TILE_SIZE, 1),
      bar(REFUSED, 0.9, 0, last, TILE_SIZE, 1),
      bar(REFUSED, 0.9, 0, 1, 1, TILE_SIZE - 2),
      bar(REFUSED, 0.9, last, 1, 1, TILE_SIZE - 2),
    ];
  }

  /** Bis zum nächsten `update`. */
  hide(): void {
    for (const shape of [this.fill, ...this.ghosts]) shape.setVisible(false);
    for (const { shape } of [...this.mining, ...this.building, ...this.refused]) shape.setVisible(false);
  }

  /**
   * `building` sind die Kacheln, die dort entstünden, leer bei allem, was kein Bauteil ist. `null`: Es wird abgebaut, und zwar mit `isTall`
   * auch das Feld darüber. `width`: so viele Felder nach rechts.
   */
  update(
    focus: PlayerFocus,
    building: { readonly tiles: readonly BuiltTile[]; readonly isWet: boolean } | null,
    isTall: boolean,
    width = 1,
  ): void {
    this.hide();
    const { buildPreview, miningProgress } = focus;
    const target = markedTile(focus, building !== null);
    if (!target) return;
    const [left, bottom] = [target.x * TILE_SIZE, (target.y + 1) * TILE_SIZE];
    const rows = building ? Math.max(1, building.tiles.length) : isTall ? 2 : 1;
    const height = rows * TILE_SIZE;
    const isRefused = building !== null && Boolean(buildPreview?.problem);
    for (const { shape, dx, dy, isLow, grows, isRight, widens } of building ? (isRefused ? this.refused : this.building) : this.mining) {
      const barHeight = shape.height + (grows ? height - TILE_SIZE : 0);
      shape
        .setVisible(true)
        .setPosition(left + (widens ? dx * width : dx + (isRight ? (width - 1) * TILE_SIZE : 0)), isLow ? bottom - TILE_SIZE + dy : bottom - height + dy)
        .setScale(widens ? width : 1, barHeight / shape.height);
    }
    building?.tiles.forEach(({ x, y, tile }, i) =>
      this.ghosts[i]
        ?.setVisible(true)
        .setPosition(x * TILE_SIZE, y * TILE_SIZE)
        .setFrame(tileFrame(tile, building.isWet, 0))
        .setTint(isRefused ? REFUSED_WOOD : 0xffffff),
    );
    const filled = building ? 0 : Math.round(height * miningProgress);
    this.fill
      .setVisible(filled > 0)
      .setPosition(left, bottom - filled)
      .setScale(width, filled / TILE_SIZE);
  }
}

/** Dieses Feld bekommt den Rahmen. Trifft die Hand ein Objekt, eine Tür, eine Truhe oder einen Werkplatz, benutzt der Klick sie und baut nichts. */
export function markedTile({ targetTile, buildPreview, aimedObject, nearbyTile, nearbyStorage, nearbyStation }: PlayerFocus, isBuilding: boolean): TilePos | null {
  if (aimedObject) return null;
  if (!isBuilding) return targetTile;
  return nearbyTile?.isAimed || nearbyStorage?.isAimed || nearbyStation?.isAimed ? null : (buildPreview?.at ?? null);
}
