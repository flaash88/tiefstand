/** Malt ein Bild voraus. `false`: Es gab nichts zu tun. */
export type AheadPainter = () => boolean;

/** So lange darf ein Spielbild rechnen, bevor mit dem Vorausmalen Schluss ist. Bei 60 Bildern pro Sekunde sind es 16,7 ms. */
export const AHEAD_MS = 5;

/**
 * Figur, Gestrandete und Boss malen ihre Bilder voraus. Alle im selben Spielbild zusammen brauchten zu lange,
 * und es ruckelte. Darum teilen sie sich die Zeit. Ist sie knapp, malt nur einer, im nächsten Bild der nächste.
 */
export function createAhead(now: () => number = () => performance.now()) {
  let first = 0;
  return {
    /** Einmal je Spielbild, am Ende. `since`: Da hat es begonnen. */
    run(painters: readonly AheadPainter[], since: number): void {
      for (let i = 0; i < painters.length; i++) {
        const at = (first + i) % painters.length;
        if (!painters[at]?.() || now() - since < AHEAD_MS) continue;
        first = at + 1;
        return;
      }
    },
  };
}
