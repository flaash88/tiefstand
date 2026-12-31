/** Wohin der Kompass zeigt, berechnet aus Zustand und Inhalten. Ohne Browser, damit es sich testen lässt. */
import type { GameHandle, GameState, PlayerState, QuestId, QuestTarget, TilePos, Vec2, WorldView } from "../contracts";

/** So nah lässt der Kompass los, in Feldern. Ab hier findet man selbst. */
const NEAR = 12;
/** Im selben Raum ist, was man auf nicht viel längerem Weg erreicht, als es entfernt ist. Hinter einer Wand liegt es nicht. */
const NEAR_WALK = NEAR * 2;
/** Weniger Höhenunterschied merkt niemand. */
const LEVEL = 2;
/** So viele Felder groß darf eine Höhle hinter ihrem Zugang höchstens sein. Danach gilt man als draußen. */
const CAVE_CELLS = 20_000;

export type Slope = "up" | "down" | "level";

export type Bearing =
  | { readonly kind: "way"; readonly dx: number; /** Luftlinie, in Feldern. Ein Feld ist ein Schritt. */ readonly steps: number; readonly slope: Slope }
  /** Das Finden bleibt beim Spieler. */
  | { readonly kind: "near"; readonly slope: Slope }
  | { readonly kind: "waits"; readonly hour: number };

type Game = Pick<GameHandle, "content" | "state" | "world">;

/** Feld, in dem die Füße stehen. */
const tileOf = ({ position: { x, y } }: PlayerState): TilePos => ({ x: Math.floor(x), y: Math.floor(y - 0.01) });

const slopeOf = (dy: number): Slope => (Math.abs(dy) <= LEVEL ? "level" : dy < 0 ? "up" : "down");

/** `height` ist die der Figur: Gemessen wird von ihrer Mitte. */
export function wayTo({ position }: PlayerState, to: Vec2, height: number): Extract<Bearing, { kind: "way" }> {
  const dx = to.x - position.x;
  const dy = to.y - (position.y - height / 2);
  return { kind: "way", dx, steps: Math.round(Math.hypot(dx, dy)), slope: slopeOf(dy) };
}

/** Ein Ziel, wie es auf der Karte liegt. Ein Objekt ist ein Rechteck aus einem Feld. */
interface Place {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly entrance: TilePos | null;
}

function placeOf({ content }: Pick<Game, "content">, target: QuestTarget): Place | null {
  if (target.to === "area") return { ...target, entrance: target.entrance ?? null };
  const object = content.map.objects.find(({ id }) => id === target.object);
  return object ? { x: object.x, y: object.y, width: 1, height: 1, entrance: object.entrance ?? null } : null;
}

const isIn = ({ x, y, width, height }: Place, at: TilePos) => at.x >= x && at.x < x + width && at.y >= y && at.y < y + height;
/** Eine Zahl je Feld, auch für negative Felder. Text wäre bei Tausenden Feldern spürbar langsamer. */
const key = ({ x, y }: TilePos) => (y + 0x8000) * 0x10000 + x + 0x8000;

/**
 * Geht von `from` aus durch offene Felder, ein Schritt nach dem anderen, und meldet jedes Feld mit seiner Weglänge.
 * `false` beendet die Suche.
 */
function walk(world: WorldView, from: readonly TilePos[], visit: (at: TilePos, distance: number) => boolean): void {
  const seen = new Set(from.map(key));
  let edge = from;
  for (let distance = 0; edge.length > 0; distance++) {
    const next: TilePos[] = [];
    for (const at of edge) {
      if (!visit(at, distance)) return;
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
        const step = { x: at.x + dx, y: at.y + dy };
        if (seen.has(key(step)) || world.isSolid(step.x, step.y)) continue;
        seen.add(key(step));
        next.push(step);
      }
    }
    edge = next;
  }
}

/** Kommt man von hier ohne großen Umweg dorthin? */
function isSameRoom(world: WorldView, from: TilePos, place: Place): boolean {
  let isFound = false;
  walk(world, [from], (at, distance) => {
    if (distance > NEAR_WALK) return false;
    isFound = isIn(place, at);
    return !isFound;
  });
  return isFound;
}

