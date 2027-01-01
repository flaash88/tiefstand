import type { PixelImage, SpoilsArt, Vec2 } from "../../contracts";
import { CORD_COLORS } from "../combat/cord";
import { RIM } from "../landscape/figure";
import { DRY_LIME, INK, WOOD } from "../stilprobe/palette";
import { Canvas, clamp, hash, noise, pick, type Ramp, smooth } from "../stilprobe/pixels";
import { PAINT } from "./hull";
import { HULL_PLATE, LURE_STONE, MEMENTO, OLD_CLAW, paintOldClaw, paintPlate, stamp, STEEL, TILT_STEP, turned } from "./trophies";

/**
 * Was man nach dem Kalkrücken baut. Alles trägt etwas von ihm: das alte Türkis seines Rumpfs oder den Kalk darauf. So weiß man
 * auch später noch, woher es kam.
 */
const TURN = 2 * Math.PI;
const CLOTH: Ramp = [0x6b6250, 0xb3a98f, 0xdcd3ba, 0xf5efdd];

// ---- Kipptritt ----

const FIELD = 16;
const BOARD = 4;
/** Über und neben der Platte ist Platz für Trittleisten, Beschlag und Rahmen. */
const ROOM = { left: 6, above: 8, right: 8, below: 14 } as const;
/** Zähne am Beschlag, in die der Haken unter dem Brett einrastet. */
const RATCHET = 10;

/** Wie tief er hängt: Anteil des ganzen Wegs. Er kippt, schlägt auf, federt und rastet ein. */
const TIPS = [0.05, 0.2, 0.5, 0.88, 1.03, 0.97, 1] as const;
/** In diesem Bild rastet er ein, danach federt er nur noch nach. */
const LATCH = 4;
/** Steiler käme niemand mehr hinauf: Sinus des Winkels, gut 50 Grad. */
const STEEPEST = 0.8;
/** Zurück geht es Zahn um Zahn. */
const RAISES = [0.9, 0.78, 0.62, 0.66, 0.44, 0.24, 0.28, 0.1, 0] as const;

function paintTiltStep(canvas: Canvas, length: number, angle: number, ground: number, isCaught: boolean): void {
  const place = turned({ x: 0, y: 0 }, angle);
  // Der Beschlag sitzt an der Wand und bewegt sich nie.
  canvas.rect(-4, -4, 4, 14, INK);
  canvas.rect(-3, -3, 2, 12, STEEL.middle);
  canvas.rect(-3, -3, 1, 12, STEEL.light);
  for (let i = 0; i <= 26; i++) {
    const turn = 0.12 + (i / 26) * 1.35;
    // Über das Brett ragt er nie, auch wenn es ganz unten ist.
    if (turn < angle - 0.1) continue;
    for (const [far, color] of [[RATCHET + (i % 4 < 2 ? 1 : 0), INK], [RATCHET - 1, STEEL.middle], [RATCHET - 2, INK]] as const) canvas.set(Math.cos(turn) * far, 3 + Math.sin(turn) * far, color);
  }
  // Der Kalk darunter zieht ihn hinunter, sobald jemand weit genug draußen steht.
  const weight = place(length * 0.75, BOARD + 1);
  const size = Math.min(4.6, length * 0.2);
  for (let dy = -2; dy <= 7; dy++) for (let dx = -5; dx <= 5; dx++) {
    const edge = Math.hypot(dx / size, (dy - size * 0.54) / (size * 0.87));
    const y = Math.round(weight.y) + dy;
    // Ist darunter wenig Platz, liegt er platt am Boden auf.
    if (y < ground && edge < 1 + 1.15 / size) canvas.set(weight.x + dx, y, edge >= 1 || y === ground - 1 ? INK : pick(DRY_LIME, 0.82 - 0.32 * (dy / 6) - 0.1 * (dx / 5) + 0.16 * (hash(dx >> 1, dy >> 1, 988) - 0.5), 0, 0, 0));
  }
  const grow = (from: number, to: number, top: number, bottom: number, color: (along: number, across: number) => number) => {
    for (let along = from; along <= to; along += 0.5) for (let across = top; across <= bottom; across += 0.5) {
      const { x, y } = place(along, across);
      canvas.set(x, y, color(along, across));
    }
  };
  // Zwei Bretter, in der Mitte verblattet. Außen sitzen Leisten: Wer dort drauftritt, kippt ihn, und nachher halten sie den Fuß.
  const half = length / 2;
  const cleats = Array.from({ length: Math.round(half / 6) }, (_, i) => half + 4 + i * 6).filter((spot) => spot < length - 1);
  grow(-1, length + 1, -1, BOARD, () => INK);
  for (const spot of cleats) grow(spot - 2, spot + 2, -3.5, -1, () => INK);
  grow(0, length, 0, BOARD - 1, (along, across) => {
    const isOuter = along > half;
    if (Math.abs(along - half) < 0.5) return WOOD[1] ?? 0;
    const grain = hash(Math.round(along / 4), Math.round(across), 989) * 0.16;
    return pick(WOOD, (across < 0.75 ? 1 : across < 2 ? 0.76 : 0.52) + grain - (isOuter ? 0 : 0.12), 0, 0, 0);
  });
  for (const spot of cleats) grow(spot - 1, spot + 1, -2.5, -0.5, (along, across) => pick(DRY_LIME, across < -1.5 ? 1 : 0.72 - 0.1 * (along - spot), 0, 0, 0));
  const pin = place(2, 1.5);
  canvas.rect(Math.round(pin.x) - 1, Math.round(pin.y) - 1, 2, 2, STEEL.light);
  if (!isCaught) return;
  // Eingerastet: kurze Striche am Zahn.
  const click = { x: Math.cos(angle + 0.3) * RATCHET, y: 3 + Math.sin(angle + 0.3) * RATCHET };
  for (const turn of [0.1, 0.9, 1.7]) canvas.line(click.x + Math.cos(turn) * 4, click.y + Math.sin(turn) * 4, click.x + Math.cos(turn) * 7, click.y + Math.sin(turn) * 7, RIM);
}

