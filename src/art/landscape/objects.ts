import type { MapObject, PixelImage } from "../../contracts";
import { OAR_BLADE, paintHeld } from "../combat/gear";
import { paintBearingNeedle, paintChess, paintCloth, paintCrate, paintRadio, paintSheet } from "../stilprobe/harbor";
import { AMBER, FOAM, GOLDFISH, INK, IRON, RUST, STRAW, WATER, WOOD } from "../stilprobe/palette";
import { Canvas, type Color, hash, pick } from "../stilprobe/pixels";
import { paintCampPack, paintPlan, paintSpar, paintSpareHack } from "../things/supplies";

/** Linke Kante und Boden des Felds, auf dem das Objekt steht. */
const FIELD = { x: 0, y: 16 };
const plain = (color: Color) => color;

type Paint = (canvas: Canvas) => void;
interface Picture {
  readonly width: number;
  readonly height: number;
  readonly paint: Paint;
}
const picture = (width: number, height: number, paint: Paint): Picture => ({ width, height, paint });

const PICKUPS: Readonly<Record<string, Picture>> = {
  driftwood: picture(18, 12, (canvas) => paintCrate(canvas, FIELD, plain)),
  "scrap-metal": picture(18, 12, (canvas) => paintSheet(canvas, FIELD, plain)),
  // Steckt schräg im Grund, das Blatt nach oben. So fällt es zwischen Spanten auf, ohne dass man es für eine Planke hält.
  [OAR_BLADE]: picture(32, 40, (canvas) => paintStuckOar(canvas)),
  sailcloth: picture(20, 14, (canvas) => paintCloth(canvas, FIELD, plain)),
  "rest-place": picture(28, 14, paintCampPack),
  pickaxe: picture(34, 32, paintSpareHack),
  calcite: picture(20, 14, paintSpar),
};

const PROPS: Readonly<Record<string, Picture>> = {
  // Hängt an der Wand über dem Funkgerät, etwas links von ihrem Feld: Rechts geht es schon zur Tür hinaus.
  "bearing-needle": picture(32, 32, (canvas) => {
    canvas.line(-3, -4, -2, -6, IRON[4] ?? 0);
    paintBearingNeedle(canvas, { x: 2, y: -10 });
  }),
  chessboard: picture(32, 20, (canvas) => paintChess(canvas, FIELD)),
  "chessboard-replied": picture(32, 20, (canvas) => paintChess(canvas, FIELD, true)),
  "stranded-goby": picture(16, 12, paintDirector),
  "harbor-basin": picture(32, 20, (canvas) => paintBasin(canvas)),
  "director-in-harbor": picture(32, 20, (canvas) => {
    paintBasin(canvas);
    paintDirector(canvas);
  }),
  "kitchen-stool": picture(16, 12, (canvas) => paintStool(canvas)),
  "sounding-niche": picture(32, 34, (canvas) => paintSoundingNiche(canvas)),
};
/** Auf eine Plane gezeichnet und an den Fels genagelt. */
const PLANS: Readonly<Record<string, Picture>> = { blueprint: picture(20, 22, paintPlan) };
/** Reicht vom Fenster bis zum Schachbrett. */
const BED = picture(48, 18, (canvas) => paintBed(canvas));
const RADIO = picture(48, 32, (canvas) => paintRadio(canvas, FIELD));

/** Diese Objekte bewegen sich oder sehen nass und trocken verschieden aus. Darum malt sie `places.ts` als Kulisse, den Hebel das Haus. Der Nähtisch steht dort in `scenery.ts`, das Handrad in `basin.ts`. */
const SCENIC: ReadonlySet<string> = new Set(["reef-basin", "wreck-keel", "salt-window", "warm-stone", "tide-lever", "sewing-table"]);
export const isScenic = (object: MapObject) => object.kind === "sluice" || object.kind === "voice" || object.kind === "wheel" || (object.kind === "prop" && SCENIC.has(object.look));

/** `null`: Dafür gibt es noch kein eigenes Bild. */
export function drawMapObject(object: MapObject): PixelImage | null {
  const found = object.kind === "radio" ? RADIO : object.kind === "bed" ? BED : object.kind === "blueprint" ? PLANS[object.look] : object.kind === "pickup" ? PICKUPS[object.contents.item] : object.kind === "prop" ? PROPS[object.look] : undefined;
  if (!found) return null;
  const { width, height, paint } = found;
  const canvas = new Canvas(width, height, 8 - width / 2, 16 - height);
  paint(canvas);
  return canvas.toImage();
}

/** Der Stiel steckt im Boden, Muschelgrus und ein Büschel Algen halten ihn. */
function paintStuckOar(canvas: Canvas): void {
  paintHeld(canvas, { item: OAR_BLADE, angle: -1.2, behind: 0 }, { x: 2, y: 16 });
  canvas.sprite(-4, 11, [".....l......", "...ls.ls....", "..lsssllss..", ".lsslssssss.", "sslssssslsss"], { l: 0xd8cbb0, s: 0x8d8270 });
  canvas.sprite(-1, 7, ["g..", ".g.", "gg.", ".gg", ".gG"], { g: 0x58b27c, G: 0x2f6f56 });
}

