import type { EquipmentSlot, GameCommand, GameHandle, ItemId, PixelImage, PlayerState } from "../contracts";
import { drawGlyph, drawItem } from "../art/icons";
import { bestPiece, worthOf } from "../core/inventory";
import texts from "../../content/texte/oberflaeche.json";
import { button, el, onTap, pixelArt, replay, setText, setVar } from "./dom";
import { createDrags, type Cargo, type DropZone } from "./drag";
import { boostText, createEffect } from "./effect";
import { biteWait, foodFor, gadgetView, isRefusal, leftView, nextGrip, rightView, type LeftView, type RightView } from "./fight";
import type { Hands } from "./hands";
import { drawMouse } from "./pixels";
import { clear, FIXED, itemAt, placeOf, PLACES, put, settled, shift, takes } from "./places";
import { drawPlace } from "./signs";
import { holding, toBar, type Load } from "./stowing";
import type { Tooltip } from "./tooltip";
import { countOf, itemDef, itemName, ownPlayer } from "./views";

/** Womit jemand zielt. Danach zeigt die Leiste Maustasten oder J und K. */
export type AimsWith = "mouse" | "keys";

export interface Hotbar {
  readonly node: HTMLElement;
  /** Was man gerade an der Maus hängen hat. */
  readonly dragged: HTMLElement;
  /** `label`: Wie das Ding heißt, auf das die Maus zeigt, wenn ein Rechtsklick es benutzt. */
  update(player: PlayerState, aimsWith: AimsWith, label: string | null): void;
  /** Taste 1 bis 9. Zurück zum Werkzeug geht es mit 1. Nur ein Bauteil legt dieselbe Zahl auch wieder weg. */
  pick(place: number): void;
  turn(direction: 1 | -1): void;
  /** Q. */
  eat(): void;
  /** Von hier lässt sich etwas wegziehen, auf die Leiste oder auf einen Teil, den `addZone` kennt. */
  attachDrag(source: HTMLElement, cargo: (isHalf: boolean) => Cargo | null): void;
  addZone(zone: DropZone): void;
  /** Legt ein Ding auf einen Platz. Liefert `false`, wenn es dort nicht hingehört oder schon liegt. `load`: Wo es herkommt, etwa aus einer Truhe. */
  put(item: ItemId, place: number, load?: Load | null): boolean;
  /** Nimmt ein Ding von der Leiste. Liefert `false`, wenn es dort nicht oder fest liegt. */
  clear(item: ItemId): boolean;
  /** Der Platz unter der Maus, ab 0. `null`: Sie ist nicht auf der Leiste. */
  pointed(): number | null;
  /** Legt, was auf einem Platz liegt, auf einen anderen. */
  shift(from: number, to: number): boolean;
  clearPlace(place: number): void;
  /** Bricht das Ziehen ab. Liefert, ob gerade jemand zieht. */
  cancelDrag(): boolean;
  destroy(): void;
}

interface Slot {
  readonly node: HTMLButtonElement;
  readonly count: HTMLElement;
  readonly picture: HTMLElement;
  /** Güsse im Hilfsmittel, wenn hier eines liegt. */
  readonly level: HTMLElement;
}
const WORN = ["melee", "ranged", "gadget"] as const;
/** So viele Rechenschritte bekommt die Spiellogik, Neues einzuordnen, bevor die Leiste noch einmal fragt. */
const PATIENCE = 30;

/** Was an der Maus hängt und aus einem Fach kommt. */
const loaded = ({ item, count, from }: Cargo): Load | null => from && { item, count, from };

/** Volle und leere Tropfen. Eine Zahl müsste man lesen, die sieht man. */
const drops = (full: number, total: number) => Array.from({ length: total }, (_, index) => el("i", index < full ? "drop full" : "drop"));

