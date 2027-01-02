import type { ItemId, PieceState, PixelImage, PlayerLook, Vec2 } from "../contracts";
import { BUCKET, type Finish, HARPOON, type Held, OAR_BLADE, paintHeld, PICKAXE, SALT_HAMMER } from "./combat/gear";
import { HULL_PLATE } from "./boss/trophies";
import { BOAT_HOOK } from "./combat/boatHook";
import { RIM, scarfOf } from "./landscape/figure";
import { type Cloth, clothOf, hasBeltLantern, hasSeaBag } from "./landscape/carry";
import { type Garment, outfitOf, paintDrips, shaded } from "./landscape/clothes";
import { type Fabric, Silhouette } from "./stilprobe/life";
import { AMBER, GLOW, HOT, INK, IRON, WOOD } from "./stilprobe/palette";
import { Canvas, mix } from "./stilprobe/pixels";

/**
 * Die eigene Figur für die Tasche, doppelt so fein wie in der Welt. Dort ist sie Umriss, Lichtkante und Schal. Hier sieht man
 * aus der Nähe, woraus sie gemacht ist, und alles, was sie trägt.
 */
export interface Worn {
  /** In der Hand. */
  readonly hand?: ItemId | null;
  /** Steckt auf dem Rücken, das Vorderste zuerst. Was in der Hand ist, gehört nicht dazu. */
  readonly back?: readonly ItemId[];
  /** Der Eimer hängt am Gürtel. Klemme und Keil sind klein genug für den Tornister. */
  readonly belt?: ItemId | null;
  /** Mit der Lufttasche trägt sie einen Beutel an der Hüfte, und ein Schlauch führt zur Maske. */
  readonly pouch?: boolean;
  /** Was an Waffen und Werkzeug schon gemacht ist. Steht das Ding nicht darin, zählt für die Hand `PlayerLook.piece`. */
  readonly pieces?: Readonly<Record<ItemId, PieceState | undefined>>;
}

/** Größe des Bilds. Die Füße stehen mittig auf der Unterkante. */
export const SELF_SIZE = { width: 80, height: 96 } as const;
export const SELF_FRAMES = 12;

const TURN = 2 * Math.PI;
const at = (x: number, y: number): Vec2 => ({ x, y });
/** Stoff im Schatten, im Halblicht und dort, wo das Licht ihn streift. */
const SUIT = { deep: INK, main: 0x101f2a, soft: 0x1d303b, light: IRON[2] ?? 0 };
const LEATHER = { light: WOOD[4] ?? 0, main: WOOD[3] ?? 0, dark: WOOD[2] ?? 0 };
const STEEL = { light: 0xd5e2da, middle: IRON[4] ?? 0 };

/** Verdoppelt Pixelbilder, ohne neue Farben zu mischen: Schräge Kanten werden dabei glatt statt grob. */
function doubled({ width, height, data }: PixelImage, onto: Canvas, left: number, top: number): void {
  const colorAt = (x: number, y: number) => {
    const i = (y * width + x) * 4;
    return x < 0 || y < 0 || x >= width || y >= height || !data[i + 3] ? -1 : ((data[i] ?? 0) << 16) | ((data[i + 1] ?? 0) << 8) | (data[i + 2] ?? 0);
  };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const own = colorAt(x, y);
      const [up, right, down, side] = [colorAt(x, y - 1), colorAt(x + 1, y), colorAt(x, y + 1), colorAt(x - 1, y)];
      const parts = [
        side === up && side !== down && up !== right ? up : own,
        up === right && up !== side && right !== down ? right : own,
        down === side && down !== right && side !== up ? side : own,
        right === down && right !== up && down !== side ? down : own,
      ];
      parts.forEach((color, i) => color >= 0 && onto.set(left + x * 2 + (i % 2), top + y * 2 + (i >> 1), color));
    }
  }
}

/** Ein Ding aus der Welt, so groß wie die Figur hier. `grip`: Hier hält es die Hand. */
function paintLarge(canvas: Canvas, held: Held, grip: Vec2, finish: Finish = {}): void {
  const reach = 50;
  const small = new Canvas(2 * reach, 2 * reach, -reach, -reach);
  paintHeld(small, held, at(0, 0), finish);
  doubled(small.toImage(), canvas, Math.round(grip.x) - 2 * reach, Math.round(grip.y) - 2 * reach);
}