/** Ein Becken aus altem Eisen mit Glas nach vorn. */
function paintBasin(canvas: Canvas): void {
  for (let y = 0; y < 15; y++) {
    for (let x = -5; x <= 20; x++) {
      const isFrame = x < -3 || x > 18 || y > 12 || (y > 1 && y < 3);
      const [px, py] = [x, y + 1];
      if (y < 2 && !(x < -3 || x > 18)) continue;
      if (isFrame) canvas.set(px, py, pick(y > 12 ? RUST : IRON, 0.62 - (x + 5) * 0.012 - (y > 12 ? (y - 12) * 0.14 : 0) + (hash(x, y, 511) - 0.5) * 0.14, px, py, 0.2));
      else canvas.set(px, py, pick(WATER, 0.82 - (y - 3) * 0.045, px, py, 0.4));
    }
  }
  for (let x = -3; x <= 18; x++) canvas.set(x, 4, hash(x >> 1, 0, 512) > 0.35 ? FOAM : (WATER[8] ?? 0));
  // Ein Glanz auf der Scheibe, damit sie als Glas zu erkennen ist.
  for (let i = 0; i < 5; i++) for (const dx of [0, 1, 4]) canvas.wash(1 + dx + i, 11 - i, FOAM, 0.3);
  canvas.rect(5, 14, 6, 1, AMBER);
}

/** Herr Direktor. Er ist nicht zufrieden. */
function paintDirector(canvas: Canvas): void {
  canvas.sprite(
    2,
    4,
    ["....ff......", "..ddddd...f.", ".dbbbbbd.ff.", "dkkbbbbbbbf.", "dwkbbsbsbbf.", "mbbbbbsbd.f.", "bmmbbbbd..f.", ".bbbbdd.....", "...ff......."],
    { d: GOLDFISH[3] ?? 0, b: GOLDFISH[4] ?? 0, s: GOLDFISH[2] ?? 0, f: GOLDFISH[5] ?? 0, k: INK, w: 0xfff3c8, m: GOLDFISH[1] ?? 0 },
  );
}

/** Drei Beine sieht man, das vierte ahnt man. Unter dem kürzesten steckt ein gefalteter Zettel. */
function paintStool(canvas: Canvas): void {
  canvas.rect(2, 6, 12, 2, WOOD[4] ?? 0);
  canvas.rect(2, 6, 12, 1, WOOD[5] ?? 0);
  canvas.rect(3, 8, 10, 1, WOOD[1] ?? 0);
  canvas.rect(7, 9, 2, 5, WOOD[1] ?? 0);
  canvas.line(4, 9, 3, 15, WOOD[3] ?? 0, 2);
  canvas.line(12, 9, 13, 14, WOOD[3] ?? 0, 2);
  canvas.rect(5, 12, 7, 1, WOOD[2] ?? 0);
  canvas.rect(11, 15, 4, 1, FOAM);
}

/** Eine Koje aus Treibholz. Die Decke ist aus Segeltuch, das Kissen hat schon jemand flach gelegen. */
function paintBed(canvas: Canvas): void {
  for (const x of [0, 25]) {
    canvas.rect(x, x === 0 ? 1 : 6, 2, x === 0 ? 15 : 10, WOOD[3] ?? 0);
    canvas.rect(x, x === 0 ? 1 : 6, 1, x === 0 ? 15 : 10, WOOD[4] ?? 0);
  }
  canvas.rect(2, 11, 23, 2, WOOD[3] ?? 0);
  canvas.rect(2, 11, 23, 1, WOOD[4] ?? 0);
  canvas.rect(2, 13, 23, 1, WOOD[1] ?? 0);
  canvas.rect(2, 8, 23, 3, STRAW[4] ?? 0);
  canvas.rect(2, 10, 23, 1, STRAW[2] ?? 0);
  canvas.rect(3, 6, 6, 2, FOAM);
  canvas.rect(3, 7, 7, 1, STRAW[5] ?? 0);
  for (let x = 9; x < 25; x++) {
    const top = 7 - (hash(x >> 2, 0, 531) > 0.55 ? 1 : 0);
    for (let y = top; y < 12 - (x % 5 === 0 ? 1 : 0); y++) canvas.set(x, y, pick(WATER, 0.74 - (y - top) * 0.07 - (x % 6 === 4 ? 0.12 : 0), x, y, 0.3));
  }
  // Umgeschlagen, wie man es zurücklässt, wenn man gleich wiederkommt.
  canvas.rect(9, 6, 2, 5, FOAM);
  canvas.rect(11, 7, 1, 4, WATER[4] ?? 0);
}

/** Eine Handleine mit Knoten und Bändern, unten das Blei. Daneben Kerben in der Wand. */
function paintSoundingNiche(canvas: Canvas): void {
  canvas.rect(0, -17, 13, 2, WOOD[4] ?? 0);
  canvas.rect(0, -15, 13, 1, WOOD[1] ?? 0);
  for (let y = -14; y < 9; y++) canvas.set(6 + (y > -8 && y < 0 ? 1 : 0), y, 0xbdb894);
  for (const [y, color] of [[-10, 0x994a2d], [-4, 0xe9e3c6], [2, 0x994a2d]] as const) canvas.sprite(6, y, ["cc.", "ccc", "c.."], { c: color });
  canvas.sprite(4, 9, [".lm.", "llmd", "llmd", "llmd", ".md."], { l: IRON[4] ?? 0, m: IRON[3] ?? 0, d: IRON[1] ?? 0 });
  for (let i = 0; i < 6; i++) canvas.rect(14, -12 + i * 4, i % 3 === 0 ? 5 : 3, 1, IRON[3] ?? 0);
}
