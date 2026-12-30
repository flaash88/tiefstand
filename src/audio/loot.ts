import { STEP_SECONDS, type GameHandle, type ItemId, type Vec2 } from "../contracts";
import { advanceLoot, springLoot, type LootPiece } from "../engine/fight/loot";
import type { LootSound } from "./lootSounds";
import type { SoundName } from "./sounds";
import type { Placement } from "./stage";

/**
 * Beute ist sofort in der Tasche, zu sehen ist sie aber erst noch auf dem Weg. Der Ton gehört zum Bild: Er kommt, wenn das Stück
 * bei der Figur ist. Dafür fliegt hier dieselbe Rechnung mit wie in der Engine.
 */
const SOUNDS: Readonly<Record<ItemId, LootSound>> = { "shell-shard": "loot-shard", "crab-claw": "loot-claw", "venom-sac": "loot-sac" };
/** Mehr zeigt die Engine von einer Sorte nicht. */
const MOST = 6;
/** Springt die Figur weiter, ist sie woanders aufgewacht, und die Engine räumt die Stücke weg. */
const TELEPORT_DISTANCE = 3;
/** Jedes weitere Stück klingt ein wenig höher, wie Stufen nach oben. In Halbtönen. */
const STEPS = [0, 2, 4, 7, 9, 12];
/** Danach beginnt die Leiter wieder unten, in Sekunden. */
const FORGOTTEN = 0.8;

interface Flying {
  readonly item: ItemId;
  readonly piece: LootPiece;
}

export interface LootEars {
  /** `false`: Das Stück fliegt nicht durch die Welt und klingt gleich. */
  spill(item: ItemId, count: number, at: Vec2 | undefined): boolean;
  /** Jedes Bild einmal, solange das Spiel läuft. */
  update(): void;
}

export function createLootEars(game: Pick<GameHandle, "content" | "localPlayer" | "state" | "world">, own: (name: SoundName, placement?: Placement) => unknown): LootEars {
  let flying: readonly Flying[] = [];
  let waiting: { readonly at: Vec2; readonly items: ItemId[] } | null = null;
  let tick = game.state.tick;
  let lastTarget: Vec2 | null = null;
  let arrived = { count: 0, tick: -Infinity };

  const release = () => {
    if (!waiting) return;
    const { at, items } = waiting;
    waiting = null;
    flying = [...flying, ...springLoot(at, items.length).map((piece, i) => ({ piece, item: items[i] ?? "" }))];
  };
  const arrive = (item: ItemId) => {
    const count = (tick - arrived.tick) * STEP_SECONDS < FORGOTTEN ? arrived.count + 1 : 0;
    arrived = { count, tick };
    own(SOUNDS[item] ?? "found", { pitch: 2 ** ((STEPS[Math.min(count, STEPS.length - 1)] ?? 0) / 12) });
  };

  return {
    spill(item, count, at) {
      if (!at) return false;
      if (waiting && (waiting.at.x !== at.x || waiting.at.y !== at.y)) release();
      waiting ??= { at, items: [] };
      waiting.items.push(...Array.from({ length: Math.min(count, MOST) }, () => item));
      return true;
    },
    update() {
      const { state, world, content, localPlayer } = game;
      const seconds = Math.max(0, state.tick - tick) * STEP_SECONDS;
      ({ tick } = state);
      const feet = state.players.find(({ id }) => id === localPlayer)?.position;
      if (!feet) return;
      const target = { x: feet.x, y: feet.y - content.tuning.player.height / 2 };
      if (lastTarget && Math.hypot(target.x - lastTarget.x, target.y - lastTarget.y) > TELEPORT_DISTANCE) {
        flying = [];
        waiting = null;
      }
      lastTarget = target;
      release();
      flying = flying.flatMap(({ item, piece }) => {
        const next = advanceLoot(piece, seconds, target, (x, y) => world.isSolid(Math.floor(x), Math.floor(y)));
        if (next) return [{ item, piece: next }];
        arrive(item);
        return [];
      });
    },
  };
}
