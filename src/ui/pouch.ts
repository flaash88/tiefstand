import type { GameContent, GameHandle, InventoryState, ItemId, ItemPlace, PixelImage, PlayerState, SlotStack } from "../contracts";
import type { LocateWorld } from "../contracts/modules";
import { stepped, type Step } from "./carried";
import { columnsFor, COLUMNS, dotFor, drawPlate, FIGURE, heightOf, PITCH, plateFor, pocketAt, widthOf } from "./cloth";
import texts from "../../content/texte/oberflaeche.json";
import { el, onRightTap, onTap, setText, setVar, sizedArt } from "./dom";
import type { Mover } from "./mover";
import { figureOnScreen } from "./place";
import { createPocket, type Pocket, type PocketMarks } from "./pocket";
import type { WearSlot } from "./wardrobe";

/** Ein zweiter Klick auf dasselbe Fach zählt als Doppelklick, wenn er so schnell kommt. */
const DOUBLE_MS = 400;
/** So lange liegt die Maus auf einem Ding, bis man es angesehen hat. */
const LOOKED_MS = 350;
/** So viel Platz braucht der Anhänger neben dem Tuch, in Bildpunkten der Fenster. Sonst hängt er darüber. */
const TAG_ROOM = 222;
/** Ein Punkt der Figur ist etwas feiner als einer des Tuchs, sonst passte sie nicht in ihren Ausschnitt. */
const FIGURE_DOT = 0.7;
/** So viel bleibt am Bildrand frei, in Bildpunkten der Fenster. */
const EDGE = 16;
/** Halbe Breite der Figur mit etwas Luft, in Feldern. */
const HALF_FIGURE = 0.45;

/** So hoch muss ein Fach sein, damit unter der Figur ein Zettel mit zwei Zeilen hinpasst, in Bildpunkten der Fenster. */
const SLIP_HEIGHT = 57;

/** Setzt etwas auf das Tuch, in Rasterpunkten von seiner linken oberen Ecke. */
export function pin(node: HTMLElement, { x, y }: { readonly x: number; readonly y: number }): void {
  setVar(node, "--x", String(x));
  setVar(node, "--y", String(y));
}

const screenOf = (node: HTMLElement) => {
  const { innerWidth: width, innerHeight: height, devicePixelRatio: density } = window;
  return { width, height, density, zoom: Number(node.closest<HTMLElement>("#ui")?.style.getPropertyValue("--zoom")) || 1 };
};

/** Breitet das Tuch aus: so groß, wie es geht, ohne die Figur zu verdecken. Steht sie tief im Bild, hängt es oben. */
export function unroll(node: HTMLElement, columns: number, rows: number, game: GameHandle, player: PlayerState, locate?: LocateWorld): void {
  const screen = screenOf(node);
  const dot = dotFor(columns, rows, screen);
  layOut(node, columns, dot, screen, game, player, locate);
  // Wo neben dem Tuch nichts hinpasst, kommt „Fast beisammen“ unter die Figur. Ab vier Reihen ist dort eine frei.
  const isFull = ["raised", "shifted", "crowded"].some((name) => node.classList.contains(name));
  node.classList.toggle("tucked", isFull && rows >= heightOf(4) && (PITCH * dot) / (screen.density * screen.zoom) >= SLIP_HEIGHT);
}

/** Die Holzplatte zum Craften, an derselben Stelle und im selben Raster wie die Tasche. */
export function layPlate(node: HTMLElement, plate: HTMLElement, game: GameHandle, player: PlayerState, locate?: LocateWorld): void {
  const screen = screenOf(node);
  const dot = dotFor(widthOf(3 * COLUMNS, FIGURE), heightOf(3), screen);
  const { columns, rows } = plateFor(dot, screen);
  const size = `${columns} ${rows}`;
  if (plate.dataset.size !== size) {
    plate.dataset.size = size;
    setVar(node, "--columns", String(columns));
    setVar(node, "--rows", String(rows));
    plate.replaceChildren(sizedArt(drawPlate(columns, rows), "weave"));
  }
  layOut(node, columns, dot, screen, game, player, locate);
}

