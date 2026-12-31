import type { GameHandle, PlacedId, TileId } from "../contracts";
import { createLids } from "../art/things/lids";
import type { SoundName } from "./sounds";

type PlayAt = (name: SoundName, at: { readonly x: number; readonly y: number }, how?: { readonly gain?: number; readonly pitch?: number }) => unknown;

/** Was beim Drehen einer Kachel zu hören ist. `null`: nichts Eigenes. */
export function turnSound(from: TileId, to: TileId): SoundName | null {
  if (from.startsWith("waymark-") && to.startsWith("waymark-")) return "waymark-turn";
  if (from === "door" && to === "door-open") return "door-open";
  return from === "door-open" && to === "door" ? "door-shut" : null;
}

/** Laterne und Wegzeichen klingen beim Hinstellen nicht nach dem Material, aus dem sie sind. */
export function setSound(tile: TileId): SoundName | null {
  if (tile === "lantern") return "lantern-set";
  return tile.startsWith("waymark-") ? "waymark-turn" : null;
}

/** Truhe und Rastplatz. Anderes, das man hinstellt, hat seine eigenen Klänge. */
const FURNITURE: Readonly<Record<string, SoundName>> = { chest: "chest-shut", "rest-place": "home-pack" };

const middle = (x: number, y: number) => ({ x: x + 0.5, y: y + 0.5 });

/** Alles, was man selbst gebaut hat und benutzt. Jeder in der Nähe hört es. */
export function createHomeEars(game: Pick<GameHandle, "events" | "state">, playAt: PlayAt) {
  const lids = createLids();
  const atStorage = (name: SoundName, storage: PlacedId) => {
    const chest = (game.state.placed ?? []).find(({ id }) => id === storage);
    if (chest) playAt(name, middle(chest.x, chest.y));
  };
  const { events } = game;
  const stops = [
    events.on("tileTurned", ({ x, y, from, to }) => {
      const name = turnSound(from, to);
      if (name) playAt(name, middle(x, y));
    }),
    events.on("tileTurnBlocked", ({ x, y }) => playAt("door-stuck", middle(x, y))),
    events.on("storageOpened", ({ storage, player }) => {
      if (lids.open(storage, player, game.state)) atStorage("chest-open", storage);
    }),
    events.on("itemsStored", ({ storage }) => atStorage("chest-store", storage)),
    events.on("itemsTaken", ({ storage }) => atStorage("chest-take", storage)),
    events.on("fixtureBuilt", ({ x, y, item }) => {
      const name = FURNITURE[item];
      if (name) playAt(name, middle(x, y));
    }),
    events.on("fixtureTaken", ({ x, y, item }) => {
      if (FURNITURE[item]) playAt("home-pack", middle(x, y));
    }),
  ];
  return {
    /** Fällt irgendwo ein Deckel zu? */
    update: () => lids.settle(game.state).forEach((storage) => atStorage("chest-shut", storage)),
    destroy: () => stops.forEach((stop) => stop()),
  };
}
