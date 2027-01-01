/** Welche Werkplätze gerade gelten und was einem Rezept dazu noch fehlt. Ohne Browser, damit es sich testen lässt. */
import { WORKBENCH, type BenchDef, type GameContent, type GameHandle, type GameState, type ItemId, type PlacedId, type PlayerFocus, type RecipeDef, type StationId, type StationInReach } from "../contracts";
import { bestLevel } from "../core/benches";

export interface Benches {
  /** Im Hafen? Was fest im Haus steht, baut man nur dort auf. */
  readonly isHome: boolean;
  /** Daran kann die Figur gerade craften. */
  readonly reach: readonly StationInReach[];
  /** So weit ist jeder irgendwo in der Welt ausgebaut. Fehlt er, steht er nirgends. */
  readonly standing: ReadonlyMap<StationId, number>;
}

/** Der, um den es hier geht, wenn man ausbaut: der nächste, der steht. Am Rastplatz zählt beim Craften oft ein besserer von daheim. */
export function growing({ reach }: Benches, station: StationId): { readonly level: number; readonly placed: PlacedId | null } | undefined {
  const found = reach.find((bench) => bench.station === station);
  return found?.standing ?? found;
}

export const levelIn = ({ reach }: Benches, station: StationId): number => reach.find((bench) => bench.station === station)?.level ?? 0;

const movable = ({ items }: Pick<GameContent, "items">) => items.flatMap((item) => (item.kind === "fixture" && item.bench ? [{ item: item.id, bench: item.bench }] : []));
/** Zum Hinstellen: welches Ding ihn aufstellt und was sein Ausbau kostet. Steht er fest im Haus, gibt es das nicht. */
export const benchDef = (content: Pick<GameContent, "items">, station: StationId): { readonly item: ItemId; readonly bench: BenchDef } | undefined => movable(content).find(({ bench }) => bench.station === station);

let latest: { readonly on: readonly unknown[]; readonly benches: Benches } | null = null;

/** Jedes Mal dasselbe, solange sich daran nichts ändert. */
export function benchesFor({ content, state }: { readonly content: GameContent; readonly state: GameState }, { inHarbor: isHome, stations: reach = [] }: Pick<PlayerFocus, "inHarbor" | "stations">): Benches {
  const near = reach.map(({ station, level, placed, standing }) => `${station} ${level} ${placed} ${standing?.placed} ${standing?.level}`).join();
  const on = [content, state.placed, state.progress.stations, isHome, near];
  if (latest?.on.every((value, index) => value === on[index])) return latest.benches;
  const all = new Set([WORKBENCH, ...(content.stations ?? []).map(({ id }) => id), ...movable(content).map(({ bench }) => bench.station)]);
  const standing = new Map([...all].flatMap((station) => {
    const level = bestLevel(content, state, station);
    return level > 0 ? [[station, level] as const] : [];
  }));
  latest = { on, benches: { isHome, reach, standing } };
  return latest.benches;
}
export const benchesNow = (game: Pick<GameHandle, "content" | "state" | "localPlayer" | "focusOf">): Benches => benchesFor(game, game.focusOf(game.localPlayer));

/** Was vom Werkplatz her fehlt. `harborOnly`: Er steht fest im Haus. `benchAway`: Er steht woanders. `stationMissing`: Es gibt noch keinen. `levelMissing`: Er ist noch nicht weit genug ausgebaut. */
export type BenchLack = "harborOnly" | "benchAway" | "stationMissing" | "levelMissing";

/** An welchem Werkplatz ein Rezept entsteht. `null`: in der Hand. */
export const benchFor = ({ station, needs }: Pick<RecipeDef, "station" | "needs">): StationId | null => needs ?? (station === "harbor" ? WORKBENCH : null);

export function benchLack(content: Pick<GameContent, "items">, recipe: Pick<RecipeDef, "station" | "needs" | "level">, benches: Benches): BenchLack | null {
  const station = benchFor(recipe);
  const { level = 1 } = recipe;
  if (station === null || levelIn(benches, station) >= level) return null;
  const best = benches.standing.get(station) ?? 0;
  if (best === 0) return "stationMissing";
  if (best < level) return "levelMissing";
  return benchDef(content, station) ? "benchAway" : "harborOnly";
}
