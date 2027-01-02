import { TILE_SIZE, type Vec2 } from "../../contracts";
import { AMBER, FOAM, GLOW, HOT, INK, IRON, RUST, TURF, WOOD } from "./palette";
import { type Canvas, type Color, clamp, clouds, hash, mix, noise, pick, type Ramp, smooth } from "./pixels";
import type { Ground, Relief, Site } from "./relief";
import { isWood, sink } from "./terrain";

/** Felder des Pegelhauses: über dem Deck, zwischen den beiden Leitern. */
export const HOUSE = { first: 52, last: 59, floorRow: 7 };
/** Feld des Hebels, zwischen Schachtisch und Funkgerät. */
export const LEVER_COLUMN = 56;
const WALL = 45;
const ROOF = 24;
const DOOR = { width: 6, height: 32 };

/**
 * Selbst gebauter Steg: Jedes Feld hat sein eigenes Gestell mit Strebe. Nur unter dem festen Deck läuft ein Balken durch.
 * So sieht man, was sich wieder abbauen lässt.
 */
function strutAt(dx: number, dy: number): number {
  if (dx < 2 || dx > 13) return dx === 0 || dx === 13 ? 0.62 : 0.4;
  if (dy > 13) return dy === 14 ? 0.55 : 0.3;
  const across = dx - 2 - (dy - 5) * 1.3;
  return across >= 0 && across < 2.4 ? 0.58 : 0.06;
}

/** `lightAt`: falls Holz anders beleuchtet ist als der Fels ringsum. */
export function paintPlanks(canvas: Canvas, relief: Ground, lightAt = (x: number, y: number) => relief.lightAt(x, y)): void {
  for (const { id, x, y, column } of relief.tiles()) {
    if (!isWood(id)) continue;
    // In der Höhle ist auch Holz dunkel.
    const shade = 0.45 + 0.55 * smooth(0, 0.5, lightAt(x + 8, y - 4));
    for (let dy = 0; dy < TILE_SIZE; dy++) {
      for (let dx = 0; dx < TILE_SIZE; dx++) {
        const [px, py] = [x + dx, y + dy];
        const wx = column * TILE_SIZE + dx;
        // Oben die Bretter von der Kante, darunter Balken, dazwischen Schatten.
        const board = Math.floor(wx / 13);
        const grain = noise(wx / 9, dy + board, 201) * 0.2;
        let level = 0.7 + hash(board, 0, 202) * 0.1 - (wx % 13 === 0 ? 0.4 : 0);
        if (dy === 0) level += 0.24;
        else if (dy === 1) level = 0.1;
        else if (dy === 4) level = 0.08;
        else if (dy > 4 && dy < 11) level = 0.34 + grain - (dy === 10 ? 0.16 : 0) + (dy === 5 ? 0.08 : 0);
        else if (dy >= 11) level = 0.1 + (wx % 32 < 6 ? 0.28 : 0) + grain * 0.4;
        if (id === "planks" && dy > 4) level = strutAt(dx, dy) + grain;
        // Die Kante, auf der man steht, bleibt auch im Dunkeln und unter Wasser zu sehen: oben hell, darunter ein Schatten.
        canvas.set(px, py, sink(pick(WOOD, level * (dy === 0 ? Math.max(0.85, shade) : shade), px, py, 0.14), px, py, relief, dy < 2 ? -0.9 : 0));
      }
    }
  }
}

/** Nach dem Absenken: ein Salzring, wo das Meer stand, darunter ausgebleicht. */
function stainPost(canvas: Canvas, relief: Ground, x: number, width: number, y: number): void {
  const below = y - relief.shoreLine;
  if (relief.submerged(x, y) >= 0 || below < -1) return;
  for (let dx = 0; dx < width; dx++) {
    if (below < 1) canvas.set(x + dx, y, 0xf6efda);
    else canvas.wash(x + dx, y, 0xd9cbb0, 0.4 * Math.exp(-below / 60) + (below < 26 * hash(x + dx + relief.frame.left, 0, 264) ? 0.3 : 0));
  }
}

