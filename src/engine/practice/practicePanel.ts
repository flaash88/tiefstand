import type { GameSession } from "../../core/soloSession";
import { createBoutLog, HEARD, type BoutResult } from "./boutLog";
import { ROOM, type Practice } from "./practiceRoom";

const STYLE = `
.practice { position: absolute; left: 50%; top: var(--top, 12px); transform: translateX(-50%); width: 600px; box-sizing: border-box; padding: 7px 10px;
  color: #f3ead4; background: rgb(14 22 30 / 82%); border: 2px solid #8a6a3c; font-size: 13px; line-height: 1.3; z-index: 5; }
.practice ol { display: grid; grid-template-columns: repeat(3, auto); gap: 1px 6px; margin: 0 0 5px; padding: 0; list-style: none; }
#ui .practice button { display: flex; gap: 7px; width: 100%; white-space: nowrap; min-height: 0; padding: 3px 6px; border: 0; color: #cdd3cc; background: none; box-shadow: none;
  font: inherit; text-align: left; pointer-events: auto; }
#ui .practice button.now { color: #fff6df; background: #4a3218; }
.practice button b { color: #ffb347; }
.practice .keys { display: flex; flex-wrap: wrap; gap: 3px 18px; margin: 0; padding: 0 6px; color: #b9c4c4; }
.practice .keys b { color: #f3ead4; }
.practice .result { margin: 6px 0 0; padding: 6px 6px 2px; border-top: 1px solid #4a4436; }
.practice .result strong { display: block; color: #ffb347; font-size: 16px; }
.practice .result p { margin: 2px 0 0; }
.practice .result:empty { display: none; }
`;

function make<K extends keyof HTMLElementTagNameMap>(tag: K, text = "", ...children: Node[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.textContent = text;
  node.append(...children);
  return node;
}

const number = (value: number) => value.toLocaleString("de", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** So steht es am Ende eines Kampfs da, eine Zeile je Eintrag. */
export function resultLines({ isWon, seconds, before, hits, damage, rescued, used }: BoutResult, nameOf: (id: string) => string): readonly string[] {
  const { texts } = ROOM;
  const time = `${number(seconds)} ${texts.seconds}`;
  const items = used.map(({ item, count, heavy }) => `${nameOf(item)} ${count}×${heavy > 0 ? ` (${heavy} ${texts.heavy})` : ""}`);
  return [
    `${isWon ? texts.won : texts.lost}, ${time}${before === null ? "" : `, ${texts.before} ${number(before)} ${texts.seconds}`}`,
    `${texts.hits}: ${hits}${damage > 0 ? ` (−${damage})` : ""}${rescued > 0 ? `, ${texts.rescued}: ${rescued}` : ""}`,
    `${texts.used}: ${items.join(", ") || texts.nothing}`,
  ];
}

/** Kleine Tafel: die sechs Lagen, ihre Tasten und am Ende das Ergebnis. */
export function showPracticePanel(parent: HTMLElement, session: GameSession, practice: Practice): void {
  const log = createBoutLog();
  for (const name of HEARD) session.events.on(name, (payload) => log.hear(name, payload, session.state.tick));
  // Wer ohnmächtig war, beginnt dieselbe Lage noch einmal.
  session.events.on("playerWokeUp", practice.restart);

  const buttons = ROOM.bouts.map(({ name }, i) => {
    const button = make("button", "", make("b", String(i + 1)), make("span", name));
    button.type = "button";
    button.addEventListener("click", () => {
      practice.choose(i);
      // Sonst löst die Leertaste ihn später noch einmal aus.
      button.blur();
    });
    return button;
  });
  const result = make("div");
  result.className = "result";
  result.setAttribute("role", "status");
  const keys = make("p");
  keys.className = "keys";
  keys.append(...ROOM.texts.keys.map(([key, meaning]) => make("span", "", make("b", key), document.createTextNode(` ${meaning}`))));
  const panel = make("section", "", make("ol", "", ...buttons.map((button) => make("li", "", button))), keys, result);
  panel.className = "practice";
  panel.setAttribute("aria-label", ROOM.texts.title);
  parent.append(make("style", STYLE), panel);

  const nameOf = (id: string) => session.content.texts.items[id]?.name ?? id;
  let round = 0;
  let shown: BoutResult | null = null;
  const update = () => {
    requestAnimationFrame(update);
    if (round !== practice.round) {
      round = practice.round;
      log.begin(practice.bout.id, practice.bout.actors.length);
      buttons.forEach((button, i) => button.classList.toggle("now", ROOM.bouts[i] === practice.bout));
    }
    // Das Ergebnis bleibt stehen, bis der nächste Kampf entschieden ist.
    if (!log.result || shown === log.result) return;
    shown = log.result;
    const [head = "", ...rest] = resultLines(shown, nameOf);
    result.replaceChildren(make("strong", head), ...rest.map((line) => make("p", line)));
  };
  update();
}
