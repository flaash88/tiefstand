import { STEP_SECONDS, type GameHandle, type InputFrame, type PlayerFocus, type PlayerState } from "../contracts";
import type { LocateWorld } from "../contracts/modules";
import texts from "../../content/texte/oberflaeche.json";
import { el, pixelArt, setText } from "./dom";
import { createLessons, LESSONS, type Lesson, type Situation } from "./lessons";
import { drawMouse } from "./pixels";
import { figureOnScreen, snap, toScreen, type Box } from "./place";

const KNOWN_KEY = "tiefstand.gelernt";
/** Die ersten zehn Minuten, siehe Spielbuch, Abschnitt 20. Wer danach lädt, braucht keine Tasten mehr. */
const BEGINNING_SECONDS = 600;
/** Abstand der Tasten zur Mitte der Figur, in Feldern. Beim Schwimmen liegt sie, das passt in beide Richtungen. */
const BESIDE = 1.45;
const OVER = 1.75;
/** Unter Wasser liegt über der Figur der Bogen aus Blasen. Den soll keine Taste verdecken. */
const OVER_BUBBLES = 2.5;

type Way = Situation["ways"][number];
const SHIFT: Readonly<Record<Way, readonly [number, number]>> = { left: [-BESIDE, 0], right: [BESIDE, 0], up: [0, -OVER], down: [0, OVER] };

/** Womit jemand spielt. Die Hinweise zeigen die Tasten, auf denen die Hand schon liegt. */
export type Hand = "letters" | "arrows" | "touch";

/** Was am Handy statt einer Taste winkt. */
export interface TouchTargets {
  stick(way: Way | "sideways" | null): void;
  readonly jump: HTMLElement;
  readonly mine: HTMLElement;
  readonly build: HTMLElement;
}

export interface Hints {
  readonly node: HTMLElement;
  /** `isBusy`: Ein Fenster oder Gespräch ist offen. Dann ist die Aufmerksamkeit woanders. */
  update(player: PlayerState, focus: PlayerFocus, input: Pick<InputFrame, "moveX">, isBusy: boolean): void;
  /** Wo gerade Tasten winken. Andere Hinweise weichen ihnen aus. */
  boxes(): readonly Box[];
  destroy(): void;
}

/** Halbe Größe einer Taste samt Rand, in CSS-Bildpunkten. */
const HALF_CAP = 20;

/** Mitte des Hinweises auf diesen Punkt am Bildschirm. */
const put = (target: HTMLElement, x: number, y: number): Box => {
  target.style.transform = `translate(${snap(x)}px, ${snap(y)}px) translate(-50%, -50%)`;
  return { left: x - HALF_CAP, right: x + HALF_CAP, top: y - HALF_CAP, bottom: y + HALF_CAP };
};