export function paintLadders(canvas: Canvas, relief: Ground, lightAt = (x: number, y: number) => relief.lightAt(x, y)): void {
  for (const { id, x, y, column, row } of relief.tiles()) {
    if (id !== "ladder") continue;
    // Ragt eine Leiter über den Boden hinaus, zu dem sie führt, sind dort nur Holme zum Festhalten.
    const isHandle = y < relief.shoreLine && relief.tile(column, row - 1) === null && relief.tile(column + 1, row + 1) === null;
    for (let dy = 0; dy < TILE_SIZE; dy++) {
      const py = y + dy;
      const light = 0.35 + 0.55 * lightAt(x + 8, py);
      const extra = relief.submerged(x + 8, py) > 40 ? 0.16 : 0;
      for (const [dx, tone] of [[3, 0.1], [4, -0.1], [11, 0.1], [12, -0.12]] as const) {
        canvas.set(x + dx, py, sink(pick(WOOD, light + tone, x + dx, py), x + dx, py, relief, extra));
      }
      for (const dx of [3, 11]) stainPost(canvas, relief, x + dx, 2, py);
      const rung = (row * TILE_SIZE + dy) % 8;
      if (isHandle || rung > 1 || hash(column, Math.floor((row * TILE_SIZE + dy) / 8), 263) > 0.85) continue;
      for (let dx = 5; dx < 11; dx++) canvas.set(x + dx, py, sink(pick(WOOD, light + (rung ? -0.22 : 0.18), x + dx, py), x + dx, py, relief, extra));
    }
  }
}

/** Warmes Licht, das im Nebel hängen bleibt. */
function glow(canvas: Canvas, x: number, y: number, radius: number, amount: number, color = AMBER): void {
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const near = 1 - Math.hypot(dx, dy) / radius;
      if (near > 0) canvas.wash(x + dx, y + dy, color, near * near * amount);
    }
  }
}

/** Das Pegelhaus, vorne offen: Man steht darin und sieht alles. `notch`: so viele Schleusen sind offen. */
export function paintHouse(canvas: Canvas, relief: Site, notch = 0): void {
  const left = relief.place(HOUSE.first, HOUSE.floorRow).x;
  const right = relief.place(HOUSE.last + 1, HOUSE.floorRow).x - 1;
  const floor = relief.place(HOUSE.first, HOUSE.floorRow).y;
  const ceiling = floor - WALL;
  const middle = Math.round((left + right) / 2);
  const lamp = { x: middle + 6, y: ceiling + 13 };

  glow(canvas, middle - 14, ceiling + 14, 80, 0.34, AMBER);
  mast(canvas, left + 12, ceiling - 14, lamppostTop(relief));

  for (let y = ceiling; y < floor; y++) {
    for (let x = left; x <= right; x++) {
      const toSide = Math.min(x - left, right - x);
      if (y >= floor - DOOR.height && toSide <= DOOR.width) {
        // Die Türen gehen zu beiden Seiten hinaus. Dort steht der Himmel im Haus.
        if (toSide === DOOR.width) canvas.set(x, y, WOOD[1] ?? 0);
        continue;
      }
      const board = Math.floor((y - ceiling) / 6);
      const toLamp = Math.hypot(x - lamp.x, (y - lamp.y) * 1.2);
      let level = 0.12 + 0.72 * Math.exp(-toLamp / 40) + (hash(board, Math.floor((x + board * 17) / 29), 211) - 0.5) * 0.14;
      if ((y - ceiling) % 6 === 5) level -= 0.16;
      canvas.set(x, y, mix(pick(WOOD, level, x, y, 0.6), AMBER, 0.22 * Math.exp(-toLamp / 30)));
    }
  }
  furnish(canvas, left, right, ceiling);
  paintLever(canvas, { x: relief.place(LEVER_COLUMN, HOUSE.floorRow).x, y: floor }, notch);
  canvas.line(lamp.x, ceiling, lamp.x, lamp.y - 4, INK);
  canvas.sprite(lamp.x - 4, lamp.y - 4, ["...i.i...", "..iiiii..", ".iiiiiii.", "..hhhhh..", "...hhh..."], { i: INK, h: HOT });
  glow(canvas, lamp.x, lamp.y, 34, 0.55, GLOW);

  // Pfosten über den Türen und der Sturz.
  for (const x of [left, right - 3]) {
    for (let y = ceiling; y < floor - DOOR.height; y++) for (let dx = 0; dx < 4; dx++) canvas.set(x + dx, y, pick(WOOD, 0.42 - dx * 0.11, x + dx, y, 0.3));
  }
  for (const [x, tone] of [[left, 0.5], [left + 1, 0.3], [right - 1, 0.42], [right, 0.2]] as const) {
    for (let y = floor - DOOR.height; y < floor; y++) canvas.set(x, y, pick(WOOD, tone, x, y, 0.2));
  }
  for (let x = left - 3; x <= right + 3; x++) for (let dy = 0; dy < 4; dy++) canvas.set(x, ceiling + dy, pick(WOOD, dy === 0 ? 0.55 : 0.3 - dy * 0.06, x, ceiling + dy, 0.3));
  roof(canvas, left - 9, right + 9, ceiling);
  canvas.rect(right - 24, ceiling - ROOF - 5, 8, 14, IRON[1] ?? 0);
  canvas.rect(right - 25, ceiling - ROOF - 7, 10, 3, IRON[2] ?? 0);
  canvas.rect(right - 24, ceiling - ROOF - 4, 2, 12, IRON[3] ?? 0);
}

