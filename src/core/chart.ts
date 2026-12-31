import { MAP_SIGN_KINDS, MAX_MAP_SIGN_TEXT, MAX_MAP_SIGNS, type ChartState, type CommandFailure, type GameState, type MapSignKind, type PlayerState, type TilePos } from "../contracts";
import { lastTile } from "./geometry";
import { isLineOpen } from "./sight";
import type { Step } from "./step";
import type { World } from "./world";

const BLOCK = 16;
const DIGITS = (BLOCK * BLOCK) / 4;
const EMPTY = "0".repeat(DIGITS);
const FULL = "f".repeat(DIGITS);
/** So steht ein ganz gesehener Block im Stand. */
const ALL = "#";
/** So weit reicht der Blick, in Feldern zur Seite und nach oben und unten. Ungefähr so viel zeigt der Bildschirm. */
const VIEW = { x: 18, y: 11 };
/** Augenhöhe als Anteil der Körpergröße. */
const EYES = 0.9;
/** So viele Rechenschritte liegen zwischen zwei Blicken, wenn die Figur stehen bleibt. Es könnte jemand ein Loch gegraben haben. */
const EVERY = 30;

export const NO_CHART: ChartState = { seen: {}, signs: [] };
const chartOf = ({ chart = NO_CHART }: GameState) => chart;

/** Ein gültiger Block im Spielstand. */
export const isBlock = (key: string, block: unknown): boolean => /^-?\d{1,5},-?\d{1,5}$/.test(key) && typeof block === "string" && (block === ALL || (block.length === DIGITS && /^[0-9a-f]+$/.test(block)));

const keyOf = (x: number, y: number) => `${Math.floor(x / BLOCK)},${Math.floor(y / BLOCK)}`;
const inBlock = (value: number) => ((value % BLOCK) + BLOCK) % BLOCK;
const placeOf = (x: number, y: number) => {
  const index = inBlock(y) * BLOCK + inBlock(x);
  return { digit: index >> 2, bit: 1 << (index & 3) };
};
const hasBit = (block: string | undefined, x: number, y: number) => {
  if (block === undefined || block === ALL) return block === ALL;
  const { digit, bit } = placeOf(x, y);
  return (parseInt(block.charAt(digit), 16) & bit) !== 0;
};

export const isSeenIn = (seen: ChartState["seen"], x: number, y: number): boolean => hasBit(seen[keyOf(x, y)], x, y);

/** Zeichnet ein, was die Figuren gerade sehen. Hinter Fels bleibt das Papier weiß, sonst verriete die Karte Kammern, die niemand kennt. */
export function drawChart(step: Step, before: readonly PlayerState[]): void {
  const { state, content } = step;
  const isDue = state.tick % EVERY === 0;
  const { seen } = chartOf(state);
  const fresh: TilePos[] = [];
  for (const player of state.players) {
    if (player.presence !== "here" || player.blackout) continue;
    const was = before.find(({ id }) => id === player.id);
    if (isDue || !was || !isSameTile(was, player)) fresh.push(...unseenFrom(step.worldOf(state), seen, player, content.tuning.player.height));
  }
  if (fresh.length > 0) step.state = { ...state, chart: { ...chartOf(state), seen: withTiles(seen, fresh) } };
}

const isSameTile = ({ position: a }: PlayerState, { position: b }: PlayerState) => Math.floor(a.x) === Math.floor(b.x) && lastTile(a.y) === lastTile(b.y);

function unseenFrom(world: World, seen: ChartState["seen"], { position }: PlayerState, height: number): TilePos[] {
  const eye = { x: position.x, y: position.y - height * EYES };
  const [column, row] = [Math.floor(eye.x), Math.floor(eye.y)];
  const found: TilePos[] = [];
  for (let y = row - VIEW.y; y <= row + VIEW.y; y++) {
    for (let x = column - VIEW.x; x <= column + VIEW.x; x++) {
      if (((x - column) / VIEW.x) ** 2 + ((y - row) / VIEW.y) ** 2 > 1 || !world.isInside(x, y) || isSeenIn(seen, x, y)) continue;
      if (isInSight(world, eye, { x, y })) found.push({ x, y });
    }
  }
  return found;
}

/** Eine sichtbare Seite genügt. Nur die Mitte zu prüfen ließe im Boden neben den Füßen Lücken. */
const isInSight = (world: World, eye: { x: number; y: number }, { x, y }: TilePos) =>
  isLineOpen(world, eye, { x: x + 0.5, y: y + 0.5 }) ||
  isLineOpen(world, eye, { x: x + (eye.x < x + 0.5 ? 0.1 : 0.9), y: y + 0.5 }) ||
  isLineOpen(world, eye, { x: x + 0.5, y: y + (eye.y < y + 0.5 ? 0.1 : 0.9) });

function withTiles(seen: ChartState["seen"], tiles: readonly TilePos[]): ChartState["seen"] {
  const blocks = new Map<string, number[]>();
  for (const { x, y } of tiles) {
    const key = keyOf(x, y);
    const digits = blocks.get(key) ?? Array.from(seen[key] ?? EMPTY, (digit) => parseInt(digit, 16));
    const { digit, bit } = placeOf(x, y);
    digits[digit] = (digits[digit] ?? 0) | bit;
    blocks.set(key, digits);
  }
  const drawn = [...blocks].map(([key, digits]) => {
    const block = digits.map((digit) => digit.toString(16)).join("");
    return [key, block === FULL ? ALL : block] as const;
  });
  return { ...seen, ...Object.fromEntries(drawn) };
}

const isOn = (at: TilePos) => (sign: TilePos) => sign.x === at.x && sign.y === at.y;

/** Was hier ankommt, kann im Koop von irgendwoher sein. */
export function setMapSign(step: Step, { id }: PlayerState, sign: { readonly at: TilePos; readonly kind: MapSignKind; readonly text: string }): CommandFailure | null {
  const { x, y } = sign.at;
  const text = typeof sign.text === "string" ? sign.text.trim() : null;
  const isKnown = MAP_SIGN_KINDS.includes(sign.kind) && text !== null && text.length <= MAX_MAP_SIGN_TEXT;
  if (!isKnown || !Number.isInteger(x) || !Number.isInteger(y) || !step.worldOf(step.state).isInside(x, y)) return "unknownId";
  const chart = chartOf(step.state);
  const others = chart.signs.filter((other) => !isOn({ x, y })(other));
  if (others.length >= MAX_MAP_SIGNS) return "notReady";
  step.state = { ...step.state, chart: { ...chart, signs: [...others, { x, y, kind: sign.kind, text, by: id }] } };
  return null;
}

export function removeMapSign(step: Step, at: TilePos): CommandFailure | null {
  const chart = chartOf(step.state);
  if (!chart.signs.some(isOn(at))) return "unknownId";
  step.state = { ...step.state, chart: { ...chart, signs: chart.signs.filter((sign) => !isOn(at)(sign)) } };
  return null;
}