const drawTiltStep: SpoilsArt["drawTiltStep"] = (fields, drop) => {
  const length = fields * FIELD;
  const down = Math.asin(clamp((drop * FIELD) / length, 0, STEEPEST));
  const draw = (share: number, isCaught = false): PixelImage => {
    const canvas = new Canvas(length + ROOM.left + ROOM.right, Math.round(drop * FIELD) + ROOM.above + ROOM.below, -ROOM.left, -ROOM.above);
    paintTiltStep(canvas, length, down * share, Math.round(drop * FIELD), isCaught);
    return canvas.toImage();
  };
  return {
    tip: TIPS.map((share, i) => draw(share, i === LATCH)),
    latch: LATCH,
    raise: RAISES.map((share) => draw(share)),
    hinge: { x: ROOM.left, y: ROOM.above },
    end: { x: Math.round(Math.cos(down) * length), y: Math.round(Math.sin(down) * length) },
  };
};

// ---- Wanderstein ----

const STONE_RADIUS = 8;
/** So weit vor den Füßen liegt seine Mitte, wenn sie schiebt. */
export const PUSH_REACH = 18;
const ROLL_FRAMES = 16;
/** Löcher im Stein, von seiner Mitte aus. Durch sie klingt er. */
const HOLES = [[-1.2, -4.7, 1.9], [2.8, -4.3, 1.9], [-3.2, 4.7, 1.1]] as const;

/** Das Muster dreht sich, das Licht bleibt oben links stehen. Sonst sähe er beim Rollen nach einer Münze aus. */
function paintStone(canvas: Canvas, { x: cx, y: cy }: Vec2, turn: number, radius = STONE_RADIUS): void {
  const [cos, sin] = [Math.cos(-turn), Math.sin(-turn)];
  const scale = radius / STONE_RADIUS;
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const far = Math.hypot(dx, dy) / (radius - 0.2);
      if (far > 1) continue;
      const [u, v] = [(dx * cos - dy * sin) / scale, (dx * sin + dy * cos) / scale];
      const light = 0.66 - 0.3 * ((dx + dy * 1.3) / (radius * 1.6)) - 0.16 * far ** 3;
      const hole = HOLES.find(([hx, hy, size]) => Math.hypot(u - hx, v - hy) < size);
      if (hole) {
        canvas.set(cx + dx, cy + dy, Math.hypot(u - hole[0], v - hole[1]) > hole[2] - 0.7 && dy + dx > 0 ? (DRY_LIME[2] ?? 0) : INK);
        continue;
      }
      const isCord = Math.abs(Math.abs(v) - 1.9) < 0.5;
      // Ein Streifen Segeltuch hält die zwei Hälften zusammen.
      if (isCord) canvas.set(cx + dx, cy + dy, light > 0.55 ? CORD_COLORS.light : CORD_COLORS.main);
      else if (Math.abs(v) < 1.9) canvas.set(cx + dx, cy + dy, pick(CLOTH, light + 0.2, 0, 0, 0));
      else canvas.set(cx + dx, cy + dy, pick(DRY_LIME, light - 0.06 + 0.3 * (noise(u / 2 + 9, v / 2 + 9, 990) - 0.5), 0, 0, 0));
    }
  }
}