function roof(canvas: Canvas, left: number, right: number, base: number): void {
  for (let y = 0; y < ROOF; y++) {
    const inset = Math.round(y * 1.15 + noise(y / 3, 0, 221));
    const row = Math.floor(y / 5);
    for (let x = left + inset; x <= right - inset; x++) {
      const shingle = Math.floor((x + row * 4) / 8);
      let level = 0.34 + y * 0.012 + (hash(shingle, row, 222) - 0.5) * 0.3 - ((x + row * 4) % 8 === 0 ? 0.14 : 0);
      if (y % 5 === 0) level -= 0.2;
      if (y % 5 === 4) level += 0.12;
      const patch = clouds(x / 19, y / 7, 223);
      const color = patch > 0.62 ? pick(RUST, level, x, y, 0.5) : pick(IRON, level, x, y, 0.5);
      canvas.set(x, base - 1 - y, y === ROOF - 1 ? mix(color, FOAM, 0.35) : color);
    }
  }
}

/** Funkmast. Ragt aus dem Bild, ein Draht führt zum Laternenmast. */
function mast(canvas: Canvas, x: number, foot: number, lampAt: Vec2): void {
  for (let y = 0; y < foot; y++) {
    canvas.set(x - 2, y, 0x31505a);
    canvas.set(x + 2, y, 0x24404b);
    if (y % 6 < 5) canvas.set(x - 2 + (y % 6), y, 0x3a5a62);
  }
  const span = x - 2 - lampAt.x;
  for (let i = 0; i <= span; i++) canvas.set(x - 2 - i, Math.round((i / span) * lampAt.y + Math.sin((i / span) * Math.PI) * 9), 0x4b6c72);
}

function furnish(canvas: Canvas, left: number, right: number, ceiling: number): void {
  // Fenster nach hinten: draußen Nebel.
  const pane = { x: left + 22, y: ceiling + 10 };
  canvas.rect(pane.x - 1, pane.y - 1, 21, 17, WOOD[1] ?? 0);
  for (let y = 0; y < 15; y++) for (let x = 0; x < 19; x++) canvas.set(pane.x + x, pane.y + y, pick([0x7c9f9f, 0x98b3aa, 0xb6c6b4, 0xd3d7bf], 1 - y / 22 + clouds(x / 9, y / 4, 231) * 0.4 - 0.2, x, y, 0.8));
  canvas.rect(pane.x + 9, pane.y, 1, 15, WOOD[2] ?? 0);
  canvas.rect(pane.x, pane.y + 7, 19, 1, WOOD[2] ?? 0);
  canvas.rect(pane.x - 2, pane.y + 16, 23, 1, WOOD[4] ?? 0);

  // Bücherregal. Rechts davon hängt die Peilnadel, `paintBearingNeedle`.
  for (const [shelf, y] of [ceiling + 14, ceiling + 25].entries()) {
    canvas.rect(right - 31, y, 12, 1, WOOD[4] ?? 0);
    canvas.rect(right - 31, y + 1, 12, 1, WOOD[0] ?? 0);
    for (let i = 0; i < 5; i++) {
      const height = 5 + Math.round(hash(i, shelf, 232) * 3);
      canvas.rect(right - 30 + i * 2, y - height, 2, height, [0x67332a, 0x2f5a5a, 0xa5a886, 0x7c9f9f, 0x994a2d][Math.floor(hash(i, shelf, 233) * 5)] ?? 0);
      if (i % 3 === 0) canvas.set(right - 30 + i * 2, y - height + 1, 0xcdaa78);
    }
  }
}

