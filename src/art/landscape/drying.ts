import riff from "../../../content/karten/riff.json";
import { TILE_SIZE, type Condition } from "../../contracts";
import { FOAM, WATER } from "../stilprobe/palette";
import { type Canvas, clamp, hash, mix, noise, pick, type Ramp } from "../stilprobe/pixels";
import { drained } from "./draining";
import { type Edge, mapEdges } from "./edges";
import { COLUMNS } from "./map";
import { LOW_SHORE, type Prop, type Props, SHORE } from "./props";

/**
 * Frisch trocken ist nicht lange trocken. Zuerst ist der Fels dunkel und glänzt, dann bleiben Pfützen und Schlamm, zuletzt
 * nur noch weiße Ringe. Die Uhr dazu ist der Pegeldienst um 19 Uhr: Nach dem ersten glänzt nichts mehr, nach dem zweiten
 * sind die Pfützen fort. So braucht niemand zu wissen, wann das Meer gegangen ist. Geht es kurz vor sieben, glänzt der Fels
 * trotzdem, bis alles frei liegt und Veit sich danach meldet.
 */
const received = (message: string): Condition => ({ is: "messageReceived", message });
const not = (condition: Condition): Condition => ({ is: "not", condition });
const isOpened: Condition = { is: "sluiceOpened", sluice: "riffschleuse" };
/** Die beiden Durchsagen, an denen das Trocknen hängt. */
export const DRYING = { shine: "pegeldienst-stufe-vier-erstmals", puddles: "pegeldienst-stufe-vier" } as const;
/** Kommt, wenn das Meer unten angekommen ist. */
export const SETTLED = "veit-weg";
const isFresh: readonly Condition[] = [{ is: "any", conditions: [not(received(DRYING.shine)), not(received(SETTLED))] }, not(received(DRYING.puddles))];
const isDrying: readonly Condition[] = [received(DRYING.shine), received(SETTLED), not(received(DRYING.puddles))];

const SALT = 0xf6efda;
const MUD: Ramp = [0x211f1f, 0x35322c, 0x4b473a, 0x625d4b, 0x7b7660];

/** Wohin es von der Kante aus in den Fels geht. */
const INWARD = { top: [0, 1], bottom: [0, -1], left: [1, 0], right: [-1, 0] } as const;

type Side = Edge["side"];
const DRY = drained();
const isDry = (column: number, row: number) => column >= 0 && column < COLUMNS && DRY.has(row * COLUMNS + column);

/** Eine Seite eines Felds, aus dem das Meer abläuft, mit Fels dahinter. */
interface Shore {
  readonly column: number;
  readonly row: number;
  readonly side: Side;
}
/**
 * Aus den Feldern ergibt sich, welche Stücke es gibt und wo sie stehen. Das muss schnell gehen, die Engine fragt beim Start
 * danach. Die genauen Kanten braucht erst, wer malt. Was man abbauen kann, bleibt aus, sonst hinge es später in der Luft.
 */
const SHORES: readonly Shore[] = [...DRY].flatMap((at): Shore[] => {
  const [column, row] = [at % COLUMNS, Math.floor(at / COLUMNS)];
  if (row < SHORE / TILE_SIZE + 1 || row > LOW_SHORE / TILE_SIZE - 2) return [];
  return (["top", "bottom", "left", "right"] as const)
    .filter((side) => riff.rows[row + INWARD[side][1]]?.[column + INWARD[side][0]] === "#")
    .map((side) => ({ column, row, side }));
});

/** Oberste Reihe fester Bildpunkte je Spalte, wo man stehen kann. */
type Floor = ReadonlyMap<number, number>;
interface Piece {
  readonly name: string;
  readonly sides: ReadonlySet<Side>;
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
  readonly read: () => { readonly edges: readonly Edge[]; readonly floor: Floor };
}

function gather<T extends Shore>(shores: readonly T[], keyOf: (shore: Shore) => string): ReadonlyMap<string, readonly T[]> {
  const groups = new Map<string, T[]>();
  for (const shore of shores) {
    const group = groups.get(keyOf(shore));
    if (group) group.push(shore);
    else groups.set(keyOf(shore), [shore]);
  }
  return groups;
}

