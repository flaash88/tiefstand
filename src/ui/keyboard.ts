import type { Vec2 } from "../contracts";
import type { Action, ActionPresses } from "./actions";
import type { BagTab } from "./bag";
import { createDoubleTap } from "./fight";

const MOVE = {
  left: ["ArrowLeft", "KeyA"],
  right: ["ArrowRight", "KeyD"],
  up: ["ArrowUp", "KeyW"],
  down: ["ArrowDown", "KeyS"],
} as const;

const ACTIONS: Readonly<Record<string, Action>> = { Space: "jump", KeyJ: "mine", KeyK: "build", KeyE: "interact", ShiftLeft: "dodge", ShiftRight: "dodge" };
const TABS: Readonly<Record<string, BagTab>> = { KeyI: "carried", KeyC: "craft", KeyB: "build" };

/** Wer diese Tasten nimmt, hat die rechte Hand nicht an der Maus. */
const AUTO_AIM = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "KeyJ", "KeyK"]);

const isIn = (codes: readonly string[], code: string) => codes.includes(code);
const MOVE_KEYS = new Set<string>(Object.values(MOVE).flat());

export interface KeyboardOptions {
  readonly presses: ActionPresses;
  /** Ein Gespräch läuft und nimmt die Taste. Dann bewegt sie nichts und öffnet nichts. */
  talk(event: KeyboardEvent): boolean;
  toggleBag(tab: BagTab): void;
  /** M. */
  toggleChart(): void;
  /** Esc. */
  close(): void;
  /** Taste 1 bis 9, gezählt ab 0. */
  pickSlot(index: number): void;
  toggleFullscreen(): void;
  /** Q. */
  eat(): void;
  now(): number;
  /** Jemand spielt mit der Tastatur. */
  onUse(): void;
  /** Jemand arbeitet nur mit Tasten: Das Spiel soll selbst zielen. */
  onAutoAim(): void;
  /** Jemand steuert mit diesen Tasten. */
  onSteer?(hand: "letters" | "arrows"): void;
}

export interface Keyboard {
  direction(): Vec2;
  release(): void;
  destroy(): void;
}

export function createKeyboard(target: Window, options: KeyboardOptions): Keyboard {
  const { presses, talk, toggleBag, toggleChart, close, pickSlot, toggleFullscreen, eat, now, onUse, onAutoAim, onSteer } = options;
  const isSecondTap = createDoubleTap(now);
  const held = new Set<string>();
  /** Losgelaufen, während noch etwas anderes die Tasten hatte, etwa die Eröffnung. Danach muss man nicht neu drücken. */
  const early = new Set<string>();
  const isHeld = (codes: readonly string[]) => codes.some((code) => held.has(code));

  const down = (event: KeyboardEvent) => {
    const { code } = event;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (talk(event)) {
      event.preventDefault();
      if (MOVE_KEYS.has(code) && !event.repeat) early.add(code);
      onUse();
      return;
    }
    const action = ACTIONS[code];
    const tab = TABS[code];
    const slot = /^(?:Digit|Numpad)([1-9])$/.exec(code)?.[1];
    if (!MOVE_KEYS.has(code) && !action && !tab && !slot && code !== "Escape" && code !== "KeyF" && code !== "KeyQ" && code !== "KeyM") return;
    event.preventDefault();
    // Beim Halten schickt der Browser den Druck immer wieder. Es zählt nur der erste.
    if (event.repeat) {
      if (early.has(code)) held.add(code);
      return;
    }
    early.delete(code);
    if (AUTO_AIM.has(code)) onAutoAim();
    if (action) presses.press(action, code);
    else if (slot) pickSlot(Number(slot) - 1);
    else if (code === "KeyF") toggleFullscreen();
    else if (code === "KeyQ") eat();
    else if (code === "KeyM") toggleChart();
    else if (tab) toggleBag(tab);
    else if (code === "Escape") close();
    else {
      held.add(code);
      const way = isIn(MOVE.left, code) ? "left" : isIn(MOVE.right, code) ? "right" : null;
      if (way && isSecondTap(way)) {
        // Ein kurzer Druck wie jeder andere. Die Richtung hält man ohnehin gerade.
        presses.press("dodge", "double-tap");
        presses.lift("double-tap");
      }
    }
    if (MOVE_KEYS.has(code)) onSteer?.(code.startsWith("Arrow") ? "arrows" : "letters");
    onUse();
  };
  const up = ({ code }: KeyboardEvent) => {
    held.delete(code);
    early.delete(code);
    presses.lift(code);
  };

  target.addEventListener("keydown", down);
  target.addEventListener("keyup", up);

  return {
    direction: () => ({
      x: Number(isHeld(MOVE.right)) - Number(isHeld(MOVE.left)),
      y: Number(isHeld(MOVE.down)) - Number(isHeld(MOVE.up)),
    }),
    release: () => held.clear(),
    destroy() {
      target.removeEventListener("keydown", down);
      target.removeEventListener("keyup", up);
    },
  };
}
