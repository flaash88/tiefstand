import type { GameHandle, PlayerState, SluiceObject } from "../contracts";
import { drawGlyph, drawItem } from "../art/icons";
import texts from "../../content/texte/oberflaeche.json";
import { hasChalk, type Chalk } from "./chalk";
import { button, dropFocus, el, keepConfirmKeys, onTap, pixelArt, replay, setText } from "./dom";
import type { Hud } from "./hud";
import { isBeside, itemDef, itemName, loweringChanges, metersText, sluiceView, type LoweringChange, type SluicePartView, type SluiceView } from "./views";

/** So lange nach jedem neuen Inhalt zählt noch kein Druck. Zweimal schnell E soll nicht mehr tun, als man gelesen hat. */
const SETTLE_MS = 350;

export interface SluiceWindow {
  readonly node: HTMLElement;
  close(): void;
  isOpen(): boolean;
  /** Zeigt, was im Zustand steht, und schließt, wenn die Figur weggeht. Einmal pro Bild. */
  update(player: PlayerState): void;
  /** Liefert, ob das Fenster die Taste genommen hat. */
  handleKey(event: KeyboardEvent): boolean;
  destroy(): void;
}

/**
 * Fenster an der Schleuse: was fehlt, reparieren, öffnen. Es hält das Spiel nicht an und lässt die Figur steuern,
 * weil die Schleuse unter Wasser stehen kann und die Luft weiterläuft.
 */
