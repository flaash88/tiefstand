import { TILE_SIZE, type ArtProvider, type GameHandle, type MapObject, type PlayerFocus, type PlayerState, type Vec2 } from "../contracts";
import { isInReach, isPresentFor } from "../core/objects";
import type { World } from "../core/world";

interface Area {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

/** Das malt das Haus oder die Kulisse, es hat kein eigenes Bild. So weit reicht es von der linken oberen Ecke seines Felds, in Feldern. */
const AREAS: Readonly<Record<string, Area>> = {
  "tide-lever": { left: 0.3, right: 1.2, top: -0.8, bottom: 1 },
  "salt-window": { left: -0.7, right: 1.7, top: -2, bottom: 1 },
  // Nur das Stück ums Feld. Das ganze Schiff nähme auch Klicke an, die daneben etwas meinen.
  "wreck-keel": { left: -1, right: 2, top: -1.5, bottom: 1 },
};

/**
 * Trifft der Zielpunkt das Bild eines Dings? Das Spiel kennt nur sein Feld, manches ragt aber darüber hinaus oder hängt
 * an der Wand. Gemalt wird mittig auf dem Feld, unten bündig, siehe `ArtProvider.drawObject`.
 */
export function createPictures(art: Pick<ArtProvider, "drawObject">) {
  const images = new Map<string, ReturnType<ArtProvider["drawObject"]>>();
  return (object: MapObject, at: Vec2): boolean => {
    const area = object.kind === "prop" ? AREAS[object.look] : undefined;
    if (area) {
      const [dx, dy] = [at.x - object.x, at.y - object.y];
      return dx >= area.left && dx < area.right && dy >= area.top && dy < area.bottom;
    }
    let image = images.get(object.id);
    if (image === undefined) images.set(object.id, (image = art.drawObject(object, "default")));
    if (!image) return false;
    const x = Math.floor((at.x - object.x - 0.5) * TILE_SIZE + image.width / 2);
    const y = Math.floor((at.y - object.y - 1) * TILE_SIZE + image.height);
    return x >= 0 && y >= 0 && x < image.width && y < image.height && (image.data[(y * image.width + x) * 4 + 3] ?? 0) > 0;
  };
}

/**
 * Der Ort zum Ansehen, auf dessen Bild die Maus zeigt, während E etwas anderes nähme, etwa das Treibholz daneben. Zeigt sie auf
 * etwas, das sich ohnehin benutzen lässt, geht das vor, und was jemand davor hingestellt hat, auch.
 */
export function sightBeside(
  { content, state, world }: Pick<GameHandle, "content" | "state" | "world">,
  player: PlayerState,
  { aimedObject, nearbyObject, nearbyTile, nearbyStorage }: Pick<PlayerFocus, "aimedObject" | "nearbyObject" | "nearbyTile" | "nearbyStorage">,
  isOnPicture: (object: MapObject, at: Vec2) => boolean,
): MapObject | null {
  const { aim } = player.control.lastInput;
  if (!aim || player.blackout || player.sleep || aimedObject || nearbyTile?.isAimed || nearbyStorage?.isAimed) return null;
  if (state.placed?.some(({ x, y }) => x === Math.floor(aim.x) && y === Math.floor(aim.y))) return null;
  const { objects } = content.map;
  // Für die Reichweite fragt der Kern nur, was fest ist. Das weiß auch `WorldView`.
  const solid = world as World;
  const nearby = objects.find(({ id }) => id === nearbyObject);
  if (nearby && isOnPicture(nearby, aim)) return null;
  return objects.find((object) => object.kind === "prop" && object.usable && isInReach(content, solid, player, object) && isPresentFor(state, player, object) && isOnPicture(object, aim)) ?? null;
}