/** Ein Körperteil: dunkler Stoff mit Lichtkante. Weiter hinten ist das Licht schwächer. */
function part(canvas: Canvas, light: number, build: (shape: Silhouette) => void, body = SUIT.deep): void {
  const shape = new Silhouette();
  build(shape);
  shape.drawRimmed(canvas, body, mix(SUIT.deep, RIM, light));
}

const HEAD = [
  ".....iiiiii.....",
  "...iiiiiiiiii...",
  "..iiiiiiiiiiii..",
  ".iiiiiiiiiiiiii.",
  ".iiiiiiiiiiiiii.",
  "iiiiiiiiiiiiiiii",
  "iiiiiiiiiiiiiiii",
  "iiiiiiiiiiiiiiii",
  "iiiiiiiiiiiiiiii",
  "iiiiiiiiiiiiiiii",
  "iiiiiiiiiiiiiii.",
  ".iiiiiiiiiiiiii.",
  ".iiiiiiiiiiiii..",
  "..iiiiiiiiiii...",
  "....iiiiiii.....",
];
/** Taucherbrille: ein Glas, in dem sich der Himmel spiegelt, darunter das Mundstück. */
const MASK = [
  ".ssssssss..",
  "smmmmmmmms.",
  "sghhgggggms",
  "sghggggddms",
  "sgggggdddms",
  "smggdddddms",
  ".smmmmmmms.",
  "..ssssssmm.",
  ".....smms..",
];
const GLASS = { s: IRON[1] ?? 0, m: STEEL.middle, g: 0x82c9b5, h: 0xf0fbe6, d: 0x43827f };

/** Hinter dem Rücken. Lange Stangen stehen schräg über die Schulter, der Eimer hängt tief. */
const STOWED = [{ angle: -2.05, behind: 21 }, { angle: -1.2, behind: 22 }] as const;

const [UP, DOWN] = [-Math.PI / 2, Math.PI / 2];
/**
 * So steht sie da, wenn niemand zusieht: Stangen aufrecht am Boden, der Hammer auf seinem Kopf. Das Gesicht bleibt immer frei.
 * `x` zählt ab der Mitte, die Hand liegt auf Höhe des Gürtels.
 */
const HOLDS: Readonly<Record<ItemId, { readonly angle: number; readonly behind: number; readonly x: number }>> = {
  [BOAT_HOOK]: { angle: UP, behind: 15, x: 16 },
  [HARPOON]: { angle: UP, behind: 15, x: 16 },
  [OAR_BLADE]: { angle: UP, behind: 14, x: 20 },
  [SALT_HAMMER]: { angle: DOWN, behind: 18, x: 19 },
  [PICKAXE]: { angle: DOWN, behind: 12, x: 18 },
  [BUCKET]: { angle: 0.05, behind: 3, x: 16 },
  [HULL_PLATE]: { angle: 0, behind: 0, x: 11 },
};

/** Stoff liegt lockerer als der Anzug darunter. */
const wide = (fabric: Fabric | undefined, by = 0.7) => (fabric ? by : 0);

/** Schmale Naht aus einzelnen Stichen. */
function stitch(canvas: Canvas, from: Vec2, to: Vec2, color: number): void {
  const steps = Math.round(Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y)));
  for (let i = 0; i <= steps; i += 2) canvas.set(from.x + ((to.x - from.x) * i) / Math.max(1, steps), from.y + ((to.y - from.y) * i) / Math.max(1, steps), color);
}

/** Die Jacke aus der Nähe: Kragen, Knopfleiste, aufgesetzte Tasche, Falten und ein Saum unter dem Gürtel. */
function paintJacket(canvas: Canvas, { light, main, dark, trim }: Garment, shoulder: Vec2, hip: Vec2): void {
  for (const [x, y, length] of [[-6, 8, 6], [-4, 11, 4], [5, 3, 5]] as const) canvas.line(x, shoulder.y + y, x + 1, shoulder.y + y + length, dark);
  canvas.line(-2, shoulder.y + 9, -3, shoulder.y + 14, light);
  canvas.line(3, shoulder.y - 2, 2, hip.y + 3, dark);
  canvas.line(4, shoulder.y - 2, 3, hip.y + 3, light);
  for (const y of [1, 5, 9]) canvas.sprite(3, shoulder.y + y, ["tt", "td"], { t: trim, d: dark });
  canvas.sprite(-5, shoulder.y + 3, ["ttttt", "mmmmm", "mmmmm", ".mmm."], { t: trim, m: mix(main, light, 0.45) });
  stitch(canvas, at(-7, hip.y + 4), at(6, hip.y + 4), trim);
}

