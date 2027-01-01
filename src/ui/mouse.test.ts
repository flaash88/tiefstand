import { describe, expect, it } from "vitest";
import { createActionPresses, type Action } from "./actions";
import { createMouse } from "./mouse";

const world = new EventTarget();
const panel = new EventTarget();

function setup() {
  let time = 1000;
  let tick = 0;
  let right: Action = "build";
  let rightAt: { x: number; y: number } | null = null;
  const turns: number[] = [];
  const events = new EventTarget();
  const presses = createActionPresses(() => time, () => {});
  const mouse = createMouse(events as Window, {
    now: () => time,
    presses,
    isWorld: (target) => target === world,
    tick: () => tick,
    rightAction: () => ({ action: right, at: rightAt }),
    turnWheel: (direction) => turns.push(direction),
    onUse: () => {},
  });
  const send = (type: string, more: object = {}) => {
    const event = Object.assign(new Event(type), { pointerType: "mouse", clientX: 10, clientY: 20, buttons: 0, ...more });
    Object.defineProperty(event, "target", { value: "over" in more ? more.over : world });
    events.dispatchEvent(event);
  };
  /** Ein Rechenschritt des Spiels, danach zeichnet die Oberfläche. Das Ziel gehört jetzt zum Punkt, den der Schritt gelesen hat. */
  const step = (aimed: Action = right) => {
    right = aimed;
    tick++;
    mouse.update();
  };
  return { mouse, presses, turns, send, step, aside: (at: typeof rightAt) => (rightAt = at), wait: (ms: number) => (time += ms) };
}

describe("Mauszeiger", () => {
  it("meldet seinen Ort und verschwindet am Fensterrand", () => {
    const { mouse, send } = setup();
    expect(mouse.pointer()).toBeNull();
    send("pointermove");
    expect(mouse.pointer()).toEqual({ x: 10, y: 20 });
    send("pointerout", { relatedTarget: null });
    expect(mouse.pointer()).toBeNull();
  });

  it("überlässt der Tastatur das Zielen, bis sich die Maus wirklich bewegt", () => {
    const { mouse, send } = setup();
    send("pointermove");
    mouse.rest();
    // Browser melden auch dann eine Bewegung, wenn sich nur etwas unter dem Zeiger ändert.
    send("pointermove");
    expect(mouse.pointer()).toBeNull();
    send("pointermove", { clientX: 11 });
    expect(mouse.pointer()).toEqual({ x: 11, y: 20 });
  });

  it("zielt nicht durch Fenster hindurch, außer man arbeitet gerade", () => {
    const { mouse, send } = setup();
    send("pointermove", { over: panel });
    expect(mouse.pointer()).toBeNull();
    send("pointermove", { clientX: 1 });
    send("pointerdown", { clientX: 1, buttons: 1 });
    send("pointermove", { clientX: 2, buttons: 1, over: panel });
    expect(mouse.pointer()).toEqual({ x: 2, y: 20 });
  });

  it("kümmert sich nicht um Finger", () => {
    const { mouse, presses, send } = setup();
    send("pointermove", { pointerType: "touch" });
    send("pointerdown", { pointerType: "touch", buttons: 1 });
    expect(mouse.pointer()).toBeNull();
    expect(presses.isDown("mine")).toBe(false);
  });
});