/** Fasst Felder zu Stücken zusammen. Die Kanten dazu liest es erst beim ersten Malen. */
function piecesBy(keyOf: (shore: Shore) => string, frameOf: (shores: readonly Shore[]) => Pick<Piece, "left" | "right" | "top" | "bottom">): readonly Piece[] {
  let known: ReadonlyMap<string, readonly (Shore & Edge)[]> | null = null;
  const edges = () => {
    known ??= gather(
      mapEdges().flatMap((edge) => {
        const [dx, dy] = INWARD[edge.side];
        const [column, row] = [Math.floor((edge.x - dx * 10) / TILE_SIZE), Math.floor((edge.y - dy * 10) / TILE_SIZE)];
        return !edge.isLoose && isDry(column, row) ? [{ ...edge, column, row }] : [];
      }),
      keyOf,
    );
    return known;
  };
  return [...gather(SHORES, keyOf)].map(([name, shores]) => ({
    name,
    sides: new Set(shores.map(({ side }) => side)),
    ...frameOf(shores),
    read: () => {
      const own = edges().get(name) ?? [];
      return { edges: own, floor: new Map(own.filter(({ side }) => side === "top").map(({ x, y }) => [x, y])) };
    },
  }));
}

/** So tief zieht die Nässe höchstens ein, in Bildpunkten. */
const SOAK = 24;
/** So weit weicht gewachsener Fels von der Feldgrenze ab. */
const ROUNDING = 6;
/**
 * Die nasse Haut des Felses, in Streifen, die nicht größer sind als nötig: Die Engine zeichnet Kulissen erst nach dem
 * Vergrößern, jeder leere Bildpunkt kostet dort neunfach.
 */
const SKIN: readonly Piece[] = piecesBy(
  ({ column, row, side }) => (side === "top" || side === "bottom" ? `${side}-${column >> 4}-${row}` : `${side}-${column}-${row >> 3}`),
  (shores) => {
    const [columns, rows] = [shores.map(({ column }) => column), shores.map(({ row }) => row)];
    const [left, right] = [Math.min(...columns) * TILE_SIZE, (Math.max(...columns) + 1) * TILE_SIZE];
    const [top, bottom] = [Math.min(...rows) * TILE_SIZE, (Math.max(...rows) + 1) * TILE_SIZE];
    const [dx, dy] = INWARD[shores[0]?.side ?? "top"];
    if (dy !== 0) {
      const edge = dy > 0 ? bottom : top;
      return { left: left - ROUNDING, right: right + ROUNDING, top: edge - (dy > 0 ? ROUNDING : SOAK), bottom: edge + (dy > 0 ? SOAK : ROUNDING) };
    }
    const edge = dx > 0 ? right : left;
    return { left: edge - (dx > 0 ? ROUNDING : SOAK), right: edge + (dx > 0 ? SOAK : ROUNDING), top: top - ROUNDING, bottom: bottom + ROUNDING };
  },
);

const startOf = (column: number, row: number) => {
  let start = column;
  while (isDry(start - 1, row)) start--;
  return start + ((column - start) & ~15);
};
const endOf = (start: number, row: number) => {
  let end = start + 1;
  while (end < start + 16 && isDry(end, row)) end++;
  return end;
};
/** Ein Schacht sieht in jeder Reihe gleich aus. Darum reichen dort drei Reihen je Bild. */
const lastOf = (start: number, end: number, row: number) => {
  const isSame = (at: number) => isDry(start, at) && startOf(start, at) === start && endOf(start, at) === end;
  let last = row;
  while (last % 3 < 2 && isSame(last + 1)) last++;
  return last;
};
/**
 * Was auf dem Fels liegt und rinnt, je Reihe offener Felder ein Stück. Die Unterkante liegt immer in einem Feld, aus dem das
 * Meer abläuft: Daran erkennt die Engine, ab wann man es sieht.
 */
const RUNS: readonly Piece[] = piecesBy(
  ({ column, row }) => {
    const start = startOf(column, row);
    return `${start}-${lastOf(start, endOf(start, row), row)}`;
  },
  (shores) => {
    const { column, row } = shores[0] ?? { column: 0, row: 0 };
    const start = startOf(column, row);
    const end = endOf(start, row);
    const bottom = (lastOf(start, end, row) + 1) * TILE_SIZE;
    const highest = Math.min(...shores.map((shore) => shore.row * TILE_SIZE - (shore.side === "bottom" ? 14 : 0) + (shore.side === "top" ? 6 : 0)));
    return { left: start * TILE_SIZE - 12, right: end * TILE_SIZE + 12, top: highest, bottom };
  },
);

