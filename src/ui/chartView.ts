/** Welcher Ausschnitt der Karte zu sehen ist, was darauf steht und wo die Wörter Platz finden. Ohne Browser. */
import type { ChartState, GameHandle, MapSign, MapSignKind, QuestId, TilePos, Vec2 } from "../contracts";
import texts from "../../content/texte/oberflaeche.json";
import { INK_BLOCK } from "./chartInk";
import { overlaps, type Box } from "./place";
import { levelAt, metersText } from "./views";

/** Bildpunkte je Feld, von weit weg bis ganz nah. Immer ganze, sonst wird die Tinte unruhig. */
export const ZOOMS = [3, 4, 6, 8, 12] as const;
export type Zoom = (typeof ZOOMS)[number];
export const FIRST_ZOOM: Zoom = 6;
/** Solange erst wenig gezeichnet ist, beginnt sie näher. Sonst wäre fast alles leeres Papier. */
const CLOSER_ZOOM: Zoom = 8;

export const nextZoom = (zoom: Zoom, direction: 1 | -1): Zoom => ZOOMS[ZOOMS.indexOf(zoom) + direction] ?? zoom;

/** Ausschnitt: welcher Punkt der Welt in der Mitte des Blatts liegt. Blattgröße in Bildpunkten der Karte. */
export interface Frame {
  readonly center: Vec2;
  readonly zoom: Zoom;
  readonly width: number;
  readonly height: number;
}

/** Hier liegt der Nullpunkt der Welt auf dem Blatt. Ganze Bildpunkte, damit Blöcke nahtlos liegen. */
export const originOf = ({ center, zoom, width, height }: Frame): Vec2 => ({ x: Math.round(width / 2 - center.x * zoom), y: Math.round(height / 2 - center.y * zoom) });
export const onSheet = (frame: Frame, { x, y }: Vec2): Vec2 => {
  const origin = originOf(frame);
  return { x: origin.x + x * frame.zoom, y: origin.y + y * frame.zoom };
};
export const inWorld = (frame: Frame, { x, y }: Vec2): Vec2 => {
  const origin = originOf(frame);
  return { x: (x - origin.x) / frame.zoom, y: (y - origin.y) / frame.zoom };
};
export const tileAt = (frame: Frame, at: Vec2): TilePos => {
  const { x, y } = inWorld(frame, at);
  return { x: Math.floor(x), y: Math.floor(y) };
};

/** Näher oder weiter, ohne dass die Stelle unter der Maus wegrutscht. */
export function zoomAt(frame: Frame, zoom: Zoom, at: Vec2): Frame {
  const kept = inWorld(frame, at);
  return { ...frame, zoom, center: { x: kept.x - (at.x - frame.width / 2) / zoom, y: kept.y - (at.y - frame.height / 2) / zoom } };
}

/** Alles, was schon gezeichnet ist, in Feldern. Blöcke sind grob, ein schmaler Streifen darin genügt nicht für die Mitte. */
export function drawnArea({ seen }: Pick<ChartState, "seen">, isSeen: (x: number, y: number) => boolean): Box | null {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const key of Object.keys(seen)) {
    const [column = 0, row = 0] = key.split(",").map(Number);
    for (let y = row * INK_BLOCK; y < (row + 1) * INK_BLOCK; y++) {
      for (let x = column * INK_BLOCK; x < (column + 1) * INK_BLOCK; x++) {
        if (!isSeen(x, y)) continue;
        left = Math.min(left, x);
        right = Math.max(right, x + 1);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y + 1);
      }
    }
  }
  return left === Infinity ? null : { left, top, right, bottom };
}

/** So viel vom Blatt bleibt am Rand frei, als Anteil: links steht der Pegel, oben der Name. */
const FREE = 0.86;

const fits = (from: number, to: number, zoom: Zoom, room: number) => (to - from) * zoom <= room * FREE;

/** Wie nah die Karte beginnt, solange niemand das selbst gewählt hat. */
export const startZoom = (area: Box | null, { width, height }: Pick<Frame, "width" | "height">): Zoom =>
  area && fits(area.left, area.right, CLOSER_ZOOM, width) && fits(area.top, area.bottom, CLOSER_ZOOM, height) ? CLOSER_ZOOM : FIRST_ZOOM;

/** Passt alles Gezeichnete aufs Blatt, liegt es in der Mitte. Sonst die Figur. */
export function startAt(area: Box | null, figure: Vec2, { zoom, width, height }: Omit<Frame, "center">): Vec2 {
  if (!area) return figure;
  const middle = (from: number, to: number, own: number, room: number) => (fits(from, to, zoom, room) ? (from + to) / 2 : own);
  return { x: middle(area.left, area.right, figure.x, width), y: middle(area.top, area.bottom, figure.y, height) };
}

