import { describe, expect, it } from "vitest";
import { createActionPresses } from "./actions";
import { createKeyboard } from "./keyboard";

function setup() {
  const heard: string[] = [];
  let talking = false;
  const target = new EventTarget();
  const presses = createActionPresses(() => 0, (action) => heard.push(action));
  const keyboard = createKeyboard(target as Window, {
    presses,
    talk: ({ code }) => talking && heard.push(`gespräch ${code}`) > 0,
    toggleBag: (tab) => heard.push(`tasche ${tab}`),
    closeBag: () => heard.push("zu"),
    onUse: () => {},
  });
  const send = (type: "keydown" | "keyup", code: string, more: object = {}) => {
    const event = Object.assign(new Event(type, { cancelable: true }), { code, ...more });
    target.dispatchEvent(event);
    return event;
  };
  return { heard, presses, keyboard, send, talk: (on: boolean) => (talking = on) };
}

describe("Tastatur", () => {
  it("bewegt mit Pfeilen und WASD, Gegenrichtungen heben sich auf", () => {
    const { keyboard, send } = setup();
    send("keydown", "KeyD");
    send("keydown", "ArrowUp");
    expect(keyboard.direction()).toEqual({ x: 1, y: -1 });
    send("keydown", "ArrowLeft");
    expect(keyboard.direction()).toEqual({ x: 0, y: -1 });
    send("keyup", "KeyD");
    expect(keyboard.direction()).toEqual({ x: -1, y: -1 });
  });

  it("meldet beim Halten nur einen Druck", () => {
    const { heard, presses, send } = setup();
    send("keydown", "Space");
    send("keydown", "Space", { repeat: true });
    expect(presses.isDown("jump")).toBe(true);
    send("keydown", "KeyC");
    send("keydown", "KeyC", { repeat: true });
    expect(heard).toEqual(["jump", "tasche craft"]);
  });

  it("lässt nach dem App-Wechsel los und läuft nicht durch Wiederholungen weiter", () => {
    const { keyboard, send } = setup();
    send("keydown", "KeyD");
    keyboard.release();
    send("keydown", "KeyD", { repeat: true });
    expect(keyboard.direction()).toEqual({ x: 0, y: 0 });
  });

  it("gibt im Gespräch keine Taste an Figur oder Tasche weiter", () => {
    const { heard, presses, keyboard, send, talk } = setup();
    talk(true);
    expect(send("keydown", "KeyE").defaultPrevented).toBe(true);
    send("keydown", "ArrowRight");
    send("keydown", "KeyC");
    expect(presses.isDown("interact")).toBe(false);
    expect(keyboard.direction()).toEqual({ x: 0, y: 0 });
    expect(heard).toEqual(["gespräch KeyE", "gespräch ArrowRight", "gespräch KeyC"]);
  });

  it("lässt dem Browser seine eigenen Tasten", () => {
    const { heard, send } = setup();
    expect(send("keydown", "KeyC", { ctrlKey: true }).defaultPrevented).toBe(false);
    expect(send("keydown", "F5").defaultPrevented).toBe(false);
    expect(heard).toEqual([]);
  });

  it("hört nach dem Abbau nichts mehr", () => {
    const { heard, keyboard, send } = setup();
    keyboard.destroy();
    send("keydown", "Space");
    expect(heard).toEqual([]);
  });
});
