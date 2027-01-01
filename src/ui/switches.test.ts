import { describe, expect, it } from "vitest";
import { createCalm } from "./calm";
import { musicSwitch } from "./volume";

const shelf = (start: Record<string, string> = {}) => {
  const kept = new Map(Object.entries(start));
  return { kept, storage: () => ({ getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) }) };
};

describe("Wackeln und Blitze", () => {
  it("richtet sich nach dem System, bis jemand wählt, und merkt sich die Wahl am Gerät", () => {
    const { storage } = shelf();
    expect(createCalm(storage, () => false).isOn()).toBe(false);
    const calm = createCalm(storage, () => true);
    expect(calm.isOn()).toBe(true);
    calm.write(false);
    expect(calm.isOn()).toBe(false);
    expect(createCalm(storage, () => true).isOn()).toBe(false);
    calm.write(true);
    expect(createCalm(storage, () => false).isOn()).toBe(true);
  });

  it("gilt ohne Speicher bis zum Neuladen", () => {
    const calm = createCalm(() => {
      throw new Error("privates Fenster");
    }, () => false);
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
