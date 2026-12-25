import { describe, expect, it } from "vitest";
import type { MapFile } from "../../contracts";
import riff from "../../../content/karten/riff.json";
import { paintStyleProbe, PROBE_HEIGHT, PROBE_WIDTH } from "./index";

const map = riff as MapFile;

describe("Stilprobe", () => {
  const image = paintStyleProbe(map);

  it("füllt das ganze Bild deckend", () => {
    expect([image.width, image.height]).toEqual([PROBE_WIDTH, PROBE_HEIGHT]);
    expect(image.data.length).toBe(PROBE_WIDTH * PROBE_HEIGHT * 4);
    expect(image.data.every((value, index) => index % 4 !== 3 || value === 255)).toBe(true);
  });

  it("malt dieselbe Karte immer gleich", () => {
    expect(paintStyleProbe(map).data).toEqual(image.data);
  });

  it("meldet, wenn ein gezeigtes Objekt auf der Karte fehlt", () => {
    const objects = map.objects.filter(({ id }) => id !== "riffschleuse");
    expect(() => paintStyleProbe({ ...map, objects })).toThrow(/riffschleuse/);
  });
});
