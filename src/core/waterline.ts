import type { ChartState, GameContent, GameState, ObjectId, SluiceObject } from "../contracts";
import { isSeenIn } from "./chart";
import type { Step } from "./step";
import { lowerRowByRow } from "./water";
import { createWorld, type World } from "./world";

/** Wo das Wasser nach der nächsten Schleuse steht, siehe SPIELBUCH.md, Abschnitt 6. Nur, was schon jemand gesehen hat. */
export interface Waterline {
  readonly sluice: ObjectId;
  /** Neuer Meeresspiegel. */
  readonly surfaceY: number;
  /** Eddas Kreidestrich: die künftige Oberfläche von Meer und Restseen, von oben nach unten. `right` gehört nicht mehr dazu. */
  readonly marks: readonly { readonly left: number; readonly right: number; readonly y: number }[];
  /** Ist dieses Feld jetzt nass und liegt danach trocken? */
  dries(x: number, y: number): boolean;
}

/** Die nächste Schleuse, die schon jemand berührt hat. `null`, wenn es keine gibt oder es die letzte ist. */
function nextSluice({ map }: GameContent, { water, progress }: GameState): SluiceObject | null {
  const { knownSluices = [], repairedSluices, openedSluices } = progress;
  const isNext = ({ id, lowersToY }: SluiceObject) =>
    lowersToY > water.surfaceY && !openedSluices.includes(id) && (knownSluices.includes(id) || repairedSluices.includes(id));
  const [next] = map.objects.filter((object): object is SluiceObject => object.kind === "sluice" && isNext(object)).toSorted((a, b) => a.lowersToY - b.lowersToY);
  return next && !next.isLast ? next : null;
}

/** Dieselbe Welt, als ginge diese Schleuse jetzt auf. */
const opened = (state: GameState, { id, lowersToY }: SluiceObject): GameState => ({
  ...state,
  water: { ...state.water, lowering: { sluice: id, fromY: state.water.surfaceY, toY: lowersToY, elapsedSeconds: 0, durationSeconds: 1 } },
});

/** Alles auf einmal gerechnet. In einer großen Welt dauert das länger als ein Bild, dafür gibt es `createWaterline`. */
export function foreseeWater(content: GameContent, worldOf: Step["worldOf"], state: GameState): Waterline | null {
  const sluice = nextSluice(content, state);
  if (!sluice) return null;
  let after = state;
  for (const next of lowerRowByRow(content, worldOf, opened(state, sluice))) after = next;
  return lineBetween(sluice, worldOf(state), worldOf(after), after, state.chart);
}

function lineBetween({ id, lowersToY }: SluiceObject, before: World, after: World, { water }: GameState, chart: ChartState | undefined): Waterline {
  const seen = (x: number, y: number) => isSeenIn(chart?.seen ?? {}, x, y);
  const marks: Waterline["marks"][number][] = [];
  const mark = (y: number, columns: readonly number[]) => {
    // Steht das Wasser schon jetzt genau hier, gibt es nichts vorherzusagen.
    const isSame = (x: number) => before.isWet(x, y) && !before.isWet(x, y - 1) && before.isInPool(x, y);
    const visible = columns.filter((x) => seen(x, y) && !isSame(x));
    const starts = visible.filter((x, i) => visible[i - 1] !== x - 1);
    const ends = visible.filter((x, i) => visible[i + 1] !== x + 1);
    marks.push(...starts.map((left, i) => ({ left, right: (ends[i] ?? left) + 1, y })));
  };
  for (const { surfaceY, cells } of water.pools) mark(surfaceY, cells.filter(({ y }) => y === surfaceY).map(({ x }) => x));
  const sea = after.sea();
  if (after.isInside(after.left, lowersToY)) mark(lowersToY, Array.from({ length: after.width - after.left }, (_, i) => after.left + i).filter((x) => sea[after.indexOf(x, lowersToY)] === 1));
  return {
    sluice: id,
    surfaceY: lowersToY,
    marks: marks.toSorted((a, b) => a.y - b.y || a.left - b.left),
    dries: (x, y) => seen(x, y) && before.isWet(x, y) && !after.isWet(x, y),
  };
}

/** Ein Blick auf die Welt danach, gerechnet für genau diese Kacheln und Restseen. */
interface Forecast {
  readonly sluice: SluiceObject;
  readonly from: GameState;
  readonly rows: Iterator<GameState, void>;
  after: GameState;
  isDone: boolean;
}

/**
 * Dasselbe für jedes Bild: Je Aufruf entsteht eine Reihe, danach kommt immer dasselbe Ergebnis zurück. Gräbt oder baut jemand,
 * bleibt das alte stehen, bis das neue fertig ist. Sinkt das Meer gerade auf den Strich zu, bleibt er, wo er ist.
 */
export function createWaterline(content: GameContent): (state: GameState) => Waterline | null {
  const worldOf = createWorld(content.map, content.tiles);
  let work: Forecast | null = null;
  let ready: Forecast | null = null;
  let shown: { readonly of: Forecast; readonly seen: ChartState["seen"] | undefined; readonly line: Waterline } | null = null;

  return (state) => {
    const { lowering } = state.water;
    if (lowering) return shown?.line.sluice === lowering.sluice ? shown.line : null;
    const sluice = nextSluice(content, state);
    if (!sluice) return (work = ready = shown = null);

    if (work?.sluice !== sluice || work.from.tileChanges !== state.tileChanges || work.from.water.pools !== state.water.pools) {
      work = { sluice, from: state, rows: lowerRowByRow(content, worldOf, opened(state, sluice)), after: state, isDone: false };
    }
    if (!work.isDone) {
      const { value, done = false } = work.rows.next();
      if (value) work.after = value;
      work.isDone = done;
    }
    if (work.isDone) ready = work;
    if (ready?.sluice !== sluice) return null;
    const seen = state.chart?.seen;
    if (shown?.of !== ready || shown.seen !== seen) shown = { of: ready, seen, line: lineBetween(sluice, worldOf(ready.from), worldOf(ready.after), ready.after, state.chart) };
    return shown.line;
  };
}
