import { TILE_SIZE, type Condition, type Facing } from "../../contracts";
import { paintRuin, paintSluice } from "../stilprobe/harbor";
import { AMBER, DEAD_CORAL, DRY_LIME, DRY_ROCK, FOAM, GLOW, GOLDFISH, HOT, INK, IRON, LIME, RUST, WATER, WOOD } from "../stilprobe/palette";
import { Canvas, type Color, clamp, hash, mix, noise, pick, type Ramp, smooth } from "../stilprobe/pixels";
import type { Ground } from "../stilprobe/relief";
import { sink } from "../stilprobe/terrain";
import { LOW_SHORE, openWater, type Prop, type Props, SHORE } from "./props";

const TURN = 2 * Math.PI;
const wet = openWater(SHORE);
const dry = openWater(LOW_SHORE);
const isOpened: Condition = { is: "sluiceOpened", sluice: "riffschleuse" };
const isRepaired: Condition = { is: "sluiceRepaired", sluice: "riffschleuse" };
const isRescued: Condition = { is: "decided", decision: "direktor-geborgen" };
const not = (condition: Condition): Condition => ({ is: "not", condition });

const SLUICE = { x: 27 * TILE_SIZE, y: 23 * TILE_SIZE };
/** So weit hebt sich das Schott, in Bildpunkten. */
const LIFT = 32;

const sluice = (def: Partial<Prop["def"]>, ground: Ground, lift: number, repaired: boolean): Prop => ({
  def: { place: "behindTerrain", ...def },
  left: SLUICE.x - 17,
  right: SLUICE.x + 33,
  top: SLUICE.y - 92,
  bottom: SLUICE.y,
  paint: (canvas) => paintSluice(canvas, ground, SLUICE, lift, repaired),
});

const ruin = (only: "wet" | "dry", ground: Ground, haze: Color | null): Prop => ({
  def: { place: "behindTerrain", only },
  left: SLUICE.x - 56,
  right: SLUICE.x + 50,
  top: SLUICE.y - 104,
  bottom: SLUICE.y,
  paint: (canvas) => paintRuin(canvas, ground, SLUICE, haze),
});

/** Aus dem Gitter rinnt es noch Tage später in den Restsee. */
function paintTrickle(canvas: Canvas, phase: number): void {
  for (let x = SLUICE.x - 12; x < SLUICE.x + 24; x++) {
    const gleam = noise(x / 2.5 + phase * 6, 0, 461) * (1 - phase) + noise(x / 2.5 + phase * 6 - 6, 0, 461) * phase;
    canvas.set(x, SLUICE.y - 1, gleam > 0.62 ? FOAM : (WATER[gleam > 0.4 ? 7 : 5] ?? 0));
  }
  for (const [at, length] of [[2, 22], [8, 17], [14, 25], [20, 13]] as const) {
    for (let i = 0; i < length; i++) {
      const drop = (i / 9 - phase * 2 + at * 0.37 + 4) % 1;
      if (drop < 0.62) canvas.wash(SLUICE.x - 8 + at + (i > length / 2 ? 1 : 0), SLUICE.y - length + i, drop < 0.2 ? FOAM : (WATER[7] ?? 0), 0.85);
    }
  }
}

/** Herrn Direktors Becken: eine Mulde im Riff mit einem Schild, das jemand poliert hat. */
const BASIN = { x: 13.5 * TILE_SIZE, y: 27 * TILE_SIZE };

function paintReefBasin(canvas: Canvas, isFront: boolean): void {
  const { x: cx, y: floor } = BASIN;
  for (let dx = -16; dx <= 16; dx++) {
    const edge = Math.abs(dx) / 16;
    const rim = isFront ? 8 + Math.round(edge ** 3 * 7) : 13 + Math.round(edge ** 2 * 3);
    const height = rim + Math.round((hash(dx >> 2, isFront ? 1 : 2, 601) - 0.5) * 3);
    const foot = Math.round(edge ** 4 * 4);
    for (let up = foot; up < height; up++) {
      const [x, y] = [cx + dx, floor - 1 - up];
      const seam = hash((dx + (up >> 2) * 3) >> 2, up >> 2, 602);
      const level = (isFront ? 0.46 : 0.2) + (up / height) * 0.22 + (seam - 0.5) * 0.24 + (up >= height - 1 ? 0.2 : 0) - (dx > 8 ? 0.1 : 0);
      canvas.set(x, y, sink(pick(LIME, level, x, y, 0.3), x, y, wet, -0.34));
    }
  }
  if (!isFront) return;
  canvas.sprite(
    cx - 7,
    floor - 8,
    ["mllllllllllllm", "lkkokokkokkokl", "lkokkkokkokkkl", "mlmmmmmmmmmmlm", ".i..........i."],
    { l: 0xf2c46a, m: 0xa87432, k: 0xd09a48, o: 0x5a3c22, i: IRON[1] ?? 0 },
  );
  for (const [dx, up, length] of [[-15, 11, 7], [-13, 9, 5], [14, 12, 8]] as const) {
    for (let i = 0; i < length; i++) canvas.set(cx + dx + (i > 3 ? Math.sign(dx) : 0), floor - up - i, sink(pick(RUST, 0.4 + i * 0.05, dx, i), cx, floor, wet, -0.3));
  }
}