/** Der Hebel mit fünf Kerben, für jede Schleuse eine. Vor der ersten steht er ganz oben. In der fünften klebt Siegellack. */
function paintLever(canvas: Canvas, { x, y }: Vec2, notch: number): void {
  const post = { x: x + 6, y: y - 28 };
  canvas.rect(post.x, post.y, 7, 28, IRON[1] ?? 0);
  canvas.rect(post.x, post.y, 1, 28, IRON[3] ?? 0);
  canvas.rect(post.x, post.y, 7, 1, IRON[4] ?? 0);
  canvas.rect(post.x - 2, y - 2, 11, 2, IRON[2] ?? 0);
  // Die Schiene, in der er läuft.
  canvas.rect(post.x + 3, post.y + 2, 1, 22, INK);
  const rowOf = (at: number) => post.y + 3 + at * 4;
  for (let i = 1; i <= 5; i++) {
    canvas.rect(post.x + 3, rowOf(i), 4, 1, INK);
    canvas.rect(post.x + 4, rowOf(i) + 1, 3, 1, IRON[4] ?? 0);
  }
  canvas.sprite(post.x + 3, rowOf(5) - 1, [".rr.", "rrhr", "rrrr", ".r.."], { r: 0xa3352b, h: 0xd4614a });
  const at = rowOf(notch);
  canvas.line(post.x + 3, at, post.x + 10, at - 2, WOOD[5] ?? 0);
  canvas.line(post.x + 3, at + 1, post.x + 10, at - 1, WOOD[3] ?? 0);
  canvas.rect(post.x + 10, at - 4, 3, 5, INK);
  canvas.rect(post.x + 10, at - 4, 2, 1, IRON[4] ?? 0);
}

/** Die Peilnadel über dem Funkgerät, mit einem Draht an seine Antenne. Sie zeigt hinunter. `x` und `y`: Mitte der Scheibe. */
export function paintBearingNeedle(canvas: Canvas, { x, y }: Vec2): void {
  const [ring, shade, face] = [WOOD[5] ?? 0, WOOD[3] ?? 0, 0x16323f];
  for (let dy = -6; dy <= 6; dy++) {
    for (let dx = -6; dx <= 6; dx++) {
      const far = Math.hypot(dx, dy);
      if (far < 6.6) canvas.set(x + dx, y + dy, far < 5.2 ? face : dx + dy > 2 ? shade : ring);
    }
  }
  // Die Skala reicht nur über die obere Hälfte. Nach unten hat hier niemand gerechnet.
  for (const [dx, dy] of [[-4, 0], [-4, -2], [-2, -4], [0, -4], [2, -4], [4, -2], [4, 0]] as const) canvas.set(x + dx, y + dy, 0x7c9f9f);
  canvas.rect(x, y - 2, 1, 2, 0x994a2d);
  canvas.rect(x, y, 1, 5, 0xf0e7c2);
  canvas.rect(x - 1, y + 3, 3, 1, 0xf0e7c2);
  canvas.rect(x - 2, y + 2, 5, 1, 0xf0e7c2);
  canvas.rect(x - 1, y, 3, 1, ring);
}

/** Schachtisch mit zwei Tassen, das Funkgerät und die Peilnadel. Stehen auf den Feldern aus der Karte. */
export function paintHarborObjects(canvas: Canvas, relief: Relief): void {
  paintChess(canvas, relief.placeOf("schachbrett"));
  paintRadio(canvas, relief.placeOf("funkgeraet"));
  const needle = relief.placeOf("peilnadel");
  paintBearingNeedle(canvas, { x: needle.x + 2, y: needle.y - 26 });
}

