/** Ob sich etwas gerade craften, verbessern oder schmieden lässt. Die Oberfläche fragt dasselbe wie der Kern, so sieht man es vorher. */
import {
  WORKBENCH,
  type CommandFailure,
  type GameContent,
  type GameState,
  type HandiworkKind,
  type ItemDef,
  type ItemId,
  type ItemPlace,
  type ItemStack,
  type PlayerState,
  type RecipeDef,
  type SlotStack,
  type StationId,
  type UpgradeDef,
  type WorkTarget,
} from "../contracts";
import { bagSize, putInBag } from "./bag";
import { stationsInReach } from "./benches";
import { costFor, mustMakeByHand } from "./crafting";
import { hasItems } from "./inventory";
import { slotAt } from "./moving";
import { isKnownRecipe } from "./spoils";
import { findPlayer, type Step } from "./step";
import { countedFor, pay, stockOf } from "./storage";

/** Ein zweites davon bringt nichts, auch wenn das erste in einer Truhe liegt, die hier mitzählt, und könnte Material kosten, das man noch braucht. */
const ONE_IS_ENOUGH: readonly ItemDef["kind"][] = ["weapon", "gadget", "tool", "clothing"];

/** Warum es per Knopf nicht geht, der wichtigste Grund zuerst. `null`: Es geht. `noSpace` rechnet mit, was beim Bezahlen frei wird. */
export const craftProblem = (content: GameContent, state: GameState, player: PlayerState, recipe: RecipeDef): CommandFailure | null =>
  recipeProblem(content, state, player, recipe) ?? (mustMakeByHand(content, player, recipe) ? "notReady" : null);

/** Ebenso für eine Verbesserung am Stück bei `at`. */
export const upgradeProblem = (content: GameContent, state: GameState, player: PlayerState, upgrade: UpgradeDef, at: ItemPlace): CommandFailure | null =>
  improvementProblem(content, state, player, upgrade, at) ?? (mustMakeByHand(content, player, upgrade) ? "notReady" : null);

/** Warum man es jetzt nicht mit der Hand machen kann. */
export function workProblem(content: GameContent, state: GameState, player: PlayerState, work: WorkTarget): CommandFailure | null {
  const job = jobOf(content, work);
  if (!job) return "unknownId";
  if (work.kind === "recipe") return job.recipe ? recipeProblem(content, state, player, job.recipe) : "unknownId";
  if (work.kind === "upgrade") return job.upgrade ? improvementProblem(content, state, player, job.upgrade, work.at) : "unknownId";
  const away = stationProblem(content, state, player, job.needs, job.level);
  if (away) return away;
  const piece = pieceAt(content, state, player, work.at, work.item);
  if (!piece) return "missingItems";
  if (piece.piece?.isFine) return "alreadyDone";
  return canPayFor(content, state, player, work.at, piece, job.cost) ? null : "missingItems";
}

/** Was hinter einem Handgriff steckt. */
export interface Job {
  readonly kind: HandiworkKind;
  readonly item: ItemId;
  readonly needs: StationId;
  readonly level: number;
  /** Beim Nachbessern. Sonst gilt `costFor`. */
  readonly cost: readonly ItemStack[];
  readonly recipe?: RecipeDef;
  readonly upgrade?: UpgradeDef;
}

const fromRecipe = (recipe: RecipeDef | undefined): Job | null =>
  recipe?.handiwork ? { kind: recipe.handiwork, item: recipe.result.item, needs: recipe.needs ?? WORKBENCH, level: recipe.level ?? 1, cost: recipe.cost, recipe } : null;
const fromUpgrade = (upgrade: UpgradeDef | undefined): Job | null =>
  upgrade?.handiwork ? { kind: upgrade.handiwork, item: upgrade.item, needs: upgrade.needs, level: upgrade.level ?? 1, cost: upgrade.cost, upgrade } : null;

