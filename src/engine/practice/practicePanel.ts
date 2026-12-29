import type { GameSession } from "../../core/soloSession";
import type { Practice } from "./practiceRoom";
import { ROOM } from "./practiceRoom";

const STYLE = `
.practice { position: absolute; left: 50%; bottom: 10px; transform: translateX(-50%); width: min(1080px, calc(100% - 32px)); box-sizing: border-box;
  padding: 7px 14px 8px; color: #f3ead4; background: rgb(14 22 30 / 86%); border: 1px solid #8a6a3c; font: 14px/1.35 system-ui, sans-serif;
  pointer-events: none; z-index: 5; }
/* Die Ziffern wählen hier Waffen. */
.hotbar { display: none; }
.practice dl { display: grid; grid-template-columns: 90px 1fr 110px 1.25fr 60px 1fr; gap: 1px 12px; margin: 0; }
.practice dl + dl { margin-top: 5px; padding-top: 5px; border-top: 1px solid #4a4436; }
.practice dt { color: #b9c4c4; }
.practice dd { margin: 0; white-space: nowrap; }
.practice .bar { display: inline-block; width: 110px; height: 7px; margin-left: 10px; background: #2b2a26; }
.practice .bar i { display: block; height: 100%; background: #ffb347; }
`;

function make<K extends keyof HTMLElementTagNameMap>(tag: K, text = ""): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

function set(node: HTMLElement, text: string): void {
  if (node.textContent !== text) node.textContent = text;
}

/** Kleine Tafel am Rand: was die Tasten tun und wie es der Figur geht. Leben, Plätze und Hinweise macht später M14. */
export function showPracticePanel(parent: HTMLElement, session: GameSession, practice: Practice): void {
  const { texts } = ROOM;
  const style = make("style", STYLE);
  const panel = make("section");
  panel.className = "practice";
  const states = make("dl");
  const line = (label: string) => {
    const value = make("dd");
    states.append(make("dt", label), value);
    return value;
  };
  const health = line(texts.health);
  const bar = make("span");
  bar.className = "bar";
  const fill = make("i");
  bar.append(fill);
  const count = make("span");
  health.append(count, bar);
  const hand = line(texts.hand);
  const gadget = line(texts.gadget);
  const food = line(texts.food);
  const difficulty = line(texts.difficulty);
  const spit = line(texts.wall);
  const keys = make("dl");
  for (const [key, meaning] of texts.keys) keys.append(make("dt", key), make("dd", meaning));
  panel.append(states, keys);
  parent.append(style, panel);

  const nameOf = (id: string) => session.content.texts.items[id]?.name ?? id;
  const update = () => {
    requestAnimationFrame(update);
    const player = session.state.players.find(({ id }) => id === session.localPlayer);
    const fighter = player?.fighter;
    if (!player || !fighter) return;
    set(count, `${Math.round(fighter.health)} / ${fighter.maxHealth}`);
    fill.style.width = `${(100 * fighter.health) / fighter.maxHealth}%`;
    const held = fighter.hand === "tool" ? null : fighter.equipment[fighter.hand];
    set(hand, held === null ? texts.tool : nameOf(held));
    const def = session.content.items.find(({ id }) => id === ROOM.gadget);
    set(gadget, `${fighter.charges[ROOM.gadget] ?? 0} / ${def?.kind === "gadget" ? def.use.charges : 0}`);
    set(food, String(player.inventory.counts[ROOM.food] ?? 0));
    set(difficulty, texts.difficulties[fighter.difficulty]);
    set(spit, practice.isSpitting ? texts.spitOn : texts.spitOff);
  };
  update();
}
