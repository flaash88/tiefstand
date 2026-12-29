/** So weit zuckt eine getroffene Figur im selben Bild zurück, in Bildpunkten der Welt. */
const RECOIL = 4;
/** So lange, wie der Stoß sie danach wirklich schiebt. */
export const RECOIL_SECONDS = 0.15;

/**
 * Der Stoß bewegt die Figur erst, wenn das Bild nach dem Treffer wieder läuft. Damit man ihn schon im Bild des Treffers sieht,
 * rückt sie sofort ein Stück und gibt es während des Schiebens wieder her. `age`: Zeit seit dem Treffer, ohne den Stillstand.
 */
export function recoilAt(age: number, side: number): number {
  return side * RECOIL * Math.max(0, 1 - age / RECOIL_SECONDS);
}