/** Weiter als bis zum Rand des Gezeichneten schiebt niemand. Dahinter ist nur noch Papier. */
export function keepNear(center: Vec2, area: Box | null, figure: Vec2): Vec2 {
  const { left, top, right, bottom } = area ?? { left: figure.x, right: figure.x, top: figure.y, bottom: figure.y };
  return { x: Math.max(Math.min(left, figure.x), Math.min(Math.max(right, figure.x), center.x)), y: Math.max(Math.min(top, figure.y), Math.min(Math.max(bottom, figure.y), center.y)) };
}

/** Das Zeichen, auf das jemand zeigt. Von zweien das nähere. `reach` in Bildpunkten der Karte. */
export function signAt(signs: readonly MapSign[], frame: Frame, at: Vec2, reach: number): MapSign | null {
  let best: { readonly sign: MapSign; readonly gap: number } | null = null;
  for (const sign of signs) {
    const place = onSheet(frame, { x: sign.x + 0.5, y: sign.y + 0.5 });
    const gap = Math.max(Math.abs(place.x - at.x), Math.abs(place.y - at.y));
    if (gap <= reach && (!best || gap < best.gap)) best = { sign, gap };
  }
  return best?.sign ?? null;
}

export type MarkKind = MapSignKind | "restPlace" | "bundle" | "figure";
/** Etwas auf der Karte mit Bild und meist einem Wort daneben. */
export interface Mark {
  readonly id: string;
  readonly kind: MarkKind;
  /** Mitte des Bilds, in Feldern. */
  readonly at: Vec2;
  readonly text: string;
}

const GOALS: Readonly<Record<string, Readonly<Record<string, string>>>> = texts.chart.goals;
/** Was unter dem Kreis steht: wohin der Schritt führt. Der Name der ganzen Aufgabe passt oft nicht zu dem Ort. */
export function goalText({ state, content }: Pick<GameHandle, "state" | "content">, quest: QuestId): string {
  const step = state.progress.quests.find((entry) => entry.quest === quest)?.step ?? null;
  return (step === null ? undefined : GOALS[quest]?.[step]) ?? content.texts.quests[quest]?.title ?? "";
}

const middle = ({ x, y }: TilePos): Vec2 => ({ x: x + 0.5, y: y + 0.5 });

/** Was auf der Karte steht, das Wichtigste zuletzt. Mehr nennt sie nicht: Wer einen Ort findet, sieht dort nur den gezeichneten Fels. */
export function marksOf({ state, localPlayer, content }: Pick<GameHandle, "state" | "localPlayer" | "content">): readonly Mark[] {
  const half = content.tuning.player.height / 2;
  const others = state.players.filter(({ presence }) => presence !== "gone").toSorted((a, b) => Number(a.id === localPlayer) - Number(b.id === localPlayer));
  return [
    ...(state.chart?.signs ?? []).map((sign): Mark => ({ id: `sign ${sign.x},${sign.y}`, kind: sign.kind, at: middle(sign), text: sign.text })),
    ...(state.placed ?? []).filter(({ kind }) => kind === "restPlace").map((place): Mark => ({ id: place.id, kind: "restPlace", at: middle(place), text: texts.chart.restPlace })),
    ...(state.bundles ?? []).map(({ id, owner, position: { x, y } }): Mark => ({ id, kind: "bundle", at: { x, y: y - 0.5 }, text: owner === localPlayer ? texts.chart.bundle : texts.chart.otherBundle })),
    ...others.map(({ id, position: { x, y } }): Mark => ({ id: `figure ${id}`, kind: "figure", at: { x, y: y - half }, text: id === localPlayer ? texts.chart.you : texts.chart.companion })),
  ];
}

/** Felder nebeneinander in einer Reihe. `right` gehört nicht mehr dazu. */
export interface Run {
  readonly left: number;
  readonly right: number;
  readonly y: number;
}
/** Alles Gesehene, das nach dem Absenken trocken liegt, Reihe für Reihe zusammengefasst, je Block der Karte. */
export function dryRows(seen: ChartState["seen"], dries: (x: number, y: number) => boolean): ReadonlyMap<string, readonly Run[]> {
  const blocks = new Map<string, readonly Run[]>();
  for (const key of Object.keys(seen)) {
    const runs: Run[] = [];
    const [column = 0, row = 0] = key.split(",").map(Number);
    const [from, to] = [column * INK_BLOCK, (column + 1) * INK_BLOCK];
    for (let y = row * INK_BLOCK; y < (row + 1) * INK_BLOCK; y++) {
      let left: number | null = null;
      for (let x = from; x <= to; x++) {
        const isDry = x < to && dries(x, y);
        if (isDry) left ??= x;
        else if (left !== null) {
          runs.push({ left, right: x, y });
          left = null;
        }
      }
    }
    if (runs.length > 0) blocks.set(key, runs);
  }
  return blocks;
}