/** Zeichnet nur neu, wenn sich das Bild ändert. */
const show = (picture: HTMLElement, id: string, draw: () => PixelImage, scale = 3) => {
  if (picture.dataset.shown === id) return;
  picture.dataset.shown = id;
  picture.replaceChildren(pixelArt(draw(), scale));
};

const createPlate = (side: "left" | "right", key: string) => {
  const picture = el("span", "picture");
  const label = el("span", "does");
  const amount = el("span", "amount");
  const press = el("span", "press", pixelArt(drawMouse(side), 2, "mouse"), el("kbd", "", key));
  const node = el("div", `plate plate-${side}`, press, picture, el("span", "words", label, amount));
  return { node, picture, label, amount };
};

/**
 * Unten in der Mitte: was man in die Hand nehmen kann, und an beiden Enden, was die linke und die rechte Maustaste damit tun.
 * Platz 1 bis 3 sind fest, 4 bis 9 füllt jeder selbst. Das Hilfsmittel und Essen, das keinen Platz hat, stehen nur da, wenn es
 * sie gibt.
 */
export function createHotbar(game: GameHandle, tooltip: Tooltip, hands: Hands, note: (text: string) => void): Hotbar {
  const { content } = game;
  const words = texts.hotbar;
  const noneOf = (item: ItemId) => (words.noneOf as Readonly<Partial<Record<ItemId, string>>>)[item] ?? words.none;

  /* ---- Auswählen ---- */

  const say = (refusal: string | null) => {
    if (refusal !== null) note(refusal);
  };
  const pickWorn = (slot: EquipmentSlot) => {
    const item = ownPlayer(game).fighter?.equipment[slot] ?? null;
    say(item === null ? words.places[slot].empty : hands.take(item));
  };
  const pick = (place: number) => {
    if (place === 0) return hands.grip({ hand: "tool", placeable: null });
    if (place === 1) return pickWorn("melee");
    if (place === 2) return pickWorn("ranged");
    const item = itemAt(content, ownPlayer(game), place);
    say(item === null ? words.free.how : hands.take(item));
  };
  const eat = () => say(hands.eat());

  /* ---- Plätze ---- */

  const createSlot = (label: string, key: string, onPick: () => void, about: () => readonly HTMLElement[]): Slot => {
    const count = el("span", "count");
    const picture = el("span", "picture");
    const level = el("span", "drops");
    const node = button("slot", label, ...(key ? [el("kbd", "", key)] : []), picture, count, level);
    onTap(node, onPick);
    tooltip.attach(node, about);
    return { node, count, picture, level };
  };
  const about = (item: ItemId, how: string) => [el("strong", "", itemName(content, item)), el("p", "", content.texts.items[item]?.description ?? ""), el("small", "", how)];
  /** Verbessertes sieht auch hier so aus. */
  const showItem = (picture: HTMLElement, item: ItemId, scale?: number) => {
    const piece = bestPiece(ownPlayer(game).inventory, item);
    show(picture, `${item} ${worthOf(piece)}`, () => drawItem(itemDef(content, item), piece), scale);
  };

  const tool = createSlot(words.tool.name, "1", () => pick(0), () => {
    const item = itemAt(content, ownPlayer(game), 0);
    return item ? about(item, words.tool.how) : [el("strong", "", words.tool.name), el("p", "", words.tool.bare)];
  });
  const worn = WORN.map((place, index) => ({
    place,
    ...createSlot(words.places[place].name, place === "gadget" ? "" : String(index + 2), () => pickWorn(place), () => {
      const item = ownPlayer(game).fighter?.equipment[place] ?? null;
      return item ? about(item, words.places[place].how) : [el("strong", "", words.places[place].name), el("p", "", words.places[place].empty)];
    }),
  }));
  const gear = el("div", "gear", tool.node, ...worn.map(({ node }) => node));

  /** Wirkt ein Gericht noch, steht es dabei. */
  const boostLine = (item: ItemId | null) => {
    const boost = ownPlayer(game).fighter?.boost;
    return !boost || (item !== null && item !== boost.food) ? [] : [el("small", "", boostText(itemName(content, boost.food), boost.secondsLeft))];
  };
  /** Wie viele Güsse in einem Hilfsmittel sind, und ob es gerade zu gebrauchen ist. */
  const showLevel = ({ node: slot, level }: Slot, player: PlayerState, item: ItemId | null) => {
    const view = item === null ? null : gadgetView(content, player, item);
    const next = view ? `${view.full}/${view.total}` : "";
    slot.classList.toggle("waits", view !== null && !view.isReady);
    if ((level.dataset.shown ?? "") === next) return;
    level.dataset.shown = next;
    level.replaceChildren(...(view ? drops(view.full, view.total) : []));
  };
  /** Wie man benutzt, was auf einem eigenen Platz liegt. */
  const howTo = (item: ItemId, place: number) => {
    if (countOf(ownPlayer(game).inventory, item) === 0) return noneOf(item);
    const def = itemDef(content, item);
    if (def.kind === "weapon") return words.places[def.slot].how;
    if (def.kind === "gadget") return words.places.gadget.how;
    return def.kind === "food" ? words.food.byNumber.replace("{number}", String(place + 1)) : words.how;
  };
  const own = Array.from({ length: PLACES - FIXED }, (_, index) => {
    const place = index + FIXED;
    const slot = createSlot(words.free.name, String(place + 1), () => pick(place), () => {
      const item = itemAt(content, ownPlayer(game), place);
      return item ? [...about(item, howTo(item, place)), ...boostLine(item)] : [el("strong", "", words.free.name), el("p", "", words.free.how)];
    });
    const quick = el("kbd", "quick", words.food.key);
    return { ...slot, place, quick };
  });
  const food = createSlot(words.food.name, words.food.key, eat, () => {
    const player = ownPlayer(game);
    const next = foodFor(content, player);
    return [...(isRefusal(next) ? [el("strong", "", words.food.name), el("p", "", words.food[next])] : about(next, words.food.how)), ...boostLine(null)];
  });
  food.node.classList.add("food", "hidden");

  /* ---- Ziehen ---- */

  const numbered = [tool, ...worn.slice(0, 2), ...own];
  const gadgetSlot = worn[2];
  const placeUnder = (target: Element | null) => numbered.findIndex((slot) => slot.node.contains(target));
  const order = (commands: readonly GameCommand[]) => {
    for (const command of commands) game.dispatch(command);
    return commands.length > 0;
  };
  const putCommands = (item: ItemId, place: number, load: Load | null) => (load ? toBar(content, ownPlayer(game), load, place) : put(content, ownPlayer(game), item, place));
  const drags = createDrags((item) => drawItem(itemDef(content, item), bestPiece(ownPlayer(game).inventory, item)));
  drags.addZone({
    over(cargo, target) {
      tooltip.hide();
      const load = loaded(cargo);
      const owner = load ? holding(ownPlayer(game), load) : ownPlayer(game);
      const over = placeUnder(target);
      numbered.forEach(({ node: slot }, place) => {
        const isFitting = takes(content, owner, cargo.item, place);
        slot.classList.toggle("takes", isFitting);
        slot.classList.toggle("refuses", !isFitting);
        slot.classList.toggle("over", isFitting && place === over);
      });
      return null;
    },
    drop(cargo, target) {
      const { item, bar } = cargo;
      const to = placeUnder(target);
      const player = ownPlayer(game);
      if (to < 0) {
        // Daneben auf der Leiste ist kein Wegwerfen, nur verfehlt, und außerhalb des Fensters auch.
        return node.contains(target);
      }
      const slot = numbered[to]?.node;
      if (order(bar === null ? putCommands(item, to, loaded(cargo)) : shift(content, player, bar, to)) && slot) replay(slot, "landed");
      return true;
    },
    end() {
      for (const { node: slot } of numbered) slot.classList.remove("takes", "refuses", "over");
    },
  });
  // Geordnet wird mit offenem Fenster. Im Kampf soll ein verrutschter Klick nichts umräumen.
  const isOpen = () => node.parentElement?.classList.contains("desk-open") ?? false;
  numbered.forEach((slot, place) =>
    drags.attach(slot.node, (isHalf) => {
      const item = isHalf || !isOpen() || place === 0 ? null : itemAt(content, ownPlayer(game), place);
      return item === null ? null : { item, count: 1, from: null, bar: place };
    }),
  );

  /* ---- Was die beiden Maustasten tun ---- */

  const left = createPlate("left", texts.actions.mine.key);
  const right = createPlate("right", texts.actions.build.key);

  const showLeft = ({ does, item, windup, isBusy }: LeftView) => {
    if (item) showItem(left.picture, item, 2);
    else show(left.picture, "", () => drawGlyph("mine"), 2);
    setText(left.label, words.does[windup >= 1 ? "heavy" : does]);
    left.node.classList.toggle("busy", isBusy);
    setVar(left.node, "--windup", windup.toFixed(2));
  };
  const showRight = ({ does, item, count, total, isBusy }: RightView, objectLabel: string | null) => {
    if (item) showItem(right.picture, item, 2);
    else show(right.picture, does === "interact" ? "interact" : "", () => drawGlyph(does === "interact" ? "interact" : "build"), 2);
    setText(right.label, does === "interact" && objectLabel ? objectLabel : words.does[does]);
    right.node.classList.toggle("idle", does === "none" || (does === "build" && count === 0));
    right.node.classList.toggle("busy", isBusy);
    const amount = does === "build" ? `×${count}` : total > 0 ? `${count}/${total}` : "";
    if (right.amount.dataset.shown !== amount) {
      right.amount.dataset.shown = amount;
      right.amount.replaceChildren(...(total > 0 ? drops(count, total) : [amount]));
    }
  };

  const effect = createEffect(game, tooltip);
  // Die Plätze bleiben in der Mitte. Die Schilder daneben sind so breit wie ihr Wort und schieben nichts.
  const belt = el("div", "belt", gear, el("div", "parts-in-reach", ...own.map((slot) => slot.node)), food.node);
  const node = el("div", "hotbar", el("div", "flank-left", left.node), belt, el("div", "flank-right", right.node, effect.node));
  let hadFood = "";
  let askedAt = -Infinity;

  /** Neues legt sich selbst dazu. Wer gerade nichts tun kann, bekommt es danach. */
  const settle = (player: PlayerState) => {
    if (player.blackout || player.presence !== "here" || game.state.tick - askedAt < PATIENCE) return;
    const hotbar = settled(content, player);
    if (!hotbar) return;
    askedAt = game.state.tick;
    game.dispatch({ type: "arrangeHotbar", hotbar });
  };

  const showWorn = (player: PlayerState) => {
    const { fighter } = player;
    const isTool = (fighter?.hand ?? "tool") === "tool";
    const best = itemAt(content, player, 0);
    if (best) showItem(tool.picture, best);
    else show(tool.picture, "", () => drawGlyph("mine"));
    tool.node.classList.toggle("in-hand", isTool && player.selectedPlaceable === null);
    for (const entry of worn) {
      const { place, node: slot, picture } = entry;
      const item = fighter?.equipment[place] ?? null;
      if (item) showItem(picture, item);
      else show(picture, "", () => drawPlace(place));
      slot.classList.toggle("none", item === null);
      slot.classList.toggle("in-hand", item !== null && (place === "gadget" ? !isTool : fighter?.hand === place));
      showLevel(entry, player, item);
    }
    gadgetSlot?.node.classList.toggle("hidden", !fighter?.equipment.gadget);
  };

  const showOwn = (player: PlayerState) => {
    for (const entry of own) {
      const { place, node: slot, picture, count } = entry;
      const item = itemAt(content, player, place);
      const owned = item === null ? 0 : countOf(player.inventory, item);
      const kind = item === null ? null : itemDef(content, item).kind;
      if (item) showItem(picture, item);
      else if (picture.dataset.shown) {
        delete picture.dataset.shown;
        picture.replaceChildren();
      }
      const label = item === null ? words.free.name : itemName(content, item);
      if (slot.getAttribute("aria-label") !== label) slot.setAttribute("aria-label", label);
      setText(count, owned > 0 && kind !== "weapon" && kind !== "gadget" ? String(owned) : "");
      showLevel(entry, player, owned > 0 ? item : null);
      slot.classList.toggle("none", owned === 0);
      slot.classList.toggle("part", kind === "placeable");
      slot.classList.toggle("in-hand", item !== null && kind !== "gadget" && hands.isUsed(item));
    }
  };

  const showFood = (player: PlayerState) => {
    const { fighter } = player;
    const next = foodFor(content, player);
    const shown = isRefusal(next) ? (content.items.find(({ id, kind }) => kind === "food" && countOf(player.inventory, id) > 0)?.id ?? null) : next;
    const eating = fighter?.action?.kind === "eat" ? fighter.action.food : null;
    const place = shown === null ? null : placeOf(content, player, shown);
    const wait = biteWait(content, player).toFixed(2);
    setVar(food.node, "--wait", wait);
    for (const { place: at, node: slot, quick } of own) {
      const item = itemAt(content, player, at);
      setVar(slot, "--wait", item !== null && itemDef(content, item).kind === "food" ? wait : "0.00");
      const isNext = shown !== null && at === place;
      if (isNext !== quick.isConnected) {
        if (isNext) slot.append(quick);
        else quick.remove();
      }
      if (eating && hadFood !== eating && item === eating) replay(slot, "eaten");
    }
    // Liegt es schon auf einem Platz, steht Q dort dabei. Ein zweites Bild davon braucht niemand.
    const alone = place === null ? shown : null;
    food.node.classList.toggle("hidden", alone === null);
    if (alone) showItem(food.picture, alone);
    setText(food.count, shown ? String(countOf(player.inventory, shown)) : "");
    food.node.classList.toggle("none", isRefusal(next));
    if (eating && hadFood !== eating) replay(food.node, "eaten");
    hadFood = eating ?? "";
  };

  return {
    node,
    dragged: drags.node,
    update(player, aimsWith, label) {
      node.dataset.aims = aimsWith;
      settle(player);
      showWorn(player);
      showOwn(player);
      showFood(player);
      effect.update(player);
      showLeft(leftView(content, game.state, player));
      showRight(rightView(content, player, aimsWith === "mouse" && label !== null), label);
    },
    pick,
    turn(direction) {
      const next = nextGrip(content, ownPlayer(game), direction);
      if (next) hands.grip(next);
    },
    eat,
    attachDrag: drags.attach,
    addZone: drags.addZone,
    put: (item, place, load = null) => {
      const slot = numbered[place]?.node;
      const isPut = order(putCommands(item, place, load));
      if (isPut && slot) replay(slot, "landed");
      return isPut;
    },
    clear(item) {
      const player = ownPlayer(game);
      // Eine Waffe, die man trägt, kann dazu noch auf einem eigenen Platz liegen. Nur der lässt sich leeren.
      const place = own.find((slot) => itemAt(content, player, slot.place) === item)?.place;
      return place !== undefined && order(clear(player, place));
    },
    pointed() {
      const place = numbered.findIndex((slot) => slot.node.matches(":hover"));
      return place < 0 ? null : place;
    },
    shift: (from, to) => order(shift(content, ownPlayer(game), from, to)),
    clearPlace: (place) => void order(clear(ownPlayer(game), place)),
    cancelDrag() {
      const wasActive = drags.isActive();
      drags.cancel();
      return wasActive;
    },
    destroy: drags.destroy,
  };
}
