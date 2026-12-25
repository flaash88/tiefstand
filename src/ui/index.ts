import type { MountUi } from "../contracts/modules";
import { createKeyboardInput } from "./keyboard";

/** Platzhalter aus F1: nur Tastatur. Daumenstick, Tasten und Anzeige kommen mit M1. */
export const mountUi: MountUi = () => {
  const keyboard = createKeyboardInput(window);
  return { input: keyboard, destroy: keyboard.destroy };
};
