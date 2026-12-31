import type * as Phaser from "phaser";
import { TILE_SIZE, type ArtProvider, type GameState, type MapObject, type ObjectCondition, type PlayerState } from "../contracts";
import { isPresentFor } from "../core/objects";
import type { Stage } from "./Stage";
import { addTexture } from "./textures";
import type { TileArea } from "./TileLayer";

/** Bilder dürfen größer sein als ihr Feld. So weit neben dem Bildrand werden sie noch gezeichnet. */
const MARGIN = 4;

/** Zeigt die Objekte im Bild, solange sie da sind, und in ihrem aktuellen Zustand. */
export class ObjectLayer {
  private readonly images = new Map<MapObject, Phaser.GameObjects.Image>();
  private readonly keys = new Map<string, string | null>();

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly stage: Stage,
    private readonly art: ArtProvider,
    private readonly objects: readonly MapObject[],
    private readonly depthOf: (object: MapObject) => number,
  ) {}

  update(area: TileArea, state: GameState, viewer?: PlayerState): void {
    for (const object of this.objects) {
      if (!isNear(area, object) || !isPresentFor(state, viewer, object)) {
        this.images.get(object)?.setVisible(false);
        continue;
      }
      const key = this.textureFor(object, conditionOf(state, object));
      if (key === null) continue;
      let image = this.images.get(object);
      if (!image) {
        image = this.scene.add.image((object.x + 0.5) * TILE_SIZE, (object.y + 1) * TILE_SIZE, key).setOrigin(0.5, 1);
        this.stage.put(image, this.depthOf(object));
        this.images.set(object, image);
      }
      image.setVisible(true).setTexture(key);
    }
  }

  /** `null`, wenn dieses Objekt kein Bild hat. */
  private textureFor(object: MapObject, condition: ObjectCondition): string | null {
    const key = `object-${object.id}-${condition}`;
    const known = this.keys.get(key);
    if (known !== undefined) return known;
    const pixels = this.art.drawObject(object, condition);
    if (pixels) addTexture(this.scene.textures, key, pixels);
    this.keys.set(key, pixels && key);
    return pixels && key;
  }
}

const isNear = ({ left, right, top, bottom }: TileArea, { x, y }: MapObject) =>
  x >= left - MARGIN && x <= right + MARGIN && y >= top - MARGIN && y <= bottom + MARGIN;

function conditionOf({ progress }: GameState, { id }: MapObject): ObjectCondition {
  if (progress.openedSluices.includes(id)) return "opened";
  return progress.repairedSluices.includes(id) ? "repaired" : "default";
}
