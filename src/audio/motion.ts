import { TICKS_PER_SECOND, type PlayerState, type WorldView } from "../contracts";
import { materialOf, type Material, type SoundName } from "./sounds";

/**
 * Takt der Figur: 8 Bilder pro Sekunde wie `ANIMATION_FPS` in src/engine/WorldScene.ts. Im Lauf und auf der Leiter setzt
 * bei jedem zweiten Bild ein Fuß auf, ein Schwimmzug dauert acht Bilder.
 */
const TICKS_PER_FRAME = TICKS_PER_SECOND / 8;
/**
 * Wer losläuft, hört den ersten Schritt sofort. Danach gilt der Takt, aber nie dichter als `gap` Ticks. `late`: So viele
 * Ticks darf ein Schlag zu spät kommen, weil die Figur im Takt selbst gerade nicht schwamm.
 */
const BEATS = {
  step: { ticks: 2 * TICKS_PER_FRAME, gap: 11, late: 0 },
  stroke: { ticks: 8 * TICKS_PER_FRAME, gap: 42, late: 6 },
} as const;
const MOVING = 0.5;
/** Schläge auf ein Feld, in Ticks auseinander. */
const TICKS_PER_HIT = 13;

export interface Played {
  readonly sound: SoundName;
  /** Lauter oder leiser als üblich. */
  readonly gain: number;
  /** Höher oder tiefer als üblich, 1 ist unverändert. */
  readonly pitch: number;
}

export interface Motion {
  /** Jedes Bild einmal. Liefert, was die Figur gerade hörbar getan hat. */
  update(player: PlayerState, tick: number, world: WorldView, mining: { readonly progress: number; readonly material: Material }): readonly Played[];
}

/** Worauf jemand steht, oder null in der Luft. Am Rand zählt das Feld, das noch trägt. */
export function groundOf({ position }: PlayerState, world: WorldView, halfWidth: number): Material | "water" | null {
  const feet = Math.floor(position.y - 0.05);
  const below = Math.floor(position.y + 0.05);
  // Nur flaches Wasser platscht. Wer ganz darin steht, tritt auf den Grund.
  if (world.isWet(Math.floor(position.x), feet) && !world.isWet(Math.floor(position.x), feet - 1)) return "water";
  for (const x of [position.x, position.x - halfWidth, position.x + halfWidth]) {
    const tile = world.tileAt(Math.floor(x), below);
    if (tile !== null && (world.isSolid(Math.floor(x), below) || materialOf(tile) === "wood")) return materialOf(tile);
  }
  return null;
}

const IN_THE_AIR = new Set<PlayerState["pose"]>(["jump", "fall"]);

/**
 * Hat die Figur nasse Füße? Wer im Wasser war, bleibt es, bis er wieder Halt hat. Sonst wäre man beim Treiben im
 * sinkenden Meer bei jedem Feld kurz im Trockenen.
 */
export function hasWetFeet({ position, pose }: PlayerState, world: WorldView, wasWet: boolean): boolean {
  if (wasWet && (pose === "swim" || IN_THE_AIR.has(pose))) return true;
  return world.isWet(Math.floor(position.x), Math.floor(position.y - 0.05));
}

export function createMotion(halfWidth: number): Motion {
  let pose: PlayerState["pose"] = "idle";
  let kind: keyof typeof BEATS | null = null;
  let before = 0;
  let movedAt = { step: -Infinity, stroke: -Infinity };
  let hitAt = -Infinity;
  let isLeft = false;

  return {
    update(player, tick, world, mining) {
      const played: Played[] = [];
      const { velocity } = player;
      const isStep = (player.pose === "run" && Math.abs(velocity.x) > MOVING) || (player.pose === "climb" && Math.abs(velocity.y) > MOVING);
      const isStroke = player.pose === "swim" && Math.hypot(velocity.x, velocity.y) > MOVING * 2;
      const next = isStroke ? "stroke" : isStep ? "step" : null;
      // Ein geladener oder neuer Stand kann in der Zeit zurückspringen.
      if (tick < before) {
        movedAt = { step: -Infinity, stroke: -Infinity };
        hitAt = -Infinity;
      }

      // Das Aufkommen ist schon zu hören und zählt als Schritt.
      if (IN_THE_AIR.has(pose) && (player.pose === "run" || player.pose === "idle")) movedAt.step = tick;
      const isStarting = next !== kind && !IN_THE_AIR.has(pose);
      const { ticks, gap, late } = BEATS[next ?? "step"];
      const isOnBeat = Math.floor(tick / ticks) !== Math.floor(before / ticks) || tick % ticks < late;

      if (next && (isOnBeat || isStarting) && tick - movedAt[next] >= gap) {
        movedAt[next] = tick;
        isLeft = !isLeft;
        const ground = player.pose === "climb" ? "wood" : groundOf(player, world, halfWidth);
        if (isStroke) played.push({ sound: "stroke", gain: 1, pitch: 1 });
        else if (ground) played.push({ sound: `step-${ground}`, gain: isLeft ? 1 : 0.82, pitch: player.pose === "climb" ? 1.35 : 1 });
      }
      before = tick;
      kind = next;
      pose = player.pose;

      if (mining.progress > 0 && tick - hitAt >= TICKS_PER_HIT) {
        hitAt = tick;
        // Je näher am Bruch, desto höher und kräftiger. So hört man, dass es gleich so weit ist.
        played.push({ sound: `hit-${mining.material}`, gain: 0.75 + 0.35 * mining.progress, pitch: 0.94 + 0.16 * mining.progress });
      }
      return played;
    },
  };
}
