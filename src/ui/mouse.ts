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
  /** Rechenschritte des Spiels. Erst nach dem nächsten weiß es, was an einer neuen Stelle liegt. */
  tick(): number;
  /**
   * Was ein Rechtsklick an der Stelle heißt, auf die das Spiel zuletzt gezielt hat. Mit `at` wirkt er dort statt am Mauszeiger, etwa
   * auf dem Feld des Dings, dessen Bild daneben hinausragt.
   */
  rightAction(): { readonly action: Action; readonly at?: Vec2 | null };
  turnWheel(direction: 1 | -1): void;
  /** Jemand spielt mit der Maus. */
  onUse(): void;
}

/** Ein Rechtsklick wirkt dort, wo er war, auch wenn die Maus schon weiter ist. */
interface RightClick {
  readonly at: Vec2;
  /** Fehlt, bis das Spiel auf `at` gezielt hat. */
  readonly action: Action | null;
  /** Seit diesem Rechenschritt wartet der Klick auf den nächsten. */
  readonly tick: number;
}

export interface Mouse {
  /** Siehe `InputSource.pointer`. */
  pointer(): Vec2 | null;
  /** Jemand arbeitet mit Tasten: Das Spiel zielt selbst, bis sich die Maus wieder bewegt. */
  rest(): void;
  /** Zielt gerade das Spiel selbst? Über einem Fenster zielt niemand, gespielt wird trotzdem mit der Maus. */
  isResting(): boolean;
  /** Einmal pro Bild: entscheidet wartende Rechtsklicks. */
  update(): void;
  release(): void;
  destroy(): void;
}

/** Macht aus Mausrad oder Touchpad einzelne Rasten. 0: noch keine ganze. */
export function createWheel(now: () => number): (event: Pick<WheelEvent, "deltaY" | "deltaMode">) => -1 | 0 | 1 {
  let wheel = 0;
  let turnedAt = -Infinity;
  return ({ deltaY, deltaMode }) => {
    if (now() - turnedAt > WHEEL_IDLE_MS || Math.sign(deltaY) !== Math.sign(wheel)) wheel = 0;
    turnedAt = now();
    wheel += deltaY * (deltaMode === 0 ? 1 : WHEEL_LINE);
    if (Math.abs(wheel) < WHEEL_STEP) return 0;
    const direction = wheel > 0 ? 1 : -1;
    wheel = 0;
    return direction;
  };
}

/** Links baut ab, rechts baut oder benutzt, das Rad wählt das Bauteil. */
export function createMouse(target: Window, { now, presses, isWorld, tick, rightAction, turnWheel, onUse }: MouseOptions): Mouse {
  let at: Vec2 | null = null;
  let isOverWorld = false;
  let isResting = false;
  let buttons = 0;
  /** Tasten, deren Druck in der Welt begann. */
  let working = 0;
  let click: RightClick | null = null;
  const wheel = createWheel(now);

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
        if (bit === LEFT.bit) presses.press("mine", source);
        else click = { at, action: null, tick: tick() };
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
    const direction = wheel(event);
    if (direction !== 0) turnWheel(direction);
  };

  const moves = ["pointermove", "pointerdown", "pointerup"] as const;
  for (const type of moves) target.addEventListener(type, follow);
  target.addEventListener("pointerout", leave);
  target.addEventListener("wheel", turn, { passive: true });

  return {
    pointer: () => click?.at ?? (at && !isResting && (isOverWorld || working !== 0) ? at : null),
    isResting: () => isResting,
    rest() {
      if (working === 0) isResting = true;
    },
    update() {
      if (!click || tick() === click.tick) return;
      const isHeld = (working & RIGHT.bit) !== 0;
      if (click.action === null) {
        const { action, at: spot } = rightAction();
        presses.press(action, RIGHT.source);
        if (!isHeld) presses.lift(RIGHT.source);
        click = { at: spot ?? click.at, action, tick: tick() };
      } else if (isHeld || !presses.isDown(click.action)) {
        // Der Klick hat gewirkt. Beim Halten zieht man von hier an weiter.
        click = null;
      }
    },
    release() {
      click = null;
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