/** Kleine Tasten an der Figur, die sich selbst drücken. Was wann erscheint, entscheidet `lessons.ts`. */
export function createHints(game: GameHandle, hand: () => Hand, touch: TouchTargets, bagButton: HTMLElement, hotbar: HTMLElement, note: (text: string) => void, locate?: LocateWorld): Hints {
  const { height } = game.content.tuning.player;
  const memory = remember(game.state.tick);
  const lessons = createLessons(game, memory.known, STEP_SECONDS, memory.save);
  const caps = Object.fromEntries((["left", "right", "up", "down"] as const).map((way) => [way, el("kbd", "cap hidden")])) as Record<Way, HTMLElement>;
  const mouse = { mine: pixelArt(drawMouse("left"), 3, "hold hidden"), build: pixelArt(drawMouse("right"), 3, "tap hidden") };
  /** Abbauen und Bauen für alle, die nur mit Tasten spielen. */
  const work = el("kbd", "cap hidden");
  const node = el("div", "hints", ...Object.values(caps), mouse.mine, mouse.build, work);
  node.setAttribute("aria-hidden", "true");

  /** Jemand hat angefangen abzubauen und noch nie etwas bekommen. */
  let isTrying = false;
  let boxes: Box[] = [];

  const stopListening = [
    game.events.on("playerJumped", ({ player }) => player === game.localPlayer && lessons.jumped()),
    game.events.on("tileMined", ({ player }) => {
      if (player !== game.localPlayer) return;
      isTrying = false;
      lessons.learn("mine");
    }),
    game.events.on("tileBuilt", ({ player }) => player === game.localPlayer && lessons.learn("build")),
    game.events.on("itemCrafted", ({ player }) => player === game.localPlayer && lessons.learn("craft")),
  ];

  return {
    node,
    boxes: () => boxes,
    update(player, focus, input, isBusy) {
      boxes = [];
      const shown = lessons.update(player, focus, input, isBusy);
      if (player.control.mining) isTrying = !lessons.knows("mine");
      else if (isTrying) {
        isTrying = false;
        // Losgelassen, bevor es nachgab: Ein Klick reicht nicht.
        if (!player.control.lastInput.mine && !player.blackout) note(texts.hints.hold);
      }
      const lesson: Lesson | null = shown?.lesson ?? null;
      const now = hand();
      const isTouch = now === "touch";

      const middle = figureOnScreen(locate, player, height);
      const labels = texts.hints[now === "arrows" ? "arrows" : "letters"];
      for (const [way, cap] of Object.entries(caps) as [Way, HTMLElement][]) {
        const isShown = !isTouch && (shown?.ways.includes(way) ?? false);
        cap.classList.toggle("hidden", !isShown);
        if (!isShown) continue;
        setText(cap, lesson === "jump" ? texts.hints.jump : labels[way]);
        const [dx, side] = SHIFT[way];
        const dy = lesson === "surface" ? -OVER_BUBBLES : side;
        boxes.push(put(cap, middle.x + dx * middle.tile, middle.y + dy * middle.tile));
      }
      let isWorkShown = false;
      for (const kind of ["mine", "build"] as const) {
        const tile = lesson === kind ? shown?.tile : null;
        const at = tile && toScreen(locate, { x: tile.x + 0.5, y: tile.y + 0.5 });
        const isShown = Boolean(at) && !isTouch;
        const asKey = now === "arrows";
        mouse[kind].classList.toggle("hidden", !isShown || asKey);
        if (!tile || !at || !isShown) continue;
        // Beim Boden unter den Füßen steht über dem Feld die Figur. Die soll keine Taste verdecken.
        const isUnderfoot = tile.y >= Math.floor(player.position.y) && Math.abs(tile.x + 0.5 - player.position.x) < 1;
        const over = isUnderfoot ? -at.tile : at.tile;
        if (!asKey) boxes.push(put(mouse[kind], at.x, at.y - over * 1.2));
        else {
          isWorkShown = true;
          setText(work, texts.actions[kind].key);
          boxes.push(put(work, at.x, at.y - over * 1.1));
        }
      }
      work.classList.toggle("hidden", !isWorkShown);
      touch.stick(!isTouch || !shown ? null : lesson === "move" ? "sideways" : lesson === "jump" ? null : (shown.ways.find((way) => way !== "up") ?? shown.ways[0] ?? null));
      touch.jump.classList.toggle("wanted", isTouch && lesson === "jump");
      touch.mine.classList.toggle("wanted", isTouch && lesson === "mine");
      touch.build.classList.toggle("wanted", isTouch && lesson === "build");
      hotbar.classList.toggle("wanted", !isTouch && lesson === "build" && shown?.tile === null);
      bagButton.classList.toggle("wanted", lesson === "craft");
    },
    destroy() {
      for (const stop of stopListening) stop();
    },
  };
}

/**
 * Was jemand schon kann, merkt sich das Gerät. Ein neues Spiel fängt von vorn an. Wer einen älteren Stand lädt oder von
 * einem anderen Gerät mitbringt, kann längst alles.
 */
function remember(tick: number) {
  const isNewGame = tick === 0;
  if (tick * STEP_SECONDS > BEGINNING_SECONDS) return { known: LESSONS, save: () => {} };
  let known: readonly Lesson[] = isNewGame ? [] : LESSONS;
  try {
    if (isNewGame) localStorage.removeItem(KNOWN_KEY);
    const saved = localStorage.getItem(KNOWN_KEY);
    if (saved !== null) known = LESSONS.filter((lesson) => saved.split(",").includes(lesson));
    else if (isNewGame) localStorage.setItem(KNOWN_KEY, "");
  } catch {
    // Ohne Speicher gilt es bis zum Neuladen.
  }
  return {
    known,
    save(learned: ReadonlySet<Lesson>) {
      try {
        localStorage.setItem(KNOWN_KEY, [...learned].join(","));
      } catch {}
    },
  };
}