export function createSluice(game: GameHandle, hud: Pick<Hud, "previewLevel">, chalk: Chalk, note: (text: string) => void, onToggle: (isOpen: boolean) => void): SluiceWindow {
  const { content, localPlayer } = game;
  let shown: SluiceObject | null = null;
  /** Unumkehrbares fragt nach. */
  let isAsking = false;
  let seen = "";
  let shownSince = 0;
  /** Was die Tasten auslösen, zum Beispiel E oder 2. */
  let shortcuts = new Map<string, HTMLButtonElement>();

  const closeButton = button("square", texts.bag.close, pixelArt(drawGlyph("close"), 2));
  onTap(closeButton, close);
  const page = el("div", "page");
  const [chalkText, chalkSwitch, chalkDoes] = [el("p"), button("link", texts.chalk.name, el("kbd", "", texts.chalk.key)), el("span")];
  chalkSwitch.append(chalkDoes);
  onTap(chalkSwitch, chalk.toggle);
  const chalkRow = el("div", "chalk-row", chalkText, chalkSwitch);
  const node = el("section", "side sluice framed hidden", el("header", "", el("strong", "title", texts.sluice.title), closeButton), page, chalkRow);
  node.setAttribute("aria-label", texts.sluice.title);
  keepConfirmKeys(node);

  const isSettled = () => performance.now() - shownSince >= SETTLE_MS;

  function close(): void {
    if (!shown) return;
    shown = null;
    isAsking = false;
    node.classList.add("hidden");
    hud.previewLevel(null);
    dropFocus();
    onToggle(false);
  }

  const updateChalk = (sluice: SluiceObject) => {
    chalkRow.classList.toggle("hidden", !hasChalk(sluice, chalk.drawn(), isAsking));
    const does = chalk.isWiped() ? texts.chalk.draw : texts.chalk.wipe;
    setText(chalkText, chalk.isWiped() ? texts.chalk.wiped : texts.chalk.found);
    if (chalkDoes.textContent === does) return;
    chalkDoes.textContent = does;
    chalkSwitch.setAttribute("aria-label", `${texts.chalk.name}: ${does}`);
  };

  function ask(next: boolean): void {
    isAsking = next;
  }

  /** `code` ist die Taste, die denselben Knopf drückt. */
  const choice = (code: string, key: string, label: string, act: () => void, className = "") => {
    const answer = button(`choice ${className}`.trim(), label, el("kbd", "", key), label);
    onTap(answer, () => isSettled() && act());
    shortcuts.set(code, answer);
    return answer;
  };

  const found: Readonly<Record<string, string>> = texts.sluice.found;
  const part = ({ item, need, have, madeAt }: SluicePartView) => {
    const about = el("div", "about", el("strong", "", itemName(content, item)));
    const origin = madeAt === null ? found[item] : madeAt === "harbor" ? texts.sluice.madeInHarbor : texts.sluice.madeAnywhere;
    if (have < need && origin) about.append(el("p", "hint", origin));
    return el(
      "li",
      have < need ? "short" : "",
      pixelArt(drawItem(itemDef(content, item)), 3),
      about,
      el("span", "amount", `${have}/${need}`),
    );
  };

  const afterwards: Readonly<Record<string, string>> = texts.sluice.after;
  /** Was das Absenken nimmt und was es bringt. Rot ist nur, was danach fehlen würde. */
  const changed = ({ item, tool }: LoweringChange) => {
    const isShort = tool !== null && tool.have < tool.need;
    const about = el("div", "about", el("strong", "", itemName(content, item)), el("p", "hint", afterwards[item] ?? ""));
    // Nur von diesem Material ist die Rede. Was das Werkzeug sonst noch braucht, verschwindet mit dem Meer nicht.
    if (tool) {
      const sentence = isShort ? texts.sluice.neededFor : texts.sluice.enoughFor;
      about.append(el("p", "hint", sentence.replace("{tool}", itemName(content, tool.item))));
    }
    return el(
      "li",
      isShort ? "short" : "",
      pixelArt(drawItem(itemDef(content, item)), 3),
      about,
      tool ? el("span", "amount", `${tool.have}/${tool.need}`) : "",
    );
  };

  const contents = (sluice: SluiceObject, view: SluiceView, changes: readonly LoweringChange[]): HTMLElement[] => {
    const agree = (consent: boolean) => game.dispatch({ type: "setSluiceConsent", sluice: sluice.id, consent });
    const main = (label: string, act: () => void) => choice("KeyE", texts.sluice.key, label, act, "main");
    if (view.status === "broken") {
      const repair = main(texts.sluice.repair, () => game.dispatch({ type: "repairSluice", sluice: sluice.id }));
      repair.disabled = !view.canRepair;
      return [el("p", "", texts.sluice.broken), el("ul", "", ...view.cost.map(part)), el("div", "choices", repair)];
    }
    if (view.status === "waiting") {
      return [
        el("p", "", texts.sluice.waiting),
        el("p", "amount", `${view.agreed}/${view.needed} ${texts.sluice.agreed}`),
        el("div", "choices", main(texts.sluice.letGo, () => agree(false))),
      ];
    }
    if (!isAsking) {
      return [el("p", "", texts.sluice.repaired), fall(view), el("div", "choices", main(texts.sluice.open, () => ask(true)))];
    }
    return [
      el("p", "warning", texts.sluice.confirmTitle),
      el("p", "", texts.sluice.confirm),
      fall(view),
      el("ul", "", ...changes.map(changed)),
      el(
        "div",
        "choices",
        choice("Digit1", "1", texts.sluice.notYet, () => ask(false)),
        choice("Digit2", "2", texts.sluice.lower, () => agree(true), "main"),
      ),
    ];
  };

  const stopListening = [
    game.events.on("objectUsed", ({ player, object: id }) => {
      if (player !== localPlayer || shown?.id === id) return;
      const sluice = content.map.objects.find((object) => object.id === id);
      if (sluice?.kind !== "sluice") return;
      if (sluiceView(game, sluice).status === "opened") {
        note(texts.sluice.opened);
        return;
      }
      shown = sluice;
      seen = "";
      node.classList.remove("hidden", "made");
      onToggle(true);
    }),
    // Der Blick gehört jetzt dem Meer.
    game.events.on("sluiceOpened", close),
    game.events.on("sluiceRepaired", ({ sluice }) => {
      if (shown?.id === sluice) replay(node, "made");
    }),
  ];

  return {
    node,
    close,
    isOpen: () => shown !== null,
    update(player) {
      if (!shown) return;
      if (!isBeside(player, shown, content.tuning.player)) {
        close();
        return;
      }
      const view = sluiceView(game, shown);
      if (view.status !== "repaired") isAsking = false;
      updateChalk(shown);
      // Das Fenster hält niemanden auf: Wer daneben noch eine Alge holt, soll es hier sehen.
      const changes = isAsking ? loweringChanges(game, shown) : [];
      const now = JSON.stringify([shown.id, view, isAsking, changes]);
      if (now === seen) return;
      seen = now;
      shownSince = performance.now();
      shortcuts = new Map();
      page.replaceChildren(...contents(shown, view, changes));
      hud.previewLevel(view.status === "broken" ? null : shown.lowersToY);
    },
    handleKey({ code, repeat }) {
      if (!shown) return false;
      if (code === "Escape" && isAsking) {
        ask(false);
        return true;
      }
      if (code === "KeyX" && !chalkRow.classList.contains("hidden")) {
        if (!repeat) chalk.toggle();
        return true;
      }
      const target = shortcuts.get(code.replace("Numpad", "Digit"));
      if (target && !target.disabled && !repeat) target.click();
      // E benutzt hier nichts anderes, auch wenn es gerade nichts zu drücken gibt.
      return target !== undefined || code === "KeyE";
    },
    destroy() {
      for (const stop of stopListening) stop();
    },
  };
}

const fall = ({ meters }: SluiceView) =>
  el("div", "fall", el("span", "", texts.sluice.level), el("b", "", metersText(meters.from)), "→", el("em", "", metersText(meters.to)));
