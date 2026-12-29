import type { EquipmentSlot, GameHandle, ItemId, PixelImage, PlayerState } from "../contracts";
import { drawGlyph, drawItem } from "../art/icons";
import texts from "../../content/texte/oberflaeche.json";
import { button, el, onTap, pixelArt, replay, setText, setVar } from "./dom";
import { foodFor, gadgetOf, isRefusal, leftView, nextGrip, numberOfPart, rightView, type Grip, type LeftView, type RightView } from "./fight";
import { drawMouse } from "./pixels";
import { drawPlace } from "./signs";
import type { Tooltip } from "./tooltip";
import { countOf, hotbarView, itemDef, itemName, nextPlaceable, ownPlayer } from "./views";

/** Womit jemand zielt. Danach zeigt die Leiste Maustasten oder J und K. */
export type AimsWith = "mouse" | "keys";

export interface Hotbar {
  readonly node: HTMLElement;
  /** `label`: Wie das Ding heißt, auf das die Maus zeigt, wenn ein Rechtsklick es benutzt. */
  update(player: PlayerState, aimsWith: AimsWith, label: string | null): void;
  /** Taste 1 bis 9. Dieselbe noch einmal legt weg, was in der Hand ist. */
  pick(index: number): void;
  turn(direction: 1 | -1): void;
  /** Q. */
  eat(): void;
}

interface Slot {
  readonly node: HTMLButtonElement;
  readonly count: HTMLElement;
  readonly picture: HTMLElement;
}
const PLACES = ["melee", "ranged", "gadget"] as const;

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
 * Die Plätze für Waffen gibt es, sobald man kämpfen kann.
 */
