import type { Practice } from "./practiceRoom";

/**
 * Alt und eine Ziffer wählt die Lage, R beginnt sie neu, N macht Nacht. Die Ziffern allein gehören der Schnellleiste, alles
 * andere kommt aus der gewöhnlichen Oberfläche. Ist ein Fenster offen, gehören ihm auch R und N.
 */
export function listenForPractice(target: Window, practice: Pick<Practice, "choose" | "restart" | "toggleNight">, isWindowOpen: () => boolean): void {
  target.addEventListener(
    "keydown",
    (event) => {
      // Wer gerade etwas eintippt, etwa im Suchfeld der Tasche, meint den Buchstaben.
      if (event.ctrlKey || event.metaKey || event.target instanceof HTMLInputElement) return;
      const digit = event.altKey ? /^(?:Digit|Numpad)([1-6])$/.exec(event.code)?.[1] : undefined;
      const action = digit
        ? () => practice.choose(Number(digit) - 1)
        : event.altKey || isWindowOpen()
          ? undefined
          : { KeyR: practice.restart, KeyN: practice.toggleNight }[event.code];
      if (!action) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.repeat) action();
    },
    { capture: true },
  );
}
