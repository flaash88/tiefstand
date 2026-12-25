import { describe, expect, it } from "vitest";
import { watchPresence } from "./presence";

/** Ein Fenster, wie der Browser es meldet: Fokus und Sichtbarkeit getrennt. */
function browser({ focused = true, hidden = false } = {}) {
  const page = Object.assign(new EventTarget(), { hidden, hasFocus: () => focused });
  const view = Object.assign(new EventTarget(), { document: page });
  const heard: boolean[] = [];
  const start = watchPresence(view, (present) => heard.push(present));
  return {
    start,
    heard,
    fire: (type: string) => view.dispatchEvent(new Event(type)),
    focus(next: boolean) {
      focused = next;
      view.dispatchEvent(new Event(next ? "focus" : "blur"));
    },
    show(next: boolean) {
      page.hidden = !next;
      page.dispatchEvent(new Event("visibilitychange"));
    },
    setFocused: (next: boolean) => (focused = next),
  };
}

describe("Ist jemand am Spiel?", () => {
  it("weiß es schon beim Öffnen: Ein Reiter im Hintergrund wartet", () => {
    expect(browser().start).toBe(true);
    expect(browser({ hidden: true }).start).toBe(false);
    expect(browser({ focused: false }).start).toBe(false);
  });

  it("meldet am PC das Wegklicken und die Rückkehr je einmal", () => {
    const { focus, show, heard } = browser();
    focus(false);
    show(false);
    show(true);
    focus(true);
    focus(true);
    expect(heard).toEqual([false, true]);
  });

  it("meldet am Handy den App-Wechsel, auch wenn der Browser keinen Fokuswechsel schickt", () => {
    const { show, heard } = browser();
    show(false);
    show(true);
    expect(heard).toEqual([false, true]);
  });

  it("wartet, wenn das Fenster nur wieder sichtbar ist, aber ein anderes den Fokus hat", () => {
    const { focus, show, heard } = browser();
    focus(false);
    show(false);
    show(true);
    expect(heard).toEqual([false]);
  });

  it.each(["pointerdown", "keydown"])("ist spätestens mit der ersten Eingabe wieder da: %s", (type) => {
    const { focus, fire, heard } = browser();
    focus(false);
    fire(type);
    expect(heard).toEqual([false, true]);
  });

  it("meldet das Verlassen der Seite und die Rückkehr über den Zurück-Knopf", () => {
    const { fire, heard } = browser();
    fire("pagehide");
    fire("pageshow");
    expect(heard).toEqual([false, true]);
  });
});
