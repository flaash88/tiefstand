import type { GameContent, GameHandle, InputFrame, PlayerFocus, PlayerState, TileId, TilePos, WorldView } from "../contracts";
import { countOf, recipeView } from "./views";

/**
 * Handgriffe, die man am Anfang nicht wissen kann. Gezeigt wird nur eine Taste, nie ein Satz, und nur, wenn jemand zögert.
 * Wer es von selbst tut, sieht davon nichts. Einmal getan, kommt sie nie wieder.
 */
export type Lesson = "surface" | "dive" | "climb" | "jump" | "move" | "mine" | "build" | "craft";
/** Was wichtiger ist, steht vorn. Mehr als eines gleichzeitig wäre schon eine Anleitung. */
export const LESSONS: readonly Lesson[] = ["surface", "dive", "climb", "jump", "move", "mine", "build", "craft"];

/** So lange darf man zögern, in Sekunden der Spielzeit. Pausen und Gespräche zählen nicht. */
const PATIENCE: Readonly<Record<Lesson, number>> = {
  surface: 0,
  dive: 1.6,
  climb: 0.9,
  jump: 0.45,
  move: 2.2,
  mine: 1.4,
  build: 1.2,
  craft: 0.8,
};
/** Wer jetzt gar nicht bauen will, soll das nicht dauernd lesen. Danach ist Ruhe, bis sich die Lage neu ergibt. */
const ENOUGH: Partial<Readonly<Record<Lesson, number>>> = { mine: 9, build: 14, craft: 14 };
/** Unter diesem Rest wird es Zeit, wieder hinaufzufinden. Lange vor der Warnung. */
const HALF_EMPTY = 0.6;
const CLEARLY_UNDER = 0.7;
/** So weit gegangen oder geklettert, in Feldern: Das war Absicht. */
const ON_PURPOSE = 1;
/** Höher springt niemand, siehe `jumpHeight`. */
const JUMPABLE = 2;

/** Was sich an einer Stelle gerade anbietet. */
export interface Situation {
  readonly lesson: Lesson;
  /** Wohin die Taste führt. Beim Klettern oft beides. */
  readonly ways: readonly ("left" | "right" | "up" | "down")[];
  /** Feld, um das es geht. Sonst gehört der Hinweis zur Figur. */
  readonly tile: TilePos | null;
}

type Game = Pick<GameHandle, "content" | "state" | "world">;

const at = (lesson: Lesson, ways: Situation["ways"] = [], tile: TilePos | null = null): Situation => ({ lesson, ways, tile });

/** Alles, was die Figur hier tun könnte. Rechnet nur mit dem, was man auch sieht. */
export function situations({ content, world }: Omit<Game, "state">, player: PlayerState, focus: PlayerFocus, inputs: Pick<InputFrame, "moveX">): readonly Situation[] {
  if (player.blackout) return [];
  const { tuning } = content;
  const { x, y } = player.position;
  const { height } = tuning.player;
  const column = Math.floor(x);
  const isClimbable = (id: TileId | null) => content.tiles.some((tile) => tile.id === id && tile.climbable);
  const found: Situation[] = [];

  const isShortOfAir = player.airSeconds < player.maxAirSeconds * HALF_EMPTY;
  // Auch wer am Grund steht, muss hinauf.
  if (isShortOfAir) found.push(at("surface", ["up"]));
  else if (player.pose === "swim") {
    // Es zählt nur, wo es auch hinuntergeht.
    if (player.airSeconds === player.maxAirSeconds && [1, 2].every((down) => isOpenWater(world, column, Math.floor(y) + down))) found.push(at("dive", ["down"]));
  } else {
    const feet = Math.floor(y - 0.01);
    const canClimbUp = isClimbable(world.tileAt(column, feet)) && isClimbable(world.tileAt(column, feet - 1));
    const canClimbDown = isClimbable(world.tileAt(column, feet + 1));
    if (canClimbUp || canClimbDown) found.push(at("climb", [...(canClimbUp ? ["up" as const] : []), ...(canClimbDown ? ["down" as const] : [])]));
    if (inputs.moveX !== 0 && isStep(world, player, Math.sign(inputs.moveX), height)) found.push(at("jump", ["up"]));
    else if (inputs.moveX === 0 && (player.pose === "idle" || player.pose === "run")) found.push(at("move", ["left", "right"]));
  }

  const { targetTile } = focus;
  const target = targetTile && world.tileAt(targetTile.x, targetTile.y);
  if (targetTile && target !== null) {
    const mining = content.tiles.find(({ id }) => id === target)?.mining;
    // Was man gerade erst hingestellt hat, soll niemand gleich wieder abreißen.
    const isGrown = !content.items.some((item) => item.kind === "placeable" && item.places === target);
    if (mining && isGrown && canMine(content, player, mining.power)) found.push(at("mine", [], targetTile));
  }
  const holds = player.selectedPlaceable;
  if (holds !== null && countOf(player.inventory, holds) > 0) {
    if (targetTile && target === null) found.push(at("build", [], targetTile));
  } else if (content.items.some(({ id, kind }) => kind === "placeable" && countOf(player.inventory, id) > 0)) {
    found.push(at("build"));
  }
  if (content.recipes.some((recipe) => recipeView(content, recipe, player, focus.inHarbor).status === "ready")) found.push(at("craft"));
  return found;
}

