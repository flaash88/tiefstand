import type { GameEventMap, GameHandle, GameState, PlacedId, TileId, TilePos } from "../contracts";
import { createLids } from "../art/things/lids";
import { placedAt } from "../core/placed";
import type { Material, SoundName } from "./sounds";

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

interface SetDown {
  readonly name: SoundName;
  readonly gain?: number;
  readonly pitch?: number;
}
/** Aufgesetzt wie eine gebaute Kachel aus demselben Material. */
const wooden: SetDown = { name: "hit-wood", pitch: 0.8, gain: 1.1 };
/** So klingt es beim Hinstellen. Klemme und Keil haben ihre eigenen Ereignisse. */
const FURNITURE: Readonly<Record<string, SetDown>> = {
  chest: { name: "chest-shut" },
  "rest-place": { name: "home-pack" },
  "tilt-step": wooden,
  "lure-stone": { name: "hit-stone", pitch: 0.8, gain: 1.1 },
  "limeback-memento": wooden,
};

/** Beim Abbauen klopft es auf Holz. Alles andere klingt nach Fels. */
const WOODEN: ReadonlySet<string> = new Set(["chest", "tilt-step", "limeback-memento"]);
/** Woraus ist, was hier aufgestellt ist? `null`: Hier steht nichts. */
export function materialOfPlaced(state: GameState, at: TilePos): Material | null {
  const thing = placedAt(state, at);
  if (thing?.kind === "station") return thing.station === "forge" ? "stone" : "wood";
  return thing ? (WOODEN.has(thing.item) ? "wood" : "stone") : null;
}

/** Wie es klingt, wenn etwas in eine Truhe geht oder herauskommt. `null`: Es blieb auf derselben Seite. */
export function chestSound({ from, to }: Pick<GameEventMap["itemMoved"], "from" | "to">): { readonly name: SoundName; readonly storage: PlacedId } | null {
  if (to.at === "storage") return from.at === "storage" && from.storage === to.storage ? null : { name: "chest-store", storage: to.storage };
  return from.at === "storage" ? { name: "chest-take", storage: from.storage } : null;
}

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
    events.on("itemMoved", (moved) => {
      const sound = chestSound(moved);
      if (sound) atStorage(sound.name, sound.storage);
    }),
    events.on("fixtureBuilt", ({ x, y, item }) => {
      const set = FURNITURE[item];
      if (set) playAt(set.name, middle(x, y), { gain: set.gain ?? 1, pitch: set.pitch ?? 1 });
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