export interface LevelLine {
  readonly surfaceY: number;
  /** „Heute“ oder der Tag. */
  readonly name: string;
  readonly level: string;
  readonly isNow: boolean;
}

/** Der heutige Wasserstand zuerst, dann die früheren, der jüngste davon oben. */
export function levelLines({ state: { water }, content }: Pick<GameHandle, "state" | "content">): readonly LevelLine[] {
  const level = (surfaceY: number) => metersText(levelAt(content, surfaceY));
  return [
    { surfaceY: water.surfaceY, name: texts.chart.today, level: level(water.surfaceY), isNow: true },
    ...(water.former ?? []).toReversed().map(({ surfaceY, day }) => ({ surfaceY, name: texts.chart.day.replace("{day}", String(day)), level: level(surfaceY), isNow: false })),
  ];
}

/**
 * Steht an dieser Spalte (mit Nachkommastellen) wirklich das Meer? Ein Becken oder eine trockene Höhle auf derselben Höhe gehört nicht dazu.
 * Am Ufer ist das Wasser auf der Karte weich gemalt, darum zählt auch das nächste Feld daneben.
 */
export function seaAt({ state: { water }, world }: Pick<GameHandle, "state" | "world">): (x: number) => boolean {
  const row = Math.ceil(water.surfaceY);
  const pooled = new Set(water.pools.flatMap(({ cells }) => cells.filter(({ y }) => y === row).map(({ x }) => x)));
  const isSea = (x: number) => world.isWet(x, row) && !pooled.has(x);
  return (x) => isSea(Math.floor(x)) || (world.isSolid(Math.floor(x), row) && (isSea(Math.floor(x - 0.5)) || isSea(Math.floor(x + 0.5))));
}

export interface Wording {
  /** Wovon das Wort spricht. Es steht daneben, nie darauf. */
  readonly box: Box;
  readonly width: number;
  readonly height: number;
  /** Lieber darunter als rechts daneben, etwa unter dem Kreis um die Aufgabe. */
  readonly isBelow?: boolean;
}

/** Zwischen Bild und Wort. */
const GAP = 4;
/** Verdeckt ein Wort ein anderes stärker, liest niemand mehr eines von beiden. */
const CROWDED = 0.08;
const areaOf = ({ left, top, right, bottom }: Box) => Math.max(0, right - left) * Math.max(0, bottom - top);
const sharedArea = (a: Box, b: Box) => (overlaps(a, b) ? areaOf({ left: Math.max(a.left, b.left), top: Math.max(a.top, b.top), right: Math.min(a.right, b.right), bottom: Math.min(a.bottom, b.bottom) }) : 0);

/**
 * Sucht jedem Wort einen Platz: rechts neben seinem Bild, sonst links, darunter oder darüber, dort, wo es am wenigsten verdeckt.
 * Liefert die linken oberen Ecken in derselben Reihenfolge. `null`: Dort steht schon ein anderes Wort, näher heran ist wieder Platz.
 */
export function placeWords(words: readonly Wording[], sheet: { readonly width: number; readonly height: number }, taken: readonly Box[] = []): readonly (Vec2 | null)[] {
  const written: Box[] = [];
  // Im Kreis um eine Aufgabe darf etwas stehen, auf einem Bild nicht.
  const occupied: Box[] = [...taken, ...words.filter(({ isBelow }) => !isBelow).map(({ box }) => box)];
  return words.map(({ box, width, height, isBelow }) => {
    const center = { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 };
    const beside = [
      { x: box.right + GAP, y: center.y - height / 2 },
      { x: box.left - GAP - width, y: center.y - height / 2 },
    ];
    const stacked = [
      { x: center.x - width / 2, y: box.bottom + GAP },
      { x: center.x - width / 2, y: box.top - GAP - height },
    ];
    const corners = [box.bottom, box.top - height].flatMap((y) => [{ x: box.right, y }, { x: box.left - width, y }]);
    const places = [...(isBelow ? [...stacked, ...beside] : [...beside, ...stacked]), ...corners];
    let best = { cost: Infinity, at: { x: 0, y: 0 } };
    for (const at of places) {
      const spot = { left: at.x, top: at.y, right: at.x + width, bottom: at.y + height };
      const outside = areaOf(spot) - sharedArea(spot, { left: 0, top: 0, right: sheet.width, bottom: sheet.height });
      const cost = occupied.reduce((sum, other) => sum + sharedArea(spot, other), outside * 4);
      if (cost < best.cost) best = { cost, at };
    }
    const { at } = best;
    const spot = { left: at.x, top: at.y, right: at.x + width, bottom: at.y + height };
    if (written.some((other) => sharedArea(spot, other) > width * height * CROWDED)) return null;
    written.push(spot);
    occupied.push(spot);
    return at;
  });
}
