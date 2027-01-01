import type { DisplayControls } from "../contracts/modules";
import texts from "../../content/texte/oberflaeche.json";
import { el } from "./dom";
import { createSwitch } from "./switch";

const KEY = "tiefstand.ruhig";

export interface Calm {
  /** Wackelt und blitzt gerade nichts? */
  isOn(): boolean;
  write(isOn: boolean): void;
  /** Meldet sich, sobald etwas anderes gilt: durch die eigene Wahl oder weil das System umgestellt wurde. */
  onChange(listener: () => void): void;
}

/** Der Wunsch des Systems nach weniger Bewegung. Er kann sich ändern, während das Spiel läuft. */
export type SystemWish = Pick<MediaQueryList, "matches"> & { addEventListener(type: "change", listener: () => void, options?: { signal?: AbortSignal }): void };

/** Die Wahl gehört zum Gerät. Wer nie gewählt hat, bekommt, was das System will. Ohne Speicher gilt sie bis zum Neuladen. */
export function createCalm(storage: () => Pick<Storage, "getItem" | "setItem">, system: SystemWish, signal?: AbortSignal): Calm {
  const listeners: (() => void)[] = [];
  const tell = () => {
    for (const listener of listeners) listener();
  };
  // Nur hier nachsehen: Fragt jemand `matches` in jedem Bild, hält Chrome die Änderung für gemeldet, und das Ereignis bleibt aus.
  let isWished = system.matches;
  system.addEventListener("change", () => {
    isWished = system.matches;
    tell();
  }, { signal });
  let chosen: boolean | null = null;
  try {
    const saved = storage().getItem(KEY);
    chosen = saved === "an" ? true : saved === "aus" ? false : null;
  } catch {}
  return {
    isOn: () => chosen ?? isWished,
    write(isOn) {
      chosen = isOn;
      try {
        storage().setItem(KEY, isOn ? "an" : "aus");
      } catch {}
      tell();
    },
    onChange: (listener) => void listeners.push(listener),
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
  const { node, show } = createSwitch(title, () => !calm.isOn(), (isShaking) => calm.write(!isShaking));
  calm.onChange(() => {
    apply();
    show();
  });
  return el("div", "shake", el("h2", "", title), node);
}
