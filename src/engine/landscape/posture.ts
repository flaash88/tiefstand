import type { PlayerId, PlayerPose, PlayerState, SwimHeading, TuningFile, Vec2 } from "../../contracts";
import { isHeadUnderWater, isSwimming } from "../../core/movement";
import type { World } from "../../core/world";
import type { FigureLook } from "../figureLook";
import { hasRoom, headingOf } from "./swimming";

/** So lange ist im Wasser jede Haltung mindestens zu sehen, nur Zwischenbilder dürfen kürzer sein. Sonst flackert es. */
const HOLD_SECONDS = 0.1;
/** So lange muss die Figur schwimmen und Platz haben, bevor sie sich hinlegt. */
const SETTLE_SECONDS = 0.25;
/** So weit schaut sie voraus, bevor sie sich hinlegt: Sonst stünde sie an der nächsten Wand gleich wieder auf. */
const AHEAD_SECONDS = 0.25;
/** Darunter treibt sie nur, in Feldern pro Sekunde. */
const RESTING = 0.5;

export type Posture =
  | { readonly kind: "standing"; readonly pose: PlayerPose }
  | { readonly kind: "lying"; readonly heading: SwimHeading }
  /** Zwischenbilder. `progress` läuft von 0 (liegend) bis 1 (aufrecht), beim Hinlegen rückwärts. */
  | { readonly kind: "turning"; readonly heading: SwimHeading; readonly progress: number };

/** Was eine Figur gerade tut und was um sie herum ist. */
export interface Situation {
  readonly pose: PlayerPose;
  /** Wohin sie schwimmt. */
  readonly heading: SwimHeading;
  /** Wartet mit dem Kopf über Wasser. */
  readonly isResting: boolean;
  readonly isInWater: boolean;
  /** So lange dauern die Zwischenbilder. 0: Es gibt keine. */
  readonly turnSeconds: number;
  /** Kann sie so liegen, jetzt oder in `ahead` Sekunden? */
  hasRoom(heading: SwimHeading, ahead?: number): boolean;
}

interface Body {
  readonly posture: Posture;
  /** So lange ist die Haltung schon zu sehen. */
  readonly held: number;
  /** So lange könnte sie schon liegen, seit sie so zu sehen ist. */
  readonly settled: number;
  readonly isLyingDown: boolean;
}

const START = { held: 0, settled: 0, isLyingDown: false } as const;

/** Entscheidet je Figur, wie sie zu sehen ist. Nur Anschein: Die Trefferfläche bleibt immer dieselbe. */
export function createPostures() {
  const bodies = new Map<PlayerId, Body>();
  return {
    /** Haltung für dieses Bild. `seconds`: Zeit seit dem letzten. */
    of(id: PlayerId, situation: Situation, seconds: number): Posture {
      const before = bodies.get(id);
      const body = before ? next(before, situation, seconds) : first(situation);
      bodies.set(id, body);
      return body.posture;
    },
    /** Die Figur ist woanders, etwa nach einer Ohnmacht. Was vorher war, zählt nicht mehr. */
    forget(id: PlayerId): void {
      bodies.delete(id);
    },
  };
}

const canLie = ({ pose, isResting, hasRoom: hasRoomFor }: Situation, heading: SwimHeading, ahead = 0) =>
  pose === "swim" && !isResting && hasRoomFor(heading, ahead);
const standing = ({ pose }: Situation): Body => ({ ...START, posture: { kind: "standing", pose } });
const lying = (heading: SwimHeading): Body => ({ ...START, posture: { kind: "lying", heading } });

function first(situation: Situation): Body {
  const { posture } = canLie(situation, situation.heading) ? lying(situation.heading) : standing(situation);
  return { ...START, posture, held: HOLD_SECONDS };
}

function next(before: Body, situation: Situation, seconds: number): Body {
  const { posture } = before;
  const { heading, turnSeconds } = situation;
  const held = before.held + seconds;
  const isHeld = held >= HOLD_SECONDS;
  switch (posture.kind) {
    case "standing": {
      // Zählt erst ab dem Abstoßen, sonst läge sie im ersten Bild flach und müsste gleich wieder aufstehen.
      const settled = canLie(situation, heading) && canLie(situation, heading, AHEAD_SECONDS) ? before.settled + seconds : 0;
      if (isHeld && settled >= SETTLE_SECONDS) {
        return turnSeconds > 0 ? { ...START, posture: { kind: "turning", heading, progress: 1 }, isLyingDown: true } : lying(heading);
      }
      const isDue = isHeld || !situation.isInWater;
      return posture.pose !== situation.pose && isDue ? standing(situation) : { ...before, held, settled };
    }
    case "turning": {
      const isLyingDown = before.isLyingDown && canLie(situation, heading);
      const progress = posture.progress + (isLyingDown ? -seconds : seconds) / turnSeconds;
      if (progress >= 1) return standing(situation);
      if (progress <= 0) return lying(heading);
      // Beim Aufsetzen ist das Tempo schon 0. Es zählt die Richtung, in der sie lag.
      return { ...before, posture: { kind: "turning", heading: isLyingDown ? heading : posture.heading, progress }, isLyingDown };
    }
    case "lying": {
      if (!isHeld) return { ...before, held };
      if (heading !== posture.heading && canLie(situation, heading)) return lying(heading);
      if (canLie(situation, posture.heading)) return { ...before, held };
      return turnSeconds > 0 ? { ...START, posture: { kind: "turning", heading: posture.heading, progress: 0 } } : standing(situation);
    }
  }
}

/** `feet`: wo die Figur in diesem Bild steht, zwischen zwei Rechenschritten. */
export function situationOf(player: PlayerState, feet: Vec2, look: FigureLook, breathless: boolean, world: World, tuning: TuningFile["player"]): Situation {
  const { pose, velocity, facing } = player;
  const middle = middleOf(feet, tuning);
  return {
    pose,
    heading: headingOf(velocity),
    isResting: !isHeadUnderWater(player, world, tuning) && Math.hypot(velocity.x, velocity.y) <= RESTING,
    isInWater: isSwimming(player, world, tuning),
    turnSeconds: look.turnSeconds,
    hasRoom(heading, ahead = 0) {
      const pictures = look.lying(heading, breathless);
      const place = { x: middle.x + velocity.x * ahead, y: middle.y + velocity.y * ahead };
      return pictures !== null && hasRoom({ middle: place, extent: pictures.extent, flipped: facing === "left" }, world.isSolid);
    },
  };
}

/** Mitte der Trefferfläche. */
export const middleOf = ({ x, y }: Vec2, { height }: TuningFile["player"]): Vec2 => ({ x, y: y - height / 2 });
