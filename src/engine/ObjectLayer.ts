import type * as Phaser from "phaser";
import { TILE_SIZE, type ArtProvider, type GameState, type MapObject, type ObjectCondition } from "../contracts";
import { isPresent } from "../core/objects";
import { addTexture } from "./textures";

/** Zeigt die Objekte der Karte, solange sie da sind, und in ihrem aktuellen Zustand. */
export class ObjectLayer {
  private readonly images = new Map<MapObject, Phaser.GameObjects.Image>();
  private readonly keys = new Map<string, string | null>();

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly art: ArtProvider,
    private readonly objects: readonly MapObject[],
    private readonly depth: number,
  ) {}

  update(state: GameState): void {
    for (const object of this.objects) {
      if (!isPresent(state, object)) {
        this.images.get(object)?.setVisible(false);
        continue;
      }
      const key = this.textureFor(object, conditionOf(state, object));
      if (key === null) continue;
      let image = this.images.get(object);
      if (!image) {
        image = this.scene.add
          .image((object.x + 0.5) * TILE_SIZE, (object.y + 1) * TILE_SIZE, key)
          .setOrigin(0.5, 1)
          .setDepth(this.depth);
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

function conditionOf({ progress }: GameState, { id }: MapObject): ObjectCondition {
  if (progress.openedSluices.includes(id)) return "opened";
  return progress.repairedSluices.includes(id) ? "repaired" : "default";
}