/** Er steht in der Strömung, als wäre sie sein Vorzimmer. Ab und zu dreht er sich weg. */
function paintDirector(canvas: Canvas, phase: number): void {
  const frame = Math.round(phase * 16);
  const isTurned = frame >= 11 && frame < 14;
  const tail = frame % 2 === 0;
  const rows = tail
    ? ["....ff......", "..ddddd...f.", ".dbbbbbd.ff.", "dkkbbbbbbbf.", "dwkbbsbsbbf.", "mbbbbbsbd.f.", "bmmbbbbd..f.", ".bbbbdd.....", "...ff......."]
    : ["....ff......", "..ddddd.....", ".dbbbbbd..f.", "dkkbbbbbbff.", "dwkbbsbsbff.", "mbbbbbsbdff.", "bmmbbbbd..f.", ".bbbbdd.....", "....ff......"];
  const colors = { d: GOLDFISH[3] ?? 0, b: GOLDFISH[4] ?? 0, s: GOLDFISH[2] ?? 0, f: GOLDFISH[5] ?? 0, k: INK, w: HOT, m: GOLDFISH[1] ?? 0 };
  const bob = Math.round(Math.sin(phase * TURN));
  canvas.sprite(BASIN.x - 6, BASIN.y - 21 + bob, isTurned ? rows.map((row) => [...row].toReversed().join("")) : rows, colors);
  canvas.outline(0xffe2ae, true);
}

/** Der Kielbogen: ein Schiff, das kopfüber liegen blieb. Man taucht zwischen seinen Rippen durch. */
const KEEL = { x: 88, floor: 35 * TILE_SIZE, top: 27 * TILE_SIZE - 2 };

function paintKeel(canvas: Canvas, ground: Ground): void {
  const plank = (x: number, y: number, level: number, ramp: Ramp = WOOD) => canvas.set(x, y, sink(pick(ramp, level, x, y, 0.35), x, y, ground, -0.1));
  // Hinten zuerst: Vier Rippenpaare, jedes ein Stück weiter vorn, größer und heller.
  for (const [i, { shift, reach, level }] of [
    { shift: 17, reach: 45, level: 0.16 },
    { shift: 9, reach: 51, level: 0.26 },
    { shift: 0, reach: 57, level: 0.4 },
    { shift: -10, reach: 64, level: 0.56 },
  ].entries()) {
    for (const side of [-1, 1]) {
      // Eine Rippe ist abgebrochen.
      const isBroken = i === 2 && side < 0;
      for (let t = 0; t <= (isBroken ? 0.52 : 1); t += 0.004) {
        const angle = (t * Math.PI) / 2;
        const x = KEEL.x + shift * 0.8 + side * Math.sin(angle) ** 0.8 * reach;
        const y = KEEL.top + 10 + (1 - Math.cos(angle)) * (KEEL.floor - KEEL.top - 10) - shift * 0.35;
        const thickness = 3 + Math.round(i * 0.8 - t);
        for (let w = 0; w < thickness; w++) plank(x + side * w, y, level + (w === (side < 0 ? thickness - 1 : 0) ? 0.18 : 0) + (noise(x / 3, y / 11, 611) - 0.5) * 0.24);
      }
    }
  }
  // Der Kiel obenauf, mit einem Rest Beplankung und Seepocken.
  for (let x = KEEL.x - 70; x <= KEEL.x + 66; x++) {
    const bow = Math.round(((x - KEEL.x + 4) / 70) ** 2 * -9);
    const top = KEEL.top + bow + 9;
    if (Math.abs(x - KEEL.x) > 58 + hash(x, 0, 612) * 12) continue;
    for (let d = 0; d < 9; d++) plank(x, top + d, 0.5 + (d === 0 ? 0.26 : 0) - (d > 5 ? 0.24 : 0) - ((x + 7) % 23 === 0 ? 0.3 : 0) + (noise(x / 9, d, 613) - 0.5) * 0.24);
    if (hash(x >> 1, 0, 614) > 0.86) canvas.sprite(x, top + 2 + (x % 4), ["ll", "ld"], { l: sink(DEAD_CORAL[4] ?? 0, x, top, ground), d: sink(DEAD_CORAL[2] ?? 0, x, top, ground) });
    // Was an ihm hängen blieb.
    if (hash(x, 1, 615) > 0.8) for (let d = 9; d < 11 + hash(x, 2, 615) * 13; d++) plank(x + Math.round(Math.sin(d / 4 + x)), top + d, 0.3 - d * 0.008);
  }
  // Drei Planken der Bordwand sitzen noch auf den Rippen.
  for (const [from, to, y] of [[-57, -24, 40], [-60, -36, 53], [34, 60, 47]] as const) {
    for (let dx = from; dx < to - hash(y, 0, 616) * 6; dx++) for (let d = 0; d < 6; d++) plank(KEEL.x + dx, KEEL.top + y + d + Math.round(dx * 0.05), 0.42 + (d === 0 ? 0.2 : d === 5 ? -0.26 : 0) + (noise(dx / 7, d, 617) - 0.5) * 0.2);
  }
}