/** Zwei Flicken und eine Seitennaht. */
function paintTrousers(canvas: Canvas, { light, dark, trim }: Garment, hip: Vec2): void {
  canvas.line(hip.x + 6, hip.y + 5, 6, -9, dark);
  canvas.line(hip.x + 2, hip.y + 5, 3, -13, light);
  canvas.sprite(2, -15, ["ttttt", "tmmmt", "tmmmt", "tmmmt", "ttttt"], { t: trim, m: mix(trim, dark, 0.35) });
}

/** Geteerter Schaft mit Umschlag, Schnürung und heller Sohle. */
function paintBoot(canvas: Canvas, { light, dark, trim }: Garment, x: number, isNear: boolean): void {
  canvas.rect(x - 4, -10, 8, 1, trim);
  canvas.rect(x - 4, -9, 8, 1, mix(trim, dark, 0.45));
  if (isNear) for (const y of [-7, -5]) canvas.sprite(x + 1, y, ["tdt"], { t: trim, d: dark });
  canvas.line(x - 2, -7, x - 2, -4, light);
  canvas.rect(x - 3, -1, 9, 1, mix(trim, dark, 0.3));
}

/** Weicher Deckel aus vier Bahnen, ein Band und ein Schirm, der die Brille beschattet. */
function paintLargeCap(canvas: Canvas, { light, main, dark, trim }: Garment, top: number, rim: number): void {
  const colors = { r: rim, l: light, m: main, d: dark, t: trim, b: mix(dark, INK, 0.3) };
  canvas.sprite(
    -10,
    top - 4,
    [
      "......rrrrrrr.......",
      "...rrrlllllmmrr.....",
      "..rlllllmmmtmmmrr...",
      ".rlllmmmmmmtmmmmdr..",
      ".rlmmmmmmmtmmmmmddr.",
      "rlmmmmmmmmtmmmmdddr.",
      "rmmmmmmmmtmmmddddd..",
      "rbtbtbtbtbtbtbtbtb..",
      ".bbbbbbbbbbbbbbbbb..",
    ],
    colors,
  );
  canvas.sprite(3, top + 3, ["rrrrrrrrrr..", "llmmmmmmmmrr", ".bbddddddddr", "....bbbbbb.."], colors);
}

/** Der Seesack: oben zugezurrt, darunter prall, mit einer Naht und einem Flicken aus altem Leder. */
function paintLargeSack(canvas: Canvas, cloth: Cloth, top: number): void {
  const { light, main, dark, rope } = cloth;
  part(canvas, 0.8, (shape) => {
    shape.limb(at(-11, top + 13), at(-11.5, top + 17), 3.4, 2.2, cloth);
    shape.limb(at(-12.5, top + 23), at(-13.5, top + 36), 5.6, 8, cloth);
  });
  for (const [x, y, length] of [[-15, 20, 8], [-11, 21, 5], [-17, 25, 7]] as const) canvas.line(x, top + y, x - 1, top + y + length, dark);
  canvas.line(-14, top + 22, -16, top + 30, light);
  // Die Schnur ist zweimal herumgelegt, das Ende baumelt.
  canvas.sprite(-15, top + 17, ["rrrrrrr", "dmdmdmd", "rrrrrrr"], { r: rope, d: dark, m: main });
  canvas.line(-15, top + 19, -18, top + 26, rope);
  canvas.set(-18, top + 27, dark);
  for (let x = -20; x <= -7; x += 2) canvas.set(x, top + 32, rope);
  canvas.sprite(-18, top + 35, ["tdtdt", "dLLLd", "tLLLt", "dLLLd", "tdtdt"], { t: rope, d: LEATHER.dark, L: LEATHER.main });
}

/** Die Laterne an ihrer Schlaufe. Ihr Schein liegt warm auf dem Bein. */
function paintLargeLantern(canvas: Canvas, { x, y }: Vec2): void {
  canvas.tint(x + 0.5, y + 9, 11, GLOW, 0.5);
  canvas.sprite(
    x - 4,
    y - 2,
    ["..kLLLLk..", "..kLSSLk..", "..kLLLLk..", "...kkkk...", "..kmmddk..", ".kmmmdddk.", ".kkkkkkkk.", ".kgGGGGgk.", ".kGHHHHGk.", ".kGHHHHGk.", ".kgGHHGgk.", ".kkkkkkkk.", ".kmmmdddk.", "..kkkkkk.."],
    { k: INK, L: LEATHER.main, S: STEEL.light, m: 0xc49a6c, d: 0x8d6a4c, g: AMBER, G: GLOW, H: HOT },
  );
}

