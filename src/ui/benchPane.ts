import { WORKBENCH, type GameContent, type GameHandle, type ItemId, type PlacedId, type RecipeDef, type RecipeId, type StationId } from "../contracts";
import { drawItem } from "../art/icons";
import { drawStationPicture } from "../art/things/stations";
import { isLearned } from "../core/spoils";
import texts from "../../content/texte/oberflaeche.json";
import { benchDef, benchFor, growing, levelIn, type Benches } from "./benches";
import { button, el, onTap, replay, setText, sizedArt as art } from "./dom";
import type { Guide } from "./guide";
import { fill, itemArt, partTitle } from "./sheet";
import { drawWorkplace, shadeOf } from "./signs";
import { NOTE_MS } from "./note";
import type { Tooltip } from "./tooltip";
import { costView, crafterOf, isPayable, itemDef, itemName, type CostView } from "./views";

interface PlaceTexts {
  readonly name: string;
  readonly stand?: string;
  readonly about?: string;
}
const PLACES: Readonly<Record<string, PlaceTexts>> = texts.desk.places;
export const placeText = (id: string): PlaceTexts => PLACES[id] ?? { name: id };
/** Höchstens so viel Neues zeigt der Ausbau auf einmal. */
const MOST = 6;

/** Auf welchem Weg man ein Rezept noch bekommt, in einem Wort. `fixed`: Werkplätze, die man im Haus aufbaut statt sie hinzustellen. */
export function wayOf({ learnedBy, level = 1, station, needs }: RecipeDef, fixed: GameContent["stations"] = []): string {
  const words = texts.desk.ways;
  switch (learnedBy?.by) {
    case "station": {
      const bench = benchFor({ station, ...(needs ? { needs } : {}) }) ?? WORKBENCH;
      return words[level > 1 ? "upgrade" : fixed.some(({ id }) => id === bench) ? "build" : "place"].replace("{bench}", placeText(bench).name);
    }
    case "loot":
      return words.loot;
    case "blueprint":
      return (words.places as Readonly<Record<string, string>>)[learnedBy.place] ?? words.blueprint;
    default:
      return words.material;
  }
}

/** Kommt mehr dazu, stehen im engen Fenster nur die Bilder da, die Namen beim Überfahren. */
const ROOM_FOR_NAMES = 3;

/** Ein Kästchen je Stufe, gefüllt so weit, wie er ausgebaut ist. */
export const pips = (level: number, most: number) => el("span", "pips", ...Array.from({ length: most }, (_, index) => el("i", index < level ? "on" : "")));

/** So steht er auf dieser Stufe in der Welt. Hat er dort kein Bild, steht sein Zeichen da. */
const picture = (id: StationId, tier: number) => {
  const drawn = drawStationPicture(id, tier, false)?.frames[0];
  return art(drawn ?? drawWorkplace(id), drawn ? "view" : "view small");
};

/** Was mit dem Werkplatz als Nächstes geht. */
type Next =
  | { readonly kind: "build"; readonly cost: readonly CostView[] }
  | { readonly kind: "upgrade"; readonly cost: readonly CostView[]; readonly level: number; readonly placed: PlacedId | null }
  | { readonly kind: "make"; readonly recipe: RecipeId }
  | { readonly kind: "learn"; readonly way: string }
  | { readonly kind: "done" };

export interface BenchPane {
  readonly node: HTMLElement;
  /** `null`: Hier geht es um keinen Werkplatz. */
  show(station: StationId | null, benches: Benches): void;
  /** U oder ein Klick auf den Knopf. */
  act(): void;
  destroy(): void;
}