/** Den nassen und den trockenen Teil trennt der neue Pegel. Oben zieht die Wasserlinie beim Absenken vorbei, unten bleibt es nass. */
const keel = (only: "wet" | "dry" | undefined, ground: Ground, top: number, bottom: number): Prop => ({
  def: { place: "behindTerrain", ...(only && { only }) },
  left: KEEL.x - 74,
  right: KEEL.x + 74,
  top,
  bottom,
  paint: (canvas) => paintKeel(canvas, ground),
});

/** Das Salzfenster: ein Loch im Fels. Trocken wächst eine Scheibe aus Salz darin. */
const WINDOW = { x: 96.5 * TILE_SIZE, y: 31 * TILE_SIZE };

const windowEdge = (x: number, y: number) => Math.hypot((x - WINDOW.x) / 0.82, y - WINDOW.y + 24) + (noise(x / 4, y / 4, 621) - 0.5) * 4;

function paintWindow(canvas: Canvas, ground: Ground, phase: number, isDry: boolean): void {
  canvas.each((x, y) => {
    const edge = windowEdge(x, y);
    if (edge < 16) {
      if (isDry) paintPane(canvas, x, y, edge, phase);
      return;
    }
    const down = Math.max(0, y - WINDOW.y + 24);
    if (edge > 25 + down * 0.28 + (noise(x / 6, y / 5, 622) - 0.5) * 6) return;
    const block = hash(Math.floor((x + (y >> 3) * 5) / 9), y >> 3, 623);
    const level = 0.5 - (x - WINDOW.x) * 0.008 - (y - WINDOW.y + 24) * 0.007 + (block - 0.5) * 0.18 - (edge < 17.5 ? 0.22 : 0) + (edge > 24 && y < WINDOW.y - 24 ? 0.2 : 0);
    const stone = pick(isDry ? DRY_LIME : LIME, level, x, y, 0.3);
    const isSalted = isDry && edge < 20 && hash(x, y, 624) < 0.75 - (edge - 16) * 0.18;
    canvas.set(x, y, isSalted ? mix(stone, 0xfcf6e2, 0.8) : sink(stone, x, y, ground, -0.12));
  });
  if (isDry) return;
  // Nass schaut man hindurch. Ab und zu zieht drüben etwas vorbei.
  for (let i = 0; i < 4; i++) {
    const x = Math.round(WINDOW.x - 22 + ((phase + i * 0.09) % 1) * 44);
    const y = Math.round(WINDOW.y - 25 + Math.sin(phase * TURN + i) * 3 + (i % 3) * 4);
    if (windowEdge(x, y) < 14) canvas.sprite(x - 2, y, ["b.bb.", "bbbbb", "b.bb."], { b: 0x58ada2 });
  }
}