/** `hasReply`: Veit hat geantwortet, je ein Bauer steht vorgerückt. */
export function paintChess(canvas: Canvas, chess: Vec2, hasReply = false): void {
  const board = { x: chess.x - 3, y: chess.y };
  canvas.rect(board.x, board.y - 11, 23, 2, WOOD[4] ?? 0);
  canvas.rect(board.x, board.y - 9, 23, 1, WOOD[1] ?? 0);
  for (const x of [2, 19]) canvas.rect(board.x + x, board.y - 8, 2, 8, WOOD[4] ?? 0);
  canvas.rect(board.x + 4, board.y - 4, 15, 1, WOOD[3] ?? 0);
  canvas.rect(board.x + 5, board.y - 12, 13, 1, 0xe9e3c6);
  for (let i = 0; i < 6; i++) canvas.set(board.x + 6 + i * 2, board.y - 12, WOOD[1] ?? 0);
  canvas.sprite(board.x + 5, board.y - 17, ["............i", "l.....l...i.i", "l.l.l.l.i.i.i", "l.l.l.l.i.i.i", "l.l.l.l.i.i.i"], { l: 0xf0e7c2, i: INK });
  for (const x of [1, 20]) canvas.sprite(board.x + x - 1, board.y - 14, ["ww.", "www", "ww."], { w: 0xe9e3c6 });
  if (!hasReply) return;
  // Zwei Figuren stehen sich in der Mitte gegenüber.
  canvas.sprite(board.x + 10, board.y - 15, ["l.i", "l.i", "l.i"], { l: 0xf0e7c2, i: INK });
}

export function paintRadio(canvas: Canvas, radio: Vec2): void {
  canvas.rect(radio.x - 3, radio.y - 9, 22, 2, WOOD[4] ?? 0);
  for (const x of [-1, 15]) canvas.rect(radio.x + x, radio.y - 7, 2, 7, WOOD[4] ?? 0);
  canvas.sprite(
    radio.x - 1,
    radio.y - 21,
    [
      "..............m...",
      "..............m...",
      "oooooooooooooom...",
      "obbbbbbbbbbbbbo...",
      "obgggggbkbkbkbo...",
      "obgghggbbbbbbbo...",
      "obgggggbkkbkkbo.cc",
      "obbbbbbbkkbkkbo.c.",
      "ob.b.b.bbbbbbbo.c.",
      "obbbbbbbbbbbbbo.c.",
      "ooooooooooooooo.cc",
      ".oo.........oo....",
    ],
    { o: INK, b: 0x2f5a5a, g: AMBER, h: HOT, k: 0xcdaa78, m: IRON[4] ?? 0, c: INK },
  );
  glow(canvas, radio.x + 4, radio.y - 16, 13, 0.5, AMBER);
}

/** Pegellatte am Fels, wie sie an echten Häfen steht. */
export function paintGauge(canvas: Canvas, relief: Ground & Site): void {
  const x = relief.place(46, 10).x + 4;
  const top = relief.shoreLine - 62;
  for (let y = top; y < relief.shoreLine + 15; y++) {
    const mark = y - top;
    const isMajor = mark % 16 < 8;
    for (let dx = 0; dx < 6; dx++) {
      const paint = dx < 3 === isMajor ? 0xe9e3c6 : 0x994a2d;
      const worn = hash(x + dx, y, 241) > 0.93 || mark % 8 === 0;
      canvas.set(x + dx, y, sink(worn ? 0x5f7f7b : dx === 5 ? mix(paint, INK, 0.35) : paint, x + dx, y, relief, -0.05));
    }
    stainPost(canvas, relief, x, 6, y);
    if (y === relief.shoreLine - 9) canvas.rect(x + 6, y, 9, 2, IRON[2] ?? 0);
  }
  canvas.rect(x - 1, top - 2, 8, 2, IRON[3] ?? 0);
}

/** Der Schwimmer an der Latte. Er liegt auf dem Wasser oder, wenn keines mehr da ist, auf dem Fels. */
export function paintFloat(canvas: Canvas, relief: Site, y: number): void {
  const x = relief.place(46, 10).x + 4;
  canvas.sprite(x - 3, y, ["..iiiiiiii..", ".aaaaaaaaaa.", "ahhhaaaaaaaa", "ahaaaaaaaaar", "aaaaaaaaarrr", ".arrrrrrrrr."], { i: INK, a: AMBER, h: HOT, r: RUST[3] ?? 0 });
}

