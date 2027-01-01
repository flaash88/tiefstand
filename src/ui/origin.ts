/** Woher ein Stoff kommt, wo man ihn zuletzt gefunden hat und welche Rezepte noch im Dunkeln bleiben. Ohne Browser, damit es sich testen lässt. */
import type { GameContent, GameEventMap, GameHandle, ItemId, MapFile, PlayerState, RecipeDef, TileDef } from "../contracts";
import texts from "../../content/texte/oberflaeche.json";
import { wayTo, type Bearing } from "./bearing";
import type { Memories } from "./memory";
import { countOf } from "./views";

export interface Origin {
  /** Ab dieser Stufe gibt es ihn. */
  readonly stage: number;
  /** `wet`: solange dort Wasser steht. `dry`: erst danach. */
  readonly when: "wet" | "dry" | "always";
}

const known = new WeakMap<GameContent["map"], { readonly surfaceY: number; readonly origins: ReadonlyMap<ItemId, Origin> }>();

const givenBy = (tile: TileDef | undefined) => tile?.mining?.drops.map(({ item }) => item) ?? [];

/** Woher jeder Stoff kommt, den die Karte hergibt. Was nur Tiere zurücklassen oder was man selbst macht, fehlt. */
export function originsOf({ map, tiles }: Pick<GameContent, "map" | "tiles">, surfaceY: number): ReadonlyMap<ItemId, Origin> {
  const before = known.get(map);
  if (before?.surfaceY === surfaceY) return before.origins;
  const origins = new Map<ItemId, Origin>();
  const note = (stage: number, item: ItemId, when: Origin["when"]) => {
    const found = origins.get(item);
    if (!found || stage < found.stage) origins.set(item, { stage, when });
    else if (stage === found.stage && when !== found.when) origins.set(item, { stage, when: "always" });
  };
  const sections: readonly MapFile[] = map.sections ?? [map];
  const defs = new Map(tiles.map((tile) => [tile.id, tile]));
  for (const { stage, legend, rows, objects, y: top = 0 } of sections) {
    const signs = new Set(rows.flatMap((row) => [...row]));
    for (const [sign, id] of Object.entries(legend)) {
      const tile = defs.get(id);
      if (!tile || !signs.has(sign)) continue;
      const [wet, dry] = [givenBy(tile), givenBy(tile.whenDry === undefined ? tile : defs.get(tile.whenDry))];
      for (const item of wet) note(stage, item, dry.includes(item) ? "always" : "wet");
      for (const item of dry) if (!wet.includes(item)) note(stage, item, "dry");
    }
    // Was herumliegt, bleibt liegen. Nass ist es, solange das Meer darüber steht.
    for (const object of objects) if (object.kind === "pickup") note(stage, object.contents.item, object.y + top >= surfaceY ? "wet" : "always");
  }
  known.set(map, { surfaceY, origins });
  return origins;
}

/** Kommt man jetzt schon daran? Nach jeder Schleuse beginnt die nächste Stufe, und die vorige liegt trocken. */
export const isWithinReach = ({ stage, when }: Origin, openedSluices: number) => openedSluices >= (when === "dry" ? stage : stage - 1);

export interface Unveiled {
  /** Die Inhalte ohne die Rezepte, von denen man noch nichts wissen soll. */
  readonly content: GameContent;
  /** Rezepte, die nur als Schattenriss dastehen. */
  readonly veiled: readonly RecipeDef[];
  isKnown(item: ItemId): boolean;
  /** Fehlt dafür ein Stoff, den man noch nie hatte und nirgends finden kann? */
  isDark(recipe: RecipeDef): boolean;
}

/**
 * Ein Rezept bleibt im Dunkeln, solange man einen Stoff dafür nicht kennt und ihn auch noch nirgends finden kann. Beute kennt man
 * erst, wenn man sie hatte. Was man schon besitzt, ist kein Geheimnis mehr.
 * Gelerntes ist nie im Dunkeln. `unlearned`: was man erst noch lernt, das steht zuerst.
 */
export function unveil(content: GameContent, owned: readonly ItemId[], { inventory }: PlayerState, openedSluices: number, surfaceY: number, unlearned: readonly RecipeDef[] = []): Unveiled {
  const had = new Set(owned);
  const isKnown = (item: ItemId) => had.has(item) || countOf(inventory, item) > 0;
  const origins = originsOf(content, surfaceY);
  const isMade = (item: ItemId) => content.recipes.some(({ result }) => result.item === item);
  const canFind = (item: ItemId) => {
    const origin = origins.get(item);
    return origin ? isWithinReach(origin, openedSluices) : isMade(item);
  };
  const isDark = ({ cost, result }: RecipeDef) => !isKnown(result.item) && cost.some(({ item }) => !isKnown(item) && !canFind(item));
  const dark = content.recipes.filter((recipe) => !recipe.learnedBy && isDark(recipe));
  return { content: dark.length === 0 ? content : { ...content, recipes: content.recipes.filter((recipe) => !dark.includes(recipe)) }, veiled: [...unlearned, ...dark], isKnown, isDark };
}

/** „12 Schritte rechts, hinunter“ */
export function wayText({ dx, steps, slope }: Extract<Bearing, { kind: "way" }>): string {
  const { here, step, steps: many, left, right } = texts.where;
  if (steps <= 1) return here;
  const base = (steps === 1 ? step : many).replace("{count}", String(steps));
  const side = Math.abs(dx) < 1 ? "" : ` ${dx < 0 ? left : right}`;
  return `${base}${side}${slope === "level" ? "" : `, ${texts.compass.slopes.way[slope]}`}`;
}

type Known = Pick<Memories, "found">;
type Seas = Pick<GameHandle, "content" | "state">;

/** Der Weg dorthin, wo man es zuletzt gefunden hat. `null`: Das weiß man nicht. */
export function spotText({ content }: Pick<Seas, "content">, { found }: Known, item: ItemId, player: PlayerState): string | null {
  const at = found[item];
  return at ? wayText(wayTo(player, { x: at[0], y: at[1] }, content.tuning.player.height)) : null;
}

/** „Im Gebiet von Schleuse 1, unter Wasser“. `null`: Es liegt nirgends herum. */
export function stageText({ content, state }: Seas, item: ItemId): string | null {
  const origin = originsOf(content, state.water.surfaceY).get(item);
  if (!origin) return null;
  const stage = texts.where.stage.replace("{stage}", String(origin.stage));
  return origin.when === "always" ? stage : `${stage}, ${texts.where[origin.when]}`;
}

/** Wo man es zuletzt gefunden hat, sonst das Gebiet. Leer: Dazu gibt es nichts zu sagen. */
export function whereText(game: Seas, memories: Known, isKnown: boolean, item: ItemId, player: PlayerState): string {
  const way = spotText(game, memories, item, player);
  if (way !== null) return texts.where.last.replace("{way}", way);
  return [isKnown ? "" : texts.where.unknown, stageText(game, item) ?? ""].filter(Boolean).join(" ");
}

const tidy = (value: number) => Math.round(value * 10) / 10;

/** Was sich die Oberfläche von einem Fund merkt. `null`: Es wurde nicht dort gefunden, wo man steht, sondern geschenkt. */
export function spotOf({ source, at }: Pick<GameEventMap["itemCollected"], "source" | "at">, { position }: PlayerState, height: number): readonly [x: number, y: number] | null {
  if (source === "gift") return null;
  return at ? [tidy(at.x), tidy(at.y)] : [tidy(position.x), tidy(position.y - height / 2)];
}
