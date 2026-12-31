import type { MapObject, PlayerState, Vec2 } from "../contracts";

/** Auf der Decke, in Feldern vom linken Bettpfosten und vom Boden aus. Das Kissen ist links. */
const IN_BED: Vec2 = { x: 1.75, y: -0.7 };
/** Am Rastplatz legt sie sich um ihre Mitte auf den Boden. */
const ON_GROUND: Vec2 = { x: 0.9, y: -0.3 };

/** Alles in Feldern. */
export interface Lying extends Vec2 {
  /** Tiefer hängt nichts von ihr, auch der Schal nicht. */
  readonly floor: number;
}

/** Wohin die Füße einer liegenden Figur gehören. Ihr Kopf ist links davon. `null`: Sie ist auf. */
export function lyingAt(objects: readonly MapObject[], { sleep, position }: Pick<PlayerState, "sleep" | "position">): Lying | null {
  if (!sleep) return null;
  const bed = objects.find(({ id }) => id === sleep.in);
  return bed ? { x: bed.x + IN_BED.x, y: bed.y + 1 + IN_BED.y, floor: bed.y + 1 } : { x: position.x + ON_GROUND.x, y: position.y + ON_GROUND.y, floor: position.y };
}
