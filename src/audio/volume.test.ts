import { describe, expect, it } from "vitest";
import { createVolumeSetting } from "./volume";

function memory(stored: string | null) {
  let value = stored;
  return () => ({ getItem: () => value, setItem: (_key: string, next: string) => void (value = next) });
}

describe("Lautstärke", () => {
  it("merkt sich, was eingestellt wurde, auch stumm", () => {
    const storage = memory(null);
    const setting = createVolumeSetting(storage);
    expect(setting.read()).toBe(0.7);
    setting.write(0);
    expect(createVolumeSetting(storage).read()).toBe(0);
    setting.write(7);
    expect(createVolumeSetting(storage).read()).toBe(1);
  });

  it.each([["quatsch", 0.7], ["", 0.7], ["-3", 0], ["0.4", 0.4]])("liest „%s“ als %d", (stored, volume) => {
    expect(createVolumeSetting(memory(stored)).read()).toBe(volume);
  });

  it("geht auch ohne Speicher", () => {
    const setting = createVolumeSetting(() => {
      throw new Error("gesperrt");
    });
    setting.write(0.3);
    expect(setting.read()).toBe(0.3);
  });
});
