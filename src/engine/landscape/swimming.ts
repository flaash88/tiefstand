import { TILE_SIZE, type PixelImage, type PlayerId, type SwimHeading, type Vec2 } from "../../contracts";

/** Darunter treibt die Figur nur, in Feldern pro Sekunde. */
const DRIFTING = 1;
/** So viel steiler als waagrecht muss es gehen, damit die Figur auf- oder abtaucht. */
const STEEP = 1.3;
/** So lange muss Platz sein, bevor sich die Figur wieder hinlegt. */
const SETTLE_SECONDS = 0.25;
/** Fingerspitzen dürfen den Fels streifen, in Feldern. */
const TOLERANCE = 0.2;

export function headingOf({ x, y }: Vec2): SwimHeading {
  if (Math.abs(y) < DRIFTING || Math.abs(y) < Math.abs(x) * STEEP) return "level";
  return y < 0 ? "up" : "down";
}

/** Abstände von der Bildmitte in Feldern, nach links und oben negativ. */
export interface Extent {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

export function extentOf(frames: readonly PixelImage[]): Extent {
  let [left, right, top, bottom] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const { width, height, data } of frames) {
    for (let i = 0; i < width * height; i++) {
      if (data[i * 4 + 3] === 0) continue;
      const x = (i % width) - width / 2;
      const y = Math.floor(i / width) - height / 2;
      left = Math.min(left, x);
      right = Math.max(right, x + 1);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y + 1);
    }
  }
  return { left: left / TILE_SIZE, right: right / TILE_SIZE, top: top / TILE_SIZE, bottom: bottom / TILE_SIZE };
}

export interface Swimmer {
  /** Mitte der Trefferfläche in Feldern. */
  readonly middle: Vec2;
  readonly extent: Extent;
  readonly flipped: boolean;
  readonly isMoving: boolean;
  readonly isHeadOut: boolean;
}

/** Entscheidet je Figur, ob sie liegt oder aufrecht schwimmt. Nur Anschein: Die Trefferfläche bleibt immer dieselbe. */
export function createSwimming() {
  const upright = new Map<PlayerId, number>();
  return {
    liesDown(id: PlayerId, swimmer: Swimmer, isSolid: (x: number, y: number) => boolean, seconds: number): boolean {
      const { isMoving, isHeadOut } = swimmer;
      if ((isHeadOut && !isMoving) || !hasRoom(swimmer, isSolid)) {
        upright.set(id, 0);
        return false;
      }
      const waited = (upright.get(id) ?? SETTLE_SECONDS) + seconds;
      upright.set(id, waited);
      return waited >= SETTLE_SECONDS;
    },
  };
}

function hasRoom({ middle, extent, flipped }: Swimmer, isSolid: (x: number, y: number) => boolean): boolean {
  const [left, right] = flipped ? [-extent.right, -extent.left] : [extent.left, extent.right];
  for (let y = Math.floor(middle.y + extent.top + TOLERANCE); y < middle.y + extent.bottom - TOLERANCE; y++) {
    for (let x = Math.floor(middle.x + left + TOLERANCE); x < middle.x + right - TOLERANCE; x++) if (isSolid(x, y)) return false;
  }
  return true;
}
