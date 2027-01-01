import { describe, expect, it } from "vitest";
import { createActionPresses } from "./actions";
import { belongsToTalk } from "./dialog";
import { createKeyboard } from "./keyboard";

function setup(takes?: (code: string) => boolean) {
  const heard: string[] = [];
  let talking = false;
  const time = { now: 0 };
  const target = new EventTarget();
  const presses = createActionPresses(() => 0, (action) => heard.push(action));
  const keyboard = createKeyboard(target as Window, {
    presses,
    talk: ({ code }) => (takes ? takes(code) : talking && heard.push(`gespräch ${code}`) > 0),
    toggleBag: (tab) => heard.push(`tasche ${tab}`),
    toggleChart: () => heard.push("karte"),
    close: () => heard.push("zu"),
    pickSlot: (index) => heard.push(`platz ${index}`),
    eat: () => heard.push("essen"),
    now: () => time.now,
    onUse: () => {},
    onAutoAim: () => heard.push("selbst zielen"),
  });
  const send = (type: "keydown" | "keyup", code: string, more: object = {}) => {
    const event = Object.assign(new Event(type, { cancelable: true }), { code, ...more });
    target.dispatchEvent(event);
    return event;
  };
  return { heard, presses, keyboard, send, time, talk: (on: boolean) => (talking = on) };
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
    send("keydown", "KeyM");
    send("keydown", "KeyM", { repeat: true });
    expect(heard).toEqual(["jump", "tasche craft", "karte"]);
  });

  it("lässt nach dem App-Wechsel los und läuft nicht durch Wiederholungen weiter", () => {
    const { keyboard, send } = setup();
    send("keydown", "KeyD");
    keyboard.release();
    send("keydown", "KeyD", { repeat: true });
    expect(keyboard.direction()).toEqual({ x: 0, y: 0 });
  });

  it("wer schon vor dem Ende der Eröffnung losläuft, läuft danach weiter, solange die Taste gedrückt bleibt", () => {
    const { keyboard, send, talk } = setup();
    talk(true);
    send("keydown", "KeyD");
    send("keydown", "KeyA");
    send("keyup", "KeyA");
    expect(keyboard.direction()).toEqual({ x: 0, y: 0 });
    talk(false);
    // Mit dem Ende der Pause lässt die Oberfläche alles los.
    keyboard.release();
    send("keydown", "KeyD", { repeat: true });
    expect(keyboard.direction()).toEqual({ x: 1, y: 0 });
    send("keyup", "KeyD");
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

  it("öffnet mit Esc die Pause, wenn das Gespräch die Taste nicht nimmt", () => {
    const { heard, send } = setup((code) => belongsToTalk(code) && heard.push(`gespräch ${code}`) > 0);
    send("keydown", "KeyE");
    send("keydown", "Escape");
    expect(heard).toEqual(["gespräch KeyE", "zu"]);
  });

  it("wählt mit Ziffern, und F und B tun nichts mehr", () => {
    const { heard, send } = setup();
    send("keydown", "Digit1");
    send("keydown", "Numpad3");
    send("keydown", "KeyF");
    send("keydown", "KeyB");
    expect(heard).toEqual(["platz 0", "platz 2"]);
  });

  it("lässt die Maus zielen, außer die Hände liegen beide auf den Tasten", () => {
    const { heard, send } = setup();
    for (const code of ["KeyA", "KeyD", "Space", "KeyE"]) send("keydown", code);
    expect(heard).toEqual(["jump", "interact"]);
    send("keydown", "KeyJ");
    send("keydown", "ArrowLeft");
    expect(heard.slice(2)).toEqual(["selbst zielen", "mine", "selbst zielen"]);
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

  it("weicht mit Umschalt oder zweimal kurz in eine Richtung aus, nie beim Halten", () => {
    const { heard, presses, keyboard, send, time } = setup();
    send("keydown", "ShiftLeft");
    expect(presses.isDown("dodge")).toBe(true);
    send("keyup", "ShiftLeft");
    const press = (at: number, code: string) => {
      time.now = at;
      send("keydown", code);
      send("keydown", code, { repeat: true });
      send("keyup", code);
    };
    press(1000, "KeyD");
    press(1150, "KeyD");
    press(2000, "KeyD");
    press(2600, "KeyD");
    expect(heard).toEqual(["dodge", "dodge"]);
    expect(keyboard.direction()).toEqual({ x: 0, y: 0 });
  });

  it("isst mit Q", () => {
    const { heard, send } = setup();
    send("keydown", "KeyQ");
    send("keydown", "KeyQ", { repeat: true });
    expect(heard).toEqual(["essen"]);
  });
});