/** Kristalle in Fächern, dahinter die Sonne. Reihum blitzt einer auf. */
function paintPane(canvas: Canvas, x: number, y: number, edge: number, phase: number): void {
  const [dx, dy] = [x - WINDOW.x, y - WINDOW.y + 24];
  const fan = Math.floor(((Math.atan2(dy, dx) + Math.PI) / TURN) * 13);
  const facet = hash(fan, Math.floor((edge + fan * 2) / 5), 625);
  const isJoint = Math.abs((((Math.atan2(dy, dx) + Math.PI) / TURN) * 13) % 1) < 0.11 && edge > 4;
  const through = smooth(16, 0, edge);
  canvas.wash(x, y, facet > 0.55 ? 0xfff6da : facet > 0.25 ? 0xf3d9c6 : 0xc9dcd6, isJoint ? 0.95 : 0.4 + facet * 0.35 - through * 0.16);
  const sparkle = hash(x, y, 626);
  if (sparkle > 0.965 && Math.abs(((sparkle * 997 + phase) % 1) - 0.5) < 0.1) canvas.set(x, y, 0xffffff);
}

const windowProp = (only: "wet" | "dry", ground: Ground): Prop => ({
  def: { place: "behindFigures", only, framesPerSecond: only === "wet" ? 6 : 3 },
  left: WINDOW.x - 30,
  right: WINDOW.x + 30,
  top: WINDOW.y - 56,
  bottom: WINDOW.y,
  frames: only === "wet" ? 24 : 12,
  paint: (canvas, phase) => paintWindow(canvas, ground, phase, only === "dry"),
});

/** Ein runder Stein. Ringsum liegt kein Salz. */
const STONE = { x: 84.5 * TILE_SIZE, y: 26 * TILE_SIZE };

function paintWarmStone(canvas: Canvas, phase: number): void {
  const breath = 0.5 - 0.5 * Math.cos(phase * TURN);
  canvas.each((x, y) => {
    const [dx, dy] = [(x - STONE.x) / 12, (y - STONE.y + 4) / 11];
    const near = Math.hypot(dx, dy);
    if (near >= 1) {
      if (y < STONE.y) canvas.wash(x, y, 0xb8563a, (1 - smooth(1, 2.1, near)) * (0.12 + 0.1 * breath));
      return;
    }
    const light = 0.5 - dx * 0.22 - dy * 0.3 + (noise(x / 4, y / 3, 631) - 0.5) * 0.18 - 0.42 * near ** 6;
    const crack = Math.abs(noise(x / 5, y / 4, 632) - 0.5) < 0.035 && near < 0.86;
    const stone = pick(DRY_ROCK, light, x, y, 0.3);
    canvas.set(x, y, crack ? mix(0x7a3128, 0xd8693f, 0.35 + 0.5 * breath) : mix(stone, 0x9a4a38, smooth(-0.5, 0.1, dy) * 0.3 * (0.6 + 0.4 * breath)));
  });
  // Die Luft darüber zittert ein wenig.
  for (let i = 0; i < 3; i++) {
    const rise = (phase * 2 + i / 3) % 1;
    for (let d = 0; d < 5; d++) canvas.wash(STONE.x - 6 + i * 6 + Math.sin((rise * 14 + d) / 2.4 + i) * 2, STONE.y - 18 - rise * 16 + d, 0xe8d9b5, 0.4 * Math.sin(rise * Math.PI));
  }
}

const VEIT = { x: 87.5 * TILE_SIZE, y: 27 * TILE_SIZE };