function layOut(node: HTMLElement, columns: number, dot: number, { width, density, zoom }: ReturnType<typeof screenOf>, game: GameHandle, player: PlayerState, locate?: LocateWorld): void {
  const unit = density * zoom;
  setVar(node, "--u", `${dot / unit}px`);
  setVar(node, "--figure-dot", `${Math.max(1, Math.floor(dot * FIGURE_DOT)) / unit}px`);

  const figure = game.content.tuning.player.height;
  const { x, y, tile } = figureOnScreen(locate, player, figure);
  /** So viel von der Figur liegt gerade darunter, in Bildpunkten ihrer Höhe. */
  const coveredBy = ({ left, right, top, bottom }: DOMRect) =>
    x + HALF_FIGURE * tile > left && x - HALF_FIGURE * tile < right ? Math.max(0, Math.min(bottom, y + (figure / 2) * tile) - Math.max(top, y - (figure / 2) * tile)) : 0;
  const box = node.getBoundingClientRect();
  const covered = coveredBy(box);
  // Messen kostet ein neues Layout. Geht es nirgends ganz, reicht es, nach jeder Bewegung neu zu schauen.
  const place = `${Math.round(x)} ${Math.round(y)} ${Math.round(box.height)}`;
  if (covered > 0 && node.dataset.tried !== place) {
    node.dataset.tried = place;
    node.classList.toggle("raised");
    if (coveredBy(node.getBoundingClientRect()) >= covered) node.classList.toggle("raised");
  }
  const beside = width / zoom - (columns * dot) / unit;
  // Reicht es für den Anhänger nur auf einer Seite, rückt das Tuch zur anderen. Oben stünde es dann auf dem Pegel.
  const isShifted = beside / 2 < TAG_ROOM && beside >= TAG_ROOM + EDGE && !node.classList.contains("chest") && !node.classList.contains("raised");
  setVar(node, "--aside", isShifted ? `${-TAG_ROOM / 2}px` : "0px");
  node.classList.toggle("shifted", isShifted);
  node.classList.toggle("crowded", beside / 2 < TAG_ROOM && !isShifted);
  // Hängt es oben, liegt der Funk darunter.
  const ui = node.closest<HTMLElement>("#ui");
  if (!ui || !node.classList.contains("raised")) return;
  const hung = node.getBoundingClientRect();
  setVar(ui, "--cloth-left", `${Math.round(hung.left / zoom)}px`);
  setVar(ui, "--cloth-width", `${Math.round(hung.width / zoom)}px`);
  setVar(ui, "--cloth-bottom", `${Math.round(hung.bottom / zoom)}px`);
}

/** „7 von 24“ */
export function showFilled(line: HTMLElement, { slots = [] }: InventoryState): void {
  const used = slots.filter((stack) => stack !== null).length;
  setText(line, texts.pockets.filled.replace("{used}", String(used)).replace("{all}", String(slots.length)));
  line.classList.toggle("full", used === slots.length);
}

/** Etwas, auf dem die Auswahl stehen kann. */
export interface Spot {
  readonly key: string;
  readonly node: HTMLElement;
  /** `null`: Es hat kein Fach, etwa das Teil für die Schleuse. */
  readonly place: ItemPlace | null;
  readonly slot: WearSlot | null;
  item(): ItemId | null;
}

/** Die Fächer einer Tasche oder Truhe. */
export interface Pockets {
  readonly node: HTMLElement;
  readonly spots: readonly Spot[];
  show(inventory: InventoryState, marks: (stack: SlotStack, slot: number) => PocketMarks): void;
}

/** Legt die Fächer auf ihr Bild. Wächst die Tasche, wächst das Tuch mit. */
export function createPockets(content: GameContent, mover: Mover, name: string, left: number, draw: (slots: number) => PixelImage, placeAt: (slot: number) => ItemPlace): Pockets {
  const node = el("div", "pockets");
  const pockets: Pocket[] = [];
  const spots: Spot[] = [];
  let shown: InventoryState | null = null;
  let drawn = 0;
  return {
    node,
    spots,
    show(inventory, marks) {
      const slots = inventory.slots ?? [];
      shown = inventory;
      for (let slot = pockets.length; slot < slots.length; slot++) {
        const pocket = createPocket(content, `${name}-${slot}`);
        mover.attach(pocket.node, () => placeAt(slot));
        pockets.push(pocket);
        spots.push({
          key: `${name}:${slot}`,
          node: pocket.node,
          get place() {
            return placeAt(slot);
          },
          slot: null,
          item: () => shown?.slots?.[slot]?.item ?? null,
        });
      }
      if (drawn !== slots.length) {
        drawn = slots.length;
        pockets.length = spots.length = slots.length;
        // Wird das Tuch breiter, rücken alle Fächer nach.
        for (const [slot, pocket] of pockets.entries()) pin(pocket.node, pocketAt(slot, left, columnsFor(slots.length)));
        node.replaceChildren(sizedArt(draw(slots.length), "weave"), ...pockets.map((pocket) => pocket.node));
      }
      pockets.forEach((pocket, slot) => {
        const stack = slots[slot] ?? null;
        pocket.show(stack, stack ? marks(stack, slot) : {});
      });
    },
  };
}