/** Alle Felder, von denen es zum Ziel nicht weiter ist als vom Zugang. Wer dort steht, ist schon drinnen. */
function insideOf(world: WorldView, place: Place, entrance: TilePos): ReadonlySet<number> {
  const open = Array.from({ length: place.width * place.height }, (_, i) => ({ x: place.x + (i % place.width), y: place.y + Math.floor(i / place.width) })).filter(({ x, y }) => !world.isSolid(x, y));
  const inside = new Set<number>();
  let depth = Infinity;
  walk(world, open, (at, distance) => {
    if (distance > depth || inside.size > CAVE_CELLS) return false;
    inside.add(key(at));
    if (key(at) === key(entrance)) depth = distance;
    return true;
  });
  // Verschüttet: Niemand ist drinnen, und der Kompass bleibt beim Zugang.
  return depth === Infinity ? new Set() : inside;
}

/** Merkt sich den letzten Wert, bis sich `on` ändert. Wege zu suchen lohnt nicht bei jedem Bild. */
function remembered<T>() {
  let last: { readonly on: readonly unknown[]; readonly value: T } | null = null;
  return (on: readonly unknown[], work: () => T): T => {
    if (last?.on.length !== on.length || last.on.some((part, i) => part !== on[i])) last = { on, value: work() };
    return last.value;
  };
}

/** Höher springt niemand. Wer tiefer fällt, soll es am Kompass sehen. */
const JUMP = 3;

/**
 * Von wo aus gemessen wird. Im Sprung zählt die Höhe vor dem Absprung, sonst wechselte die Anzeige bei jedem Hüpfer
 * zwischen „12 Schritte“ und „12 Schritte, hinunter“.
 */
export function createFooting(): (player: PlayerState) => PlayerState {
  let footing: number | null = null;
  return (player) => {
    const { x, y } = player.position;
    const isInAir = player.pose === "jump" || player.pose === "fall";
    if (!isInAir || footing === null || Math.abs(y - footing) > JUMP) footing = y;
    return footing === y ? player : { ...player, position: { x, y: footing } };
  };
}

/** Wohin ein Schritt gerade führt: bei Höhlen zuerst zum Zugang, erst drinnen zum Ziel selbst. */
type Aim =
  | { readonly kind: "waits"; readonly hour: number }
  | { readonly kind: "entrance"; readonly at: TilePos; readonly step: string }
  | { readonly kind: "place"; readonly place: Place; readonly step: string };

function createAims(game: Game): (quest: QuestId, player: PlayerState) => Aim | null {
  const insideOnce = remembered<ReadonlySet<number>>();
  return (quest, player) => {
    const running = game.state.progress.quests.find((state) => state.quest === quest && state.status === "active");
    const step = game.content.quests.find(({ id }) => id === quest)?.steps.find(({ id }) => id === running?.step);
    if (!step) return null;
    if (step.waitsFor) return { kind: "waits", hour: step.waitsFor.hour };
    const place = step.target && placeOf(game, step.target);
    if (!place) return null;
    const { entrance } = place;
    if (entrance && !insideOnce([step, game.state.tileChanges], () => insideOf(game.world, place, entrance)).has(key(tileOf(player)))) {
      return { kind: "entrance", at: entrance, step: step.id };
    }
    return { kind: "place", place, step: step.id };
  };
}

/** `null`: Zu diesem Schritt gibt es nichts zu zeigen. `from` ist, von wo aus gemessen wird, siehe `createFooting`. */
export type BearingOf = (quest: QuestId, player: PlayerState, from?: PlayerState) => Bearing | null;

