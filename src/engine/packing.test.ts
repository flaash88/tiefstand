import { afterEach, describe, expect, it, vi } from "vitest";
import { pack, unpack } from "./packing";

const text = JSON.stringify({ wer: "Möwe", felder: Array.from({ length: 2000 }, (_, x) => ({ x, y: 7, tile: null })) });

describe("Spielstände packen", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("macht sie viel kleiner und gibt sie unverändert zurück", async () => {
    const packed = await pack(text);
    expect(packed.byteLength).toBeLessThan(text.length / 5);
    expect(await unpack(packed)).toBe(text);
  });

  it("legt sie ungepackt ab, wenn der Browser es nicht kann, und liest beides", async () => {
    vi.stubGlobal("CompressionStream", undefined);
    const plain = await pack(text);
    expect(plain.byteLength).toBeGreaterThanOrEqual(text.length);
    expect(await unpack(plain)).toBe(text);
  });

  it("wirft bei beschädigten Daten, statt Unsinn zu liefern", async () => {
    const packed = await pack(text);
    await expect(unpack(packed.slice(0, packed.byteLength / 2))).rejects.toBeInstanceOf(Error);
  });
});
