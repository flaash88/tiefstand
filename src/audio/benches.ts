import { TICKS_PER_SECOND, WORKBENCH, type GameHandle, type PlacedId, type PlayerId, type StationId, type StationState } from "../contracts";
import type { SoundName } from "./sounds";

type PlayAt = (name: SoundName, at: { readonly x: number; readonly y: number }) => unknown;
type Kind = "bench" | "forge";

/** `null`: Dieser Werkplatz hat noch keinen eigenen Klang. */
export function benchKind(station: StationId): Kind | null {
  if (station === WORKBENCH) return "bench";
  return station === "forge" ? "forge" : null;
}

/** So lange ist das Feuer still, in Sekunden, mindestens und höchstens. */
const CRACKLES = [0.5, 2.6] as const;
/** Weiter weg knistert es nicht mehr, in Feldern. */
const CRACKLES_WITHIN = 20;

/** Werkbank und Esse zum Hinstellen. Jeder in der Nähe hört sie, das Feuer auch, wenn niemand arbeitet. */
export function createBenchEars(game: Pick<GameHandle, "events" | "state" | "content" | "localPlayer">, playAt: PlayAt, random: () => number, isByHand: (player: PlayerId) => boolean) {
  const benchOf = (item: string) => {
    const def = game.content.items.find(({ id }) => id === item);
    return def?.kind === "fixture" ? def.bench : undefined;
  };
  const stations = () => (game.state.placed ?? []).filter((thing): thing is StationState => thing.kind === "station");
  const middleOf = ({ x, y, item }: Pick<StationState, "x" | "y" | "item">) => ({ x: x + (benchOf(item)?.width ?? 1) / 2, y: y + 0.5 });
  const at = (id: PlacedId, what: "set" | "open" | "grown") => {
    const station = stations().find((thing) => thing.id === id);
    const kind = station && benchKind(station.station);
    if (kind) playAt(`${kind}-${what}`, middleOf(station));
  };
  /** Per Knopf gemacht, am nächsten passenden Werkplatz. Wer von Hand arbeitet, hat jeden Schlag schon gehört. */
  const atWork = (player: PlayerId, needs: StationId | undefined) => {
    const kind = needs === undefined ? null : benchKind(needs);
    const own = game.state.players.find(({ id }) => id === player)?.position;
    if (!kind || !own || isByHand(player)) return;
    const far = (station: StationState) => Math.hypot(middleOf(station).x - own.x, middleOf(station).y - own.y);
    const nearest = stations().filter(({ station }) => station === needs).toSorted((one, other) => far(one) - far(other))[0];
    if (nearest) playAt(`${kind}-work`, middleOf(nearest));
  };
  const crackleAt = new Map<PlacedId, number>();

  const { events } = game;
  const stops = [
    events.on("fixtureBuilt", ({ placed }) => at(placed, "set")),
    events.on("fixtureTaken", ({ x, y, item }) => {
      const bench = benchOf(item);
      if (bench && benchKind(bench.station)) playAt("home-pack", middleOf({ x, y, item }));
    }),
    events.on("stationOpened", ({ placed }) => at(placed, "open")),
    events.on("stationUpgraded", ({ placed }) => at(placed, "grown")),
    events.on("itemCrafted", ({ player, recipe }) => {
      const def = game.content.recipes.find(({ id }) => id === recipe);
      // `harbor` ohne `needs` heißt: an der Werkbank.
      atWork(player, def?.needs ?? (def?.station === "harbor" ? WORKBENCH : undefined));
    }),
    events.on("itemUpgraded", ({ player, item, upgrades }) => atWork(player, game.content.upgrades?.find((def) => def.item === item && def.step === upgrades)?.needs)),
  ];

  return {
    update(): void {
      const now = game.state.tick / TICKS_PER_SECOND;
      const forges = stations().filter(({ station }) => benchKind(station) === "forge");
      for (const forge of forges) {
        const next = crackleAt.get(forge.id);
        if (next !== undefined && now < next) continue;
        // Beim ersten Mal nicht sofort, sonst knackten nach dem Laden alle zugleich.
        const own = game.state.players.find(({ id }) => id === game.localPlayer)?.position;
        const isNear = own !== undefined && Math.hypot(own.x - forge.x, own.y - forge.y) < CRACKLES_WITHIN;
        if (next !== undefined && isNear) playAt("forge-crackle", middleOf(forge));
        crackleAt.set(forge.id, now + CRACKLES[0] + random() * (CRACKLES[1] - CRACKLES[0]));
      }
      if (crackleAt.size > forges.length) for (const id of crackleAt.keys()) if (!forges.some((forge) => forge.id === id)) crackleAt.delete(id);
    },
    destroy: () => stops.forEach((stop) => stop()),
  };
}
