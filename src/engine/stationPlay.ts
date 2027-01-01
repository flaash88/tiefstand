import { WORKBENCH, type GameState, type PlacedId, type PlayerId, type RecipeDef, type RecipeId, type StationPicture, type StationState } from "../contracts";
import type { Lamp } from "./landscape/lamps";

/** So lange sieht man nach dem Craften noch jemanden werken, in Sekunden. */
const WORKING_SECONDS = 2;
/** Weiter weg war es ein anderer Werkplatz, etwa am Rastplatz. In Feldern. */
const WITHIN = 12;

const middleOf = ({ x, width = 1 }: StationState) => x + width / 2;

/** Merkt sich, an welchem Werkplatz gerade gearbeitet wird. */
export function createBusy(recipes: readonly RecipeDef[]) {
  const until = new Map<PlacedId, number>();
  return {
    /** Dieselbe Wahl wie beim Klang: der nächste, an dem das Rezept geht. */
    crafted(player: PlayerId, recipe: RecipeId, { placed = [], players }: Pick<GameState, "placed" | "players">, seconds: number): void {
      const def = recipes.find(({ id }) => id === recipe);
      const needs = def?.needs ?? (def?.station === "harbor" ? WORKBENCH : undefined);
      const at = players.find(({ id }) => id === player)?.position;
      if (needs === undefined || !at) return;
      const far = (bench: StationState) => Math.hypot(middleOf(bench) - at.x, bench.y + 1 - at.y);
      const [nearest] = placed
        .filter((thing): thing is StationState => thing.kind === "station" && thing.station === needs && far(thing) <= WITHIN)
        .toSorted((a, b) => far(a) - far(b));
      if (nearest) until.set(nearest.id, seconds + WORKING_SECONDS);
    },
    isBusy: (id: PlacedId, { players }: Pick<GameState, "players">, seconds: number): boolean =>
      seconds < (until.get(id) ?? -Infinity) || players.some(({ handiwork }) => handiwork?.placed === id),
  };
}

/** Sein Licht, im Feld, in dem die Lampe hängt oder das Feuer brennt. */
export const stationLamp = ({ x, y }: StationState, shine: NonNullable<StationPicture["shine"]>): Lamp => ({
  x: Math.floor(x + shine.x),
  y: Math.floor(y + 1 + shine.y),
  reach: shine.reach,
});