const middleOf = ({ node }: Spot) => {
  const { left, top, width, height } = node.getBoundingClientRect();
  return { x: left + width / 2, y: top + height / 2 };
};
const STEPS: Readonly<Record<string, Step>> = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down", Home: "first", End: "last" };

export interface Cursor {
  /** Was gewählt ist. */
  at(): Spot | null;
  /** Worum es gerade geht: das Ding unter der Maus, sonst das gewählte. */
  meant(): Spot | null;
  select(key: string | null): void;
  /** Wählt, worum es gerade geht. Eine Taste wirkt so auf das, was am Anhänger steht. */
  take(): Spot | null;
  /** Worauf man gerade zeigt, auch ein leeres Fach, sonst das gewählte. Dorthin legt man etwas ab. */
  under(): Spot | null;
  /** Diese Plätze gibt es jetzt. */
  offer(spots: readonly Spot[]): void;
  /** Liefert, ob es eine Taste zum Wählen war. */
  step(code: string): boolean;
  /** Was man eben lange genug angesehen hat. */
  looked(): ItemId | null;
  /** Die Maus liegt nur da. */
  rest(): void;
}

export interface CursorActs {
  changed(): void;
  /** Ein einfacher Klick. Liefert, ob er etwas abgelegt hat, das man in der Hand hatte. */
  picked(spot: Spot): boolean;
  twice(spot: Spot): void;
  shifted(spot: Spot): void;
  right(spot: Spot): void;
}

/** Die Auswahl auf dem Tuch, mit Maus und Pfeiltasten. */
export function createCursor({ changed, picked, twice, shifted, right }: CursorActs): Cursor {
  const known = new WeakSet<HTMLElement>();
  let spots: readonly Spot[] = [];
  let key: string | null = null;
  let hovered: Spot | null = null;
  let since = 0;
  let last: { readonly key: string; readonly at: number; readonly hasPut: boolean } | null = null;
  const at = () => spots.find((spot) => spot.key === key) ?? null;
  const select = (next: string | null) => {
    key = next;
    for (const spot of spots) {
      spot.node.classList.toggle("selected", spot.key === key);
      spot.node.setAttribute("aria-selected", String(spot.key === key));
    }
    changed();
  };
  const listen = (spot: Spot) => {
    const { node } = spot;
    known.add(node);
    node.addEventListener("pointerenter", ({ pointerType }) => {
      if (pointerType !== "mouse") return;
      hovered = spot;
      since = performance.now();
      changed();
    });
    node.addEventListener("pointerleave", () => {
      if (hovered !== spot) return;
      hovered = null;
      changed();
    });
    onTap(node, (isShift) => {
      const now = performance.now();
      const isSecond = last?.key === spot.key && now - last.at < DOUBLE_MS;
      // Wer mit einem Doppelklick ablegt, will es nicht gleich benutzen.
      const isSpent = isSecond && last?.hasPut === true;
      last = null;
      select(spot.key);
      if (isShift) shifted(spot);
      else if (isSpent) return;
      else if (isSecond) twice(spot);
      else last = { key: spot.key, at: now, hasPut: picked(spot) };
    });
    onRightTap(node, () => {
      select(spot.key);
      right(spot);
    });
  };
  const meant = () => (hovered?.item() != null || hovered?.slot != null ? hovered : at());
  return {
    at,
    meant,
    take() {
      const spot = meant();
      if (spot && spot.key !== key) select(spot.key);
      return spot;
    },
    under: () => hovered ?? at(),
    select,
    offer(next) {
      spots = next;
      for (const spot of next) if (!known.has(spot.node)) listen(spot);
      if (hovered && !next.includes(hovered)) hovered = null;
      if (key !== null && !next.some((spot) => spot.key === key)) select(next[0]?.key ?? null);
    },
    step(code) {
      const step = STEPS[code];
      if (!step) return false;
      hovered = null;
      // Anfang und Ende meinen immer die Fächer, nicht die Plätze um die Figur.
      const isEnd = step === "first" || step === "last";
      const ordered = spots.filter(({ place, slot }) => !isEnd || (place !== null && slot === null)).map((spot) => ({ spot, ...middleOf(spot) })).toSorted((a, b) => (Math.abs(a.y - b.y) > 2 ? a.y - b.y : a.x - b.x));
      const now = ordered.findIndex(({ spot }) => spot.key === key);
      select(ordered[now < 0 && !isEnd ? 0 : stepped(ordered, Math.max(0, now), step)]?.spot.key ?? null);
      return true;
    },
    looked: () => (hovered && performance.now() - since > LOOKED_MS ? hovered.item() : null),
    rest: () => void (hovered = null),
  };
}
