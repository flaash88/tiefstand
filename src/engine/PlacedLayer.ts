import * as Phaser from "phaser";
import { drawChest, type Lid } from "../art/chest";
import { createLids } from "../art/things/lids";
import { STORAGE_COLORS, TILE_SIZE, type PixelImage, type PlacedId } from "../contracts";
import type { GameSession } from "../core/soloSession";
import { drawGlow } from "./bundlePicture";
import { DEPTH } from "./depth";
import type { Stage } from "./Stage";
import { addTexture } from "./textures";

const PICTURE = "rest-place";
const GLOW = "rest-place-glow";
const chestPicture = (color: string, lid: Lid = 0, isWet = false) => `chest-${color}-${lid}-${isWet}`;
/** So lange ist der Deckel halb offen, in Sekunden. */
const LID_SECONDS = 0.09;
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

/** Zeigt, was jemand aufgestellt hat: Rastplätze mit ihrem Licht und Truhen in ihrer Farbe. */
export class PlacedLayer {
  private readonly shown = new Map<PlacedId, { readonly image: Phaser.GameObjects.Image; readonly glow: Phaser.GameObjects.Image | null }>();

  private readonly lids = createLids();
  /** Wann sich der Deckel zuletzt bewegt hat. */
  private readonly lidMovedAt = new Map<PlacedId, number>();
  private seconds = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly stage: Stage,
    private readonly session: GameSession,
  ) {
    addTexture(scene.textures, PICTURE, drawRestPlace());
    for (const color of STORAGE_COLORS) {
      for (const lid of [0, 1, 2] as const) for (const isWet of [false, true]) addTexture(scene.textures, chestPicture(color, lid, isWet), drawChest(color, lid, isWet));
    }
    const stop = session.events.on("storageOpened", ({ storage, player }) => {
      if (this.lids.open(storage, player, session.state)) this.lidMovedAt.set(storage, this.seconds);
    });
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, stop);
    if (!scene.textures.exists(GLOW)) addTexture(scene.textures, GLOW, drawGlow());
  }

  private lidOf(id: PlacedId): Lid {
    if (this.seconds - (this.lidMovedAt.get(id) ?? -Infinity) < LID_SECONDS) return 1;
    return this.lids.isOpen(id) ? 2 : 0;
  }

  update(seconds: number): void {
    this.seconds = seconds;
    for (const id of this.lids.settle(this.session.state)) this.lidMovedAt.set(id, seconds);
    const things = (this.session.state.placed ?? []).filter(({ kind }) => kind === "restPlace" || kind === "storage");
    for (const thing of things) {
      const { id, x, y } = thing;
      const { image, glow } = this.shown.get(id) ?? this.add(id, thing.kind === "restPlace");
      const [middle, ground] = [(x + 0.5) * TILE_SIZE, (y + 1) * TILE_SIZE];
      image.setPosition(middle, ground);
      if (thing.kind === "storage") image.setTexture(chestPicture(thing.color ?? STORAGE_COLORS[0], this.lidOf(id), this.session.world.isWet(x, y)));
      glow?.setPosition(middle + LANTERN.x, ground - LANTERN.y + 5).setAlpha(0.45 + 0.1 * Math.sin((seconds / FLICKER_SECONDS) * 2 * Math.PI) + 0.06 * Math.sin(seconds * 11));
    }
    for (const [id, { image, glow }] of this.shown) {
      if (things.some((thing) => thing.id === id)) continue;
      image.destroy();
      glow?.destroy();
      this.shown.delete(id);
    }
  }

  private add(id: PlacedId, isLit: boolean) {
    const glow = isLit ? this.stage.put(this.scene.add.image(0, 0, GLOW).setBlendMode(Phaser.BlendModes.ADD), DEPTH.objects) : null;
    const image = this.stage.put(this.scene.add.image(0, 0, isLit ? PICTURE : chestPicture(STORAGE_COLORS[0])).setOrigin(0.5, 1), DEPTH.objects);
    const shown = { image, glow };
    this.shown.set(id, shown);
    return shown;
  }
}
