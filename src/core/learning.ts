/** Rezepte lernen, auf vier Wegen, siehe SPIELBUCH.md, Abschnitt 9. Gelerntes gehört allen und geht nie verloren. */
import { WORKBENCH, type GameContent, type GameState, type InventoryState, type ItemId, type ObjectId, type PlayerId, type PlayerState, type RecipeDef, type RecipeWay, type StationId } from "../contracts";
import { bestLevel } from "./benches";
import { hasItems } from "./inventory";
import { benchOf } from "./placed";
import { emit, updateProgress, type Step } from "./step";

/** Mehr Neues auf einmal liest niemand. */
const MOST = 6;

interface Lesson {
  readonly recipe: RecipeDef;
  readonly way: RecipeWay;
}

/** Was noch niemand kann. */
function open({ recipes }: GameContent, { progress }: GameState): readonly Lesson[] {
  const learned = new Set(progress.learned);
  return recipes.flatMap((recipe) => (recipe.learnedBy && !learned.has(recipe.id) ? [{ recipe, way: recipe.learnedBy }] : []));
}

/** Steht der Werkplatz dafür, in der nötigen Stufe? */
const isOpened = (content: GameContent, state: GameState, { needs = WORKBENCH, level = 1 }: RecipeDef): boolean => bestLevel(content, state, needs) >= level;

/** Der Stoff, der das Rezept bringt, und das Ding selbst: Wer es schon hat, weiß auch, wie es geht. */
const teachers = ({ recipe, way }: Lesson): readonly ItemId[] => [recipe.result.item, ...(way.by === "material" || way.by === "loot" ? [way.item] : [])];

const holdsAny = (inventory: InventoryState, items: readonly ItemId[]): boolean => items.some((item) => hasItems(inventory, { item, count: 1 }));

/** Das hat die Figur bei sich, auch am Rücken. */
const carries = ({ inventory, bag }: PlayerState, items: readonly ItemId[]): boolean => holdsAny(inventory, items) || (bag !== undefined && items.includes(bag));

const note = (state: GameState, lessons: readonly Lesson[]) => ({ learned: [...(state.progress.learned ?? []), ...lessons.map(({ recipe }) => recipe.id)] });

/** Schreibt alles auf und sagt es, je Weg für sich und höchstens sechs in einer Meldung. */
function teach(step: Step, player: PlayerId, lessons: readonly Lesson[]): void {
  if (lessons.length === 0) return;
  updateProgress(step, note(step.state, lessons));
  for (const by of new Set(lessons.map(({ way }) => way.by))) {
    const recipes = lessons.filter(({ way }) => way.by === by).map(({ recipe }) => recipe.id);
    for (let from = 0; from < recipes.length; from += MOST) emit(step, "recipesLearned", { player, recipes: recipes.slice(from, from + MOST), by });
  }
}

/** Wer hat diesen Werkplatz eben hingestellt, aufgebaut oder ausgebaut? */
function builderOf({ content, events }: Step, station: StationId): PlayerId | undefined {
  for (const event of events.toReversed()) {
    if ((event.name === "stationUpgraded" || event.name === "stationBuilt") && event.payload.station === station) return event.payload.player;
    if (event.name === "fixtureBuilt" && benchOf(content, event.payload.item)?.station === station) return event.payload.player;
  }
  return undefined;
}

/** Was seit dem letzten Mal dazugekommen ist. */
function learnRecipes(step: Step): void {
  const lessons = open(step.content, step.state);
  if (lessons.length === 0) return;
  const present = step.state.players.filter(({ presence }) => presence !== "gone");
  const lessonsOf = new Map<PlayerId, Lesson[]>();
  for (const lesson of lessons) {
    const { recipe, way } = lesson;
    const opener = way.by === "station" && isOpened(step.content, step.state, recipe) ? (builderOf(step, recipe.needs ?? WORKBENCH) ?? present[0]?.id) : undefined;
    const player = present.find((candidate) => carries(candidate, teachers(lesson)))?.id ?? opener;
    if (player !== undefined) lessonsOf.set(player, [...(lessonsOf.get(player) ?? []), lesson]);
  }
  for (const [player, found] of lessonsOf) teach(step, player, found);
}

/** Alles, wovon das Lernen abhängt. */
const causesOf = ({ progress, placed, players }: GameState): readonly unknown[] => [progress, placed, ...players.flatMap(({ inventory, bag, presence }) => [inventory, bag, presence])];

/** Wie `learnRecipes`, sieht aber nur nach, wenn sich seit dem letzten Mal etwas geändert hat. Das kostet sonst jeden Schritt so viel wie alles andere. */
export function createLearner(): (step: Step) => void {
  let seen: readonly unknown[] = [];
  return (step) => {
    const causes = causesOf(step.state);
    if (causes.length === seen.length && causes.every((cause, index) => cause === seen[index])) return;
    learnRecipes(step);
    seen = causesOf(step.state);
  };
}

/** Zeichnet den Bauplan ab. */
export const copyBlueprint = (step: Step, player: PlayerId, object: ObjectId): void =>
  teach(step, player, open(step.content, step.state).filter(({ way }) => way.by === "blueprint" && way.object === object));

/** Trägt still nach, was man nach dem heutigen Stand schon kann: am Anfang einer Welt und beim Laden. Da zählt auch, was in Truhen oder am Boden liegt, dasteht oder verbaut ist. */
export function withKnownRecipes(content: GameContent, state: GameState): GameState {
  const { players, placed = [], drops = [], tileChanges } = state;
  // Was das sinkende Meer vertrocknen lässt, steht auch unter den Änderungen, aber ohne Tag. Gebaut hat es niemand.
  const dried = new Set(content.tiles.map(({ whenDry }) => whenDry));
  const built = new Set(tileChanges.flatMap(({ tile, day }) => (tile === null || (day === undefined && dried.has(tile)) ? [] : [tile])));
  const there = new Set<ItemId>([...placed.map(({ item }) => item), ...drops.map(({ stack }) => stack.item)]);
  for (const item of content.items) if (item.kind === "placeable" && [item.places, item.mirrored].some((tile) => tile !== undefined && built.has(tile))) there.add(item.id);
  // Eine offene Tür ist eine andere Kachel. Abgebaut gibt sie dasselbe.
  for (const { id, mining } of content.tiles) if (built.has(id)) for (const { item } of mining?.drops ?? []) there.add(item);
  const isHeld = (items: readonly ItemId[]) =>
    items.some((item) => there.has(item)) || players.some((player) => carries(player, items)) || placed.some((thing) => thing.kind === "storage" && holdsAny(thing.inventory, items));
  const known = open(content, state).filter((lesson) => (lesson.way.by === "station" && isOpened(content, state, lesson.recipe)) || isHeld(teachers(lesson)));
  return known.length === 0 ? state : { ...state, progress: { ...state.progress, ...note(state, known) } };
}
