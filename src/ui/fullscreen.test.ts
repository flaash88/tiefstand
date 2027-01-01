import { describe, expect, it } from "vitest";
import { listenForFullscreen } from "./fullscreen";

function setup() {
  const target = new EventTarget();
  const listeners = new AbortController();
  const heard: string[] = [];
  listenForFullscreen(target, listeners.signal, () => heard.push("vollbild"));
  target.addEventListener("keydown", (event) => heard.push((event as KeyboardEvent).code));
  const send = (code: string, more: object = {}) => {
    const event = Object.assign(new Event("keydown", { cancelable: true }), { code, altKey: false, ctrlKey: false, metaKey: false, repeat: false, ...more });
    target.dispatchEvent(event);
    return event.defaultPrevented;
  };
  return { heard, send, stop: () => listeners.abort() };
}

describe("Vollbild", () => {
  it("geht mit Alt+Enter, und niemand sonst hält das für ein Enter", () => {
    const { heard, send } = setup();
    expect(send("Enter", { altKey: true })).toBe(true);
    send("Enter", { altKey: true, repeat: true });
    send("NumpadEnter", { altKey: true });
    expect(heard).toEqual(["vollbild", "vollbild"]);
  });

  it("nimmt kein Enter allein, kein F und kein AltGr", () => {
    const { heard, send } = setup();
    send("Enter");
    send("KeyF");
    send("Enter", { altKey: true, ctrlKey: true });
    expect(heard).toEqual(["Enter", "KeyF", "Enter"]);
  });

  it("hört nach dem Abbau auf", () => {
    const { heard, send, stop } = setup();
    stop();
    send("Enter", { altKey: true });
    expect(heard).toEqual(["Enter"]);
  });
});