/** Rechts auf der Platte: wie weit der Werkplatz ist, was der Ausbau kostet und was er öffnet. */
export function createBenchPane(game: GameHandle, guide: Guide, tooltip: Tooltip, isShown: () => boolean, showRecipe: (id: RecipeId) => void): BenchPane {
  const { content } = game;
  const words = texts.desk.bench;
  let station: StationId | null = null;
  let benches: Benches | null = null;
  let said = "";
  let timer = 0;

  const title = el("strong", "name");
  const level = el("span", "levels");
  const about = el("p");
  const stages = el("div", "stages");
  const opens = el("div", "opens");
  const costs = el("ul", "costs");
  const label = el("span");
  const go = button("make keyed", "", el("kbd", "", texts.desk.keys.bench), label);
  onTap(go, act);
  const hint = el("p", "hint");
  const node = el("section", "bench hidden", el("header", "", title, level), el("div", "grows", stages, el("div", "", about, opens)), el("div", "price", costs, go, hint));

  function nextOf(id: StationId, around: Benches): Next {
    const best = around.standing.get(id) ?? 0;
    const movable = benchDef(content, id);
    const player = crafterOf(game);
    if (best === 0) {
      const fixed = content.stations?.find((def) => def.id === id);
      if (fixed) return { kind: "build", cost: costView(fixed.cost, player) };
      const recipe = content.recipes.find(({ result }) => result.item === movable?.item);
      if (!recipe) return { kind: "done" };
      return guide.unveiled().content.recipes.some((known) => known.id === recipe.id) ? { kind: "make", recipe: recipe.id } : { kind: "learn", way: recipe.learnedBy?.by === "material" ? texts.desk.laterAbout : wayOf(recipe, content.stations) };
    }
    const near = growing(around, id);
    const now = near?.level ?? best;
    const cost = movable?.bench.upgrades[now - 1]?.cost;
    return cost ? { kind: "upgrade", cost: costView(cost, player), level: now + 1, placed: near?.placed ?? null } : { kind: "done" };
  }

  /** Steht es links mit Namen? Dann ist es auch hier kein Geheimnis. */
  const isListed = ({ id }: RecipeDef) => guide.unveiled().content.recipes.some((known) => known.id === id);
  /** Darf man diesen Stoff schon beim Namen nennen? */
  const isNamed = (item: ItemId) => guide.unveiled().isKnown(item) || guide.unveiled().content.recipes.some(({ cost }) => cost.some((part) => part.item === item));
  /** Was diese Stufe öffnet. Wofür noch ein Stoff fehlt oder was man anders lernt, bleibt ein Schattenriss. Zählt schon eine bessere von daheim, kommt nichts dazu. */
  const openedBy = (id: StationId, target: number) =>
    content.recipes
      .filter((recipe) => !(benches && levelIn(benches, id) >= target) && benchFor(recipe) === id && (recipe.level ?? 1) === target && (!recipe.lesson || isLearned(content, game.state, recipe.lesson)))
      .slice(0, MOST)
      .map((recipe) => ({ item: recipe.result.item, isDark: !isListed(recipe) && (recipe.learnedBy?.by !== "station" || guide.unveiled().isDark(recipe)) }));

  function act(): void {
    if (station === null || !benches) return;
    const next = nextOf(station, benches);
    if (next.kind === "make") return showRecipe(next.recipe);
    if (next.kind !== "build" && next.kind !== "upgrade") return;
    const isShort = next.cost.some(({ need, have }) => have < need);
    if (isShort || refusal(next) !== "") {
      said = isShort ? texts.notes.missingItems : refusal(next);
      describe();
      replay(hint, "nod");
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        said = "";
        describe();
      }, NOTE_MS);
    } else if (next.kind === "build") game.dispatch({ type: "buildStation", station });
    else if (next.placed !== null) game.dispatch({ type: "upgradeStation", placed: next.placed, level: next.level });
  }
  /** Warum es hier gerade nicht geht, auch wenn alles da ist. */
  const refusal = (next: Next) => (next.kind === "build" && !benches?.isHome ? texts.desk.harborOnly : next.kind === "upgrade" && next.placed === null ? words.away : "");

  const costRow = ({ item, need, have }: CostView) => {
    const name = isNamed(item) ? itemName(content, item) : texts.desk.shade;
    const row = el("li", have < need ? "short" : "", isNamed(item) ? itemArt(content, item) : art(shadeOf(drawItem(itemDef(content, item))), "picture"), el("b", "", `${have}/${need}`));
    row.setAttribute("aria-label", `${name} ${have}/${need}`);
    tooltip.attach(row, () => [el("strong", "", name), el("p", "", `${have}/${need}`)]);
    return row;
  };
  const pieceOf = ({ item, isDark }: { readonly item: ItemId; readonly isDark: boolean }) => {
    const image = drawItem(itemDef(content, item));
    const name = isDark ? texts.desk.shade : itemName(content, item);
    const entry = el("div", isDark ? "opened dark" : "opened", art(isDark ? shadeOf(image) : image, "picture"), el("span", "", isDark ? "?" : name));
    entry.setAttribute("aria-label", name);
    tooltip.attach(entry, () => [el("strong", "", name)]);
    return entry;
  };

  function describe(): void {
    node.classList.toggle("hidden", station === null);
    if (station === null || !benches) return;
    const id = station;
    const next = nextOf(id, benches);
    const best = benches.standing.get(id) ?? 0;
    const now = growing(benches, id)?.level ?? best;
    const most = 1 + (benchDef(content, id)?.bench.upgrades.length ?? 0);
    const text = placeText(id);
    node.classList.toggle("grown-up", next.kind === "done");
    setText(title, text.name);
    fill(level, [now, most], () => (most > 1 ? [pips(now, most)] : []));
    setText(about, next.kind === "learn" ? next.way : next.kind === "upgrade" ? "" : (text.about ?? ""));
    const target = next.kind === "upgrade" ? next.level : 1;
    fill(stages, [id, now, next.kind, target], () =>
      next.kind === "upgrade"
        ? [el("figure", "", picture(id, now), el("figcaption", "", words.now)), el("i", "arrow"), el("figure", "grown", picture(id, target), el("figcaption", "", words.then))]
        : [el("figure", now === 0 ? "missing" : "", picture(id, Math.max(1, now)))],
    );
    const fresh = next.kind === "done" || next.kind === "learn" ? [] : openedBy(id, target);
    fill(opens, [id, target, fresh], () => (fresh.length === 0 ? [] : [partTitle(words.opens), el("div", fresh.length > ROOM_FOR_NAMES ? "line many" : "line", ...fresh.map(pieceOf))]));
    const cost = next.kind === "build" || next.kind === "upgrade" ? next.cost : [];
    fill(costs, cost.map((part) => [part, isNamed(part.item)]), () => cost.map(costRow));
    const labels = { build: words.build, upgrade: words.upgrade, make: words.make, learn: "", done: "" };
    go.classList.toggle("hidden", labels[next.kind] === "");
    setText(label, labels[next.kind]);
    go.setAttribute("aria-label", `${text.name}: ${labels[next.kind]}`);
    const isReady = next.kind === "make" || (cost.length > 0 && cost.every(({ need, have }) => have >= need) && refusal(next) === "");
    go.classList.toggle("ready", isReady);
    go.setAttribute("aria-disabled", String(!isReady));
    if (isReady) said = "";
    setText(hint, refusal(next) || said);
  }

  const stopListening = game.events.on("stationUpgraded", ({ station: grown }) => {
    if (!isShown() || grown !== station) return;
    said = "";
    replay(stages, "made");
  });

  return {
    node,
    show(id, around) {
      if (id !== station) said = "";
      station = id;
      benches = around;
      describe();
    },
    act,
    destroy() {
      stopListening();
      window.clearTimeout(timer);
    },
  };
}

/** Lässt sich an einem dieser Werkplätze gerade etwas ausbauen, das man bezahlen kann? Dann trägt er einen Punkt. */
export function canGrow(game: GameHandle, station: StationId, benches: Benches): boolean {
  const near = benches.reach.find((bench) => bench.station === station);
  const cost = near?.placed ? benchDef(game.content, station)?.bench.upgrades[near.level - 1]?.cost : undefined;
  return cost !== undefined && isPayable(cost, crafterOf(game));
}
