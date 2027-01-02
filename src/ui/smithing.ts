import { STEP_SECONDS, type GameHandle, type PieceState, type PlayerState, type WorkTarget } from "../contracts";
import type { LocateWorld } from "../contracts/modules";
import { SHOWN_AFTER } from "../audio/smith";
import texts from "../../content/texte/oberflaeche.json";
import { el, replay, setText } from "./dom";
import { gainsOf } from "./facts";
import { itemOfWork, pieceFrom, pieceUnder } from "./improving";
import { figureOnScreen, snap } from "./place";
import { itemName, ownPlayer } from "./views";

/** So lange steht „Sitzt.“ da, in Sekunden der Spielzeit. */
const SAID = 0.8;
/** So lange steht das fertige Stück da. */
const ADMIRED = 3.4;
/** So weit unter den Füßen stehen die Tasten, in Feldern. */
const BELOW = 0.5;
/** So viel bleibt unten für die Leiste frei, in CSS-Bildpunkten. */
const SHELF = 96;
/** So weit weg, in Feldern: Dann sieht sie es sich nicht mehr an. */
const LEFT = 0.3;

const words = texts.smith;

interface Done {
  readonly since: number;
  readonly from: number;
  readonly title: string;
  readonly name: string;
  readonly gains: readonly string[];
  readonly isFine: boolean;
}

export interface Smithing {
  readonly node: HTMLElement;
  /** E, Leertaste oder ein Klick. Solange das Eisen im Feuer liegt, geschieht nichts. */
  strike(): void;
  /** Esc hört auf, R legt es noch einmal ins Feuer. Liefert, ob die Taste vergeben ist. */
  handleKey(event: Pick<KeyboardEvent, "code" | "repeat">): boolean;
  /** Gerade gehört der Blick dem fertigen Stück. Geht man weg, ist das vorbei. */
  isAdmiring(player: PlayerState): boolean;
  update(player: PlayerState, isBusy: boolean): void;
  destroy(): void;
}

const key = (name: string, does: string) => el("span", "", el("kbd", "", name), does);

/** Das Schmieden selbst sieht man in der Welt. Hier stehen nur die Tasten, ob der Schlag saß und am Ende, was daraus geworden ist. */
export function createSmithing(game: GameHandle, say: (text: string) => void, locate?: LocateWorld): Smithing {
  const { content, events, localPlayer } = game;
  const answer = el("strong", "answer");
  const look = el("p", "", words.look);
  const strikeKey = key(words.keys.strike, words.strike);
  const heatKey = key(words.keys.heat, words.heat);
  const keys = el("div", "keys-of", strikeKey, heatKey, key(words.keys.stop, words.stop));
  const work = el("div", "working hidden", answer, el("div", "how", look, keys));
  const title = el("strong");
  const name = el("span");
  const gains = el("small");
  const result = el("div", "forged framed hidden", title, name, gains);
  result.setAttribute("role", "status");
  const node = el("div", "smithing", work, result);

  const now = () => game.state.tick * STEP_SECONDS;
  let saidAt = -Infinity;
  let done: Done | null = null;
  /** So ist das Stück auf dem Amboss. Der letzte Schlag ändert es, darum merkt sich jedes Bild, wie es davor war. */
  let before: PieceState = {};

  const finish = (target: WorkTarget, isFine: boolean) => {
    const player = ownPlayer(game);
    const item = itemOfWork(content, target);
    if (item === null) return;
    if (target.kind === "refine" && !isFine) return say(words.notRefined);
    done = { since: now(), from: player.position.x, title: isFine ? words.fine : words.plain, name: itemName(content, item), gains: gainsOf(content, player, item, pieceFrom(content, target, before, isFine), before), isFine };
  };
  const stops = [
    events.on("workStarted", ({ player }) => {
      if (player !== localPlayer) return;
      done = null;
      saidAt = -Infinity;
    }),
    events.on("workStruck", ({ player, result: blow }) => {
      if (player !== localPlayer) return;
      saidAt = now();
      setText(answer, words.results[blow]);
      answer.dataset.blow = blow;
      replay(answer, "said");
    }),
    events.on("workFinished", ({ player, work: target, isFine }) => player === localPlayer && finish(target, isFine)),
    events.on("workStopped", ({ player, reason }) => player === localPlayer && reason !== "left" && say(words.stopped[reason])),
  ];

  const isGone = (player: PlayerState, { from }: Done) => Math.abs(player.position.x - from) > LEFT;
  const place = (target: HTMLElement, player: PlayerState) => {
    const { height } = content.tuning.player;
    const { x, y, tile } = figureOnScreen(locate, player, height);
    const top = Math.min(window.innerHeight - SHELF - target.offsetHeight, y + (height / 2 + BELOW) * tile);
    const half = target.offsetWidth / 2 + 10;
    target.style.transform = `translate(${snap(Math.max(half, Math.min(window.innerWidth - half, x)))}px, ${snap(top)}px) translateX(-50%)`;
  };

  return {
    node,
    strike() {
      if (ownPlayer(game).handiwork?.phase === "working") game.dispatch({ type: "strikeWork" });
    },
    handleKey({ code, repeat }) {
      const { handiwork } = ownPlayer(game);
      if (!handiwork || (code !== "Escape" && code !== "KeyR")) return false;
      if (!repeat && code === "Escape") game.dispatch({ type: "stopWork" });
      if (!repeat && code === "KeyR" && handiwork.phase === "working") game.dispatch({ type: "heatWork" });
      return true;
    },
    isAdmiring: (player) => done !== null && !isGone(player, done),
    update(player, isBusy) {
      const { handiwork } = player;
      if (handiwork) before = pieceUnder(content, game.state, player, handiwork.work);
      const isWorking = Boolean(handiwork) && !isBusy;
      work.classList.toggle("hidden", !isWorking);
      if (handiwork && isWorking) {
        const isHot = handiwork.phase === "working";
        strikeKey.classList.toggle("idle", !isHot);
        heatKey.classList.toggle("idle", !isHot);
        // Wer schon ein Stück geschmiedet hat, weiß es.
        look.classList.toggle("hidden", (player.skill?.made.length ?? 0) > 0);
        answer.classList.toggle("silent", now() - saidAt > SAID);
        place(work, player);
      }
      // Erst taucht es ins Wasser, dann hebt sie es hoch. Wer vorher weggeht, sieht es gleich.
      const since = done ? now() - done.since : 0;
      if (done && since > SHOWN_AFTER + ADMIRED) done = null;
      const isShown = done !== null && !isBusy && !handiwork && (since >= SHOWN_AFTER || isGone(player, done));
      const wasShown = !result.classList.contains("hidden");
      result.classList.toggle("hidden", !isShown);
      if (!done || !isShown) return;
      if (!wasShown) {
        setText(title, done.title);
        setText(name, done.name);
        gains.replaceChildren(...done.gains.map((gain) => el("span", "", gain)));
        result.classList.toggle("fine", done.isFine);
        replay(result, "arrives");
      }
      place(result, player);
    },
    destroy() {
      for (const stop of stops) stop();
    },
  };
}