const drawLureStone: SpoilsArt["drawLureStone"] = () => ({
  reach: PUSH_REACH,
  roll: Array.from({ length: ROLL_FRAMES }, (_, i) => {
    const canvas = new Canvas(20, 20, -10, -10);
    paintStone(canvas, { x: 0, y: 0 }, (i / ROLL_FRAMES) * TURN);
    canvas.outline(INK, true);
    return canvas.toImage();
  }),
  // Was man hört, sieht man auch: Bögen laufen nach beiden Seiten davon.
  call: Array.from({ length: 7 }, (_, i) => {
    const canvas = new Canvas(104, 48, -52, -24);
    const age = i / 7;
    for (const behind of [0, 9]) {
      const radius = 15 + 32 * (1 - (1 - age) ** 2) - behind;
      if (radius < 12) continue;
      canvas.each((x, y) => {
        const along = Math.abs(Math.atan2(y, Math.abs(x))) / 0.55;
        const width = (behind === 0 ? 3 : 2) * (1 - along ** 2) * (1 - age);
        if (along < 1 && width > 0.45 && Math.abs(Math.hypot(x, y) - radius) <= width / 2 + 0.2) canvas.set(x, y, RIM);
      });
    }
    canvas.outline(INK, true);
    return canvas.toImage();
  }),
});

// ---- Andenken ----

/** Kalkplatten am Ast: wie weit vorn, wie lang die Schnur, wie groß. */
const CHIMES = [[-3, 6, 2.4], [2, 9, 3], [7, 5, 2]] as const;
const CHIME_FRAMES = 20;

/** Der Ast von unten nach oben: hinten steil hinauf, vorn hängt die Spitze über. */
const bough = (t: number): Vec2 => ({ x: -9 + 19 * t ** 1.5, y: -5 - 23 * Math.sin(Math.min(1, t * 1.25) * 1.5) + 5 * Math.max(0, t - 0.7) ** 1.4 * 4 });

/** Ein Bogen aus Treibholz auf einem Stein, gekrümmt wie sein Rücken, daran drei Platten. Berührt man sie, klingen sie. */
function paintMemento(canvas: Canvas, sway: readonly number[], hit: number): void {
  // Fuß aus Kalk mit Seepocken.
  for (let y = -6; y < 0; y++) for (let x = -9; x <= 9; x++) {
    const edge = Math.hypot(x / 9, (y + 0.5) / 6);
    if (edge <= 1) canvas.set(x, y, pick(DRY_LIME, 0.84 - 0.09 * (y + 6) - 0.02 * x + 0.2 * (hash(x >> 1, y >> 1, 991) - 0.5), 0, 0, 0));
  }
  canvas.sprite(3, -7, [".h.", "hkm", "mmd"], { h: DRY_LIME[6] ?? 0, m: DRY_LIME[4] ?? 0, d: DRY_LIME[2] ?? 0, k: INK });
  for (let i = 0; i <= 60; i++) {
    const t = i / 60;
    const { x, y } = bough(t);
    const thick = 3 - 1.6 * t;
    canvas.rect(Math.round(x), Math.round(y), Math.ceil(thick), Math.ceil(thick), WOOD[3] ?? 0);
    canvas.set(Math.round(x), Math.round(y), i % 9 < 2 ? (WOOD[4] ?? 0) : (WOOD[5] ?? 0));
  }
  // Ein Rest der alten Farbe: So sieht man, dass es von einem Boot stammt.
  for (const t of [0.3, 0.34, 0.38]) canvas.set(Math.round(bough(t).x) + 1, Math.round(bough(t).y) + 1, PAINT[3] ?? 0);
  CHIMES.forEach(([x, cord, size], i) => {
    const swing = sway[i] ?? 0;
    const root = { x, y: bough(((x + 9) / 19) ** (1 / 1.5)).y + 2 };
    const tip = { x: root.x + Math.sin(swing) * cord, y: root.y + Math.cos(swing) * cord };
    canvas.line(root.x, root.y, tip.x, tip.y, CORD_COLORS.main);
    const place = turned(tip, -swing);
    for (let down = 0; down <= size * 1.7; down += 0.5) {
      const half = size * 0.6 * Math.sin(Math.min(1, 0.35 + down / (size * 1.7)) * 2.2) + 0.3;
      for (let across = -half; across <= half; across += 0.5) {
        const spot = place(across, down);
        canvas.set(spot.x, spot.y, pick(DRY_LIME, 0.94 - 0.16 * (down / size) - 0.2 * (across / (half + 0.5)), 0, 0, 0));
      }
    }
  });
  canvas.outline(INK);
  if (hit <= 0) return;
  for (const angle of [-0.5, 0, 0.5]) for (const side of [-1, 1]) {
    const from = 11 + 5 * (1 - hit);
    canvas.line(side * Math.cos(angle) * from, -13 + Math.sin(angle) * from, side * Math.cos(angle) * (from + 3 * hit), -13 + Math.sin(angle) * (from + 3 * hit), RIM);
  }
}
const MEMENTO_SIZE = { width: 42, height: 34 } as const;
const drawMementoWith = (sway: readonly number[], hit: number): PixelImage => {
  const canvas = new Canvas(MEMENTO_SIZE.width, MEMENTO_SIZE.height, -MEMENTO_SIZE.width / 2, -MEMENTO_SIZE.height);
  paintMemento(canvas, sway, hit);
  return canvas.toImage();
};

