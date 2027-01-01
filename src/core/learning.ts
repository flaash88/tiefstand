/** Rezepte lernen, auf vier Wegen, siehe SPIELBUCH.md, Abschnitt 9. Gelerntes gehört allen und geht nie verloren. */
import { WORKBENCH, type GameContent, type GameState, type InventoryState, type ItemId, type ObjectId, type PlayerId, type RecipeDef, type RecipeWay } from "../contracts";
import { bestLevel } from "./benches";
import { hasItems } from "./inventory";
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

const note = (state: GameState, lessons: readonly Lesson[]) => ({ learned: [...(state.progress.learned ?? []), ...lessons.map(({ recipe }) => recipe.id)] });

/** Schreibt es auf und sagt es, je Weg einmal. */
function teach(step: Step, player: PlayerId, lessons: readonly Lesson[]): void {
  if (lessons.length === 0) return;
  updateProgress(step, note(step.state, lessons));
  for (const by of new Set(lessons.map(({ way }) => way.by))) {
    emit(step, "recipesLearned", { player, recipes: lessons.filter(({ way }) => way.by === by).map(({ recipe }) => recipe.id), by });
  }
}

/** Wer hat eben einen Werkplatz hingestellt oder ausgebaut? Der Erste, wenn es keiner war. */
function builderIn({ events, state }: Step): PlayerId | undefined {
  const built = events.findLast(({ name }) => name === "stationUpgraded" || name === "stationBuilt" || name === "fixtureBuilt");
  return built && "player" in built.payload ? built.payload.player : state.players[0]?.id;
}

/** Was seit dem letzten Schritt dazugekommen ist. Mehr als sechs Rezepte kommen nacheinander. */
export function learnRecipes(step: Step): void {
  const lessons = open(step.content, step.state);
  if (lessons.length === 0) return;
  let room = MOST;
  const taught = new Set<Lesson>();
  const learn = (player: PlayerId, found: readonly Lesson[]) => {
    const now = found.filter((lesson) => !taught.has(lesson)).slice(0, room);
    for (const lesson of now) taught.add(lesson);
    room -= now.length;
    teach(step, player, now);
  };
  for (const { id, inventory, presence } of step.state.players) if (presence !== "gone") learn(id, lessons.filter((lesson) => holdsAny(inventory, teachers(lesson))));
  const builder = builderIn(step);
  if (builder !== undefined) learn(builder, lessons.filter(({ recipe, way }) => way.by === "station" && isOpened(step.content, step.state, recipe)));
}

/** Zeichnet den Bauplan ab. */
export const copyBlueprint = (step: Step, player: PlayerId, object: ObjectId): void =>
  teach(step, player, open(step.content, step.state).filter(({ way }) => way.by === "blueprint" && way.object === object));

/** Trägt still nach, was man nach dem heutigen Stand schon kann: am Anfang einer Welt und beim Laden. Da zählen auch die Truhen. */
export function withKnownRecipes(content: GameContent, state: GameState): GameState {
  const held = [...state.players.map(({ inventory }) => inventory), ...(state.placed ?? []).flatMap((thing) => (thing.kind === "storage" ? [thing.inventory] : []))];
  const known = open(content, state).filter((lesson) => (lesson.way.by === "station" && isOpened(content, state, lesson.recipe)) || held.some((inventory) => holdsAny(inventory, teachers(lesson))));
  return known.length === 0 ? state : { ...state, progress: { ...state.progress, ...note(state, known) } };
}