/** Veit auf seiner Kiste, Blick nach rechts. */
function paintSeated(canvas: Canvas, phase: number): void {
  const { x: cx, y: floor } = VEIT;
  const frame = Math.round(phase * 24);
  const breath = frame % 8 < 4 ? 0 : 1;
  const looksUp = frame >= 14 && frame < 19;
  const taps = frame >= 5 && frame < 9 && frame % 2 === 0 ? 1 : 0;
  // Die Kiste, auf der er sitzt.
  for (let y = 0; y < 9; y++) for (let x = 0; x < 15; x++) canvas.set(cx - 9 + x, floor - 9 + y, pick(WOOD, y % 4 === 0 ? 0.12 : x === 0 || x === 14 ? 0.3 : 0.52 - y * 0.02, x, y, 0.3));
  const colors = {
    h: 0xb9b6a6, H: 0x8b8a80, s: 0xd9a27c, S: 0xb57a5c, e: INK, b: 0xcfcab8, B: 0x9d9a8c,
    k: 0xa8682f, K: 0xe0a354, d: 0x8a7a5e, D: 0x5f5344, l: 0xb09f7c, x: 0x3b332e,
    g: 0x4a3a32, G: 0x766f63, m: 0x9a968a, r: AMBER,
  };
  const head = looksUp
    ? ["...hhhh...", "..hhhhhss.", ".Hhhhsses.", ".Hhhsssss.", ".Hhbbbbs..", "..BbbbbB..", "...BbbB..."]
    : ["...hhhh...", "..hhhhhh..", ".Hhhhsss..", ".Hhhsses..", ".Hhhsssss.", "..Bbbbbs..", "..BBbbbB.."];
  canvas.sprite(cx - 8, floor - 31 + breath, head, colors);
  canvas.sprite(
    cx - 11,
    floor - 24 + breath,
    ["...rkKKKKkk....", "..drrkkKkkkd...", ".ddllrkkkdllD..", ".dllDdlldddlD..", ".dllDdddddDllD.", ".DdlDddDddDdlD.", ".DdllDdddddDdl.", "..DdlDDddddDdlD", "..xDdllDxxxxDll", "...xDdlllDddDls"],
    colors,
  );
  canvas.sprite(cx - 7, floor - 14, ["DddddddddllD....", "DdddddddddllDD..", "xDDDDDDddddlldD.", ".xxxxxxxDDddlld.", ".........xDddld.", "..........Dddld.", "..........Dddld.", "..........Ddddd."], colors);
  // Bleistiefel. Einer davon hält den Takt zu etwas, das nur er hört.
  canvas.sprite(cx + 2, floor - 6 - taps, ["..Dddd..", "..gggg..", ".ggggggg", "gggggggg"], colors);
  canvas.sprite(cx + 1, floor - 2, ["mGGGGGGGG", "xxxxxxxxx"], colors);
  canvas.outline(0xffe9b8);
}

/** So sitzt man in einem Wartezimmer. Der Helm steht daneben, die Dosen auch, und beide bleiben stehen, wenn er sich umdreht. */
function paintVeit(canvas: Canvas, phase: number, facing: Facing): void {
  const { x: cx, y: floor } = VEIT;
  const breath = Math.round(phase * 24) % 8 < 4 ? 0 : 1;
  for (let dy = -46; dy <= 0; dy++) for (let dx = -46; dx <= 46; dx++) canvas.wash(cx - 14 + dx, floor - 9 + dy + 14, GLOW, 0.42 * clamp(1 - Math.hypot(dx, dy) / (43 + breath)) ** 2);
  if (facing === "right") paintSeated(canvas, phase);
  else {
    const seat = new Canvas(28, 34, cx - 13, floor - 34);
    paintSeated(seat, phase);
    const { width, height, data } = seat.toImage();
    for (let i = 0; i < width * height; i++) {
      const [red = 0, green = 0, blue = 0, alpha] = data.subarray(i * 4, i * 4 + 4);
      if (alpha === 255) canvas.set(cx + 11 - (i % width), floor - height + Math.floor(i / width), red * 65536 + green * 256 + blue);
    }
  }

  // Helm mit Guckloch und Gitter.
  for (let y = -7; y <= 6; y++) {
    for (let x = -7; x <= 7; x++) {
      const near = Math.hypot(x, y * 1.05);
      if (near > 7) continue;
      const isGlass = Math.hypot(x - 1.5, y) < 3.4;
      const isRim = !isGlass && Math.hypot(x - 1.5, y) < 4.7;
      const level = 0.62 - (x + y) * 0.045;
      canvas.set(cx - 27 + x, floor - 7 + y, isGlass ? (x === 1 || y === 0 ? 0x6b4a28 : x + y < 0 ? 0x4d7a78 : 0x17323a) : pick(RUST, level + (isRim ? 0.22 : 0), x, y, 0.3));
    }
  }
  canvas.rect(cx - 35, floor - 2, 16, 2, RUST[2] ?? 0);
  canvas.rect(cx - 35, floor - 2, 15, 1, RUST[4] ?? 0);
  // Drei leere Dosen, eine volle. Und eine Lampe.
  for (const [x, lies] of [[15, false], [21, false], [26, true]] as const) {
    if (lies) canvas.sprite(cx + x, floor - 4, ["illll.", "oilpp.", "oimpp.", ".iiii."], { i: IRON[3] ?? 0, l: IRON[4] ?? 0, o: INK, p: 0xb9803e, m: IRON[2] ?? 0 });
    else canvas.sprite(cx + x, floor - 6, ["looo", "lmmi", "pppq", "ppqq", "lmmi", "iiii"], { l: IRON[4] ?? 0, m: IRON[3] ?? 0, i: IRON[2] ?? 0, o: INK, p: 0xb9803e, q: 0x8a5a2e });
  }
  canvas.sprite(cx + 15, floor - 12, ["llli", "lmmi", "pppq", "ppqq", "lmmi", "iiii"], { l: 0xc9d2c8, m: IRON[4] ?? 0, i: IRON[2] ?? 0, p: 0xe08a4c, q: 0xb9653a });
  canvas.sprite(cx - 18, floor - 13, ["..ii..", ".i..i.", ".iiii.", ".ahha.", ".ahha.", ".ahha.", ".iiii.", "iiiiii"], { i: IRON[1] ?? 0, a: breath ? AMBER : 0xf0a53e, h: HOT });
}

