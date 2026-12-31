import type { EncounterState, GameContent, GameState, ItemStack, ObjectId, PlayerState, StrandedObject, Vec2 } from "../contracts";
import { gather } from "./bundles";
import { emit, updateProgress, type Step } from "./step";
import { bonusOf } from "./stranded";
import type { World } from "./world";

/** Was ein Geretteter abgelegt hat. Es gehört allen: Holt es einer, haben es alle, die mitspielen. */
export interface Gift extends ItemStack {
  /** Kartenobjekt, an dessen Stelle es liegt. */
  readonly spawn: ObjectId;
  /** Mitte der Unterkante. */
  readonly position: Vec2;
}

/** So nah muss die Figur seiner Mitte zur Seite kommen, zusätzlich zu ihrer halben Breite. */
const TOUCH = 0.25;

/** Was gerade bereitliegt: nach `CombatTuning.returnDays` Tagen ein Stück, das nächste zählt erst ab dem Abholen. */
export function giftsOf(content: GameContent, state: GameState, world: World): readonly Gift[] {
  const { returnDays = Infinity } = content.tuning.combat ?? {};
  return (state.progress.encounters ?? []).flatMap((encounter) => {
    if (encounter.outcome !== "rescued" || state.clock.day - (encounter.gifts?.day ?? encounter.day) < returnDays) return [];
    const spot = content.map.objects.find((object): object is StrandedObject => object.kind === "stranded" && object.id === encounter.spawn);
    const stack = spot && nextPiece(content, spot, encounter);
    return stack ? [{ ...stack, spawn: encounter.spawn, position: { x: spot.x + 0.5, y: groundAt(world, spot) } }] : [];
  });
}

/** Reihum alles, was es zurücklassen kann. So fehlt auch dem nichts, der nur rettet. */
function nextPiece({ species = [] }: GameContent, spot: StrandedObject, { gifts }: EncounterState): ItemStack | undefined {
  const def = species.find(({ id }) => id === spot.species);
  const pieces = def ? [...def.drops, ...bonusOf(def)] : [];
  const piece = pieces[(gifts?.count ?? 0) % Math.max(1, pieces.length)];
  return piece && { item: piece.item, count: 1 };
}

/** Der Boden unter dieser Stelle. Hat dort jemand gebaut, liegt es darauf. */
function groundAt(world: World, { x, y }: StrandedObject): number {
  let row = y;
  while (row > 0 && world.isSolid(x, row)) row--;
  while (row < world.height && !world.isSolid(x, row + 1)) row++;
  return row + 1;
}

/** Gibt jedes Geschenk her, das jemand berührt. */
export function collectGifts(step: Step): void {
  const { content, state } = step;
  if (!state.progress.encounters?.some(({ outcome }) => outcome === "rescued")) return;
  for (const gift of giftsOf(content, state, step.worldOf(state))) {
    if (state.players.some((player) => player.presence === "here" && !player.blackout && isAt(content, player, gift.position))) collect(step, gift);
  }
}

function isAt({ tuning }: GameContent, { position }: PlayerState, { x, y }: Vec2): boolean {
  const { width, height } = tuning.player;
  return Math.abs(position.x - x) <= width / 2 + TOUCH && position.y > y - 1 && position.y - height < y;
}

function collect(step: Step, { spawn, item, count, position: at }: Gift): void {
  for (const { id, presence } of step.state.players) {
    if (presence === "gone") continue;
    gather(step, id, { item, count });
    emit(step, "itemCollected", { player: id, item, count, source: "gift", at });
  }
  const { day } = step.state.clock;
  const encounters = (step.state.progress.encounters ?? []).map((encounter) =>
    encounter.spawn === spawn ? { ...encounter, gifts: { count: (encounter.gifts?.count ?? 0) + 1, day } } : encounter,
  );
  updateProgress(step, { encounters });
}
