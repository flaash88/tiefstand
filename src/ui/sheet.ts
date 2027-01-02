import type { GameContent, ItemId, PieceState, PixelImage } from "../contracts";
import { drawItem } from "../art/icons";
import texts from "../../content/texte/oberflaeche.json";
import { button, el, onTap, setText, setVar, sizedArt } from "./dom";
import type { Facts } from "./facts";
import type { Guide } from "./guide";
import { drawSign } from "./signs";
import { itemDef, itemName } from "./views";

/** Bausteine für die rechte Seite von Tasche und Craften. */

const DULL = [203, 178, 135] as const;

/** Überschrift eines Teils, rechts daneben etwas Kleines. */
export const partTitle = (title: string, ...rest: readonly (Node | string)[]) => el("h2", "part", el("span", "", title), ...rest);

/** Baut nur neu, wenn sich etwas geändert hat. Sonst verschwände der Knopf unter der drückenden Maus. */
export function fill(node: HTMLElement, wanted: unknown, build: () => readonly HTMLElement[]): void {
  const key = JSON.stringify(wanted);
  if (node.dataset.shown === key) return;
  node.dataset.shown = key;
  const children = build();
  node.replaceChildren(...children);
  node.classList.toggle("hidden", children.length === 0);
}

/** Balken, Zahl und Unterschied, mit Pfeil oder als Wort. Der Strich im Balken ist das Getragene. */
export function factNodes({ rows, against, traits }: Facts): readonly HTMLElement[] {
  return [
    ...(against ? [partTitle(texts.facts.title, el("em", "", against))] : []),
    ...rows.map(({ label, text, part, worn, difference }) => {
      const bar = el("div", "bar", el("i"));
      setVar(bar, "--full", `${Math.round(part * 100)}%`);
      if (worn !== null) {
        const stroke = el("u");
        stroke.style.left = `${Math.round(worn * 100)}%`;
        bar.append(stroke);
      }
      const change = el("small", difference ? (difference.isBetter ? "up" : "down") : "", difference?.text ?? "");
      return el("div", "value", el("span", "", label), bar, el("b", "", text), change);
    }),
    ...(traits ? [el("div", "special", sizedArt(drawSign("weapon", DULL), "sign"), el("span", "", traits))] : []),
  ];
}

export const itemArt = (content: GameContent, id: ItemId, className = "picture", piece?: PieceState) => sizedArt(drawItem(itemDef(content, id), piece), className);

/** Klein, mit Bild und einem Wort. Mit `open` ein Knopf. */
export function piece(image: PixelImage, text: string, open?: () => void): HTMLElement {
  const parts = [sizedArt(image, "picture"), el("span", "", text)];
  if (!open) return el("div", "piece", ...parts);
  const node = button("piece", text, ...parts);
  onTap(node, open);
  return node;
}

/** „Es fehlt: 1 Treibholz, 2 Segeltuch“ */
export const lackText = (content: GameContent, missing: readonly { readonly item: ItemId; readonly need: number; readonly have: number }[]) =>
  texts.desk.lacking.replace("{list}", missing.map(({ item, need, have }) => `${need - have} ${itemName(content, item)}`).join(", "));

/** Der kleine Knopf „K“ neben einem Fundort. */
export function markButton(content: GameContent, guide: Guide, item: ItemId): HTMLButtonElement {
  const node = button("mark keyed", texts.where.mark.replace("{item}", itemName(content, item)), el("kbd", "", texts.desk.keys.mark));
  onTap(node, () => guide.toggle(item));
  return node;
}

/** Zeilen mit einem Fundort. Wie weit es ist, ändert sich mit jedem Schritt. */
export function createSpots(guide: Guide, read: (item: ItemId) => string = guide.where) {
  let spots: readonly { readonly item: ItemId; readonly line: HTMLElement; readonly mark: HTMLElement | null }[] = [];
  return {
    clear: () => void (spots = []),
    add: (item: ItemId, line: HTMLElement, mark: HTMLElement | null) => void (spots = [...spots, { item, line, mark }]),
    refresh() {
      for (const { item, line, mark } of spots) {
        setText(line, read(item));
        mark?.setAttribute("aria-pressed", String(guide.isMarked(item)));
      }
    },
  };
}

/** Lässt weg, was nur nett wäre, wenn die Seite sonst rollen müsste. Das Unwichtigste steht vorn. */
export function trim(box: HTMLElement, spare: readonly HTMLElement[]): void {
  for (const node of spare) node.classList.remove("spared");
  if (!box.checkVisibility()) return;
  for (const node of spare) if (box.scrollHeight > box.clientHeight + 1) node.classList.add("spared");
}
