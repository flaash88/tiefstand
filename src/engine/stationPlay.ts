import { WORKBENCH, type GameState, type ItemId, type PlacedId, type PlayerId, type RecipeDef, type RecipeId, type StationId, type StationPicture, type StationState, type UpgradeDef } from "../contracts";
import type { Lamp } from "./landscape/lamps";

/** So lange sieht man nach dem Craften noch jemanden werken, in Sekunden. */
const WORKING_SECONDS = 2;
/** Weiter weg war es ein anderer Werkplatz, etwa am Rastplatz. In Feldern. */
const WITHIN = 12;

const middleOf = ({ x, width = 1 }: StationState) => x + width / 2;

type Places = Pick<GameState, "placed" | "players">;

/** Merkt sich, an welchem Werkplatz gerade gearbeitet wird. */
export function createBusy(recipes: readonly RecipeDef[], upgrades: readonly UpgradeDef[] = []) {
  const until = new Map<PlacedId, number>();
  /** Wer wann zuletzt von Hand fertig wurde. Dann steht fest, an welchem Werkplatz es war. */
  const byHand = new Map<PlayerId, number>();
  /** Dieselbe Wahl wie beim Klang: der nächste, an dem es geht. */
  const workAt = (needs: StationId | undefined, player: PlayerId, { placed = [], players }: Places, seconds: number) => {
    const at = players.find(({ id }) => id === player)?.position;
    if (needs === undefined || !at || byHand.get(player) === seconds) return;
    const far = (bench: StationState) => Math.hypot(middleOf(bench) - at.x, bench.y + 1 - at.y);
    const [nearest] = placed
      .filter((thing): thing is StationState => thing.kind === "station" && thing.station === needs && far(thing) <= WITHIN)
      .toSorted((a, b) => far(a) - far(b));
    if (nearest) until.set(nearest.id, seconds + WORKING_SECONDS);
  };
  return {
    /** Jemand hat dort eben einen Handgriff beendet. */
    worked(id: PlacedId, seconds: number, player: PlayerId): void {
      until.set(id, seconds + WORKING_SECONDS);
      byHand.set(player, seconds);
    },
    crafted(player: PlayerId, recipe: RecipeId, state: Places, seconds: number): void {
      const def = recipes.find(({ id }) => id === recipe);
      workAt(def?.needs ?? (def?.station === "harbor" ? WORKBENCH : undefined), player, state, seconds);
    },
    upgraded(player: PlayerId, item: ItemId, step: number, state: Places, seconds: number): void {
      workAt(upgrades.find((def) => def.item === item && def.step === step)?.needs, player, state, seconds);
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
