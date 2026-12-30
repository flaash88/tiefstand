import type { SpeciesDef, Vec2 } from "../contracts";
import { EPSILON } from "./geometry";
import { overlapsSolid } from "./movement";
import type { World } from "./world";

/** So weit reicht ein gedachter Schritt. Klein genug, dass er keine Lücke und keine Stufe übersieht. */
const STRIDE = 0.5;
/** So hoch kommt ein Gestrandeter mit einem Satz. */
export const STEP_UP = 1;
/** So viel Luft braucht er über sich, um mit einem Satz in einen Spalt über einer Stufe zu kommen. */
const HEADROOM = 0.1;
/** So tief geht er freiwillig hinunter. */
const DROP = 3;
/** So nah am Boden gilt er als stehend. */
export const CONTACT = 2 * EPSILON;

type Body = Pick<SpeciesDef, "width" | "height">;

export const isStandingAt = (world: World, body: Body, { x, y }: Vec2) => overlapsSolid({ x, y: y + CONTACT }, world, body);

/**
 * Wo er überall stehen würde, wenn er von `from` aus zu dieser Seite läuft, die nächsten Stellen zuerst. Endet vor Wänden,
 * tiefen Löchern, Wasser und allem, was `isClosed` meldet. Wer rollt, kommt keine Stufe hinauf, dann ist `climbs` falsch.
 */
export function* walkway(world: World, body: Body, from: Vec2, side: number, most: number, isClosed: (at: Vec2) => boolean, climbs = true): Generator<Vec2, void> {
  const isBlocked = (at: Vec2) => overlapsSolid(at, world, body);
  let at = from;
  for (let way = STRIDE; way <= most; way += STRIDE) {
    const x = from.x + side * way;
    let y = at.y;
    if (isBlocked({ x, y })) {
      if (!climbs) return;
      // Eine Stufe: Über ihm und darüber muss Platz sein. Er springt erst, wenn er sie berührt.
      y -= STEP_UP;
      if (isBlocked({ x: contactWith(body, x, side), y }) || isBlocked({ x, y })) return;
      // Nur ganze Stufen haben oben einen Boden. Auf ihn stellt er sich.
      y = Math.ceil(y - EPSILON);
      if (isBlocked({ x, y }) || isBlocked({ x, y: y - HEADROOM })) return;
    }
    const landing = landingBelow(world, body, { x, y });
    if (landing === null) return;
    at = { x, y: landing };
    if (world.isUnderWater(x, landing - CONTACT * 10) || isClosed(at)) return;
    yield at;
  }
}

/** Wo er steht, wenn er die Kante berührt, in der er bei `x` schon steckt. */
function contactWith({ width }: Body, x: number, side: number): number {
  const column = Math.floor(x + (side * width) / 2);
  return side > 0 ? column - width / 2 - EPSILON : column + 1 + width / 2 + EPSILON;
}

function landingBelow(world: World, body: Body, { x, y }: Vec2): number | null {
  if (isStandingAt(world, body, { x, y })) return y;
  for (let row = Math.floor(y + CONTACT) + 1; row <= y + DROP + EPSILON; row++) {
    if (isStandingAt(world, body, { x, y: row })) return row;
  }
  return null;
}