export function createHotbar(game: GameHandle, tooltip: Tooltip, note: (text: string) => void): Hotbar {
  const { content } = game;
  const words = texts.hotbar;

  /* ---- Auswählen ---- */

  const grip = ({ hand, placeable }: Grip) => {
    const { fighter, selectedPlaceable } = ownPlayer(game);
    if (fighter && fighter.hand !== hand) game.dispatch({ type: "takeInHand", hand });
    // Das Bauteil bleibt gewählt, während man eine Waffe hält.
    if (hand === "tool" && placeable !== selectedPlaceable) game.dispatch({ type: "selectPlaceable", item: placeable });
  };
  const pickPart = (index: number) => {
    const player = ownPlayer(game);
    const slot = hotbarView(content, player)[index];
    if (!slot) return;
    const isInHand = slot.inHand && (player.fighter?.hand ?? "tool") === "tool";
    if (slot.count === 0 && !isInHand) note(`${itemName(content, slot.item)}: ${words.none}`);
    else grip({ hand: "tool", placeable: isInHand ? null : slot.item });
  };
  const pickTool = () => grip({ hand: "tool", placeable: null });
  const pickPlace = (place: EquipmentSlot) => {
    const { fighter } = ownPlayer(game);
    if (!fighter) return;
    if (fighter.equipment[place] === null) note(words.places[place].empty);
    else if (place !== "gadget") grip({ hand: fighter.hand === place ? "tool" : place, placeable: ownPlayer(game).selectedPlaceable });
    else if (fighter.hand === "tool") {
      // Das Hilfsmittel wirkt nur neben einer Waffe. Also nimmt man eine dazu.
      const weapon = (["melee", "ranged"] as const).find((slot) => fighter.equipment[slot] !== null);
      if (weapon) grip({ hand: weapon, placeable: null });
      else note(words.needsWeapon);
    }
  };
  const eat = () => {
    if (!ownPlayer(game).fighter) return;
    const food = foodFor(content, ownPlayer(game));
    if (isRefusal(food)) note(words.food[food]);
    else game.dispatch({ type: "eat", item: food });
  };

  /* ---- Plätze ---- */

  const createSlot = (label: string, key: string, onPick: () => void, about: () => readonly HTMLElement[]): Slot => {
    const count = el("span", "count");
    const picture = el("span", "picture");
    const node = button("slot", label, ...(key ? [el("kbd", "", key)] : []), picture, count);
    onTap(node, onPick);
    tooltip.attach(node, about);
    return { node, count, picture };
  };
  const about = (item: ItemId, how: string) => [el("strong", "", itemName(content, item)), el("p", "", content.texts.items[item]?.description ?? ""), el("small", "", how)];
  const showItem = (picture: HTMLElement, item: ItemId, scale?: number) => show(picture, item, () => drawItem(itemDef(content, item)), scale);

  const tool = createSlot(words.tool.name, "1", pickTool, () => {
    const { item } = leftView(content, game.state, { ...ownPlayer(game), fighter: undefined });
    return item ? about(item, words.tool.how) : [el("strong", "", words.tool.name), el("p", "", words.tool.bare)];
  });
  const places = PLACES.map((place, index) => ({
    place,
    ...createSlot(words.places[place].name, place === "gadget" ? "" : String(index + 2), () => pickPlace(place), () => {
      const item = ownPlayer(game).fighter?.equipment[place] ?? null;
      return item ? about(item, words.places[place].how) : [el("strong", "", words.places[place].name), el("p", "", words.places[place].empty)];
    }),
  }));
  const gear = el("div", "gear hidden", tool.node, ...places.map(({ node }) => node));

  const parts = hotbarView(content, ownPlayer(game)).map(({ item }, index) => {
    const slot = createSlot(itemName(content, item), String(index + 1), () => pickPart(index), () => about(item, countOf(ownPlayer(game).inventory, item) > 0 ? words.how : words.none));
    showItem(slot.picture, item);
    return slot;
  });
  const food = createSlot(words.food.name, words.food.key, eat, () => {
    const player = ownPlayer(game);
    const next = foodFor(content, player);
    const boost = player.fighter?.boost;
    return [
      ...(isRefusal(next) ? [el("strong", "", words.food.name), el("p", "", words.food[next])] : about(next, words.food.how)),
      ...(boost ? [el("small", "", words.food.boost.replace("{food}", itemName(content, boost.food)).replace("{minutes}", String(Math.ceil(boost.secondsLeft / 60))))] : []),
    ];
  });
  food.node.classList.add("food", "hidden");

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
  const showRight = ({ does, item, count, total }: RightView, objectLabel: string | null) => {
    if (item) showItem(right.picture, item, 2);
    else show(right.picture, does === "interact" ? "interact" : "", () => drawGlyph(does === "interact" ? "interact" : "build"), 2);
    setText(right.label, does === "interact" && objectLabel ? objectLabel : words.does[does]);
    right.node.classList.toggle("nothing", does === "none" || (does === "build" && count === 0));
    const amount = does === "build" ? `×${count}` : total > 0 ? `${count}/${total}` : "";
    if (right.amount.dataset.shown !== amount) {
      right.amount.dataset.shown = amount;
      right.amount.replaceChildren(...(total > 0 ? Array.from({ length: total }, (_, index) => el("i", index < count ? "drop full" : "drop")) : [amount]));
    }
  };

  const node = el("div", "hotbar", left.node, gear, el("div", "parts-in-reach", ...parts.map((part) => part.node)), food.node, right.node);
  let hadFighter: boolean | null = null;
  let hadFood = "";

  return {
    node,
    update(player, aimsWith, label) {
      const { fighter } = player;
      node.dataset.aims = aimsWith;
      const isTool = (fighter?.hand ?? "tool") === "tool";
      if (hadFighter !== Boolean(fighter)) {
        hadFighter = Boolean(fighter);
        gear.classList.toggle("hidden", !fighter);
        parts.forEach((part, index) => {
          const number = numberOfPart(index, Boolean(fighter));
          const key = part.node.querySelector("kbd");
          if (key) setText(key, String(number ?? ""));
          key?.classList.toggle("hidden", number === null);
        });
      }
      hotbarView(content, player).forEach(({ count, inHand }, index) => {
        const slot = parts[index];
        if (!slot) return;
        setText(slot.count, count > 0 ? String(count) : "");
        slot.node.classList.toggle("none", count === 0);
        slot.node.classList.toggle("in-hand", inHand && isTool);
      });
      if (fighter) {
        const best = leftView(content, game.state, { ...player, fighter: undefined }).item;
        if (best) showItem(tool.picture, best);
        else show(tool.picture, "", () => drawGlyph("mine"));
        tool.node.classList.toggle("in-hand", isTool && player.selectedPlaceable === null);
        for (const { place, node: slot, picture, count } of places) {
          const item = fighter.equipment[place];
          if (item) showItem(picture, item);
          else show(picture, "", () => drawPlace(place));
          slot.classList.toggle("none", item === null);
          slot.classList.toggle("in-hand", item !== null && (place === "gadget" ? !isTool : fighter.hand === place));
          if (place === "gadget") setText(count, item && gadgetOf(content, item) ? String(fighter.charges[item] ?? 0) : "");
        }
        const next = foodFor(content, player);
        const shown = isRefusal(next) ? (content.items.find(({ id, kind }) => kind === "food" && countOf(player.inventory, id) > 0)?.id ?? null) : next;
        const eating = fighter.action?.kind === "eat" ? fighter.action : null;
        food.node.classList.toggle("hidden", !shown && !fighter.boost && !eating);
        const picture = eating?.food ?? shown ?? fighter.boost?.food;
        if (picture) showItem(food.picture, picture);
        setText(food.count, shown ? String(countOf(player.inventory, shown)) : "");
        food.node.classList.toggle("none", isRefusal(next));
        food.node.classList.toggle("boosted", fighter.boost !== null);
        if (eating && hadFood !== eating.food) replay(food.node, "eaten");
        hadFood = eating?.food ?? "";
      } else food.node.classList.add("hidden");
      showLeft(leftView(content, game.state, player));
      showRight(rightView(content, player, aimsWith === "mouse" && label !== null), label);
    },
    pick(index) {
      if (!ownPlayer(game).fighter) pickPart(index);
      else if (index === 0) pickTool();
      else if (index === 1) pickPlace("melee");
      else if (index === 2) pickPlace("ranged");
      else pickPart(index - 3);
    },
    turn(direction) {
      const player = ownPlayer(game);
      if (player.fighter) {
        const next = nextGrip(content, player, direction);
        if (next) grip(next);
        return;
      }
      const item = nextPlaceable(content, player, direction);
      if (item !== null && item !== player.selectedPlaceable) game.dispatch({ type: "selectPlaceable", item });
    },
    eat,
  };
}
