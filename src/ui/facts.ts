/** Was ein Ding kann, in Worten und Balken, und wie es sich zu dem verhält, was man trägt. Ohne Browser, damit es sich testen lässt. */
import type { AttackDef, GameContent, ItemId, ItemValue, ItemValueKind, PieceBonus, PieceState, PlayerState } from "../contracts";
import texts from "../../content/texte/oberflaeche.json";
import { bestPiece } from "../core/inventory";
import { bonusOf } from "../core/pieces";
import { valuesOf } from "../core/values";
import { itemDef, itemName } from "./views";

export interface Fact {
  readonly kind: ItemValueKind | keyof PieceBonus;
  readonly label: string;
  readonly text: string;
  /** Wie voll der Balken ist, 0 bis 1. */
  readonly part: number;
  /** Wo der Strich für das Getragene steht. */
  readonly worn: number | null;
  /** „▲ 10“, beim Tempo ein Wort. */
  readonly difference: { readonly text: string; readonly isBetter: boolean } | null;
}

export interface Facts {
  readonly rows: readonly Fact[];
  /** Womit verglichen wird, etwa „gegen Bootshaken“. */
  readonly against: string;
  /** Was keine Zahl hat, etwa „Bricht Krusten, wirft um“. */
  readonly traits: string;
}

/** Bei so viel ist der Balken voll. Nur fürs Auge, damit sich Dinge derselben Art gut vergleichen lassen. */
const FULL: Readonly<Record<ItemValueKind, number>> = {
  damage: 40, heavyDamage: 40, pace: 2.6, reach: 12, miningPower: 3, airSeconds: 120, heals: 100, damageFactor: 2,
  boostSeconds: 600, charges: 4, holdSeconds: 10, ropeLength: 12, light: 12,
  protection: 20, climbFactor: 2, swimFactor: 2, stealth: 100, stormSightTiles: 6, hazardAirSeconds: 4,
};

const SHARES: ReadonlySet<ItemValueKind> = new Set(["protection", "stealth"]);
const TIMES: ReadonlySet<ItemValueKind> = new Set(["airSeconds", "boostSeconds", "holdSeconds", "hazardAirSeconds"]);
const FACTORS: ReadonlySet<ItemValueKind> = new Set(["damageFactor", "climbFactor", "swimFactor"]);
const NUMBERS = new Intl.NumberFormat("de-AT", { maximumFractionDigits: 1 });
const TWO = new Intl.NumberFormat("de-AT", { maximumFractionDigits: 2 });
const { labels, units, traits: words } = texts.facts;

/** Tempo steht als Zeit je Schlag da, das versteht man sofort. */
function textOf(kind: ItemValueKind, value: number): string {
  if (kind === "pace") return units.seconds.replace("{count}", NUMBERS.format(1 / value));
  if (kind === "boostSeconds" && value >= 60) return units.minutes.replace("{count}", NUMBERS.format(value / 60));
  if (TIMES.has(kind)) return units.seconds.replace("{count}", NUMBERS.format(value));
  if (kind === "reach" || kind === "ropeLength" || kind === "light" || kind === "stormSightTiles") return (value === 1 ? units.tile : units.tiles).replace("{count}", NUMBERS.format(value));
  if (SHARES.has(kind)) return units.percent.replace("{count}", NUMBERS.format(value));
  return FACTORS.has(kind) ? `×${TWO.format(value)}` : NUMBERS.format(value);
}

/** Bei Tempo sagt ein Wort mehr als eine Zahl. */
function differenceOf({ kind, difference }: ItemValue): Fact["difference"] {
  if (difference === null || difference === 0) return null;
  const isBetter = difference > 0;
  if (kind === "pace") return { text: texts.facts[isBetter ? "faster" : "slower"], isBetter };
  const size = Math.abs(difference);
  // „1 Feld“ neben „2 Felder“ wäre doppelt. Nur bei Zeiten und Anteilen steht die Einheit noch einmal dabei.
  return { text: `${isBetter ? "▲" : "▼"} ${TIMES.has(kind) || SHARES.has(kind) ? textOf(kind, size) : (FACTORS.has(kind) ? TWO : NUMBERS).format(size)}`, isBetter };
}

/** Werkzeug für mehr Luft zeigt den ganzen Vorrat, denn danach taucht man. */
function withBase(content: GameContent, id: ItemId, value: ItemValue, isWorn: boolean): ItemValue {
  if (value.kind !== "airSeconds" || itemDef(content, id).kind !== "tool") return value;
  const { baseSeconds } = content.tuning.air;
  const worn = isWorn ? null : baseSeconds + (value.worn ?? 0);
  return { ...value, value: baseSeconds + value.value, worn, difference: worn === null ? null : baseSeconds + value.value - worn };
}

function flagsOf(attack: AttackDef): readonly (keyof typeof words)[] {
  if (attack.kind === "shot") return [...(attack.leashSeconds ? ["leash" as const] : []), ...(attack.close ? ["close" as const] : [])];
  return [
    ...(attack.pulls ? ["pulls" as const] : []),
    ...(attack.breaksCrust ? ["breaksCrust" as const] : []),
    ...(attack.knocksDown ? ["knocksDown" as const] : []),
    ...(attack.around ? ["around" as const] : []),
    ...(attack.wide ? ["wide" as const] : []),
    ...(attack.counters ? ["counters" as const] : []),
  ];
}

