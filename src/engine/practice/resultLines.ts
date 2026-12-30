import type { BoutResult } from "./boutLog";
import { ROOM } from "./practiceRoom";

const number = (value: number) => value.toLocaleString("de", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** So steht es am Ende eines Kampfs da, eine Zeile je Eintrag. */
export function resultLines(result: BoutResult, nameOf: (id: string) => string): readonly string[] {
  const { texts } = ROOM;
  const { isWon, seconds, before, landed, missed, crustedDamage, bareDamage, hits, damage, rescued, used } = result;
  const time = `${number(seconds)} ${texts.seconds}`;
  const items = used.map(({ item, count, heavy }) => `${nameOf(item)} ${count}×${heavy > 0 ? ` (${heavy} ${texts.heavy})` : ""}`);
  return [
    `${isWon ? texts.won : texts.lost}, ${time}${before === null ? "" : `, ${texts.before} ${number(before)} ${texts.seconds}`}`,
    `${texts.landed}: ${landed}, ${texts.missed}: ${missed}`,
    `${texts.crustedDamage}: ${crustedDamage}, ${texts.bareDamage}: ${bareDamage}`,
    `${texts.hits}: ${hits}${damage > 0 ? ` (−${damage})` : ""}${rescued > 0 ? `, ${texts.rescued}: ${rescued}` : ""}`,
    `${texts.used}: ${items.join(", ") || texts.nothing}`,
  ];
}

/** Beim Neubeginn bleibt das letzte Ergebnis zum Vergleichen stehen, beim Wechsel der Lage verschwindet es sofort. */
export function resultToShow(shown: BoutResult | null, latest: BoutResult | null, bout: string): BoutResult | null {
  const result = latest ?? shown;
  return result?.bout === bout ? result : null;
}
