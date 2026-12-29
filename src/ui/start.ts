import type { MountStart, SaveSlot, SaveSlotId, SaveSummary } from "../contracts/modules";
import { latestSlot } from "../engine/saves";
import texts from "../../content/texte/oberflaeche.json";
import { button, el, keepConfirmKeys, onTap, pixelArt, setVar } from "./dom";
import { createHarbor, type Tide } from "./harbor";
import { mountLettering } from "./lettering";
import { createLogo } from "./logo";
import { createFullscreenButton, toggleFullscreen } from "./fullscreen";
import pcStyles from "./pc.css?inline";
import { defineCursors, drawBin } from "./pixels";
import { firstFree, neighbour, playTime, sameSlots } from "./slots";
import startStyles from "./start.css?inline";
import styles from "./ui.css?inline";

const { start: words } = texts;
/** So viele Schleusen hat das Spiel. Die Zahl im Satz steht bei den Texten, hier geht es um die Kerben. */
const SLUICES = 5;
/** So lange wird es dunkel, bevor das Spiel sich aufbaut. Danach steht der Rechner kurz still, und nichts bewegt sich mehr. */
const LEAVE_MS = 260;
/** So lange nimmt eine neue Frage oder Karte keine Maus an. Etwas länger, als ein Doppelklick dauert. */
const SETTLE_MS = 500;

const tideOf = (openedSluices: number): Tide => (openedSluices > 0 ? "low" : "high");

/** Statt der Angaben steht in der Karte eine Frage oder eine Meldung. */
interface Notice {
  readonly slot: SaveSlotId;
  readonly message: string;
  readonly choices: readonly HTMLButtonElement[];
}

function choice(label: string, act: () => void): HTMLButtonElement {
  const node = button("choice", label, label);
  onTap(node, act);
  return node;
}

