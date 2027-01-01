import type { PlayerState, TilePos, TuningFile, Vec2 } from "../contracts";
import { EPSILON } from "./geometry";
import type { World } from "./world";

/** Von Knie, Bauch und Scheitel aus wird gegriffen, als Anteil der Körpergröße über den Füßen. */
const BODY = [0.1, 0.5, 0.9];
/** Die Mitte des Feldes und seine Ecken, knapp innen. Ein sichtbarer Zipfel genügt. */
const TILE_POINTS = [[0.5, 0.5], [0.1, 0.1], [0.9, 0.1], [0.1, 0.9], [0.9, 0.9]] as const;

/** Hier zählt nur, was fest ist. Darum genügt auch die `WorldView` der Oberfläche. */
export type Solid = Pick<World, "isSolid">;

/** Kommt die Figur an das Feld heran, ohne durch etwas Festes zu greifen? Die Entfernung spielt hier keine Rolle. */
export function canReachTo(world: Solid, { position }: PlayerState, tile: TilePos, { height }: TuningFile["player"]): boolean {
  return BODY.some((part) => {
    const from = { x: position.x, y: position.y - height * part };
    return TILE_POINTS.some(([dx, dy]) => isLineOpen(world, from, { x: tile.x + dx, y: tile.y + dy }));
  });
}

/** Geht die Linie Feld für Feld ab. Das Zielfeld selbst darf fest sein. */
export function isLineOpen(world: Solid, from: Vec2, to: Vec2): boolean {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const stepX = Math.sign(dx);
  const stepY = Math.sign(dy);
  const endX = Math.floor(to.x);
  const endY = Math.floor(to.y);
  let x = Math.floor(from.x);
  let y = Math.floor(from.y);
  while (x !== endX || y !== endY) {
    // Wo auf der Linie (0 bis 1) kommt die nächste senkrechte, wo die nächste waagrechte Feldgrenze?
    const toX = x === endX ? Infinity : (x + (stepX > 0 ? 1 : 0) - from.x) / dx;
    const toY = y === endY ? Infinity : (y + (stepY > 0 ? 1 : 0) - from.y) / dy;
    // Genau durch die Ecke passt man nur, wenn wenigstens eine Seite offen ist.
    const corner = Math.abs(toX - toY) < EPSILON;
    if (corner && world.isSolid(x + stepX, y) && world.isSolid(x, y + stepY)) return false;
    if (corner || toX < toY) x += stepX;
    if (corner || toY < toX) y += stepY;
    if ((x !== endX || y !== endY) && world.isSolid(x, y)) return false;
  }
  return true;
}
