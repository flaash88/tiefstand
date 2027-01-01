import type { BossState, GameHandle, PlayerState } from "../contracts";
import { el, replay, setVar } from "./dom";
import { adviceLine, wakingLine } from "./waking";

const TOLD_KEY = "tiefstand.aufgewacht";

export interface BlackoutView {
  readonly node: HTMLElement;
  update(player: PlayerState): void;
  destroy(): void;
}

/** Ohnmacht: Das Bild wird dunkel, und im Hafen geht es mit einem kurzen Satz wieder auf. */
export function createBlackout(game: GameHandle, onFaint: () => void): BlackoutView {
  const dark = el("div", "dark");
  const line = el("p", "waking");
  line.setAttribute("role", "status");
  const node = el("div", "blackout", dark, line);
  let told = readTold();
  let hasBundle = false;
  let bossesBefore: readonly BossState[] | undefined;

  const isOwn = (player: string) => player === game.localPlayer;
  const stopListening = [
    game.events.on("playerBlackedOut", ({ player }) => {
      if (!isOwn(player)) return;
      hasBundle = false;
      bossesBefore = game.state.bosses;
      for (const part of [dark, line]) part.classList.remove("lifting", "blinks", "told");
      onFaint();
    }),
    game.events.on("bundleDropped", ({ player }) => {
      if (isOwn(player)) hasBundle = true;
    }),
    // „Ich stecke fest“ versetzt die Figur. Ein kurzer Lidschlag, dann steht sie woanders.
    game.events.on("playerUnstuck", ({ player }) => {
      if (!isOwn(player)) return;
      dark.classList.remove("lifting");
      replay(dark, "blinks");
    }),
    game.events.on("playerWokeUp", ({ player, cause }) => {
      if (!isOwn(player)) return;
      replay(dark, "lifting");
      if (cause !== "air" && cause !== "health") return;
      const { clock, tick, bosses } = game.state;
      const next = adviceLine(bossesBefore, bosses) ?? wakingLine({ cause, hasBundle, minuteOfDay: clock.minuteOfDay, isHome: game.focusOf(player).inHarbor }, told, tick);
      told = [...told.filter((other) => other !== next), next];
      storeTold(told);
      line.textContent = next;
      replay(line, "told");
    }),
  ];

  return {
    node,
    update({ blackout }) {
      const share = blackout ? Math.min(1, blackout.elapsedSeconds / blackout.durationSeconds) : 0;
      // Erst zögernd, dann schnell: Man merkt es, bevor man nichts mehr sieht.
      setVar(dark, "--dark", (share ** 1.6).toFixed(2));
    },
    destroy() {
      for (const stop of stopListening) stop();
    },
  };
}

/** Schon Gelesenes merkt sich der Browser, auch über ein neues Spiel hinweg. */
function readTold(): readonly string[] {
  try {
    const told: unknown = JSON.parse(localStorage.getItem(TOLD_KEY) ?? "[]");
    return Array.isArray(told) ? told.filter((line) => typeof line === "string") : [];
  } catch {
    return [];
  }
}

function storeTold(told: readonly string[]): void {
  try {
    localStorage.setItem(TOLD_KEY, JSON.stringify(told));
  } catch {
    // Ohne Speicher gilt es bis zum Neuladen.
  }
}
