import { drawGlyph } from "../art/icons";
import texts from "../../content/texte/oberflaeche.json";
import { button, el, onTap, pixelArt } from "./dom";

/** Oben rechts in jedem Fenster, überall mit derselben Taste. */
export function createCloseButton(close: () => void): HTMLButtonElement {
  const node = button("square leave", texts.bag.close, el("kbd", "", texts.bag.closeKey), texts.bag.close, pixelArt(drawGlyph("close"), 2));
  onTap(node, close);
  return node;
}
