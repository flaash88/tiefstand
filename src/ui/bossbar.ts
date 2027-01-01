import { STEP_SECONDS, type GameHandle, type PixelImage, type PlayerFocus } from "../contracts";
import { Canvas, hash, mix } from "../art/stilprobe/pixels";
import texts from "../../content/texte/oberflaeche.json";
import { createBossWatch, type BossView } from "./bossWatch";
import type { Calm } from "./calm";
import { el, setText } from "./dom";
import { BREAK_SECONDS, EMPTY, INK, LIFE, LOST, LOST_CRUSTED, paintSalt, SALT, SALT_DARK, SALT_LIGHT, shakeAt } from "./lifebars";
import type { Box } from "./place";
import { DRAIN_SECONDS, drainedAt, trailOf } from "./wounds";

/** Länge eines Abschnitts innen, in Bildpunkten. */
export const SEGMENT = 70;
/** Höhe innen. Darüber ragen Kristalle, darunter stehen Striche und bröckelt es. */
const [LIFE_ROWS, ABOVE_ROWS, BELOW_ROWS] = [8, 4, 11];
/** Zwischen zwei Abschnitten und an den Enden steht ein Pfosten. */
const POST = 4;
const BRASS = 0xa2814c;
const BRASS_DARK = 0x5f5138;
const HOLLOW = 0x14222b;

/** In dieser Zeit füllt er sich, wenn der Kampf beginnt. */
const FILL_SECONDS = 0.9;
/** So lange bröckelt ein Abschnitt, der zu Ende ist. */
const CRUMBLE_SECONDS = 0.9;
const CRUMBS = 26;

/** Mit welcher Spalte der Abschnitt innen beginnt. Der erste liegt ganz rechts, damit alles zusammen nach links leer wird. */
const startOf = (section: number, sections: number) => POST + (sections - 1 - section) * (SEGMENT + POST);

export function drawBossbar({ sections, section, share, before, crust, secondsSinceHit, secondsSinceEnd, secondsShown }: Omit<BossView, "boss" | "isLeaving">): PixelImage {
  const width = sections * (SEGMENT + POST) + POST;
  const canvas = new Canvas(width, ABOVE_ROWS + LIFE_ROWS + 2 + BELOW_ROWS);
  const top = ABOVE_ROWS + 1;
  /** Bis hierher ist er beim Erscheinen schon gefüllt. */
  const shown = Math.round(Math.min(1, secondsShown / FILL_SECONDS) * width);
  const isBreaking = crust?.change?.kind === "broken" && crust.change.seconds < BREAK_SECONDS;

  for (let index = 0; index < sections; index++) {
    const left = startOf(index, sections);
    const isOver = index < section || (index === section && share === 0);
    canvas.rect(left, top - 1, SEGMENT, LIFE_ROWS + 2, INK);
    canvas.rect(left, top, SEGMENT, LIFE_ROWS, isOver ? HOLLOW : EMPTY);
    // Auch leer hebt er sich vom Fels ab. So bleibt zu sehen, wie viel schon geschafft ist.
    for (const row of [0, LIFE_ROWS - 1]) canvas.rect(left, top + row, SEGMENT, 1, BRASS_DARK);
    // Striche wie am Pegelmesser, je ein Viertel.
    for (const quarter of [1, 2, 3]) canvas.rect(left + Math.round((quarter * SEGMENT) / 4) - 1, top + LIFE_ROWS + 1, 1, quarter === 2 ? 3 : 2, isOver ? BRASS_DARK : BRASS);

    const isRunning = index === section;
    // Wer noch lebt, hat immer noch einen Punkt.
    const life = isRunning ? (share <= 0 ? 0 : Math.max(1, Math.round(share * SEGMENT))) : isOver ? 0 : SEGMENT;
    const filled = Math.max(0, Math.min(life, shown - left));
    const trail = isRunning ? Math.round(trailOf({ health: share, before, secondsSinceHit }) * SEGMENT) : 0;
    const isCovered = isRunning && crust !== null && (crust.left > 0 || isBreaking);
    if (trail > life) canvas.rect(left + life, top, trail - life, LIFE_ROWS, mix(isCovered ? LOST_CRUSTED : LOST, LIFE[1] ?? 0, drainedAt(secondsSinceHit) * 0.6));
    // Was noch kommt, liegt im Schatten.
    for (let row = 0; row < LIFE_ROWS; row++) {
      const color = LIFE[row === 0 ? 0 : row < LIFE_ROWS - 2 ? 1 : 3] ?? 0;
      canvas.rect(left, top + row, filled, 1, isRunning ? color : mix(color, INK, 0.3));
    }
    if (isRunning && crust) paintSalt(canvas, { left, top, length: isBreaking ? Math.round(before * SEGMENT) : filled, rows: LIFE_ROWS }, crust);
  }

  for (let post = 0; post <= sections; post++) {
    const left = post * (SEGMENT + POST);
    canvas.rect(left, top - 2, POST, LIFE_ROWS + 4, INK);
    canvas.rect(left + 1, top - 1, POST - 2, LIFE_ROWS + 2, BRASS);
    canvas.rect(left + 1, top + LIFE_ROWS, POST - 2, 1, BRASS_DARK);
  }

  if (secondsSinceEnd < CRUMBLE_SECONDS) {
    const left = startOf(share === 0 ? section : section - 1, sections);
    for (let crumb = 0; crumb < CRUMBS; crumb++) {
      const fall = Math.max(0, secondsSinceEnd - 0.35 * hash(crumb, 1, 83));
      const x = left + Math.round(hash(crumb, 2, 83) * (SEGMENT - 2));
      const y = top + Math.round(hash(crumb, 3, 83) * (LIFE_ROWS - 2) + 60 * fall * fall);
      canvas.rect(x, y, hash(crumb, 4, 83) > 0.5 ? 2 : 1, hash(crumb, 5, 83) > 0.5 ? 2 : 1, [SALT_LIGHT, SALT, SALT_DARK][crumb % 3] ?? SALT);
    }
  }
  return canvas.toImage();
}