/** Titel, drei Spielstände, dahinter das Pegelhaus. Wer schon spielt, ist mit einem Druck wieder drin. */
export const mountStart: MountStart = (root, slots) => {
  const listeners = new AbortController();
  const { signal } = listeners;
  const logo = createLogo(words.title);
  const harbor = createHarbor(logo.sink);

  const list = el("ul", "berths");
  list.setAttribute("aria-label", words.slots);
  const full = el("p", "full hidden", words.full);
  const fullscreen = createFullscreenButton("to-fullscreen");
  const node = el("main", "start", harbor.node, el("div", "shade"), el("div", "start-side", logo.node, list, full), fullscreen.node);
  keepConfirmKeys(node);

  let shown: readonly SaveSlot[] = [];
  let selected: SaveSlotId = 1;
  let notice: Notice | null = null;
  /** Ein Platz ist gewählt oder wird gerade gelöscht. Bis zur Antwort nimmt niemand mehr etwas an. */
  let isBusy = false;
  /** Jemand hat gedrückt, bevor die Spielstände da waren. Das gilt dann für den zuletzt gespielten. */
  let isEager = false;
  let settling = 0;
  let pictures: string[] = [];

  const summaryOf = (id: SaveSlotId) => shown.find((slot) => slot.id === id)?.summary ?? null;
  const cardOf = (id: SaveSlotId) => list.querySelector<HTMLElement>(`[data-slot="${id}"]`);

  function render(): void {
    for (const url of pictures) URL.revokeObjectURL(url);
    pictures = [];
    const free = firstFree(shown);
    list.replaceChildren(...shown.map(({ id, summary }) => card(id, summary, id === free)));
    full.classList.toggle("hidden", free !== null);
    select(selected);
  }

  function card(id: SaveSlotId, summary: SaveSummary | null, isNext: boolean): HTMLElement {
    const own = notice?.slot === id ? notice : null;
    const item = el("li", `berth ${summary ? "used" : isNext ? "fresh-start" : "vacant"}`);
    item.dataset.slot = String(id);
    // Auch der Fokus geht mit: Was hervorgehoben ist, öffnet auch die Eingabetaste. Eine ruhende Maus wählt nichts,
    // auch wenn unter ihr eine neue Karte auftaucht.
    item.addEventListener("pointermove", () => !notice && !item.contains(document.activeElement) && focus(id));
    item.addEventListener("focusin", () => select(id));
    if (own) {
      const message = el("p", "", own.message);
      message.setAttribute("role", "alert");
      item.classList.add("asking");
      item.append(message, el("div", "choices", ...own.choices));
      return item;
    }
    if (!summary) {
      const label = isNext ? words.new : words.free;
      const begin = button("berth-play", isNext ? label : `${label}. ${words.new}`, el("strong", "", label));
      onTap(begin, () => void play(id));
      item.append(begin);
      return item;
    }
    const sluices = words.sluices.replace("{open}", String(summary.openedSluices));
    const day = `${words.day} ${summary.day}`;
    const time = playTime(summary.playSeconds, words);
    const notches = el("span", "notches", ...Array.from({ length: SLUICES }, (_, i) => el("i", i < summary.openedSluices ? "open" : "")));
    const open = button(
      "berth-play",
      `${words.play}: ${sluices}, ${day}, ${time}`,
      picture(summary),
      el("span", "facts", el("strong", "", sluices), notches, el("span", "", `${day}, ${time}`)),
    );
    onTap(open, () => void play(id));
    const bin = button("berth-remove", words.remove, pixelArt(drawBin(), 2));
    bin.title = words.remove;
    onTap(bin, () => askRemove(id));
    item.append(open, bin);
    return item;
  }

  /** Das eigene Bild darf fehlen, etwa bei einem alten Stand. Dann steht dort das Pegelhaus, wie es jeder kennt. */
  function picture({ picture: blob, openedSluices }: SaveSummary): HTMLElement {
    const frame = el("span", "berth-picture");
    if (!blob) {
      void harbor.portrait(tideOf(openedSluices)).then((house) => house && frame.append(house));
      return frame;
    }
    const url = URL.createObjectURL(blob);
    pictures.push(url);
    const image = el("img");
    image.alt = "";
    image.src = url;
    image.addEventListener("error", () => image.remove());
    frame.append(image);
    return frame;
  }

  /** Unter der Maus oder mit den Pfeiltasten gewählt. Das Meer dahinter steht so hoch wie in diesem Spiel. */
  function select(id: SaveSlotId): void {
    selected = id;
    for (const item of list.children) if (item instanceof HTMLElement) item.classList.toggle("selected", item.dataset.slot === String(id));
    if (shown.length > 0) harbor.show(tideOf(summaryOf(id)?.openedSluices ?? 0));
  }

  function focus(id: SaveSlotId, what = ".berth-play, .choice"): void {
    cardOf(id)?.querySelector<HTMLElement>(what)?.focus();
  }

  function tell(next: Notice | null, id: SaveSlotId): void {
    notice = next;
    list.classList.add("settling");
    window.clearTimeout(settling);
    settling = window.setTimeout(() => list.classList.remove("settling"), SETTLE_MS);
    render();
    focus(id);
  }
  const dismiss = (id: SaveSlotId) => tell(null, id);

  function askRemove(id: SaveSlotId): void {
    if (isBusy || !summaryOf(id)) return;
    tell({ slot: id, message: words.askRemove, choices: [choice(words.cancel, () => dismiss(id)), choice(words.remove, () => void remove(id))] }, id);
  }

  async function remove(id: SaveSlotId): Promise<void> {
    if (isBusy) return;
    isBusy = true;
    const isRemoved = await slots.remove(id);
    const next = await slots.list();
    isBusy = false;
    if (signal.aborted) return;
    shown = next;
    tell(isRemoved ? null : { slot: id, message: words.notRemoved, choices: [choice(words.ok, () => dismiss(id))] }, id);
  }

  /** Erst wird es dunkel, dann baut sich das Spiel auf. Geht der Stand nicht auf, kommt der Startbildschirm zurück. */
  async function leave(begin: () => Promise<unknown>): Promise<unknown> {
    isBusy = true;
    node.classList.add("leaving");
    await new Promise((resolve) => window.setTimeout(resolve, LEAVE_MS));
    try {
      return await begin();
    } finally {
      isBusy = false;
      node.classList.remove("leaving");
    }
  }

  async function play(id: SaveSlotId): Promise<void> {
    if (isBusy) return;
    select(id);
    const problem = (await leave(() => slots.play(id))) as Awaited<ReturnType<typeof slots.play>>;
    if (problem === null || signal.aborted) return;
    const choices =
      problem === "damaged"
        ? [choice(words.cancel, () => dismiss(id)), choice(words.startHere, () => void playNew(id))]
        : [choice(words.ok, () => dismiss(id))];
    tell({ slot: id, message: words.problems[problem], choices }, id);
  }

  async function playNew(id: SaveSlotId): Promise<void> {
    if (!isBusy) await leave(() => slots.playNew(id));
  }

  /** Beim ersten Mal ist gewählt, was zuletzt gespielt wurde. Wer noch nie da war, steht auf „Neues Spiel“. */
  async function refresh(): Promise<void> {
    const isFirst = shown.length === 0;
    const next = await slots.list();
    if (signal.aborted || isBusy || notice || sameSlots(shown, next)) return;
    const hadFocus = list.contains(document.activeElement);
    shown = next;
    if (isFirst) selected = latestSlot(next) ?? firstFree(next) ?? 1;
    render();
    if (isFirst || hadFocus) focus(selected);
    if (isFirst) node.classList.add("listed");
    if (isFirst && isEager) void play(selected);
  }

  function playSelected(): void {
    if (shown.length === 0) isEager = true;
    else void play(selected);
  }

  function handleKey(event: KeyboardEvent): void {
    const { code, repeat, ctrlKey, metaKey, altKey } = event;
    if (ctrlKey || metaKey || altKey || isBusy) return;
    const isOnBin = document.activeElement?.classList.contains("berth-remove") ?? false;
    const act = {
      ArrowUp: () => walk(-1),
      KeyW: () => walk(-1),
      ArrowDown: () => walk(1),
      KeyS: () => walk(1),
      ArrowRight: () => sideways(1),
      KeyD: () => sideways(1),
      ArrowLeft: () => sideways(-1),
      KeyA: () => sideways(-1),
      Delete: () => !notice && !repeat && askRemove(selected),
      Escape: () => notice && !repeat && dismiss(notice.slot),
      KeyF: () => !repeat && toggleFullscreen(),
      // Liegt der Fokus nirgends, etwa nach einem Klick daneben, gilt der gewählte Platz.
      Enter: () => !notice && !repeat && playSelected(),
      Space: () => !notice && !repeat && playSelected(),
      KeyE: () => !notice && !repeat && !isOnBin && playSelected(),
    }[code];
    if (!act) return;
    event.preventDefault();
    act();
  }
  function walk(step: 1 | -1): void {
    if (notice) return;
    select(neighbour(shown, selected, step));
    focus(selected);
  }
  function sideways(step: 1 | -1): void {
    if (notice) {
      const answers = notice.choices;
      answers[Math.min(answers.length - 1, Math.max(0, answers.findIndex((answer) => answer === document.activeElement) + step))]?.focus();
    } else focus(selected, step > 0 ? ".berth-remove" : ".berth-play");
  }

  const measure = () => setVar(node, "--density", String(window.devicePixelRatio));
  measure();

  defineCursors(document.documentElement);
  mountLettering(root, signal);
  const style = el("style", "", styles, pcStyles, startStyles);
  root.append(style, node);
  window.addEventListener("resize", measure, { signal });
  window.addEventListener("keydown", handleKey, { signal });
  window.addEventListener("contextmenu", (event) => event.preventDefault(), { signal });
  // In einem anderen Reiter kann inzwischen jemand gespielt haben.
  window.addEventListener("focus", () => void refresh(), { signal });
  void refresh();

  return {
    destroy() {
      listeners.abort();
      window.clearTimeout(settling);
      fullscreen.destroy();
      harbor.destroy();
      for (const url of pictures) URL.revokeObjectURL(url);
      style.remove();
      node.remove();
    },
  };
};
