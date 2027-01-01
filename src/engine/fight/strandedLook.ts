import type { ActorAction, SpeciesDef, StrandedLook, StrandedState } from "../../contracts";
import { attackOf, isCrusted } from "../../core/stranded";

/** So lange sieht er nach einem Treffer getroffen aus. */
export const HURT_SECONDS = 0.18;
/** Bricht die Kruste, sieht man so lange die Risse, bevor er fällt. */
export const CRACK_SECONDS = 0.1;
/** So lange vorher zeigen matte Kristalle, dass die Kruste wiederkommt. */
const FADING_SECONDS = 2;
/** So weit kommt er mit einer Umdrehung, siehe `drawStranded`. */
const ROLL_FIELDS = 4;
/** Bilder pro Sekunde, solange er nur dasteht, liegt oder schwimmt. */
const CALM_FPS = 6;

/** Was sich nicht aus dem Zustand ablesen lässt. Zeiten in Sekunden, `Infinity`: noch nie. */
export interface Facts {
  readonly isMoving: boolean;
  readonly isClinging: boolean;
  readonly sinceHit: number;
  readonly sinceBroken: number;
}

/** Kündigt der nasse Igel an, im Stehen zuzustechen, oder tut er es schon? Dabei bleibt es, auch wenn er inzwischen trocknet. */
const isStinging = ({ phase, wet }: ActorAction, behavior?: SpeciesDef["behavior"]) => (phase === "announce" || phase === "attack") && wet === true && behavior === "roll";

/** So weit sind seine Stacheln beim Zustechen gerade draußen, 0 bis 1. `null`: Er sticht nicht. */
export function stingAt(action: ActorAction, def: Pick<SpeciesDef, "behavior" | "attack" | "wetAttack">): number | null {
  if (action.phase !== "attack" || !isStinging(action, def.behavior)) return null;
  const share = Math.min(1, action.elapsedSeconds / attackOf(def, action).attackSeconds);
  // Schnell heraus, langsamer zurück.
  return Math.sin(Math.PI * share ** 0.6);
}

export function lookOf(actor: StrandedState, { isMoving, isClinging, sinceHit, sinceBroken }: Facts, behavior?: SpeciesDef["behavior"]): StrandedLook {
  const mark = actor.mark !== undefined && { mark: actor.mark };
  if (actor.isRescued) return { phase: "idle", moving: true, crust: "none", wet: false, clinging: false, hurt: false, rescued: true, ...mark };
  const isCracking = sinceBroken < CRACK_SECONDS;
  // Das Bild fürs Angreifen zeigt ihn rollend, und trocken sieht auch das Ankündigen nach Rollen aus.
  const stings = isStinging(actor.action, behavior);
  const shown = stings ? "announce" : actor.action.phase;
  const crust = crustOf(actor);
  const phase = isCracking ? "idle" : shown;
  return {
    phase,
    moving: phase === "idle" && isMoving && !isCracking,
    crust: isCracking ? "cracked" : stings && crust !== "none" ? "fading" : crust,
    wet: actor.wetSeconds > 0 || stings,
    clinging: isClinging,
    hurt: !isCracking && sinceHit < HURT_SECONDS,
    rescued: false,
    ...mark,
  };
}

function crustOf(actor: StrandedState): StrandedLook["crust"] {
  const { crust, wetSeconds } = actor;
  if (!crust) return "none";
  if (isCrusted(actor)) return crust.hits > 0 ? "cracked" : "whole";
  return Math.max(wetSeconds, crust.brokenSeconds) <= FADING_SECONDS ? "fading" : "none";
}

export const keyOf = (species: string, { phase, moving, crust, wet, clinging, hurt, rescued, mark = "" }: StrandedLook): string =>
  ["stranded", species, phase, moving, crust, wet, clinging, hurt, rescued, mark].join("-");

/** `way`: zurückgelegter Weg in Feldern, rückwärts zählt er herunter. `seconds`: irgendeine laufende Zeit. */
export function frameAt(
  { phase, moving, rescued }: StrandedLook,
  def: Pick<SpeciesDef, "behavior" | "attack" | "wetAttack">,
  { action, way, seconds }: { readonly action: ActorAction; readonly way: number; readonly seconds: number },
  frames: number,
): number {
  const attack = attackOf(def, action);
  const once = (duration: number) => Math.min(frames - 1, Math.floor((action.elapsedSeconds / duration) * frames + 1e-6));
  const circle = (turns: number) => Math.floor((((turns % 1) + 1) % 1) * frames);
  if (phase === "announce") return action.phase === "attack" ? frames - 1 : once(attack.announceSeconds);
  if (phase === "open") return once(attack.openSeconds);
  if (phase === "attack") return def.behavior === "roll" ? circle(way / ROLL_FIELDS) : once(attack.attackSeconds);
  return moving && !rescued ? circle(way) : Math.floor(seconds * CALM_FPS) % frames;
}

/** Alles, was in einem Kampf vorkommen kann, das Wichtigste zuerst. So ist es gemalt, bevor es jemand braucht. */
export function likelyLooks({ behavior, crustHits }: Pick<SpeciesDef, "behavior" | "crustHits">, mark?: string): readonly StrandedLook[] {
  const shells: readonly Pick<StrandedLook, "crust" | "wet">[] =
    crustHits === undefined
      ? [{ crust: "none", wet: false }, { crust: "none", wet: true }]
      : [
          { crust: "whole", wet: false },
          { crust: "none", wet: true },
          { crust: "none", wet: false },
          { crust: "cracked", wet: false },
          { crust: "fading", wet: false },
          { crust: "fading", wet: true },
        ];
  const poses: readonly Pick<StrandedLook, "phase" | "moving">[] = [
    { phase: "idle", moving: false },
    { phase: "idle", moving: true },
    { phase: "announce", moving: false },
    { phase: "attack", moving: false },
    { phase: "open", moving: false },
    { phase: "down", moving: false },
  ];
  // Nass oder umgeworfen hält ihn nichts an der Decke.
  const places = behavior === "cling" ? [true, false] : [false];
  return shells.flatMap((shell) =>
    [false, true].flatMap((hurt) =>
      places.flatMap((clinging) =>
        poses.filter(({ phase }) => !clinging || (!shell.wet && phase !== "down")).map((pose) => ({ ...pose, ...shell, clinging, hurt, rescued: false, ...(mark !== undefined && { mark }) })),
      ),
    ),
  );
}