/** Eine Pfütze liegt, wo der Boden ein paar Schritte weit eben ist. `null`: hier ist keine. */
function puddleAt(floor: Floor, x: number): { readonly middle: number; readonly half: number; readonly y: number } | null {
  const cell = Math.floor(x / 34);
  const chance = hash(cell, 0, 981);
  if (chance < 0.3) return null;
  const half = 5 + Math.round(chance * 8);
  const middle = cell * 34 + 17 + Math.round((hash(cell, 1, 981) - 0.5) * 8);
  const y = floor.get(middle);
  if (y === undefined || Math.abs(x - middle) > half) return null;
  const isFlat = [-half, -half >> 1, half >> 1, half].every((dx) => Math.abs((floor.get(middle + dx) ?? -99) - y) <= 1);
  return isFlat ? { middle, half, y } : null;
}

/** Steckt hier oder dicht daneben etwas, das man abbauen kann? Die Grenzen im Fels fransen aus. */
const isLooseAt = (x: number, y: number) =>
  [[0, 0], [-7, 0], [7, 0], [0, -7], [0, 7]].some(([dx = 0, dy = 0]) => "KC".includes(riff.rows[Math.floor((y + dy) / TILE_SIZE)]?.[Math.floor((x + dx) / TILE_SIZE)] ?? "#"));

/** Nass bis in die Fugen: Der Fels ist dunkler. */
function paintSkin(canvas: Canvas, piece: Piece): void {
  const { edges } = piece.read();
  for (const { x, y, side } of edges) {
    const [dx, dy] = INWARD[side];
    const soaked = 13 + noise(x / 9, y / 9, 982) * (SOAK - 13);
    for (let d = side === "top" ? 3 : 0; d < soaked && !isLooseAt(x + dx * d, y + dy * d); d++) canvas.wash(x + dx * d, y + dy * d, WATER[0] ?? 0, 0.72 * (1 - d / soaked), 24);
  }
}

/** Der Film auf dem Stein: Darin blinkt das Licht, und an den Wänden rinnt er. */
function paintShine(canvas: Canvas, piece: Piece, phase: number): void {
  for (const { x, y, side } of piece.read().edges) {
    if (side === "top") continue;
    const [dx, dy] = INWARD[side];
    const spot = hash(x >> 1, y >> 1, 983);
    const isLit = Math.abs(((spot * 41 + phase) % 1) - 0.5) < 0.22;
    const deep = 2 + Math.floor(hash(x >> 1, y >> 1, 992) * 9);
    if (spot > 0.86 && isLit) canvas.wash(x + dx * deep, y + dy * deep, FOAM, 0.75);
    if (side !== "bottom" && hash(x, y >> 4, 985) > 0.4 && ((y / 6 - phase * 2) % 2) + 2 < 2.9) canvas.wash(x + dx, y, FOAM, 0.6);
  }
}

/** Was auf dem Boden liegt, liegt über seiner Kante und hinter dem Gelände. So verdeckt es jeder Block, den dort jemand baut. */
const above = (y: number, { bottom }: Piece) => Math.min(y, bottom) - 1;

/** Auf nassem Boden wandert das Licht, und von der Decke tropft es. */
function paintWetFloor(canvas: Canvas, piece: Piece, phase: number): void {
  for (const { x, y, side } of piece.read().edges) {
    if (side === "bottom") paintDrip(canvas, x, y, phase, 0.955);
    if (side !== "top") continue;
    const ground = above(y, piece);
    if (noise(x / 6, y / 9, 984) > 0.42) canvas.wash(x, ground, 0xd6f1ec, 0.8);
    if (noise(x / 4 + phase * 0.6, y / 9, 990) > 0.66) canvas.wash(x, ground - 1, 0x7fb9b8, 0.6);
  }
}

/** Ein Tropfen hängt, wird schwer und fällt. Das Bild endet bald darunter, darum fällt er schnell aus dem Blick. */
function paintDrip(canvas: Canvas, x: number, y: number, phase: number, rarity: number): void {
  const own = hash(x, y >> 2, 991);
  if (own < rarity) return;
  const t = (phase + own * 57) % 1;
  if (t < 0.6) {
    canvas.set(x, y + 1, mix(WATER[7] ?? 0, FOAM, t));
    return;
  }
  const fallen = Math.round(((t - 0.6) / 0.4) ** 2 * 20) + 2;
  canvas.set(x, y + fallen, FOAM);
  canvas.wash(x, y + fallen - 1, FOAM, 0.5);
}

