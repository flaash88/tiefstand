import { describe, expect, it } from "vitest";
import type { PixelImage, SpeciesDef, StrandedLook } from "../../contracts";
import { loadContent } from "../content";
import type { StrandedImages } from "./strandedPictures";
import { createStrandedStore, UPLOADS } from "./strandedStore";

const species = loadContent().species?.[0] as SpeciesDef;
const look = (phase: StrandedLook["phase"]): StrandedLook => ({ phase, moving: false, crust: "none", wet: false, clinging: false, hurt: false, rescued: false });
const LOOKS = (["idle", "announce", "attack", "open", "down"] as const).map((phase) => ({ def: species, look: look(phase) }));
const pixel: PixelImage = { width: 1, height: 1, data: new Uint8ClampedArray(4) };

/** `answers`: So antwortet der Maler im Hintergrund. Fehlt es, gibt es keinen. */
function studio({ count = 2, answers }: { readonly count?: number; readonly answers?: (images: StrandedImages) => Promise<StrandedImages> } = {}) {
  const images: StrandedImages = { frames: Array.from({ length: count }, () => pixel), danger: [pixel] };
  const textures: string[] = [];
  const [here, there]: [string[], string[]] = [[], []];
  const store = createStrandedStore({
    draw: (_def, { phase }) => (here.push(phase), images),
    add: (key) => textures.push(key),
    painter: answers ? { stranded: (_def, { phase }) => (there.push(phase), answers(images)) } : null,
  });
  return { store, textures, here, there };
}
const settle = () => new Promise((resolve) => setTimeout(resolve));

describe("Bilder der Gestrandeten", () => {
  it("entstehen ohne Helfer hier, je Spielbild ein Zustand", () => {
    const { store, here } = studio();
    store.prepare(LOOKS);
    expect([store.paintNext(), store.paintNext()]).toEqual([true, true]);
    expect(here).toEqual(["idle", "announce"]);
    while (store.paintNext());
    expect(here).toHaveLength(LOOKS.length);
  });

  it("malt sonst der Helfer, hier kommen sie nur noch an", async () => {
    const { store, textures, here, there } = studio({ answers: async (images) => images });
    store.prepare(LOOKS);
    expect(store.paintNext()).toBe(false);
    for (let i = 0; i < 20; i++) {
      await settle();
      store.paintNext();
    }
    expect([here, there]).toEqual([[], LOOKS.map(({ look: { phase } }) => phase)]);
    expect(textures).toHaveLength(LOOKS.length * 3);
    expect(store.of(species, look("open")).frames).toHaveLength(2);
    expect(textures).toHaveLength(LOOKS.length * 3);
  });

  it("kommen in kleinen Teilen an, und was gebraucht wird, sofort ganz", async () => {
    const { store, textures, here } = studio({ count: UPLOADS * 2, answers: async (images) => images });
    store.prepare(LOOKS.slice(0, 1));
    await settle();
    expect(store.paintNext()).toBe(true);
    expect(textures).toHaveLength(UPLOADS);
    const { frames, danger } = store.of(species, look("idle"));
    expect(textures).toEqual([...frames, ...danger]);
    expect(store.paintNext()).toBe(false);
    expect(here).toEqual([]);
  });

  it("gibt es auch, bevor der Helfer fertig ist, und danach nicht doppelt", async () => {
    const { store, textures, here } = studio({ answers: async (images) => images });
    store.prepare(LOOKS.slice(0, 1));
    expect(store.of(species, look("idle")).frames).toHaveLength(2);
    await settle();
    expect(store.paintNext()).toBe(false);
    expect([here, textures.length]).toEqual([["idle"], 3]);
  });

  it("entstehen hier, wenn der Helfer scheitert", async () => {
    const { store, here } = studio({ answers: () => Promise.reject(new Error("kaputt")) });
    store.prepare(LOOKS.slice(0, 1));
    await settle();
    expect([store.paintNext(), store.paintNext()]).toEqual([true, false]);
    expect(here).toEqual(["idle"]);
  });
});