export interface Bossbar {
  readonly node: HTMLElement;
  /** Wo er steht, solange er zu sehen ist. */
  box(): Box | null;
  update(focus: PlayerFocus): void;
}

const NAMES: Readonly<Record<string, string>> = texts.bosses;

/** Der große Balken am unteren Rand: Name und Abschnitte. */
export function createBossbar(game: GameHandle, settings: Pick<Calm, "isOn">): Bossbar {
  const watch = createBossWatch(game.content);
  const name = el("p", "boss-name");
  const canvas = el("canvas", "pixels");
  const node = el("div", "bossbar hidden", name, canvas);
  node.setAttribute("role", "meter");
  node.setAttribute("aria-valuemin", "0");
  node.setAttribute("aria-valuemax", "100");
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  let look = "";
  let isShown = false;

  const paint = (view: BossView) => {
    // Ohne Bewegung ist alles gleich da oder weg.
    const { secondsSinceHit, secondsSinceEnd, secondsShown, crust, ...rest } = calm.matches
      ? { ...view, crust: view.crust && { ...view.crust, change: null }, secondsShown: FILL_SECONDS, secondsSinceEnd: CRUMBLE_SECONDS }
      : view;
    const drawn = { ...rest, crust, secondsSinceHit: Math.min(secondsSinceHit, DRAIN_SECONDS), secondsSinceEnd: Math.min(secondsSinceEnd, CRUMBLE_SECONDS), secondsShown: Math.min(secondsShown, FILL_SECONDS) };
    const next = JSON.stringify(drawn);
    if (next === look) return;
    look = next;
    const image = drawBossbar(drawn);
    if (canvas.width !== image.width) canvas.width = image.width;
    if (canvas.height !== image.height) canvas.height = image.height;
    node.style.setProperty("--dots", String(image.width));
    canvas.getContext("2d")?.putImageData(new ImageData(image.data, image.width, image.height), 0, 0);
    node.setAttribute("aria-valuenow", String(Math.ceil(((view.sections - 1 - view.section + view.share) / view.sections) * 100)));
  };

  return {
    node,
    box: () => (isShown ? node.getBoundingClientRect() : null),
    update({ boss }) {
      const view = watch(boss, game.state, game.state.tick * STEP_SECONDS);
      if (isShown !== (view !== null)) node.classList.toggle("hidden", view === null);
      isShown = view !== null;
      if (!view) return;
      setText(name, NAMES[view.boss] ?? "");
      node.setAttribute("aria-label", NAMES[view.boss] ?? "");
      node.classList.toggle("leaving", view.isLeaving);
      paint(view);
      canvas.style.translate = `calc(${settings.isOn() ? 0 : shakeAt(view.secondsSinceHit)} * var(--px)) 0`;
    },
  };
}
