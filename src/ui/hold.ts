import type { GameHandle } from "../contracts";

export interface Hold {
  /** Soll das Pausenmenü gerade dastehen? */
  check(): boolean;
  hold(): void;
  release(): void;
}

/**
 * Wer hält das Spiel an? Hat es etwas anderes getan, meist ein Wechsel des Fensters, übernimmt das Pausenmenü: Kommt man zurück, geht es
 * erst weiter, wenn man es sagt. Was sich in der Pause selbst zeigt, etwa die Karte, lässt es in Ruhe (`isHeld`). Im Koop gibt es keine
 * Pause, dort weiß nur das Menü selbst, ob es offen ist.
 */
export function createHold(game: Pick<GameHandle, "paused" | "setPaused">, isHeld: () => boolean): Hold {
  let isWanted = false;
  const hold = () => {
    isWanted = true;
    game.setPaused(true);
  };
  return {
    check() {
      if (!isWanted && game.paused && !isHeld()) hold();
      return isWanted;
    },
    hold,
    release() {
      isWanted = false;
      game.setPaused(false);
    },
  };
}