const isOpenWater = (world: WorldView, x: number, y: number) => world.isWet(x, y) && !world.isSolid(x, y);

const canMine = ({ items }: GameContent, { inventory }: PlayerState, power: number) =>
  power === 0 || items.some((item) => item.kind === "tool" && (item.miningPower ?? 0) >= power && countOf(inventory, item.id) > 0);

/** Steht vor der Figur eine Stufe, auf die ein Sprung reicht? Vor einer hohen Wand hilft keiner. */
function isStep(world: WorldView, { position: { x, y }, velocity }: PlayerState, side: number, height: number): boolean {
  if (velocity.x !== 0) return false;
  const ahead = Math.floor(x + side * 0.6);
  const feet = Math.floor(y - 0.01);
  if (!world.isSolid(ahead, feet)) return false;
  for (let up = 1; up <= JUMPABLE; up++) {
    if (Array.from({ length: Math.ceil(height) }, (_, row) => feet - up - row).every((row) => !world.isSolid(ahead, row))) return true;
  }
  return false;
}

export interface Lessons {
  /** Einmal pro Bild. Liefert, was gerade gezeigt werden soll. `isBusy`: Ein Fenster oder Gespräch ist offen, da zögert niemand. */
  update(player: PlayerState, focus: PlayerFocus, input: Pick<InputFrame, "moveX">, isBusy?: boolean): Situation | null;
  /** Das kann jemand jetzt. */
  learn(lesson: Lesson): void;
}

/** `known` sind schon gelernte Handgriffe, `onLearn` merkt sich neue. */
export function createLessons(game: Game, known: Iterable<Lesson>, stepSeconds: number, onLearn: (known: ReadonlySet<Lesson>) => void): Lessons {
  const learned = new Set(known);
  const waited = new Map<Lesson, number>();
  let tick = game.state.tick;
  let from: PlayerState["position"] | null = null;
  let walked = 0;
  let climbed = 0;
  let wasUnder = false;

  const learn = (lesson: Lesson) => {
    if (learned.has(lesson)) return;
    learned.add(lesson);
    onLearn(learned);
  };

  /** Was die Figur eben von selbst getan hat. */
  const watch = (player: PlayerState) => {
    const { x, y } = player.position;
    const [dx, dy] = from ? [Math.abs(x - from.x), Math.abs(y - from.y)] : [0, 0];
    from = player.position;
    // Aufwachen im Hafen ist ein Sprung über die halbe Karte und kein Gehen.
    if (dx > 1 || dy > 1) return;
    if (player.pose === "run") walked += dx;
    if (player.pose === "climb") climbed += dy;
    if (walked > ON_PURPOSE) learn("move");
    if (climbed > ON_PURPOSE) learn("climb");
    if (player.maxAirSeconds - player.airSeconds > CLEARLY_UNDER) {
      learn("dive");
      wasUnder ||= player.airSeconds < player.maxAirSeconds * HALF_EMPTY;
    } else if (wasUnder) learn("surface");
    if (player.blackout) wasUnder = false;
  };

  return {
    learn,
    update(player, focus, input, isBusy = false) {
      if (learned.size === LESSONS.length) return null;
      const passed = Math.max(0, game.state.tick - tick) * stepSeconds;
      tick = game.state.tick;
      watch(player);
      const open = isBusy ? [] : situations(game, player, focus, input).filter(({ lesson }) => !learned.has(lesson));
      for (const lesson of LESSONS) {
        const isOpen = open.some((situation) => situation.lesson === lesson);
        waited.set(lesson, isOpen ? (waited.get(lesson) ?? 0) + passed : 0);
      }
      for (const lesson of LESSONS) {
        const situation = open.find((candidate) => candidate.lesson === lesson);
        const since = (waited.get(lesson) ?? 0) - PATIENCE[lesson];
        if (situation && since >= 0 && since < (ENOUGH[lesson] ?? Infinity)) return situation;
      }
      return null;
    },
  };
}