export const lamppostTop = (relief: Site): Vec2 => {
  const at = relief.place(49, 8);
  return { x: at.x + 9, y: at.y - 46 };
};

/** Laterne an der westlichen Leiter: Dort steigt man wieder aus dem Wasser. */
export function paintLantern(canvas: Canvas, relief: Site): void {
  const { x, y: top } = lamppostTop(relief);
  canvas.rect(x - 1, top, 2, 48, IRON[1] ?? 0);
  canvas.line(x - 7, top + 1, x - 1, top + 7, IRON[1] ?? 0);
  canvas.rect(x - 10, top, 10, 2, IRON[1] ?? 0);
  canvas.sprite(x - 12, top + 2, ["..i..", ".iii.", "ihhhi", "ihhhi", "iaaai", ".iii."], { i: INK, h: HOT, a: AMBER });
  glow(canvas, x - 10, top + 6, 30, 0.7, GLOW);
}

const SLUICE_WIDTH = 46;
const SLUICE_HEIGHT = 58;

/** Mauerreste hinter dem Schott. Reine Kulisse und darum dunkler als alles, worauf man stehen kann. */
export function paintRuin(canvas: Canvas, relief: Ground, at: Vec2, haze: Color | null = null): void {
  const cx = at.x + TILE_SIZE / 2;
  for (let x = cx - 62; x < cx + 40; x++) {
    const top = at.y - 74 - Math.round(noise(Math.floor(x / 12), 0, 261) * 26) + Math.round(Math.abs(x - cx) * 0.35);
    for (let y = top; y < canvas.top + canvas.height; y++) {
      if (relief.isSolid(x, y)) continue;
      const row = Math.floor(y / 11);
      const u = x + (row % 2) * 11;
      // Trocken sieht man, wo die Mauer abgebrochen ist: Links fehlen ganze Quader.
      if (haze !== null && Math.floor(u / 22) * 22 - (row % 2) * 11 < cx - 58 + Math.max(0, at.y - 6 - y) * 0.3 + hash(row, 0, 265) * 12 - 11) continue;
      let level = (haze === null ? 0.3 : 0.37) + (hash(Math.floor(u / 22), row, 262) - 0.5) * 0.14;
      if (u % 22 === 0 || y % 11 === 0) level -= 0.14;
      if (y % 11 === 1) level += 0.05;
      if (y - top < 2) level += 0.2;
      const ring = Math.hypot(x - cx, Math.max(0, y < at.y - 40 ? at.y - 40 - y : 0));
      if (ring > 23 && ring < 33 && y < at.y - 40) level = 0.4 - (Math.floor((Math.atan2(at.y - 40 - y, x - cx) / Math.PI) * 11 * 6) % 6 === 0 ? 0.2 : 0);
      const stone = pick(IRON, level, x, y, 0.2);
      canvas.wash(x, y, haze === null ? sink(stone, x, y, relief, 0.02) : mix(stone, haze, 0.45), haze === null ? 0.95 * Math.min(1, (x - cx + 62) / 30) : 1);
    }
  }
}

/**
 * Die alte Schleuse: ein Schott mit Handrad in einem Rahmen aus Eisen, größer als ein Mensch.
 * `lift` hebt das Schott samt Rad um so viele Bildpunkte aus dem Rahmen.
 */
