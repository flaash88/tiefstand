import type { InputSource } from "../../contracts";

/** So lange zählt auch der kürzeste Tipp, damit er zwischen zwei Bildern nicht verloren geht. */
const MIN_PRESS_MS = 80;
/** So schnell muss der zweite Tipp auf den ersten folgen, von Druck zu Druck. */
const DOUBLE_TAP_MS = 260;
const SHIFT = new Set(["ShiftLeft", "ShiftRight"]);
const SIDES = new Map([["KeyA", "left"], ["ArrowLeft", "left"], ["KeyD", "right"], ["ArrowRight", "right"]]);

/** Umschalt oder zweimal kurz in eine Richtung. */
export function createDodgeKey(now: () => number) {
  let held = false;
  let pressedAt = -Infinity;
  let last: { readonly side: string; readonly at: number } | null = null;
  return {
    down(code: string) {
      if (SHIFT.has(code)) {
        held = true;
        pressedAt = now();
      }
      const side = SIDES.get(code);
      if (side === undefined) return;
      const isDouble = last?.side === side && now() - last.at <= DOUBLE_TAP_MS;
      if (isDouble) pressedAt = now();
      last = isDouble ? null : { side, at: now() };
    },
    up(code: string) {
      if (SHIFT.has(code)) held = false;
    },
    release() {
      held = false;
    },
    isDown: () => held || now() - pressedAt < MIN_PRESS_MS,
  };
}

export interface PracticeActions {
  /** Taste 1 bis 4, gezählt ab 0. */
  pick(index: number): void;
  turn(direction: 1 | -1): void;
  /** Alle übrigen Tasten nach ihrem `code`. */
  readonly keys: Readonly<Record<string, () => void>>;
}

function take(event: Event): void {
  event.preventDefault();
  event.stopImmediatePropagation();
}

/** Nimmt im Übungsraum die Tasten, die die Oberfläche noch nicht kennt (M14), und legt das Ausweichen zur Eingabe dazu. */
export function listenForPractice(target: Window, input: InputSource, { pick, turn, keys }: PracticeActions): InputSource {
  const dodge = createDodgeKey(() => performance.now());
  target.addEventListener(
    "keydown",
    (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (!event.repeat) dodge.down(event.code);
      const slot = /^Digit([1-4])$/.exec(event.code)?.[1];
      const action = Object.hasOwn(keys, event.code) ? keys[event.code] : undefined;
      if (!slot && !action) return;
      take(event);
      if (event.repeat) return;
      if (slot) pick(Number(slot) - 1);
      else action?.();
    },
    { capture: true },
  );
  target.addEventListener("keyup", ({ code }) => dodge.up(code), { capture: true });
  target.addEventListener("blur", dodge.release);
  target.addEventListener(
    "wheel",
    (event) => {
      if (event.ctrlKey || event.deltaY === 0) return;
      event.stopImmediatePropagation();
      turn(event.deltaY > 0 ? 1 : -1);
    },
    { capture: true, passive: true },
  );
  return { ...input, read: () => ({ ...input.read(), dodge: dodge.isDown() }) };
}