/** Der Schal, zwei Enden aus gewebtem Stoff. Er gehört zu dem Wenigen, das leuchtet. */
function paintScarfTail(canvas: Canvas, look: PlayerLook, neck: Vec2, reach: Vec2, width: number, phase: number, isBehind: boolean): void {
  const { light, main, dark } = scarfOf(look);
  const length = Math.hypot(reach.x, reach.y);
  for (let i = 0; i <= length * 2; i++) {
    const along = i / (length * 2);
    const wave = Math.sin(along * 5.5 - phase * TURN) * 3 * along;
    const [x, y] = [neck.x + reach.x * along + wave, neck.y + reach.y * along + Math.cos(along * 4 - phase * TURN) * along];
    // Falten laufen mit der Welle, ein dunkler Streif sitzt kurz vor den Fransen.
    const fold = Math.sin(along * 5.5 - phase * TURN + 0.6);
    const isStripe = along > 0.8 && along < 0.87;
    const isFringe = along > 0.93;
    for (let w = 0; w < width; w++) {
      if (isFringe && w % 2 === 1) continue;
      const edge = w === 0 ? light : w >= width - 1 ? dark : fold > 0.5 && w < width / 2 ? light : fold < -0.55 ? dark : main;
      canvas.set(x + w - width / 2, y, isBehind ? mix(edge, dark, 0.65) : isStripe ? dark : edge);
    }
  }
}