describe("Maustasten", () => {
  it("bauen links ab, solange man hält, auch wenn rechts dazukommt", () => {
    const { presses, send, step, wait } = setup();
    send("pointerdown", { buttons: 1 });
    // Eine zweite Taste meldet der Browser als Bewegung.
    send("pointermove", { buttons: 3 });
    step();
    wait(500);
    expect(presses.isDown("mine")).toBe(true);
    expect(presses.isDown("build")).toBe(true);
    send("pointermove", { buttons: 1 });
    expect(presses.isDown("mine")).toBe(true);
    expect(presses.isDown("build")).toBe(false);
    send("pointerup", { buttons: 0 });
    expect(presses.isDown("mine")).toBe(false);
  });

  it("benutzen rechts, was unter dem Zeiger liegt", () => {
    const { presses, send, step } = setup();
    send("pointerdown", { buttons: 2 });
    step("interact");
    expect(presses.isDown("interact")).toBe(true);
    expect(presses.isDown("build")).toBe(false);
  });

  it("wertet einen Rechtsklick nach einem Zielwechsel nicht mit dem vorigen Ziel aus", () => {
    const { mouse, presses, send, step } = setup();
    send("pointermove");
    step("build");
    // Bewegung und Klick kommen vor dem nächsten Rechenschritt, das Ziel ist noch das alte.
    send("pointermove", { clientX: 90 });
    send("pointerdown", { clientX: 90, buttons: 2 });
    mouse.update();
    expect(presses.isDown("build")).toBe(false);
    step("interact");
    expect(presses.isDown("interact")).toBe(true);
    expect(presses.isDown("build")).toBe(false);
  });

  it("lassen einen kurzen Rechtsklick dort wirken, wo er war, auch wenn die Maus schon weiter ist", () => {
    const { mouse, presses, send, step, wait } = setup();
    send("pointerdown", { buttons: 2 });
    send("pointerup", { buttons: 0 });
    send("pointermove", { clientX: 90 });
    expect(mouse.pointer()).toEqual({ x: 10, y: 20 });
    step("build");
    expect(presses.isDown("build")).toBe(true);
    expect(mouse.pointer()).toEqual({ x: 10, y: 20 });
    wait(500);
    step();
    expect(presses.isDown("build")).toBe(false);
    expect(mouse.pointer()).toEqual({ x: 90, y: 20 });
  });

  it("wirken rechts auf dem Ding, dessen Bild man trifft, und danach wieder an der Maus", () => {
    const { mouse, presses, send, step, aside } = setup();
    aside({ x: 30, y: 40 });
    send("pointerdown", { buttons: 2 });
    step("interact");
    expect([mouse.pointer(), presses.isDown("interact")]).toEqual([{ x: 30, y: 40 }, true]);
    step();
    expect(mouse.pointer()).toEqual({ x: 10, y: 20 });
  });

  it("folgen beim Halten der Maus, sobald der Klick gewirkt hat", () => {
    const { mouse, presses, send, step } = setup();
    send("pointerdown", { buttons: 2 });
    step("build");
    send("pointermove", { clientX: 90, buttons: 2 });
    expect(mouse.pointer()).toEqual({ x: 10, y: 20 });
    step();
    expect(mouse.pointer()).toEqual({ x: 90, y: 20 });
    expect(presses.isDown("build")).toBe(true);
  });

  it("vergessen einen Rechtsklick, wenn vorher losgelassen werden musste", () => {
    const { mouse, presses, send, step } = setup();
    send("pointerdown", { buttons: 2 });
    mouse.release();
    step("interact");
    expect(presses.isDown("interact")).toBe(false);
  });

  it("tun in der Welt nichts, wenn der Klick einem Fenster galt", () => {
    const { presses, send } = setup();
    send("pointerdown", { buttons: 1, over: panel });
    send("pointermove", { buttons: 1 });
    expect(presses.isDown("mine")).toBe(false);
  });

  it("lassen beim App-Wechsel los und greifen erst mit einem neuen Druck wieder", () => {
    const { mouse, presses, send, wait } = setup();
    send("pointerdown", { buttons: 1 });
    mouse.release();
    presses.releaseAll();
    wait(500);
    send("pointermove", { clientX: 30, buttons: 1 });
    expect(presses.isDown("mine")).toBe(false);
  });
});

describe("Mausrad", () => {
  it("schaltet je Raste eins weiter", () => {
    const { turns, send } = setup();
    send("wheel", { deltaY: 100, deltaMode: 0 });
    send("wheel", { deltaY: -100, deltaMode: 0 });
    send("wheel", { deltaY: 3, deltaMode: 1 });
    expect(turns).toEqual([1, -1, 1]);
  });

  it("rast am Touchpad nicht durch", () => {
    const { turns, send, wait } = setup();
    for (let i = 0; i < 10; i++) send("wheel", { deltaY: 8, deltaMode: 0 });
    expect(turns).toEqual([1]);
    wait(1000);
    send("wheel", { deltaY: 30, deltaMode: 0 });
    expect(turns).toEqual([1]);
  });

  it("lässt Fenster scrollen und den Browser zoomen", () => {
    const { turns, send } = setup();
    send("wheel", { deltaY: 100, deltaMode: 0, over: panel });
    send("wheel", { deltaY: 100, deltaMode: 0, ctrlKey: true });
    expect(turns).toEqual([]);
  });
});