const drawMemento: SpoilsArt["drawMemento"] = () => ({
  still: drawMementoWith([0, 0, 0], 0),
  // Angestoßen von links, sie schwingen zuerst weg. Kurze Schnüre schwingen schneller, am Ende hängen alle wieder still.
  ring: Array.from({ length: CHIME_FRAMES }, (_, i) => {
    const age = i / CHIME_FRAMES;
    const calm = (1 - smooth(0.1, 1, age)) * 0.5;
    return drawMementoWith(CHIMES.map(([, cord]) => calm * Math.sin(age * TURN * (4.4 - cord * 0.22) + 0.35)), 1 - age * 4);
  }),
  framesPerSecond: 14,
});

export const spoils: SpoilsArt = { drawTiltStep, drawLureStone, drawMemento };

// ---- Am Boden und in den Händen ----

const LYING: Readonly<Record<string, (canvas: Canvas) => void>> = {
  [HULL_PLATE]: (canvas) => paintPlate(canvas, turned({ x: 0, y: -11 }, -0.18), { half: [11, 7.5], bow: 0 }),
  [OLD_CLAW]: (canvas) => paintOldClaw(canvas, { x: -8, y: -7 }, -0.3, 1.1, 1.5),
  // Zusammengelegt, der Beschlag obenauf.
  [TILT_STEP]: (canvas) => {
    for (const [y, from, to] of [[-5, -10, 9], [-9, -9, 10]] as const) {
      canvas.rect(from, y, to - from, 4, WOOD[3] ?? 0);
      canvas.rect(from, y, to - from, 1, WOOD[5] ?? 0);
      canvas.rect(from, y + 1, to - from, 1, WOOD[4] ?? 0);
    }
    canvas.sprite(-4, -13, ["lllllll.", "lccccddd", "cccccddd", "dcddddd."], { l: DRY_LIME[6] ?? 0, c: DRY_LIME[4] ?? 0, d: DRY_LIME[3] ?? 0 });
    canvas.sprite(-7, -10, ["ss", "si", "si", "si", "si", "si", "si", "ii"], { s: STEEL.light, i: STEEL.middle });
  },
  [LURE_STONE]: (canvas) => paintStone(canvas, { x: 0, y: -10 }, 0.25),
  [MEMENTO]: (canvas) => paintMemento(canvas, [0, 0, 0], 0),
};

/** Wie Beute, größer und heller als in der Tasche, mit hellem Saum und dunkler Kontur. `null`: gehört nicht hierher. */
export function drawSpoil(id: string): PixelImage | null {
  const paint = LYING[id];
  if (!paint) return null;
  const canvas = new Canvas(44, 38, -22, -37);
  paint(canvas);
  canvas.outline(RIM);
  canvas.outline(INK, true);
  return cropped(canvas.toImage());
}

/** Ohne leeren Rand oben und an den Seiten. Die Mitte und die Unterkante bleiben, wo sie sind. */
function cropped({ width, height, data }: PixelImage): PixelImage {
  let [reach, top, low] = [0, height, 0];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) if ((data[(y * width + x) * 4 + 3] ?? 0) > 0) [reach, top, low] = [Math.max(reach, Math.abs(x + 0.5 - width / 2)), Math.min(top, y), Math.max(low, y)];
  }
  const half = Math.ceil(reach);
  const size = { width: half * 2, height: low - top + 1 };
  const cut = new Uint8ClampedArray(size.width * size.height * 4);
  for (let y = 0; y < size.height; y++) {
    const from = ((top + y) * width + width / 2 - half) * 4;
    cut.set(data.subarray(from, from + size.width * 4), y * size.width * 4);
  }
  return { ...size, data: cut };
}

/** Was sie in beiden Händen hat, bevor es in der Welt steht. `grip`: die vordere Hand. */
export function paintCarriedSpoil(canvas: Canvas, id: string, { x, y }: Vec2): void {
  const image = id === TILT_STEP || id === LURE_STONE ? drawSpoil(id) : null;
  if (image) stamp(canvas, image, Math.round(x - image.width / 2) + 2, Math.round(y) - Math.round(image.height / 2));
}