export function traitsOf(content: GameContent, id: ItemId): string {
  const def = itemDef(content, id);
  if (def.kind !== "weapon") return "";
  const all = [...new Set([...flagsOf(def.light), ...flagsOf(def.heavy)])].map((flag) => words[flag]).join(", ");
  return all.charAt(0).toUpperCase() + all.slice(1);
}

/** Was ein Stück mehr kann und sonst nirgends als Wert steht. */
function extrasOf(content: GameContent, id: ItemId, piece: PieceState | undefined, before: PieceState | undefined): readonly Fact[] {
  const now = bonusOf(content, id, piece);
  const then = bonusOf(content, id, before);
  return (["heavySoonerSeconds", "shotSpeedFactor", "miningSpeedFactor"] as const).flatMap((kind) => {
    const plain = kind === "heavySoonerSeconds" ? 0 : 1;
    const value = now?.[kind] ?? plain;
    if (value === plain) return [];
    const isBetter = value > (then?.[kind] ?? plain);
    const text = kind === "heavySoonerSeconds" ? texts.facts.sooner.replace("{count}", TWO.format(value)) : `×${TWO.format(value)}`;
    return [{ kind, label: labels[kind], text, part: Math.min(1, kind === "heavySoonerSeconds" ? value / 0.5 : value / 2), worn: null, difference: isBetter && before ? { text: "▲", isBetter } : null }];
  });
}

/** Ohne `piece` ist es das beste Stück, das man davon hat. Mit `before` steht daneben, was sich gegenüber diesem ändert. */
export function factsOf(content: GameContent, player: PlayerState, id: ItemId, piece?: PieceState, before?: PieceState): Facts {
  const { values: plainValues, against, isWorn } = valuesOf(content, player, id, piece);
  const earlier = before && new Map(valuesOf(content, player, id, before).values.map(({ kind, value }) => [kind, value]));
  const values = earlier
    ? plainValues.map((entry): ItemValue => {
        const worn = earlier.get(entry.kind) ?? null;
        return { ...entry, worn, difference: worn === null ? null : Math.round((entry.value - worn) * 100) / 100 };
      })
    : plainValues;
  // „Schutz 0 %“ sagt nichts, außer es ist weniger als das Getragene.
  const rows = values.filter(({ kind, value, difference }) => kind !== "protection" || value !== 0 || Boolean(difference)).map((plain): Fact => {
    const value = withBase(content, id, plain, isWorn);
    const partOf = (amount: number) => Math.min(1, Math.max(0, amount / FULL[value.kind]));
    return {
      kind: value.kind,
      label: labels[value.kind],
      text: textOf(value.kind, value.value),
      part: partOf(value.value),
      worn: value.worn === null ? null : partOf(value.worn),
      difference: differenceOf(value),
    };
  });
  const extras = extrasOf(content, id, piece ?? bestPiece(player.inventory, id), before);
  if (before) return { rows: [...rows, ...extras], against: texts.facts.againstNow, traits: "" };
  return { rows: [...rows, ...extras], against: against === null ? "" : texts.facts.against.replace("{item}", itemName(content, against)), traits: traitsOf(content, id) };
}

export interface Hardness {
  /** Stoffe, die dieses Werkzeug aus dem Fels holt. */
  readonly manages: readonly ItemId[];
  readonly tooHard: readonly ItemId[];
}

/** Was ein Werkzeug schafft. Bauteile zählen nicht, die nimmt man auch mit der Hand wieder mit. */
export function hardnessOf({ items, tiles }: GameContent, miningPower: number): Hardness {
  const materials = new Set(items.filter(({ kind }) => kind === "material").map(({ id }) => id));
  const needs = new Map<ItemId, number>();
  for (const { mining } of tiles) {
    for (const { item } of mining?.drops ?? []) if (materials.has(item)) needs.set(item, Math.min(needs.get(item) ?? Infinity, mining?.power ?? 0));
  }
  const all = [...needs];
  return { manages: all.filter(([, power]) => power <= miningPower).map(([item]) => item), tooHard: all.filter(([, power]) => power > miningPower).map(([item]) => item) };
}

/** Was ein Stück jetzt mehr kann als vorher: „Schaden ▲ 3“, „Reichweite ▲ 1“. Es darf auch in einer Truhe liegen. */
export function gainsOf(content: GameContent, player: PlayerState, item: string, after: PieceState, before: PieceState): readonly string[] {
  const { rows } = factsOf(content, player, item, after, before);
  const light = rows.find(({ kind }) => kind === "damage")?.difference?.text;
  // Trifft beides gleich viel härter, genügt es einmal.
  return rows.flatMap(({ kind, label, text, difference }) => (difference && !(kind === "heavyDamage" && difference.text === light) ? [`${label} ${difference.text === "▲" ? text : difference.text}`] : []));
}
