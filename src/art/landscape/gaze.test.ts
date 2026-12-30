import { describe, expect, it } from "vitest";
import type { PixelImage, PlayerLook, SwimGaze } from "../../contracts";
import { art } from "../index";

const LOOK: PlayerLook = { slot: 0, local: true };
const GAZES = {
  front: [1, 0],
  "front-up": [1, -1],
  up: [0, -1],
  "back-up": [-1, -1],
  back: [-1, 0],
  "back-down": [-1, 1],
  down: [0, 1],
  "front-down": [1, 1],
} as const satisfies Record<SwimGaze, readonly [number, number]>;
const NAMES = Object.keys(GAZES) as SwimGaze[];

/** Mitte des Glases der Maske. Kein anderes Teil der Figur hat diese Farbe. */
function glass({ width, data }: PixelImage) {
  let [x, y, found] = [0, 0, 0];
  for (let i = 0; i < data.length / 4; i++) {
    if (data[i * 4] !== 0x82 || data[i * 4 + 1] !== 0xc9 || data[i * 4 + 2] !== 0xb5) continue;
    [x, y, found] = [x + (i % width), y + Math.floor(i / width), found + 1];
  }
  return { x: x / found, y: y / found, found };
}

const draw = (gaze: SwimGaze | undefined, breathless = false) => {
  const look: PlayerLook = { ...LOOK, breathless, ...(gaze && { gaze }) };
  const { landscape } = art;
  return {
    level: landscape!.drawSwimmer("level", look),
    up: landscape!.drawSwimmer("up", look),
    down: landscape!.drawSwimmer("down", look),
    turning: landscape!.drawSwimTurn!("level", look).frames,
    upright: art.drawPlayer("swim", look),
  };
};

describe("Der Kopf schaut beim Schwimmen zur Maus", () => {
  it.each(NAMES)("%s: Die Maske sitzt auf der richtigen Seite, in jeder Lage", (gaze) => {
    const [dx, dy] = GAZES[gaze];
    const [there, opposite] = [draw(gaze), draw(NAMES[(NAMES.indexOf(gaze) + 4) % 8])];
    for (const posture of ["level", "up", "down", "upright"] as const) {
      const [a, b] = [glass(there[posture][0]!), glass(opposite[posture][0]!)];
      expect(a.found).toBeGreaterThan(0);
      expect((a.x - b.x) * dx + (a.y - b.y) * dy).toBeGreaterThan(1);
    }
  });

  it("alle acht Richtungen sehen verschieden aus, Anzahl und Größe bleiben gleich", () => {
    const plain = draw(undefined);
    for (const posture of ["level", "up", "down", "turning", "upright"] as const) {
      const drawn = NAMES.map((gaze) => draw(gaze)[posture]);
      for (const frames of drawn) expect(frames.map(({ width, height }) => [width, height])).toEqual(plain[posture].map(({ width, height }) => [width, height]));
      expect(new Set(drawn.map(([first]) => String(first?.data))).size).toBe(8);
    }
  });

  it("nach oben sieht man deutlich mehr Glas, und die drei Blicke nach oben liegen klar auseinander", () => {
    for (const posture of ["level", "up", "upright"] as const) {
      const [back, up, front, ahead] = (["back-up", "up", "front-up", "front"] as const).map((gaze) => glass(draw(gaze)[posture][0]!));
      for (const view of [back, up, front]) expect(view!.found).toBeGreaterThan(ahead!.found);
      expect(up!.x - back!.x).toBeGreaterThan(0.5);
      expect(front!.x - up!.x).toBeGreaterThan(0.5);
    }
  });

  it("nur der Kopf dreht sich, Beine und Schal nicht. Auch ohne Luft ist die Maske zu sehen", () => {
    const rear = ({ width, height, data }: PixelImage) => Array.from({ length: height }, (_, y) => String(data.slice(y * width * 4, (y * width + 32) * 4)));
    const plain = draw(undefined).level.map(rear);
    for (const gaze of NAMES) {
      expect(draw(gaze).level.map(rear)).toEqual(plain);
      for (const frames of Object.values(draw(gaze, true))) for (const image of frames) expect(glass(image).found).toBeGreaterThan(0);
    }
  });

  it("an Land zählt der Blick nicht", () => {
    for (const pose of ["idle", "run", "climb"] as const) {
      expect(art.drawPlayer(pose, { ...LOOK, gaze: "back" }).map(({ data }) => String(data))).toEqual(art.drawPlayer(pose, LOOK).map(({ data }) => String(data)));
    }
  });
});