export function paintSluice(canvas: Canvas, relief: Ground, at: Vec2, lift = 0, isRepaired = lift > 0): void {
  const left = at.x + TILE_SIZE / 2 - SLUICE_WIDTH / 2;
  const top = at.y - SLUICE_HEIGHT;
  const wheel = { x: SLUICE_WIDTH / 2 - 0.5, y: 30 - lift, radius: 13 };
  if (lift > 0) paintGateway(canvas, left, top, lift);
  // Links fällt der Boden ab. Dort reicht der Rahmen ein Feld tiefer.
  for (let y = 0; y < SLUICE_HEIGHT + TILE_SIZE + 3; y++) {
    for (let x = 0; x < SLUICE_WIDTH; x++) {
      const isFrame = y > SLUICE_HEIGHT || x < 6 || x >= SLUICE_WIDTH - 6 || y < 8;
      const arch = Math.hypot(Math.max(0, Math.abs(x - wheel.x) - 12), Math.max(0, 11 - y)) > 11.5;
      if (arch || (y > SLUICE_HEIGHT && x > 16)) continue;
      const rivet = isFrame && (y < 8 ? x % 6 === 2 && y === 4 : y % 7 === 3 && (x === 3 || x === SLUICE_WIDTH - 4));
      const shine = relief.sunAt(left + x, top - 6) * 0.22;
      let level = isFrame ? 0.52 : 0.26 + (y % 11 === 0 ? -0.16 : 0) + (y % 11 === 1 ? 0.12 : 0);
      level += (x < SLUICE_WIDTH / 2 ? 0.08 : -0.08) + shine * (1 - y / 70);
      if (x === 0 || y === 0) level += 0.22;
      if (x === 6 || x === SLUICE_WIDTH - 1 || (y === 8 && !isFrame)) level = 0.05;
      if (rivet) level += 0.3;
      const rust = clouds((x + 7) / 9, y / 13, 252) + (isFrame ? 0.1 : 0);
      const [px, py] = [left + x, top + y - (isFrame ? 0 : lift)];
      canvas.set(px, py, sink(pick(rust > 0.5 ? RUST : IRON, level + (rust > 0.5 ? 0.06 : 0), px, py, 0.2), px, py, relief, -0.12));
    }
  }
  // Zwei Halterungen. Leer sind sie dunkel, nach der Reparatur sitzt Messing darin.
  for (const y of [18, 40]) {
    const [px, py] = [left + SLUICE_WIDTH - 8, top + y];
    const colors = { o: INK, d: isRepaired ? (WOOD[4] ?? 0) : (IRON[1] ?? 0), l: RUST[5] ?? 0 };
    canvas.sprite(px, py, ["llllllll", "oooooooo", "oddddddo", "ododdodo", "oddddddo", "ododdodo", "oddddddo", "oooooooo"], tinted(colors, (color) => sink(color, px, py, relief, -0.14)));
  }
  const [cx, cy] = [left + wheel.x, top + wheel.y];
  const steel = (level: number, x: number, y: number) => sink(pick(RUST, level, x, y, 0.3), x, y, relief, -0.16);
  for (let y = -wheel.radius - 2; y <= wheel.radius + 2; y++) {
    for (let x = -wheel.radius - 2; x <= wheel.radius + 2; x++) {
      const distance = Math.hypot(x, y);
      const angle = Math.atan2(y, x) + 0.35;
      const spoke = Math.abs(((angle / (Math.PI / 3)) % 1 + 1.5) % 1 - 0.5) * distance < 0.9;
      const onRim = Math.abs(distance - wheel.radius + 1) < 1.2;
      if (distance < 3 || onRim || (spoke && distance < wheel.radius)) {
        canvas.set(cx + x + 1, cy + y + 2, sink(INK, cx, cy, relief));
      }
    }
  }
  for (let y = -wheel.radius - 2; y <= wheel.radius + 2; y++) {
    for (let x = -wheel.radius - 2; x <= wheel.radius + 2; x++) {
      const distance = Math.hypot(x, y);
      const angle = Math.atan2(y, x) + 0.35;
      const spoke = Math.abs(((angle / (Math.PI / 3)) % 1 + 1.5) % 1 - 0.5) * distance < 0.9;
      const onRim = Math.abs(distance - wheel.radius + 1) < 1.2;
      const light = clamp(0.72 - (x + y) / 40);
      if (distance < wheel.radius && !onRim && !spoke && distance >= 3) canvas.set(cx + x, cy + y, steel(0.12, cx + x, cy + y));
      if (distance < 3) canvas.set(cx + x, cy + y, steel(light + 0.18, cx + x, cy + y));
      else if (onRim || (spoke && distance < wheel.radius)) canvas.set(cx + x, cy + y, steel(light, cx + x, cy + y));
    }
  }
}

