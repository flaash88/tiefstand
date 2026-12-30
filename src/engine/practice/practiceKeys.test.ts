import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { listenForPractice } from "./practiceKeys";

/** In Node gibt es keine Eingabefelder. */
class FakeInput {
  readonly type = "search";
}

/** Drückt eine Taste. Liefert, ob sie bis zur gewöhnlichen Oberfläche durchkommt. */
function setup() {
  const page = new EventTarget();
  const practice = { choose: vi.fn<(bout: number) => void>(), restart: vi.fn<() => void>(), toggleNight: vi.fn<() => void>() };
  let isOpen = false;
  listenForPractice(page as Window, practice, () => isOpen);
  let arrived = 0;
  page.addEventListener("keydown", () => arrived++);
  const press = (code: string, change: { altKey?: boolean; repeat?: boolean; target?: object } = {}) => {
    const event = new Event("keydown", { cancelable: true });
    for (const [key, value] of Object.entries({ code, altKey: false, ctrlKey: false, metaKey: false, repeat: false, ...change })) Object.defineProperty(event, key, { value });
    const before = arrived;
    page.dispatchEvent(event);
    return arrived > before;
  };
  return { practice, press, open: (next: boolean) => (isOpen = next) };
}

describe("Tasten im Übungsraum", () => {
  beforeEach(() => vi.stubGlobal("HTMLInputElement", FakeInput));
  afterEach(() => vi.unstubAllGlobals());

  it("R beginnt die Lage neu, N macht Nacht, Alt und Ziffer wählt", () => {
    const { practice, press } = setup();
    expect([press("KeyR"), press("KeyN"), press("Digit5", { altKey: true })]).toEqual([false, false, false]);
    expect(practice.restart).toHaveBeenCalledOnce();
    expect(practice.toggleNight).toHaveBeenCalledOnce();
    expect(practice.choose).toHaveBeenCalledExactlyOnceWith(4);
    expect(press("Digit5")).toBe(true);
  });

  it("lässt R und N durch, solange ein Fenster offen ist, Alt und Ziffer wählt weiter", () => {
    const { practice, press, open } = setup();
    open(true);
    expect([press("KeyR"), press("KeyN")]).toEqual([true, true]);
    expect(practice.restart).not.toHaveBeenCalled();
    expect(practice.toggleNight).not.toHaveBeenCalled();
    expect(press("Digit2", { altKey: true })).toBe(false);
    expect(practice.choose).toHaveBeenCalledExactlyOnceWith(1);
    open(false);
    expect(press("KeyR")).toBe(false);
    expect(practice.restart).toHaveBeenCalledOnce();
  });

  it("lässt alles durch, was jemand eintippt", () => {
    const { practice, press } = setup();
    expect(press("KeyR", { target: new FakeInput() })).toBe(true);
    expect(practice.restart).not.toHaveBeenCalled();
  });
});
