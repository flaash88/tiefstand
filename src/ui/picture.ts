import { TILE_SIZE, type ArtProvider, type MapObject, type Vec2 } from "../contracts";

/** Den Hebel malt das Haus, er hat kein eigenes Bild. So weit reicht er von der linken oberen Ecke seines Felds, in Feldern. */
const LEVER = { look: "tide-lever", left: 0.3, right: 1.2, top: -0.8, bottom: 1 };

/**
 * Trifft der Zielpunkt das Bild eines Dings? Das Spiel kennt nur sein Feld, manches ragt aber darüber hinaus oder hängt
 * an der Wand. Gemalt wird mittig auf dem Feld, unten bündig, siehe `ArtProvider.drawObject`.
 */
export function createPictures(art: Pick<ArtProvider, "drawObject">) {
  const images = new Map<string, ReturnType<ArtProvider["drawObject"]>>();
  return (object: MapObject, at: Vec2): boolean => {
    if (object.kind === "prop" && object.look === LEVER.look) {
      const [dx, dy] = [at.x - object.x, at.y - object.y];
      return dx >= LEVER.left && dx < LEVER.right && dy >= LEVER.top && dy < LEVER.bottom;
    }
    let image = images.get(object.id);
    if (image === undefined) images.set(object.id, (image = art.drawObject(object, "default")));
    if (!image) return false;
    const x = Math.floor((at.x - object.x - 0.5) * TILE_SIZE + image.width / 2);
    const y = Math.floor((at.y - object.y - 1) * TILE_SIZE + image.height);
    return x >= 0 && y >= 0 && x < image.width && y < image.height && (image.data[(y * image.width + x) * 4 + 3] ?? 0) > 0;
  };
}
