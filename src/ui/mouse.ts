import type { Vec2 } from "../contracts";
import type { Action, ActionPresses } from "./actions";

const LEFT = { bit: 1, source: "mouse-left" } as const;
const RIGHT = { bit: 2, source: "mouse-right" } as const;

/** So weit muss das Rad drehen, damit es zählt, in CSS-Pixeln. Eine Raste sind rund 100, Touchpads schicken viele kleine Werte. */
const WHEEL_STEP = 60;
const WHEEL_LINE = 33;
/** Nach dieser Ruhe beginnt das Rad von vorn. */
const WHEEL_IDLE_MS = 250;

export interface MouseOptions {
  now(): number;
  readonly presses: ActionPresses;
  /** Liegt an dieser Stelle die Welt oder ein Fenster? */
  isWorld(target: EventTarget | null): boolean;
  /** Was ein Rechtsklick gerade heißt. */
  rightAction(): Action;
  turnWheel(direction: 1 | -1): void;
  /** Jemand spielt mit der Maus. */
  onUse(): void;
}

export interface Mouse {
  /** Siehe `InputSource.pointer`. */
  pointer(): Vec2 | null;
  /** Jemand arbeitet mit Tasten: Das Spiel zielt selbst, bis sich die Maus wieder bewegt. */
  rest(): void;
  release(): void;
  destroy(): void;
}

/** Links baut ab, rechts baut oder benutzt, das Rad wählt das Bauteil. */
export function createMouse(target: Window, { now, presses, isWorld, rightAction, turnWheel, onUse }: MouseOptions): Mouse {
  let at: Vec2 | null = null;
  let isOverWorld = false;
  let isResting = false;
  let buttons = 0;
  /** Tasten, deren Druck in der Welt begann. */
  let working = 0;
  let wheel = 0;
  let turnedAt = -Infinity;

  const follow = (event: PointerEvent) => {
    if (event.pointerType !== "mouse") return;
    const { clientX: x, clientY: y } = event;
    if (at?.x !== x || at.y !== y) {
      isResting = false;
      onUse();
    }
    at = { x, y };
    isOverWorld = isWorld(event.target);
    // Kommt eine zweite Taste dazu, meldet der Browser nur eine Bewegung. Darum zählt immer die ganze Maske.
    const pressed = event.buttons & ~buttons;
    const lifted = buttons & ~event.buttons;
    buttons = event.buttons;
    if (pressed !== 0) isResting = false;
    for (const { bit, source } of [LEFT, RIGHT]) {
      if (pressed & bit && isOverWorld) {
        working |= bit;
        presses.press(bit === LEFT.bit ? "mine" : rightAction(), source);
      }
      if (lifted & bit) {
        working &= ~bit;
        presses.lift(source);
      }
    }
  };
  const leave = ({ pointerType, relatedTarget }: PointerEvent) => {
    if (pointerType === "mouse" && relatedTarget === null) at = null;
  };
  const turn = (event: WheelEvent) => {
    if (event.ctrlKey || !isWorld(event.target)) return;
    if (now() - turnedAt > WHEEL_IDLE_MS || Math.sign(event.deltaY) !== Math.sign(wheel)) wheel = 0;
    turnedAt = now();
    wheel += event.deltaY * (event.deltaMode === 0 ? 1 : WHEEL_LINE);
    if (Math.abs(wheel) < WHEEL_STEP) return;
    turnWheel(wheel > 0 ? 1 : -1);
    wheel = 0;
  };

  const moves = ["pointermove", "pointerdown", "pointerup"] as const;
  for (const type of moves) target.addEventListener(type, follow);
  target.addEventListener("pointerout", leave);
  target.addEventListener("wheel", turn, { passive: true });

  return {
    pointer: () => (at && !isResting && (isOverWorld || working !== 0) ? at : null),
    rest() {
      if (working === 0) isResting = true;
    },
    release() {
      working = 0;
      presses.lift(LEFT.source);
      presses.lift(RIGHT.source);
    },
    destroy() {
      for (const type of moves) target.removeEventListener(type, follow);
      target.removeEventListener("pointerout", leave);
      target.removeEventListener("wheel", turn);
    },
  };
}
