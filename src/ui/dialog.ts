import type { DialogChoiceId, DialogId, DialogNodeId, GameHandle } from "../contracts";
import type { LocateWorld } from "../contracts/modules";
import texts from "../../content/texte/oberflaeche.json";
import { button, el, onTap, pixelArt } from "./dom";
import { figureOnScreen } from "./place";
import { drawPortrait } from "./portraits";
import { dialogView, ownPlayer, type DialogView } from "./views";

/**
 * So lange nach jedem neuen Text zählt noch keine Antwort. Wer das Schachbrett zweimal antippt,
 * hätte sonst schon gezogen, und das lässt sich nicht zurücknehmen.
 */
const SETTLE_MS = 350;

/** Tasten, die weiterblättern oder die markierte Antwort nehmen. */
const CONFIRM = new Set(["KeyE", "Space", "Enter", "NumpadEnter"]);
const PREVIOUS = new Set(["ArrowLeft", "ArrowUp", "KeyA", "KeyW"]);
const NEXT = new Set(["ArrowRight", "ArrowDown", "KeyD", "KeyS"]);
/** Tasten für Figur und Tasche, die im Gespräch nichts tun. Esc ist nicht dabei: Es öffnet die Pause. */
const RESTING = new Set(["KeyJ", "KeyK", "KeyI", "KeyC", "KeyQ"]);
const ANSWER = /^(?:Digit|Numpad)([1-9])$/;
/** Gehört die Taste dem Gespräch? Alles andere geht weiter wie sonst. */
export const belongsToTalk = (code: string) => ANSWER.test(code) || [CONFIRM, PREVIOUS, NEXT, RESTING].some((keys) => keys.has(code));

export interface Dialog {
  readonly node: HTMLElement;
  /** Zeigt, was im Zustand steht. Einmal pro Bild. */
  update(): void;
  /** Liefert, ob das Gespräch die Taste genommen hat. */
  handleKey(event: KeyboardEvent): boolean;
}

/** Gespräch am unteren Rand, oder oben, wenn es sonst auf der Figur läge. Ohne Auswahl blättert ein Tipp irgendwohin weiter, mit Auswahl zählen nur die Antworten. */
export function createDialog(
  game: GameHandle,
  onToggle: (isOpen: boolean) => void,
  /** Jede Stelle, die jemand gesehen hat, und jede Antwort, die gegolten hat. Zum Nachlesen. */
  onHeard: (dialog: DialogId, node: DialogNodeId, choice?: DialogChoiceId) => void,
  locate?: LocateWorld,
): Dialog {
  const box = el("div", "dialog-box framed");
  box.setAttribute("aria-live", "polite");
  const node = el("div", "dialog hidden", box);
  let shown: DialogView | null = null;
  let answers: readonly HTMLButtonElement[] = [];
  let shownSince = 0;
  /** Gilt erst, wenn das Gespräch daraufhin weitergeht. Von zwei zugleich gedrückten zählt die erste. */
  let answered: DialogChoiceId | null = null;

  const isSettled = () => performance.now() - shownSince >= SETTLE_MS;

  const advance = () => {
    if (!shown || shown.choices.length > 0 || !isSettled()) return;
    const { dialog, node: at } = shown.running;
    game.dispatch({ type: "advanceDialog", dialog, node: at });
  };
  const choose = (choice: DialogChoiceId) => {
    if (!shown || !isSettled()) return;
    const { dialog, node: at } = shown.running;
    game.dispatch({ type: "chooseInDialog", dialog, node: at, choice });
    answered ??= choice;
  };
  onTap(node, advance);

  const render = ({ speaker, voice, mood, lines, choices }: DialogView) => {
    answers = choices.map(({ id, text }, index) => {
      const answer = button("choice", text, el("kbd", "", String(index + 1)), text);
      onTap(answer, () => choose(id));
      return answer;
    });
    const portrait = voice === null ? null : drawPortrait(voice, mood);
    box.classList.toggle("in-person", portrait !== null);
    box.replaceChildren(
      ...(portrait ? [el("div", "portrait", pixelArt(portrait, 1))] : []),
      el(
        "div",
        "said",
        ...(speaker === null ? [] : [el("strong", "speaker", speaker)]),
        ...lines.map((line, index) => {
          const paragraph = el("p", "", line);
          paragraph.style.animationDelay = `${index * 0.18}s`;
          return paragraph;
        }),
        answers.length > 0
          ? el("div", "choices", ...answers)
          : el("div", "next", el("kbd", "", texts.dialog.nextKey), texts.dialog.next),
      ),
    );
    box.scrollTop = 0;
  };

  /** In Höhlen steht die Figur weit unten im Bild. Verdeckt der Kasten sie dort, kommt er nach oben. */
  const giveWay = () => {
    const { height } = game.content.tuning.player;
    const { y, tile } = figureOnScreen(locate, ownPlayer(game), height);
    const { top, bottom } = box.getBoundingClientRect();
    const half = (height / 2) * tile;
    if (y + half <= top || y - half >= bottom) return;
    const isAbove = y > window.innerHeight / 2;
    node.classList.toggle("on-top", isAbove);
    node.parentElement?.classList.toggle("dialog-on-top", isAbove);
  };

  return {
    node,
    update() {
      const view = dialogView(game);
      if (!view && !shown) return;
      if (view && shown && isSameText(view, shown)) return;
      const wasOpen = shown !== null;
      if (shown && answered !== null) onHeard(shown.running.dialog, shown.running.node, answered);
      answered = null;
      shown = view;
      shownSince = performance.now();
      node.classList.toggle("hidden", !view);
      if (view) {
        render(view);
        giveWay();
        onHeard(view.running.dialog, view.running.node);
      } else {
        box.replaceChildren();
        node.classList.remove("on-top");
        node.parentElement?.classList.remove("dialog-on-top");
      }
      if (wasOpen !== (view !== null)) onToggle(view !== null);
    },
    handleKey({ code, repeat }) {
      if (!shown || !belongsToTalk(code)) return false;
      const marked = answers.findIndex((answer) => answer === document.activeElement);
      const digit = ANSWER.exec(code)?.[1];
      if (digit !== undefined) {
        const choice = shown.choices[Number(digit) - 1];
        if (choice && !repeat) choose(choice.id);
      } else if (CONFIRM.has(code)) {
        if (repeat) return true;
        const choice = shown.choices[marked];
        if (choice) choose(choice.id);
        else if (answers.length > 0) answers[0]?.focus();
        else advance();
      } else if (PREVIOUS.has(code)) {
        answers.at(marked < 0 ? -1 : marked - 1)?.focus();
      } else if (NEXT.has(code)) answers[(marked + 1) % answers.length]?.focus();
      return true;
    },
  };
}

const isSameText = (a: DialogView, b: DialogView) =>
  a.running.dialog === b.running.dialog &&
  a.running.node === b.running.node &&
  a.choices.length === b.choices.length &&
  a.choices.every(({ id }, index) => id === b.choices[index]?.id);
