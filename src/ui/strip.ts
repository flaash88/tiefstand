/** Mehr Reihen Material stehen nie oben rechts. Darunter spricht der Funk. */
export const ROWS = 2;

/** Zuletzt Verändertes zuerst. Was sich nicht verändert hat, behält seine Reihenfolge. */
export const latestFirst = <Id>(order: readonly Id[], isChanged: (id: Id) => boolean): readonly Id[] => [
  ...order.filter(isChanged),
  ...order.filter((id) => !isChanged(id)),
];

/**
 * Wie viele der Schilder in die erlaubten Reihen passen. `topOf` misst, wie hoch das letzte Schild liegt, wenn so viele
 * dastehen. Passt nicht alles, steht dahinter noch das Zeichen für den Rest und braucht selbst Platz.
 */
export function howManyFit(tops: readonly number[], topWithRest: (shown: number) => number): number {
  const rows = [...new Set(tops)];
  const lowest = rows[ROWS - 1];
  if (rows.length <= ROWS || lowest === undefined) return tops.length;
  let shown = tops.filter((top) => top <= lowest).length;
  while (shown > 0 && topWithRest(shown) > lowest) shown--;
  return shown;
}
