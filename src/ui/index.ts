import { IDLE_INPUT, type InputSource, type MapObject, type MapObjectKind, type PlayerState } from "../contracts";
import type { MountUi } from "../contracts/modules";
import { drawGlyph, drawItem } from "../art/icons";
import texts from "../../content/texte/oberflaeche.json";
import { createActionPresses, type Action } from "./actions";
import { createBag } from "./bag";
import { createDialog } from "./dialog";
import { button, el, onTap, pixelArt, setText, setVar } from "./dom";
import { createHud } from "./hud";
import { createKeyboard } from "./keyboard";
import { createRotateHint } from "./rotate";
import { createSluice } from "./sluice";
import { createActionPad, createStick } from "./touch";
import styles from "./ui.css?inline";
import { countOf, dialogView, itemDef, miningView, ownPlayer } from "./views";

/** Daumenstick, Knöpfe und Tastatur liefern dieselbe Eingabe. Anzeige und Tasche lesen nur, was im Zustand steht. */
export const mountUi: MountUi = (root, game) => {
  const { content } = game;
  const listeners = new AbortController();
  const { signal } = listeners;

  const presses = createActionPresses(() => performance.now(), pressed);
  const stick = createStick();
  const pad = createActionPad(presses);
  const hud = createHud(game);
  /** Tasche und Schleuse liegen beide rechts. Es ist immer nur eine offen. */
  const sideToggled = () => {
    root.classList.toggle("side-open", bag.isOpen() || sluice.isOpen());
    presses.releaseAll();
  };
  const bag = createBag(game, (isOpen) => {
    if (isOpen) sluice.close();
    sideToggled();
  });
  const sluice = createSluice(game, hud, (isOpen) => {
    if (isOpen) bag.close();
    sideToggled();
  });
  const bagButton = button("square bag-button", texts.hud.bag, pixelArt(drawGlyph("bag"), 3));
  onTap(bagButton, () => bag.open());

  const dialog = createDialog(game, (isOpen) => {
    root.classList.toggle("talking", isOpen);
    // Beides Mal: Der Druck, der ein Gespräch öffnet oder beendet, soll danach nichts mehr benutzen.
    presses.releaseAll();
    if (isOpen) closeSide();
  });
  const closeSide = () => {
    bag.close();
    sluice.close();
  };

  const useTouch = (isTouch: boolean) => {
    root.dataset.controls = isTouch ? "touch" : "keys";
  };
  const keyboard = createKeyboard(window, {
    presses,
    talk: (event) => dialog.handleKey(event) || sluice.handleKey(event),
    toggleBag: bag.toggle,
    close: closeSide,
    onUse: () => useTouch(false),
  });
  useTouch(window.matchMedia("(pointer: coarse)").matches);

  const releaseAll = () => {
    stick.release();
    keyboard.release();
    presses.releaseAll();
  };
  const rotate = createRotateHint(game, releaseAll);

  root.append(el("style", "", styles), ...hud.nodes, stick.node, pad.node, bagButton, bag.node, sluice.node, dialog.node, rotate.node);

  window.addEventListener("pointerdown", ({ pointerType }) => pointerType !== "mouse" && useTouch(true), { signal, capture: true });
  // Beim App-Wechsel kommt kein Loslassen an, sonst liefe die Figur von allein weiter.
  window.addEventListener("blur", releaseAll, { signal });
  document.addEventListener("visibilitychange", releaseAll, { signal });
  root.addEventListener("contextmenu", (event) => event.preventDefault(), { signal });

  function pressed(action: Action): void {
    const player = ownPlayer(game);
    if (action === "mine" && miningView(content, game.world, game.focusOf(player.id), player) === "tooHard") {
      hud.note(texts.notes.tooHard);
    }
    if (action === "build") {
      if (player.selectedPlaceable === null) bag.open("build");
      else if (countOf(player.inventory, player.selectedPlaceable) === 0) hud.note(texts.notes.usedUp);
    }
  }
  const stopListening = game.events.on("commandRejected", ({ player, reason }) => {
    if (player === game.localPlayer) hud.note(texts.notes[reason]);
  });

  const objects = new Map<string, MapObject>(content.map.objects.map((object) => [object.id, object]));
  const objectLabels: Readonly<Record<MapObjectKind, string>> = texts.objects;
  let shownPlaceable: string | null = null;

  const updatePad = (player: PlayerState) => {
    const focus = game.focusOf(player.id);
    const { mine, build, interact } = pad.buttons;

    mine.node.dataset.mining = miningView(content, game.world, focus, player);
    setVar(mine.node, "--progress", focus.miningProgress.toFixed(2));

    const nearby = focus.nearbyObject === null ? undefined : objects.get(focus.nearbyObject);
    interact.node.classList.toggle("hidden", !nearby);
    if (nearby) setText(interact.label, objectLabels[nearby.kind]);

    const selected = player.selectedPlaceable;
    if (selected !== shownPlaceable) {
      shownPlaceable = selected;
      build.icon.replaceChildren(
        pixelArt(selected === null ? drawGlyph("build") : drawItem(itemDef(content, selected)), 2),
      );
    }
    setText(build.label, selected === null ? "" : `×${countOf(player.inventory, selected)}`);
    for (const [action, { node }] of Object.entries(pad.buttons)) {
      node.classList.toggle("pressed", presses.isDown(action as Action));
    }
    return focus;
  };

  let frame = 0;
  const update = () => {
    frame = requestAnimationFrame(update);
    dialog.update();
    const player = ownPlayer(game);
    hud.update(player);
    sluice.update(player);
    bag.update(player, updatePad(player).inHarbor);
  };
  update();

  const input: InputSource = {
    read() {
      // Wer redet, steht still. Direkt aus dem Zustand, das Fenster folgt erst mit dem nächsten Bild.
      if (dialogView(game)) return IDLE_INPUT;
      const thumb = stick.direction();
      const keys = keyboard.direction();
      return {
        moveX: thumb.x || keys.x,
        moveY: thumb.y || keys.y,
        jump: presses.isDown("jump"),
        mine: presses.isDown("mine"),
        build: presses.isDown("build"),
        interact: presses.isDown("interact"),
      };
    },
  };

  return {
    input,
    destroy() {
      cancelAnimationFrame(frame);
      releaseAll();
      closeSide();
      listeners.abort();
      stopListening();
      keyboard.destroy();
      bag.destroy();
      sluice.destroy();
      hud.destroy();
      rotate.destroy();
      root.replaceChildren();
    },
  };
};