function paintSelf(look: PlayerLook, { hand, back = [], belt, pouch = false, pieces = {} }: Worn, phase: number): PixelImage {
  const { width, height } = SELF_SIZE;
  const canvas = new Canvas(width, height, -width / 2, -height);
  // Ein Atemzug hebt nur Brust und Kopf. Hände und Dinge gehen mit, die Füße stehen.
  const breath = Math.sin(phase * TURN) > 0.25 ? 1 : 0;
  const top = -60 + (1 - breath);
  const [hip, shoulder] = [at(-1, -23), at(0, top + 21)];
  const { head: cap, chest: jacket, legs: trousers, feet: boots } = outfitOf(look);
  const [farJacket, farTrousers, farBoots]: readonly (Garment | undefined)[] = [shaded(jacket), shaded(trousers), shaded(boots)];

  const finishOf = (item: ItemId): Finish => {
    const piece = pieces[item] ?? (item === hand ? look.piece : undefined);
    return { ...(look.fitted && { fitted: look.fitted }), ...(piece && { piece }) };
  };
  back.slice(0, STOWED.length).forEach((item, i) => {
    const way = STOWED[i];
    if (way) paintLarge(canvas, { item, angle: item === HULL_PLATE ? Math.PI : way.angle, behind: way.behind }, at(item === SALT_HAMMER && look.fitted ? 0 : -3, top + 30), finishOf(item));
  });
  paintScarfTail(canvas, look, at(-7, top + 17), at(-13, 27), 5, phase * 2 + 0.35, true);

  // Der Eimer hängt hinten am Gürtel und verschwindet halb hinter ihr.
  if (belt === BUCKET) paintLarge(canvas, { item: BUCKET, angle: 0.12, behind: 2 }, at(-10, hip.y - 1));

  // Der hintere Arm und das hintere Bein.
  part(canvas, 0.5, (shape) => {
    shape.limb(at(-7, shoulder.y + 1), at(-10, shoulder.y + 10), 3.1 + wide(jacket), 2.6 + wide(jacket), farJacket);
    shape.limb(at(-10, shoulder.y + 10), at(-8, shoulder.y + 18), 2.5, 2.1);
    if (farJacket) shape.limb(at(-10, shoulder.y + 10), at(-8.6, shoulder.y + 15.5), 3.2, 2.9, farJacket);
  });
  part(canvas, 0.62, (shape) => {
    shape.limb(at(hip.x - 2, hip.y), at(-5, -12), 4.4 + wide(trousers), 3.5 + wide(trousers), farTrousers);
    shape.limb(at(-5, -12), at(-6, -4), 3.3 + wide(trousers), 2.7 + wide(trousers), farTrousers);
  });
  part(canvas, 0.62, (shape) => {
    if (farBoots) shape.limb(at(-6, -9), at(-6.5, -3), 3.7, 3.5, farBoots);
    shape.limb(at(-6.5, -3.2), at(-6.5, -2), 3.2 + wide(boots, 0.3), 3.2 + wide(boots, 0.3), farBoots);
    shape.limb(at(-6, -1.6), at(-2.6, -1.4), 1.9 + wide(boots), 1.6 + wide(boots), farBoots);
  }, SUIT.main);
  if (farBoots) paintBoot(canvas, farBoots, -6, false);

  // Hinter der Schulter der Tornister oder der große Sack.
  if (hasSeaBag(look)) paintLargeSack(canvas, clothOf(look, false), top);
  else {
    part(canvas, 0.55, (shape) => {
      shape.limb(at(-9, top + 22), at(-9, top + 31), 4.4, 4);
    }, LEATHER.dark);
  }

  // Das vordere Bein mit Stiefel und Knieschutz.
  part(canvas, 1, (shape) => {
    shape.limb(at(hip.x + 3, hip.y), at(4, -12), 4.6 + wide(trousers), 3.6 + wide(trousers), trousers);
    shape.limb(at(4, -12), at(4, -4), 3.5 + wide(trousers), 2.8 + wide(trousers), trousers);
  });
  if (trousers) paintTrousers(canvas, trousers, hip);
  else canvas.sprite(3, -14, ["lmm", "mmd", "mmd", ".d."], { l: LEATHER.light, m: LEATHER.main, d: LEATHER.dark });
  part(canvas, 1, (shape) => {
    if (boots) shape.limb(at(4, -9), at(4, -3), 3.9, 3.6, boots);
    shape.limb(at(4, -4), at(4, -2), 3.4 + wide(boots, 0.3), 3.2 + wide(boots, 0.3), boots);
    shape.limb(at(4.5, -1.6), at(8.4, -1.4), 1.9 + wide(boots), 1.7 + wide(boots), boots);
  }, SUIT.main);
  if (boots) paintBoot(canvas, boots, 4, true);
  else {
    canvas.rect(1, -7, 7, 1, LEATHER.main);
    canvas.rect(1, -6, 7, 1, LEATHER.dark);
  }

  // Rumpf: breite Schultern, schmale Taille.
  part(canvas, 1, (shape) => {
    if (!jacket) shape.limb(at(-2, hip.y), at(1.5, hip.y), 5, 4.8, trousers);
    shape.limb(at(-4.5, shoulder.y + 1), at(5, shoulder.y + 1), 4.6 + wide(jacket, 0.4), 4.2 + wide(jacket, 0.4), jacket);
    shape.limb(at(0, shoulder.y + 3), at(-0.5, hip.y - 2), 7.4 + wide(jacket, 0.4), 5.4 + wide(jacket), jacket);
    if (jacket) shape.limb(at(-2.5, hip.y), at(2, hip.y + 1), 5.6, 5.4, jacket);
    // Von der Hose sieht man ohne Jacke den Bund.
    else if (trousers) shape.limb(at(-2, hip.y + 1), at(1.5, hip.y + 1), 4.8, 4.8, trousers);
  });
  // Nähte im Anzug, gerade hell genug, dass man Stoff sieht.
  if (jacket) paintJacket(canvas, jacket, shoulder, hip);
  else for (let y = shoulder.y + 2; y < hip.y - 3; y++) canvas.set(2 + (y > shoulder.y + 9 ? -1 : 0), y, SUIT.soft);
  if (!jacket) for (const [x, y] of [[-3, 6], [-4, 7], [-5, 8], [5, 7], [4, 8], [3, 9]] as const) canvas.set(x, shoulder.y + y, SUIT.light);
  // Der Riemen läuft quer über die Brust zum Tornister.
  canvas.line(-6, shoulder.y - 1, 5, hip.y - 3, LEATHER.dark, 3);
  canvas.line(-6, shoulder.y - 1, 5, hip.y - 3, LEATHER.main, 2);
  canvas.sprite(-1, shoulder.y + 5, ["ss", "sk"], { s: STEEL.light, k: INK });
  // Gürtel mit Schnalle.
  canvas.rect(-7, hip.y - 2, 13, 3, LEATHER.main);
  canvas.rect(-7, hip.y - 2, 13, 1, LEATHER.light);
  canvas.rect(-7, hip.y + 1, 13, 1, INK);
  canvas.sprite(1, hip.y - 3, ["ssss", "skks", "skks", "ssss"], { s: STEEL.light, k: INK });

  if (pouch) {
    // Der Luftbeutel an der Hüfte. Er atmet mit, und der Schlauch führt hinauf zur Maske.
    canvas.line(-9, hip.y - 1, -11, shoulder.y + 8, INK, 3);
    canvas.line(-11, shoulder.y + 8, -5, shoulder.y - 3, INK, 3);
    canvas.line(-9, hip.y - 1, -11, shoulder.y + 8, 0x3f7f8c, 1);
    canvas.line(-11, shoulder.y + 8, -5, shoulder.y - 3, 0x62aab5, 1);
    const full = breath ? "kmlllmmdk" : "kmllmmmdk";
    canvas.sprite(-14, hip.y - 1, ["...kkk...", "..kssk...", ".kmmmmdk.", "kmwlmmmdk", full, full, "kmmmmmddk", ".kmmdddk.", "..kkkkk.."], { k: 0x12262f, s: LEATHER.light, d: 0x3f7f8c, m: 0x62aab5, l: 0xb7e3e6, w: 0xf3ffff });
  }

  if (hasBeltLantern(look)) paintLargeLantern(canvas, at(-4, hip.y + 1));

  // Kopf: Haube, Riemen der Brille, die Brille selbst.
  part(canvas, 1, (shape) => shape.stamp(-8, top + 1, HEAD));
  canvas.rect(-7, top + 6, 11, 2, SUIT.light);
  canvas.rect(-7, top + 8, 11, 1, SUIT.soft);
  canvas.sprite(-1, top + 3, MASK, GLASS);
  canvas.set(-4, top + 3, SUIT.light);
  canvas.rect(-5, top + 4, 1, 2, SUIT.soft);
  if (cap) paintLargeCap(canvas, cap, top, mix(cap.light, RIM, 0.75));

  // Der Schal um den Hals. Das vordere Ende liegt über dem Riemen.
  const { light, main, dark } = scarfOf(look);
  paintScarfTail(canvas, look, at(-6, top + 18), at(-6, 22), 6, phase * 2, false);
  canvas.sprite(
    -9,
    top + 15,
    ["..lllllllllll...", ".lllmmmmmmmmmll.", "lmmmmmmmmmmddmml", "mmddddmmmmmmmmmm", ".dmmmmmddddmmmd.", "..ddddddddddddd."],
    { l: light, m: main, d: dark },
  );

  // Der vordere Arm und was er hält.
  const hold = hand ? HOLDS[hand] : undefined;
  const wrist = hold ? at(hold.x, shoulder.y + 8) : at(8, shoulder.y + 17);
  const elbow = hold ? at(hold.x / 2 + 2, shoulder.y + 9) : at(8.5, shoulder.y + 9);
  if (hand && hold) paintLarge(canvas, { item: hand, angle: hold.angle, behind: hold.behind }, wrist, finishOf(hand));
  part(canvas, 0.85, (shape) => {
    shape.limb(at(6, shoulder.y + 1), elbow, 3.2 + wide(jacket), 2.7 + wide(jacket), jacket);
    shape.limb(elbow, wrist, 2.6 + wide(jacket), 2.1 + wide(jacket), jacket);
  });
  if (jacket) {
    // Umgeschlagener Ärmel.
    const [dx, dy] = [wrist.x - elbow.x, wrist.y - elbow.y];
    const length = Math.hypot(dx, dy) || 1;
    const cuff = at(wrist.x - (dx / length) * 2.6, wrist.y - (dy / length) * 2.6);
    canvas.line(cuff.x - (dy / length) * 2.4, cuff.y + (dx / length) * 2.4, cuff.x + (dy / length) * 2.4, cuff.y - (dx / length) * 2.4, jacket.trim);
  }
  // Handschuh.
  part(canvas, 0.9, (shape) => shape.limb(wrist, at(wrist.x + 0.6, wrist.y + 0.8), 2.6, 2.4), LEATHER.dark);
  paintDrips(canvas, look, [at(-7, hip.y + 6), at(elbow.x, elbow.y + 4), at(5, hip.y + 6), at(-10, shoulder.y + 14)], phase * 2);
  return canvas.toImage();
}

/** Ein einzelnes Bild aus `drawSelf`. Wer die Figur laufend zeigt, malt so nie alle auf einmal. */
export const drawSelfAt = (look: PlayerLook, worn: Worn, index: number): PixelImage => paintSelf(look, worn, index / SELF_FRAMES);
/** Ein Atemzug in zwölf Bildern, im Kreis. Rund drei Sekunden lang wirkt er ruhig. */
export const drawSelf = (look: PlayerLook, worn: Worn = {}): readonly PixelImage[] => Array.from({ length: SELF_FRAMES }, (_, i) => drawSelfAt(look, worn, i));