/** `null`: Das gibt es nicht, oder nicht von Hand. */
export function jobOf({ recipes, upgrades = [], items }: GameContent, work: WorkTarget): Job | null {
  if (work.kind === "recipe") return fromRecipe(recipes.find(({ id }) => id === work.recipe));
  if (work.kind === "upgrade") return fromUpgrade(upgrades.find(({ id }) => id === work.upgrade));
  // Ein Befehl kann von irgendwoher kommen.
  if (work.kind !== "refine") return null;
  // Nachgebessert wird dort, wo es entsteht oder besser wird.
  const made = fromRecipe(recipes.find(({ result, handiwork }) => handiwork && result.item === work.item)) ?? fromUpgrade(upgrades.find(({ item, handiwork }) => handiwork && item === work.item));
  const fine = items.find(({ id }) => id === work.item)?.fine;
  return made && fine ? { kind: made.kind, item: made.item, needs: made.needs, level: made.level, cost: fine.refineCost } : null;
}

function stationProblem(content: GameContent, state: GameState, player: PlayerState, needs: StationId, level: number): CommandFailure | null {
  const place = stationsInReach(content, state, player).find(({ station }) => station === needs);
  if (!place) return "wrongPlace";
  return place.level < level ? "notReady" : null;
}

function recipeProblem(content: GameContent, state: GameState, player: PlayerState, recipe: RecipeDef): CommandFailure | null {
  const { result, needs, station, level = 1 } = recipe;
  if (!isKnownRecipe(content, state, recipe)) return "notReady";
  const away = station === "harbor" || needs !== undefined ? stationProblem(content, state, player, needs ?? WORKBENCH, level) : null;
  if (away) return away;
  const made = content.items.find((item) => item.id === result.item);
  if (made && ONE_IS_ENOUGH.includes(made.kind) && hasItems(stockOf(content, state, player), { item: made.id, count: 1 })) return "alreadyDone";
  if (made?.kind === "bag" && made.slots <= bagSize(content, player)) return "alreadyDone";
  const poorer = paidBy(content, state, player, costFor(content, state, player.id, recipe));
  if (!poorer) return "missingItems";
  return made?.kind === "bag" || putInBag(content, poorer.player, result).left === 0 ? null : "noSpace";
}

function improvementProblem(content: GameContent, state: GameState, player: PlayerState, upgrade: UpgradeDef, at: ItemPlace): CommandFailure | null {
  const { item, needs, level = 1, step } = upgrade;
  const away = stationProblem(content, state, player, needs, level);
  if (away) return away;
  const piece = pieceAt(content, state, player, at, item);
  if (!piece) return "missingItems";
  const { upgrades = 0 } = piece.piece ?? {};
  if (upgrades >= step) return "alreadyDone";
  if (upgrades < step - 1) return "notReady";
  return canPayFor(content, state, player, at, piece, costFor(content, state, player.id, upgrade)) ? null : "missingItems";
}

/** Das einzelne Stück an diesem Platz: in der Tasche, an der Figur oder in einer Truhe, die hier mitzählt. */
export function pieceAt(content: GameContent, state: GameState, player: PlayerState, at: ItemPlace, item: ItemId): SlotStack | null {
  const { inventory, worn } = player;
  const find = () => {
    if (at.at === "bag") return slotAt(inventory, at.slot);
    if (at.at === "worn") return worn?.[at.slot] === item ? inventory.aside?.find((stack) => stack.item === item) : null;
    const storage = countedFor(content, state, player).find(({ id }) => id === at.storage);
    return storage && slotAt(storage.inventory, at.slot);
  };
  const stack = find();
  return stack?.item === item && stack.count === 1 ? stack : null;
}

/** Die Figur nach dem Bezahlen. Der Zustand selbst bleibt, wie er ist. */
function paidBy(content: GameContent, state: GameState, { id }: PlayerState, cost: readonly ItemStack[]): { readonly player: PlayerState; readonly state: GameState } | null {
  const trial: Step = { content, state, events: [], worldOf: () => { throw new Error("Bezahlen braucht keine Welt"); } };
  const player = pay(trial, id, cost) ? findPlayer(trial.state, id) : undefined;
  return player ? { player, state: trial.state } : null;
}

/** Reicht das Material, ohne dass das Stück selbst dafür draufgeht? */
function canPayFor(content: GameContent, state: GameState, player: PlayerState, at: ItemPlace, piece: SlotStack, cost: readonly ItemStack[]): boolean {
  const after = paidBy(content, state, player, cost);
  return after !== null && pieceAt(content, after.state, after.player, at, piece.item) === piece;
}
