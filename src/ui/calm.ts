import type { DisplayControls } from "../contracts/modules";
import texts from "../../content/texte/oberflaeche.json";
import { el } from "./dom";
import { createSwitch } from "./switch";

const KEY = "tiefstand.ruhig";

export interface Calm {
  /** Wackelt und blitzt gerade nichts? */
  isOn(): boolean;
  write(isOn: boolean): void;
}

/** Die Wahl gehört zum Gerät. Wer nie gewählt hat, bekommt, was das System will. Ohne Speicher gilt sie bis zum Neuladen. */
export function createCalm(storage: () => Pick<Storage, "getItem" | "setItem">, wantsLessMotion: () => boolean): Calm {
  let chosen: boolean | null = null;
  try {
    const saved = storage().getItem(KEY);
    chosen = saved === "an" ? true : saved === "aus" ? false : null;
  } catch {}
  return {
    isOn: () => chosen ?? wantsLessMotion(),
    write(isOn) {
      chosen = isOn;
      try {
        storage().setItem(KEY, isOn ? "an" : "aus");
      } catch {}
    },
  };
}

/** Zeile „Wackeln und Blitze“ in den Einstellungen. Das Stylesheet liest `data-calm`, das Spielbild erfährt es über `display`. */
export function createCalmPanel(root: HTMLElement, calm: Calm, display?: DisplayControls): HTMLElement {
  const apply = () => {
    root.toggleAttribute("data-calm", calm.isOn());
    display?.keepCalm?.(calm.isOn());
  };
  apply();
  const title = texts.pause.shake;
  const { node } = createSwitch(title, () => !calm.isOn(), (isShaking) => {
    calm.write(!isShaking);
    apply();
  });
  return el("div", "shake", el("h2", "", title), node);
}
