import { describe, expect, it } from "vitest";
import { createCalm } from "./calm";
import { musicSwitch } from "./volume";

const shelf = (start: Record<string, string> = {}) => {
  const kept = new Map(Object.entries(start));
  return { kept, storage: () => ({ getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) }) };
};

/**
 * Die Einstellung im Betriebssystem. `turn` stellt sie um, während das Spiel läuft, `meanwhile` geschieht kurz vor dem Ereignis. Wie in
 * Chrome kommt es nicht mehr, wenn jemand den neuen Wert da schon gelesen hat.
 */
const wishing = (start: boolean) => {
  const listeners: (() => void)[] = [];
  let [now, known] = [start, start];
  return {
    get matches() {
      return (known = now);
    },
    addEventListener: (_: "change", listener: () => void) => void listeners.push(listener),
    turn(next: boolean, meanwhile = () => {}) {
      now = next;
      meanwhile();
      if (known !== now) for (const listener of listeners) listener();
    },
  };
};

describe("Wackeln und Blitze", () => {
  it("richtet sich nach dem System, bis jemand wählt, und merkt sich die Wahl am Gerät", () => {
    const { storage } = shelf();
    expect(createCalm(storage, wishing(false)).isOn()).toBe(false);
    const calm = createCalm(storage, wishing(true));
    expect(calm.isOn()).toBe(true);
    calm.write(false);
    expect(calm.isOn()).toBe(false);
    expect(createCalm(storage, wishing(true)).isOn()).toBe(false);
    calm.write(true);
    expect(createCalm(storage, wishing(false)).isOn()).toBe(true);
  });

  it("folgt dem System sofort, wenn es während des Spiels umgestellt wird, aber nur ohne eigene Wahl", () => {
    const system = wishing(false);
    const calm = createCalm(shelf().storage, system);
    const heard: boolean[] = [];
    calm.onChange(() => heard.push(calm.isOn()));
    // Die Anzeige fragt in jedem Bild, auch genau dazwischen.
    system.turn(true, calm.isOn);
    system.turn(false, calm.isOn);
    calm.write(true);
    system.turn(true);
    system.turn(false);
    expect(heard).toEqual([true, false, true, true, true]);
  });

  it("fragt das System nur an einer Stelle, außer wo sich nur etwas sanft bewegt", () => {
    const sources = import.meta.glob<string>("./*.ts", { query: "?raw", import: "default", eager: true });
    const asking = Object.entries(sources).filter(([path, source]) => !path.endsWith(".test.ts") && source.includes("prefers-reduced-motion")).map(([path]) => path);
    // Atmen in der Tasche, Salz und Füllung an den Balken, der Startbildschirm. Ihr Wackeln hängt schon am Schalter.
    expect(asking).toEqual(["./bossbar.ts", "./harbor.ts", "./index.ts", "./lifebars.ts", "./selfie.ts"]);
  });

  it("gilt ohne Speicher bis zum Neuladen", () => {
    const calm = createCalm(() => {
      throw new Error("privates Fenster");
    }, wishing(false));
    calm.write(true);
    expect(calm.isOn()).toBe(true);
  });
});

describe("Musik aus", () => {
  it("steht nur neben der Musik und schaltet sie", () => {
    let isOn = true;
    const sound = { isMusicOn: () => isOn, switchMusic: (next: boolean) => void (isOn = next) };
    expect(musicSwitch(sound, "world")).toBeNull();
    const ways = musicSwitch(sound, "music");
    ways?.toggle(false);
    expect(ways?.isOn()).toBe(false);
    expect(isOn).toBe(false);
  });

  it("fehlt, wenn der Klang es nicht kann", () => expect(musicSwitch({}, "music")).toBeNull());
});
