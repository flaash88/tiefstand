/**
 * Der Herzschlag, wenn die Luft knapp wird. Er hängt nur an der Restluft, darum schlagen Klang und Bild im selben Takt,
 * ohne voneinander zu wissen, und in der Pause steht er still.
 */

/** Schläge pro Sekunde an der Warnschwelle und beim letzten Atemzug. */
const CALM = 1.1;
const PANIC = 2.5;
/** So schnell verklingt ein Schlag im Bild. */
const FADE = 4.5;

/** 0: genug Luft. Steigt ab der Warnschwelle bis 1, wenn nichts mehr da ist. */
export const dangerOf = (airSeconds: number, warningSeconds: number): number =>
  Math.min(1, Math.max(0, 1 - airSeconds / warningSeconds));

/** Schläge seit der Warnschwelle. Bei jeder ganzen Zahl schlägt es, das erste Mal bei 0. */
export function beatsAt(airSeconds: number, warningSeconds: number): number {
  const danger = dangerOf(airSeconds, warningSeconds);
  return warningSeconds * (CALM * danger + ((PANIC - CALM) / 2) * danger ** 2);
}

/** Wie stark man den letzten Schlag noch sieht, von 1 bis fast 0. Ohne Gefahr immer 0. */
export function pulseAt(airSeconds: number, warningSeconds: number): number {
  const beats = beatsAt(airSeconds, warningSeconds);
  return beats === 0 ? 0 : Math.exp(-FADE * (beats % 1));
}
