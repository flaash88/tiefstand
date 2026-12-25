/**
 * Einstiegspunkte der Browser-Module. `src/main.ts` ruft sie auf, niemand muss dort etwas ändern.
 * Nicht über index.ts erreichbar, weil src/core keine Browser-Typen kennt.
 */
import type { GameHandle } from "./game";
import type { InputSource } from "./input";

export interface MountedUi {
  readonly input: InputSource;
  destroy(): void;
}

/** src/ui/index.ts. `root` liegt bildschirmfüllend über dem Spielbild und lässt Berührungen durch, bis ein Kind `pointer-events: auto` setzt. */
export type MountUi = (root: HTMLElement, game: GameHandle) => MountedUi;

export interface MountedAudio {
  destroy(): void;
}

/** src/audio/index.ts. Browser erlauben Ton erst nach der ersten Berührung oder Taste. */
export type MountAudio = (game: GameHandle) => MountedAudio;
