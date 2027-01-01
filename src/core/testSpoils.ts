import type { BossSpoils, GameContent, GameState, ItemDef, LureStoneState, MapObject, RecipeDef, SpeciesDef, StrandedState, TiltStepState } from "../contracts";
import { SOLO_PLAYER } from "./soloSession";
import { spoilsRecipes } from "./spoils";
import { fight, fightContent } from "./testCombat";

/** Eigene Zahlen für Tests. Die echten stehen in content/. */
export const spoilsItems: readonly ItemDef[] = [
  { id: "step", kind: "fixture", sets: "tiltStep", takeSeconds: 0.5, tilt: { fields: 3, steepness: 0.8 } },
  { id: "stone", kind: "fixture", sets: "lureStone", takeSeconds: 0.5, lure: { pushSpeed: 3, hearing: 12, seconds: 6 } },
  { id: "keepsake", kind: "fixture", sets: "memento", takeSeconds: 0.5 },
  { id: "old-claw", kind: "tool", fits: { weapon: "hammer", throwFactor: 1.5 } },
];

export const testSpoils: BossSpoils = {
  boss: "shellback",
  upgrades: [],
  outcomes: [
    { option: "slain", piece: { item: "plate", count: 1 }, effect: "guard", device: { id: "step", station: "harbor", cost: [{ item: "chalk", count: 2 }] } },
    { option: "released", piece: { item: "old-claw", count: 1 }, effect: "throw", device: { id: "stone", station: "harbor", cost: [{ item: "chalk", count: 2 }] } },
  ],
  memento: { id: "keepsake", station: "harbor", cost: [{ item: "chalk", count: 1 }] },
  laterTrade: { afterNextSluice: true, anyLoot: 1 },
};

/** Jede Welt für Kämpfe, dazu alles, was ein Boss hinterlässt. */
export const withSpoils = (content: GameContent, recipes: readonly RecipeDef[] = []): GameContent => ({
  ...content,
  items: [...content.items.filter(({ id }) => !spoilsItems.some((item) => item.id === id)), ...spoilsItems],
  recipes: [...content.recipes, ...recipes, ...spoilsRecipes([testSpoils])],
  spoils: [testSpoils],
  tuning: { ...content.tuning, player: { ...content.tuning.player, buildReach: 5 } },
});

/** Ein Stand mit nur einer Figur, so wie er allein gespielt wird. */
export const asSolo = (state: GameState): GameState => ({ ...state, players: state.players.slice(0, 1).map((player) => ({ ...player, id: SOLO_PLAYER })) });

export function spoilsGame(rows: readonly string[], spawn: { x: number; y: number }, options: { readonly actors?: readonly StrandedState[]; readonly objects?: readonly MapObject[]; readonly surfaceY?: number; readonly species?: readonly SpeciesDef[]; readonly ids?: readonly string[] } = {}) {
  const content = withSpoils(fightContent(rows, spawn, options.objects, options.surfaceY));
  const g = fight(options.actors, { ...content, species: options.species ?? content.species }, options.ids);
  for (const id of options.ids ?? ["a"]) g.patchPlayer(id, { inventory: { counts: { ...g.counts(id), step: 1, stone: 1, keepsake: 1 } } });
  return {
    ...g,
    /** Zeigt auf ein Feld und stellt das Ding dorthin. */
    set(item: string, x: number, y: number, id = "a") {
      g.command(id, { type: "selectPlaceable", item });
      const aim = { x: x + 0.5, y: y + 0.5 };
      g.step({ [id]: { aim } });
      g.step({ [id]: { build: true, aim } });
      g.step();
    },
    tilt: () => g.state().placed?.find((thing): thing is TiltStepState => thing.kind === "tiltStep"),
    stone: () => g.state().placed?.find((thing): thing is LureStoneState => thing.kind === "lureStone"),
  };
}
