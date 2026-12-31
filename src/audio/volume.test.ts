import { describe, expect, it } from "vitest";
import { CHANNELS, createVolumes } from "./volume";

function memory(stored: string | null) {
  let value = stored;
  return () => ({ getItem: () => value, setItem: (_key: string, next: string) => void (value = next) });
}
const readAll = (storage: ReturnType<typeof memory>) => {
  const volumes = createVolumes(storage);
  return CHANNELS.map(volumes.read);
};

describe("Lautstärken", () => {
  it("merkt sich jeden Regler für sich, auch stumm", () => {
    const storage = memory(null);
    expect(readAll(storage)).toEqual([0.7, 1, 1, 0.8, 1]);
    const volumes = createVolumes(storage);
    volumes.write("radio", 0);
    volumes.write("all", 7);
    expect(readAll(storage)).toEqual([1, 1, 0, 0.8, 1]);
  });

  it.each(["quatsch", "", "null", "3", "[]", '{"all":"laut","world":-1,"radio":9}'])("nimmt statt „%s“ die Vorgabe", (stored) => {
    expect(readAll(memory(stored))).toEqual([0.7, 1, 1, 0.8, 1]);
  });

  it("behält, was in einem halb kaputten Eintrag noch stimmt", () => {
    expect(readAll(memory('{"all":0.2,"world":null}'))).toEqual([0.2, 1, 1, 0.8, 1]);
  });

  it("geht auch ohne Speicher", () => {
    const volumes = createVolumes(() => {
      throw new Error("gesperrt");
    });
    volumes.write("world", 0.3);
    expect(volumes.read("world")).toBe(0.3);
  });

  it("Musik aus: Der Regler bleibt stehen, und das Gerät merkt es sich", () => {
    const storage = memory(null);
    const volumes = createVolumes(storage);
    volumes.write("music", 0.5);
    volumes.switchMusic(false);
    for (const { read, isMusicOn, loudnessOf } of [volumes, createVolumes(storage)]) {
      expect([read("music"), isMusicOn(), loudnessOf("music")]).toEqual([0.5, false, 0]);
      expect(loudnessOf("world")).toBe(1);
    }
    volumes.switchMusic(true);
    expect(createVolumes(storage).loudnessOf("music")).toBe(0.25);
  });

  it("wer am Regler der Musik dreht, will sie hören. Ganz nach links ist keine Antwort", () => {
    const volumes = createVolumes(memory('{"music":0.5,"isMusicOn":false}'));
    volumes.write("radio", 0.4);
    volumes.write("music", 0);
    expect(volumes.isMusicOn()).toBe(false);
    volumes.write("music", 0.1);
    expect(volumes.isMusicOn()).toBe(true);
  });

  it("alte Einträge ohne Schalter: Musik an", () => {
    expect(createVolumes(memory('{"all":0.2}')).isMusicOn()).toBe(true);
    expect(createVolumes(memory("null")).isMusicOn()).toBe(true);
  });
});