export function createBearings(game: Game): BearingOf {
  const roomOnce = remembered<boolean>();
  const aimOf = createAims(game);
  const { height } = game.content.tuning.player;

  return (quest, player, from = player) => {
    const aim = aimOf(quest, player);
    if (!aim || aim.kind === "waits") return aim;
    if (aim.kind === "entrance") return wayTo(from, { x: aim.at.x + 0.5, y: aim.at.y + 0.5 }, height);
    const { place, step } = aim;
    const at = tileOf(player);
    const way = wayTo(from, { x: place.x + place.width / 2, y: place.y + place.height / 2 }, height);
    const isNear = isIn(place, at) || (way.steps <= NEAR && roomOnce([quest, step, game.state.tileChanges, at.x, at.y], () => isSameRoom(game.world, at, place)));
    if (!isNear) return way;
    // Innerhalb einer Gegend weiß niemand, ob es höher oder tiefer liegt.
    const middle = from.position.y - height / 2;
    const isBeside = place.height > 1 && middle > place.y && middle < place.y + place.height;
    return { kind: "near", slope: isBeside ? "level" : way.slope };
  };
}

/** Eine Gegend auf der Karte, als Ellipse in Feldern. */
export interface Region {
  readonly x: number;
  readonly y: number;
  readonly reachX: number;
  readonly reachY: number;
}
/** So viel Platz lässt der Stift um eine Gegend. */
const ROOM_AROUND = { x: 3, y: 2.5 } as const;
/** So groß ist der Kreis um einen einzelnen Punkt, und so weit liegt der darin neben der Mitte. */
const AROUND_POINT = { x: 7.5, y: 5 } as const;
const ASIDE = 0.45;

/** Dieselbe Gegend, zu der auch der Kompass führt. Den genauen Punkt verrät der Kreis nie: Er liegt nicht in der Mitte. */
export function createRegions(game: Game): (quest: QuestId, player: PlayerState) => Region | null {
  const aimOf = createAims(game);
  return (quest, player) => {
    const aim = aimOf(quest, player);
    if (!aim || aim.kind === "waits") return null;
    if (aim.kind === "place" && aim.place.width > 1) {
      const { x, y, width, height } = aim.place;
      return { x: x + width / 2, y: y + height / 2, reachX: width / 2 + ROOM_AROUND.x, reachY: height / 2 + ROOM_AROUND.y };
    }
    const { x, y } = aim.kind === "place" ? aim.place : aim.at;
    const turn = [...`${quest} ${aim.step}`].reduce((sum, sign) => (sum * 31 + sign.charCodeAt(0)) % 6283, 7) / 1000;
    return { x: x + 0.5 + Math.cos(turn) * AROUND_POINT.x * ASIDE, y: y + 0.5 + Math.sin(turn) * AROUND_POINT.y * ASIDE, reachX: AROUND_POINT.x, reachY: AROUND_POINT.y };
  };
}

/** Die eigenen Bündel, das nächste zuerst. Hier gibt es nichts zu finden, man weiß ja, wo man lag. */
export const waysToBundles = ({ content, state }: Pick<Game, "content" | "state">, player: PlayerState) =>
  (state.bundles ?? [])
    .filter(({ owner }) => owner === player.id)
    .map(({ position }) => wayTo(player, position, content.tuning.player.height))
    .toSorted((a, b) => a.steps - b.steps);

/**
 * Welche Aufgabe der Kompass zeigt. Ohne eigene Wahl ist es die, die am längsten läuft, am Anfang also die Hauptgeschichte.
 * Neues reiht sich hinten an und drängt sich damit nie vor.
 */
export function chosenQuest({ progress }: Pick<GameState, "progress">, picked: QuestId | null): QuestId | null {
  const active = progress.quests.filter(({ status }) => status === "active").map(({ quest }) => quest);
  return picked !== null && active.includes(picked) ? picked : (active[0] ?? null);
}

/** Feld für die halbe Auslenkung. Nah am Ziel bewegt sich die Nadel deutlich, weit weg nur noch wenig. */
const HALFWAY = 20;
/** Ausschlag der Nadel von -1 bis 1. Ganz am Rand liegt sie nie an. */
export const deflection = (dx: number) => dx / (Math.abs(dx) + HALFWAY);
