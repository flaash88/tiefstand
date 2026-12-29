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
});
