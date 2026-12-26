import { describe, expect, it } from "vitest";
import texts from "../../content/texte/oberflaeche.json";
import { drawBubble } from "./bubbles";
import { needsWorld, waitMs } from "./loading";

describe("Solange die Welt lädt", () => {
  it("öffnet keine Taste etwas, das noch niemand sieht", () => {
    for (const code of ["Escape", "KeyC", "KeyI", "KeyB", "KeyE", "KeyJ", "KeyK", "Space", "Digit1", "Numpad9"]) expect(needsWorld(code)).toBe(true);
  });

  it("bleiben Gehen, Vollbild und die Tasten des Browsers frei", () => {
    for (const code of ["KeyA", "KeyD", "ArrowLeft", "KeyF", "F5", "F11", "F12", "Tab", "Digit0"]) expect(needsWorld(code)).toBe(false);
  });

  it("erscheint die Anzeige erst, wenn das Warten auffällt, zählt aber ab dem Aufruf der Seite", () => {
    expect(waitMs(200)).toBe(600);
    expect(waitMs(3000)).toBe(200);
  });

  it("steht ein kurzer Satz da", () => {
    expect(texts.loading.length).toBeGreaterThan(10);
    expect(texts.loading.length).toBeLessThan(45);
  });

  it("sind die Blasen rund, ganz im Bild und verschieden groß", () => {
    for (const radius of [1.6, 3.2, 4.8]) {
      const { width, height, data } = drawBubble(radius);
      expect(width).toBe(height);
      const alpha = (x: number, y: number) => data[(y * width + x) * 4 + 3];
      const middle = (width - 1) / 2;
      expect(alpha(middle, middle)).toBe(255);
      expect(alpha(0, 0)).toBe(0);
      expect(alpha(middle - 1, middle)).toBe(alpha(middle + 1, middle));
    }
    expect(drawBubble(4.8).width).toBeGreaterThan(drawBubble(1.6).width);
  });
});
