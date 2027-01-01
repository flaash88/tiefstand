import texts from "../../content/texte/oberflaeche.json";
import { button, onTap, setText } from "./dom";

/** Schalter mit „An“ und „Aus“. `show` liest neu, was gilt. */
export function createSwitch(label: string, isOn: () => boolean, toggle: (isOn: boolean) => void): { readonly node: HTMLButtonElement; show(): void } {
  const node = button("switch", label);
  node.setAttribute("role", "switch");
  const show = () => {
    node.setAttribute("aria-checked", String(isOn()));
    setText(node, texts.pause.switch[isOn() ? "on" : "off"]);
  };
  onTap(node, () => {
    toggle(!isOn());
    show();
  });
  show();
  return { node, show };
}