/** Der Durchgang hinter dem gehobenen Schott: ein gemauerter Gang, der nach hinten dunkel wird. */
function paintGateway(canvas: Canvas, left: number, top: number, lift: number): void {
  for (let y = SLUICE_HEIGHT - lift; y <= SLUICE_HEIGHT; y++) {
    for (let x = 6; x < SLUICE_WIDTH - 6; x++) {
      const inner = Math.min(x - 6, SLUICE_WIDTH - 7 - x, (SLUICE_HEIGHT - y) * 0.7);
      const isSeam = (y + (x >> 3) * 4) % 8 === 0;
      canvas.set(left + x, top + y, pick(WOOD, 0.36 - inner * 0.04 - (isSeam ? 0.08 : 0), x, y, 0.4));
    }
  }
  // Ein Gitter davor: Hier geht nur Wasser durch.
  for (let y = SLUICE_HEIGHT - lift; y <= SLUICE_HEIGHT; y++) {
    for (let x = 6; x < SLUICE_WIDTH - 6; x++) {
      const bar = (x - 6) % 6;
      const isRail = y === SLUICE_HEIGHT - 14 || y === SLUICE_HEIGHT - 13;
      if (bar !== 2 && bar !== 3 && !isRail) continue;
      canvas.set(left + x, top + y, pick(RUST, (bar === 2 || (isRail && y === SLUICE_HEIGHT - 14) ? 0.5 : 0.26) - 0.12 * noise(x, y / 5, 264), x, y, 0.3));
    }
  }
}

/** Ein Wrackblech und anderes Fundgut: klein, aber mit heller Kante, damit man es im Vorbeischwimmen sieht. */
export function paintFinds(canvas: Canvas, relief: Relief, stalks: Ramp = TURF): void {
  const crate = relief.placeOf("kiste");
  const sheet = relief.placeOf("wrackblech-west");
  const cloth = relief.placeOf("segel-west");
  for (const [at, paint] of [[crate, paintCrate], [sheet, paintSheet], [cloth, paintCloth]] as const) paint(canvas, at, (color) => sink(color, at.x, at.y, relief, -0.1));
  // Ein paar Halme davor, sonst liegen die Sachen da wie eben hingestellt.
  for (const [{ x, y }, ramp] of [[crate, stalks], [sheet, stalks], [cloth, TURF]] as const) {
    for (let i = 0; i < 5; i++) {
      const height = 1 + Math.round(hash(x, i, 271) * 3);
      for (let up = 0; up < height; up++) canvas.set(x + 1 + i * 3, y - up, sink(ramp[2 + (up >> 1)] ?? 0, x, y, relief));
    }
  }
}

type Tint = (color: Color) => Color;
const tinted = (colors: Readonly<Record<string, Color>>, tint: Tint) => Object.fromEntries(Object.entries(colors).map(([sign, color]) => [sign, tint(color)]));

export function paintCrate(canvas: Canvas, { x, y }: Vec2, tint: Tint): void {
  canvas.sprite(x + 1, y - 11, ["oooooooooooooo", "ollllllllllllo", "omddddddddddmo", "olllllllllllmo", "omddddddddddmo", "oooooooooooooo", "olllllllllllmo", "omddddddddddmo", "olllllllllllmo", "omddddddddddmo", "oooooooooooooo"], tinted({ o: WOOD[0] ?? 0, l: WOOD[5] ?? 0, m: WOOD[3] ?? 0, d: WOOD[3] ?? 0 }, tint));
}

export function paintSheet(canvas: Canvas, { x, y }: Vec2, tint: Tint): void {
  canvas.sprite(x, y - 10, ["..........ll..", "........lllro.", "......lllrrro.", "....llrrrroro.", "..llrrorrrrro.", ".lrrrrrrrorro.", "lrrorrrrrrrro.", "orrrrrrorrrroo", ".oorrrrrrroo..", "...ooooooo...."], tinted({ l: RUST[5] ?? 0, r: RUST[3] ?? 0, o: RUST[1] ?? 0 }, tint));
}

export function paintCloth(canvas: Canvas, { x, y }: Vec2, tint: Tint): void {
  canvas.sprite(
    x - 1,
    y - 13,
    ["...........ll..", "..........lmml.", "..........lmdm.", ".........lmmd..", "...lll..lmmd...", ".lllmmllmmd....", "llmmmdlmmmdll..", "lmommddmmddmmll", "mmmmddmmmdmmmml", "dmmddmmmddmmdmd", ".dddddddddddddd"],
    tinted({ l: 0xf0e7c2, m: 0xbdb894, d: 0x6b7a6c, o: 0x31474c }, tint),
  );
}