/** Was liegen blieb: Pfützen mit einem Stück Himmel darin, daneben Schlamm. Ab und zu fällt noch ein Tropfen. */
function paintPuddles(canvas: Canvas, piece: Piece, phase: number): void {
  const { edges, floor } = piece.read();
  for (const { x, y, side } of edges) if (side === "bottom") paintDrip(canvas, x, y, phase, 0.985);
  for (const [x, y] of floor) {
    const ground = above(y, piece);
    const puddle = puddleAt(floor, x);
    if (puddle) {
      const isDeep = Math.abs(x - puddle.middle) < puddle.half - 1;
      const wave = Math.sin((x - puddle.middle) * 0.9 - phase * 2 * Math.PI) > 0.55;
      canvas.set(x, ground, WATER[isDeep ? 5 : 7] ?? 0);
      if (isDeep) canvas.set(x, ground - 1, wave ? FOAM : (WATER[8] ?? 0));
      continue;
    }
    // Schlamm, wellig wie die Dünung, die ihn gebracht hat. Darauf ging etwas mit vielen Beinen spazieren.
    const mud = noise(x / 19, y / 16, 986);
    if (mud < 0.4) continue;
    const isTrack = x % 5 === 0 && hash(Math.floor(x / 40), y, 987) > 0.4;
    const height = clamp(Math.round((mud - 0.4) * 11 + Math.sin(x / 2.6) * 0.6), 1, 4) - (isTrack ? 1 : 0);
    for (let up = 0; up < height; up++) canvas.set(x, ground - up, pick(MUD, 0.3 + up * 0.15 + (x % 7 < 2 ? 0.14 : 0), x, y - up, 0.2));
    if (hash(x, y, 988) > 0.8) canvas.set(x, ground - Math.max(0, height - 1), 0xa9bdb0);
  }
}

/** Von jeder Pfütze bleibt ein weißer Rand, vom Schlamm eine blasse Kruste mit Rissen. */
function paintRings(canvas: Canvas, piece: Piece): void {
  const { floor } = piece.read();
  for (const [x, y] of floor) {
    const puddle = puddleAt(floor, x);
    const ground = above(y, piece);
    if (!puddle) {
      const isCrack = hash(x >> 1, y, 993) > 0.8;
      if (noise(x / 19, y / 16, 986) > 0.44 && !isCrack) canvas.set(x, ground, mix(MUD[4] ?? 0, SALT, 0.25 + 0.3 * hash(x >> 2, y, 994)));
      continue;
    }
    const away = Math.abs(x - puddle.middle);
    if (away > puddle.half - 2) canvas.rect(x, ground - 1, 1, 2, SALT);
    else if (hash(x, y, 989) > 0.25) canvas.set(x, ground, SALT);
  }
}

const stage = ({ left, right, top, bottom }: Piece, def: Pick<Prop["def"], "place" | "only" | "when">, paint: (canvas: Canvas, phase: number) => void, isMoving = false): Prop => ({
  def: { ...def, when: [isOpened, ...(def.when ?? [])], ...(isMoving && { framesPerSecond: 4 }) },
  left,
  right,
  top,
  bottom,
  frames: isMoving ? 6 : 1,
  paint,
});
/** Für alles auf dem Boden. `dry`: Staut jemand das Wasser, bleibt nichts davon unter der Oberfläche zu sehen. */
const onFloor = (when: readonly Condition[]) => ({ place: "behindTerrain", only: "dry", when }) as const;

const FLOORS = RUNS.filter(({ sides }) => sides.has("top"));
const WALLS = RUNS.filter(({ sides }) => sides.has("bottom") || sides.has("left") || sides.has("right"));
const WET = RUNS.filter(({ sides }) => sides.has("top") || sides.has("bottom"));

export const AFTERMATH: Props = [
  ...SKIN.map((piece) => [`naesse-${piece.name}`, stage(piece, { place: "behindFigures", when: isFresh }, (canvas) => paintSkin(canvas, piece))] as const),
  // Dieselben Stücke wie bei den Pfützen, damit jede ihren Ring bekommt.
  ...FLOORS.filter(({ left, right }) => right - left > 3 * TILE_SIZE).map(
    (piece) => [`salzring-${piece.name}`, stage({ ...piece, top: piece.bottom - 10 }, onFloor([received(DRYING.puddles)]), (canvas) => paintRings(canvas, piece))] as const,
  ),
  ...WALLS.map((piece) => [`glanz-${piece.name}`, stage(piece, { place: "behindFigures", only: "dry", when: isFresh }, (canvas, phase) => paintShine(canvas, piece, phase), true)] as const),
  ...WET.map((piece) => [
    `feucht-${piece.name}`,
    stage(
      piece,
      onFloor(isFresh),
      (canvas, phase) => {
        paintWetFloor(canvas, piece, phase);
        paintPuddles(canvas, piece, phase);
      },
      true,
    ),
  ] as const),
  ...WET.map((piece) => [`lache-${piece.name}`, stage(piece, onFloor(isDrying), (canvas, phase) => paintPuddles(canvas, piece, phase), true)] as const),
];