export const PLACES: Props = [
  ["ruine", ruin("wet", wet, null)],
  ["ruine-trocken", ruin("dry", dry, 0xa08c78)],
  ["schleuse", sluice({ when: [not(isRepaired), not(isOpened)] }, wet, 0, false)],
  ["schleuse-repariert", sluice({ when: [isRepaired, not(isOpened)] }, wet, 0, true)],
  ["schleuse-offen", sluice({ when: [isOpened], only: "wet" }, wet, LIFT, true)],
  ["schleuse-trocken", sluice({ when: [isOpened], only: "dry" }, dry, LIFT, true)],
  // Links fällt der Boden ab. Dort reicht der Rahmen tiefer und steht für immer im Wasser.
  ["schleuse-fuss", { ...sluice({}, wet, 0, true), top: SLUICE.y, bottom: SLUICE.y + 20 }],
  [
    "schleuse-rinnsal",
    { def: { place: "behindFigures", when: [isOpened], only: "dry", framesPerSecond: 8 }, left: SLUICE.x - 14, right: SLUICE.x + 26, top: SLUICE.y - 26, bottom: SLUICE.y, frames: 8, paint: paintTrickle },
  ],
  ["riffbecken-hinten", { def: { place: "behindFigures" }, left: BASIN.x - 18, right: BASIN.x + 18, top: BASIN.y - 24, bottom: BASIN.y, paint: (canvas) => paintReefBasin(canvas, false) }],
  [
    "riffbecken-direktor",
    { def: { place: "behindFigures", when: [not(isRescued)], framesPerSecond: 3 }, left: BASIN.x - 18, right: BASIN.x + 18, top: BASIN.y - 24, bottom: BASIN.y, frames: 16, paint: paintDirector },
  ],
  ["riffbecken", { def: { place: "behindFigures" }, left: BASIN.x - 18, right: BASIN.x + 18, top: BASIN.y - 24, bottom: BASIN.y, paint: (canvas) => paintReefBasin(canvas, true) }],
  ["kielbogen", keel("wet", wet, KEEL.top - 6, LOW_SHORE)],
  ["kielbogen-trocken", keel("dry", dry, KEEL.top - 6, LOW_SHORE)],
  ["kielbogen-unten", keel(undefined, openWater(SHORE + 90), LOW_SHORE, KEEL.floor)],
  ["salzfenster", windowProp("wet", wet)],
  ["salzfenster-trocken", windowProp("dry", dry)],
  [
    "warmer-stein",
    { def: { place: "behindFigures", when: [isOpened], only: "dry", framesPerSecond: 4 }, left: STONE.x - 26, right: STONE.x + 26, top: STONE.y - 36, bottom: STONE.y, frames: 24, paint: paintWarmStone },
  ],
  ...(["right", "left"] as const).map((facing): Props[number] => [
    facing === "right" ? "veit" : "veit-links",
    {
      def: { place: "behindFigures", when: [isOpened], only: "dry", framesPerSecond: 3, gaze: { object: "fundort-veit", facing } },
      left: VEIT.x - 62,
      right: VEIT.x + 36,
      top: VEIT.y - 44,
      bottom: VEIT.y,
      frames: 24,
      paint: (canvas, phase) => paintVeit(canvas, phase, facing),
    },
  ]),
];
