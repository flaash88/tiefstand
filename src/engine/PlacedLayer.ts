import * as Phaser from "phaser";
import { TILE_SIZE, type PixelImage, type PlacedId } from "../contracts";
import type { GameSession } from "../core/soloSession";
import { drawGlow } from "./bundlePicture";
import { DEPTH } from "./depth";
import type { Stage } from "./Stage";
import { addTexture } from "./textures";

const PICTURE = "rest-place";
const GLOW = "rest-place-glow";
const FLICKER_SECONDS = 1.9;
/** So hoch über dem Boden hängt die Laterne, und so weit neben der Mitte, in Bildpunkten der Welt. */
const LANTERN = { x: 9, y: 13 };

/** Segeltuch über Treibholz, darunter ein Lager, daneben eine Laterne. Bis src/art ein eigenes Bild liefert. */
const ROWS = [
  "..........h...............",
  ".........hsh..............",
  "........sSSsh.........hhh.",
  ".......sSSSSsh........h.h.",
  "......sSSSSSssh.......hkh.",
  ".....sSSSSSSsssh......kLk.",
  "....sSSSSSSsssdsh.....kLk.",
  "...sSSSSSsssdddddh....kkk.",
  "..sSSSSsssdd...dddh....h..",
  ".sSSSssssd.......ddh...h..",
  ".sSSssssd.........dh...h..",
  "sSSsssdd..rrrrrrrr.dh..h..",
  "sSssdd..rrRRRRRRRRr.h..h..",
  "gGg.....bbbbbbbbbbb.gGg.h.",
];
const COLORS: Readonly<Record<string, readonly [number, number, number]>> = {
  S: [236, 224, 196],
  s: [204, 186, 152],
  d: [128, 110, 92],
  h: [110, 76, 50],
  k: [40, 34, 38],
  L: [255, 206, 112],
  R: [196, 104, 62],
  r: [142, 66, 50],
  b: [84, 56, 46],
  g: [98, 96, 94],
  G: [150, 146, 136],
};

function drawRestPlace(): PixelImage {
  const [height, width] = [ROWS.length, ROWS[0]?.length ?? 0];
  const data = new Uint8ClampedArray(width * height * 4);
  ROWS.forEach((row, y) => [...row].forEach((char, x) => COLORS[char] && data.set([...COLORS[char], 255], (y * width + x) * 4)));
  return { width, height, data };
}

/** Zeigt, was jemand aufgestellt hat. Vorerst sind das die Rastplätze. */
export class PlacedLayer {
  private readonly shown = new Map<PlacedId, readonly [Phaser.GameObjects.Image, Phaser.GameObjects.Image]>();

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly stage: Stage,
    private readonly session: GameSession,
  ) {
    addTexture(scene.textures, PICTURE, drawRestPlace());
    if (!scene.textures.exists(GLOW)) addTexture(scene.textures, GLOW, drawGlow());
  }

  update(seconds: number): void {
    const places = (this.session.state.placed ?? []).filter(({ kind }) => kind === "restPlace");
    for (const { id, x, y } of places) {
      const [image, glow] = this.shown.get(id) ?? this.add(id);
      const [middle, ground] = [(x + 0.5) * TILE_SIZE, (y + 1) * TILE_SIZE];
      image.setPosition(middle, ground);
      glow.setPosition(middle + LANTERN.x, ground - LANTERN.y + 5).setAlpha(0.7 + 0.12 * Math.sin((seconds / FLICKER_SECONDS) * 2 * Math.PI) + 0.06 * Math.sin(seconds * 11));
    }
    for (const [id, images] of this.shown) {
      if (places.some((place) => place.id === id)) continue;
      for (const image of images) image.destroy();
      this.shown.delete(id);
    }
  }

  private add(id: PlacedId) {
    const glow = this.stage.put(this.scene.add.image(0, 0, GLOW).setBlendMode(Phaser.BlendModes.ADD), DEPTH.objects);
    const image = this.stage.put(this.scene.add.image(0, 0, PICTURE).setOrigin(0.5, 1), DEPTH.objects);
    const images = [image, glow] as const;
    this.shown.set(id, images);
    return images;
  }
}
